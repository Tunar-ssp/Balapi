import config from '../config.js';
import { request } from 'undici';
import { openaiToGemini, geminiToOpenai, geminiStreamToOpenaiChunk } from './format-converter.js';

export default async function openaiCompatRoutes(fastify, opts) {
    const { pool, cache, collector } = opts;

    fastify.post('/v1/chat/completions', async (req, reply) => {
        const openaiBody = req.body;
        const isStream = openaiBody.stream === true;

        const { geminiBody, model } = openaiToGemini(openaiBody);

        let key;
        try {
            key = await pool.acquireKey(model);
        } catch (err) {
            collector?.record({ error: true, status: 429 });
            return reply.code(429).send({
                error: {
                    message: err.message,
                    type: 'rate_limit_error',
                    code: 'rate_limit_exceeded',
                },
            });
        }

        if (isStream) {
            return handleStream(key, model, geminiBody, openaiBody, req, reply);
        }

        if (cache) {
            const cachedResponse = cache.get(model, geminiBody);
            if (cachedResponse) {
                req.log.info({ model, format: 'openai', cacheHit: true }, 'Cache hit for chat completions');
                const openaiResponse = geminiToOpenai(cachedResponse, model);
                return reply.code(200)
                    .header('Content-Type', 'application/json')
                    .header('X-Cache-Hit', 'true')
                    .send(openaiResponse);
            }
        }

        const url = `${config.geminiBaseUrl}/v1beta/models/${model}:generateContent?key=${key.apiKey}`;

        try {
            const startTime = Date.now();

            const { statusCode, body: responseBody } = await request(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(geminiBody),
            });

            const responseText = await responseBody.text();
            const latency = Date.now() - startTime;

            if (statusCode >= 400) {
                pool.reportError(key.id, model, statusCode);

                return reply.code(statusCode).send({
                    error: {
                        message: `Gemini API error: ${responseText}`,
                        type: 'api_error',
                        code: statusCode,
                    },
                });
            }

            const geminiResponse = JSON.parse(responseText);
            const tokensUsed = geminiResponse.usageMetadata?.totalTokenCount || 0;
            const tokensOutput = geminiResponse.usageMetadata?.candidatesTokenCount || 0;

            pool.reportSuccess(key.id, model, tokensUsed);
            collector?.record({
                tokensInput: Math.max(0, tokensUsed - tokensOutput),
                tokensOutput: tokensOutput,
            });

            if (cache && statusCode === 200) {
                cache.set(model, geminiBody, responseText);
            }

            const openaiResponse = geminiToOpenai(geminiResponse, model);

            req.log.info({
                key: key.alias,
                model,
                latency,
                tokens: tokensUsed,
                format: 'openai',
            }, 'OpenAI-compat request completed');

            return reply.send(openaiResponse);

        } catch (err) {
            req.log.error({ err, key: key.alias, model }, 'OpenAI-compat request failed');
            return reply.code(502).send({
                error: {
                    message: `Upstream request failed: ${err.message}`,
                    type: 'api_error',
                    code: 'upstream_error',
                },
            });
        }
    });

    fastify.get('/v1/models', async (req, reply) => {
        return {
            object: 'list',
            data: config.supportedModels.map(m => ({
                id: m.id,
                object: 'model',
                created: Math.floor(Date.now() / 1000),
                owned_by: 'google',
                permission: [],
                root: m.id,
                parent: null,
            })),
        };
    });

    async function handleStream(key, model, geminiBody, openaiBody, req, reply) {
        const url = `${config.geminiBaseUrl}/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${key.apiKey}`;

        try {
            const startTime = Date.now();

            const { statusCode, body: responseBody } = await request(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(geminiBody),
            });

            if (statusCode >= 400) {
                const errorText = await responseBody.text();
                pool.reportError(key.id, model, statusCode);

                return reply.code(statusCode).send({
                    error: {
                        message: `Gemini API error: ${errorText}`,
                        type: 'api_error',
                        code: statusCode,
                    },
                });
            }

            reply.raw.writeHead(200, {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache',
                'Connection': 'keep-alive',
            });

            let buffer = '';

            for await (const chunk of responseBody) {
                buffer += chunk.toString();

                const lines = buffer.split('\n');
                buffer = lines.pop() || '';

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        const data = line.slice(6).trim();
                        if (!data || data === '[DONE]') continue;

                        try {
                            const geminiChunk = JSON.parse(data);
                            const openaiChunk = geminiStreamToOpenaiChunk(geminiChunk, model);
                            reply.raw.write(`data: ${JSON.stringify(openaiChunk)}\n\n`);
                        } catch {}
                    }
                }
            }

            reply.raw.write('data: [DONE]\n\n');
            reply.raw.end();

            pool.reportSuccess(key.id, model, 0);

            const latency = Date.now() - startTime;
            req.log.info({ key: key.alias, model, latency, format: 'openai', streaming: true }, 'OpenAI-compat stream completed');

        } catch (err) {
            req.log.error({ err, key: key.alias, model }, 'OpenAI-compat stream failed');
            if (!reply.raw.headersSent) {
                return reply.code(502).send({
                    error: {
                        message: `Upstream stream failed: ${err.message}`,
                        type: 'api_error',
                        code: 'upstream_error',
                    },
                });
            }
            reply.raw.end();
        }
    }

    async function retryNonStream(altKey, model, geminiBody, openaiBody, req, reply) {
        const url = `${config.geminiBaseUrl}/v1beta/models/${model}:generateContent?key=${altKey.apiKey}`;

        try {
            const { statusCode, body: responseBody } = await request(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(geminiBody),
            });

            const responseText = await responseBody.text();

            if (statusCode >= 400) {
                pool.reportError(altKey.id, model, statusCode);
                return reply.code(statusCode).send({
                    error: {
                        message: `Gemini API error: ${responseText}`,
                        type: 'api_error',
                        code: statusCode,
                    },
                });
            }

            const geminiResponse = JSON.parse(responseText);
            const tokensUsed = geminiResponse.usageMetadata?.totalTokenCount || 0;
            pool.reportSuccess(altKey.id, model, tokensUsed);

            return reply.send(geminiToOpenai(geminiResponse, model));
        } catch (err) {
            return reply.code(502).send({
                error: {
                    message: `Retry failed: ${err.message}`,
                    type: 'api_error',
                    code: 'upstream_error',
                },
            });
        }
    }
}