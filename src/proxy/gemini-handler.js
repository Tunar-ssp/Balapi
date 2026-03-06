import config from '../config.js';
import { request } from 'undici';

export default async function geminiRoutes(fastify, opts) {
    const { pool, cache, collector } = opts;

    fastify.post('/v1beta/models/:modelAndAction', async (req, reply) => {
        const parts = req.params.modelAndAction.split(':');
        const model = parts[0];
        const action = parts[1] || 'generateContent';
        const body = req.body;

        if (action !== 'generateContent' && action !== 'streamGenerateContent') {
            return reply.callNotFound();
        }

        let key;
        try {
            key = await pool.acquireKey(model);
        } catch (err) {
            collector?.record({ error: true, status: 429 });
            return reply.code(429).send({
                error: {
                    code: 429,
                    message: err.message,
                    status: 'RESOURCE_EXHAUSTED',
                },
            });
        }

        if (action === 'streamGenerateContent') {
            const url = `${config.geminiBaseUrl}/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${key.apiKey}`;

            try {
                const startTime = Date.now();

                const { statusCode, headers, body: responseBody } = await request(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                });

                if (statusCode >= 400) {
                    const errorText = await responseBody.text();
                    pool.reportError(key.id, model, statusCode);

                    reply.code(statusCode).header('Content-Type', 'application/json');
                    return reply.send(errorText);
                }

                reply.raw.writeHead(200, {
                    'Content-Type': 'text/event-stream',
                    'Cache-Control': 'no-cache',
                    'Connection': 'keep-alive',
                });

                for await (const chunk of responseBody) {
                    reply.raw.write(chunk);
                }

                reply.raw.end();
                pool.reportSuccess(key.id, model, 0);
                collector?.record({ tokensInput: 0, tokensOutput: 0 });

                const latency = Date.now() - startTime;
                req.log.info({ key: key.alias, model, latency, streaming: true }, 'Stream completed');
                return;
            } catch (err) {
                req.log.error({ err, key: key.alias, model }, 'Stream request failed');
                if (!reply.raw.headersSent) {
                    return reply.code(502).send({
                        error: {
                            code: 502,
                            message: `Upstream stream failed: ${err.message}`,
                            status: 'BAD_GATEWAY',
                        },
                    });
                }
                reply.raw.end();
                return;
            }
        } else {

            if (cache) {
                const cachedResponse = cache.get(model, body);
                if (cachedResponse) {
                    req.log.info({ model, cacheHit: true }, 'Cache hit for generateContent');
                    return reply.code(200)
                        .header('Content-Type', 'application/json')
                        .header('X-Cache-Hit', 'true')
                        .send(cachedResponse);
                }
            }

            const url = `${config.geminiBaseUrl}/v1beta/models/${model}:generateContent?key=${key.apiKey}`;

            try {
                const startTime = Date.now();

                const { statusCode, headers, body: responseBody } = await request(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                });

                const responseText = await responseBody.text();
                const latency = Date.now() - startTime;

                if (statusCode >= 400) {
                    pool.reportError(key.id, model, statusCode);

                    reply.code(statusCode).header('Content-Type', 'application/json');
                    return reply.send(responseText);
                }

                let tokensUsed = 0;
                let tokensOutput = 0;
                try {
                    const parsed = JSON.parse(responseText);
                    tokensUsed = parsed.usageMetadata?.totalTokenCount || 0;
                    tokensOutput = parsed.usageMetadata?.candidatesTokenCount || 0;
                } catch {}

                pool.reportSuccess(key.id, model, tokensUsed);
                collector?.record({
                    tokensInput: Math.max(0, tokensUsed - tokensOutput),
                    tokensOutput: tokensOutput,
                });

                if (cache && statusCode === 200) {
                    cache.set(model, body, responseText);
                }

                req.log.info({
                    key: key.alias,
                    model,
                    latency,
                    tokens: tokensUsed,
                    status: statusCode,
                }, 'Request completed');

                reply.code(statusCode).header('Content-Type', 'application/json');
                return reply.send(responseText);

            } catch (err) {
                req.log.error({ err, key: key.alias, model }, 'Proxy request failed');
                return reply.code(502).send({
                    error: {
                        code: 502,
                        message: `Upstream request failed: ${err.message}`,
                        status: 'BAD_GATEWAY',
                    },
                });
            }
        }
    });

    fastify.get('/v1beta/models', async (req, reply) => {
        return {
            models: config.supportedModels.map(m => ({
                name: `models/${m.id}`,
                displayName: m.id,
                description: m.description,
                supportedGenerationMethods: ['generateContent', 'streamGenerateContent'],
            })),
        };
    });

    async function retryWithKey(altKey, model, body, req, reply) {
        const url = `${config.geminiBaseUrl}/v1beta/models/${model}:generateContent?key=${altKey.apiKey}`;

        try {
            const { statusCode, body: responseBody } = await request(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });

            const responseText = await responseBody.text();

            if (statusCode >= 400) {
                pool.reportError(altKey.id, model, statusCode);
            } else {
                let tokensUsed = 0;
                try {
                    const parsed = JSON.parse(responseText);
                    tokensUsed = parsed.usageMetadata?.totalTokenCount || 0;
                } catch {}
                pool.reportSuccess(altKey.id, model, tokensUsed);
            }

            reply.code(statusCode).header('Content-Type', 'application/json');
            return reply.send(responseText);
        } catch (err) {
            return reply.code(502).send({
                error: { code: 502, message: `Retry failed: ${err.message}`, status: 'BAD_GATEWAY' },
            });
        }
    }

    async function retryStreamWithKey(altKey, model, body, req, reply) {
        const url = `${config.geminiBaseUrl}/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${altKey.apiKey}`;

        try {
            const { statusCode, body: responseBody } = await request(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });

            if (statusCode >= 400) {
                const errorText = await responseBody.text();
                pool.reportError(altKey.id, model, statusCode);
                reply.code(statusCode).header('Content-Type', 'application/json');
                return reply.send(errorText);
            }

            reply.raw.writeHead(200, {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache',
                'Connection': 'keep-alive',
            });

            for await (const chunk of responseBody) {
                reply.raw.write(chunk);
            }

            reply.raw.end();
            pool.reportSuccess(altKey.id, model, 0);
        } catch (err) {
            if (!reply.raw.headersSent) {
                return reply.code(502).send({
                    error: { code: 502, message: `Stream retry failed: ${err.message}`, status: 'BAD_GATEWAY' },
                });
            }
            reply.raw.end();
        }
    }
}