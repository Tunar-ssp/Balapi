
export function openaiToGemini(openaiBody) {
    const model = openaiBody.model || 'gemini-2.0-flash';

    const contents = [];
    let systemInstruction = null;

    for (const msg of openaiBody.messages || []) {
        if (msg.role === 'system') {

            systemInstruction = {
                parts: [{ text: msg.content }],
            };
        } else {
            contents.push({
                role: msg.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: msg.content }],
            });
        }
    }

    const geminiBody = { contents };

    if (systemInstruction) {
        geminiBody.systemInstruction = systemInstruction;
    }

    if (openaiBody.temperature !== undefined || openaiBody.max_tokens !== undefined ||
        openaiBody.top_p !== undefined) {
        geminiBody.generationConfig = {};
        if (openaiBody.temperature !== undefined) {
            geminiBody.generationConfig.temperature = openaiBody.temperature;
        }
        if (openaiBody.max_tokens !== undefined) {
            geminiBody.generationConfig.maxOutputTokens = openaiBody.max_tokens;
        }
        if (openaiBody.top_p !== undefined) {
            geminiBody.generationConfig.topP = openaiBody.top_p;
        }
    }

    return { geminiBody, model };
}

export function geminiToOpenai(geminiResponse, model) {
    const candidate = geminiResponse.candidates?.[0];
    const text = candidate?.content?.parts?.[0]?.text || '';
    const finishReason = mapFinishReason(candidate?.finishReason);

    const usage = geminiResponse.usageMetadata || {};

    return {
        id: `chatcmpl-${Date.now()}`,
        object: 'chat.completion',
        created: Math.floor(Date.now() / 1000),
        model,
        choices: [
            {
                index: 0,
                message: {
                    role: 'assistant',
                    content: text,
                },
                finish_reason: finishReason,
            },
        ],
        usage: {
            prompt_tokens: usage.promptTokenCount || 0,
            completion_tokens: usage.candidatesTokenCount || 0,
            total_tokens: usage.totalTokenCount || 0,
        },
    };
}

export function geminiStreamToOpenaiChunk(geminiChunk, model) {
    const candidate = geminiChunk.candidates?.[0];
    const text = candidate?.content?.parts?.[0]?.text || '';
    const finishReason = candidate?.finishReason === 'STOP' ? 'stop' : null;

    return {
        id: `chatcmpl-${Date.now()}`,
        object: 'chat.completion.chunk',
        created: Math.floor(Date.now() / 1000),
        model,
        choices: [
            {
                index: 0,
                delta: {
                    ...(text ? { content: text } : {}),
                    ...(finishReason ? {} : { role: 'assistant' }),
                },
                finish_reason: finishReason,
            },
        ],
    };
}

function mapFinishReason(geminiReason) {
    switch (geminiReason) {
        case 'STOP': return 'stop';
        case 'MAX_TOKENS': return 'length';
        case 'SAFETY': return 'content_filter';
        case 'RECITATION': return 'content_filter';
        default: return 'stop';
    }
}