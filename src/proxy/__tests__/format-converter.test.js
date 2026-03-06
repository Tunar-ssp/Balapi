import { describe, it, expect } from 'vitest';
import { openaiToGemini, geminiToOpenai } from '../format-converter.js';

describe('Format Converter', () => {
    describe('openaiToGemini', () => {
        it('converts basic chat messages', () => {
            const openaiBody = {
                messages: [
                    { role: 'user', content: 'Hello' },
                    { role: 'assistant', content: 'Hi there' }
                ]
            };
            const { geminiBody } = openaiToGemini(openaiBody);
            expect(geminiBody.contents).toHaveLength(2);
            expect(geminiBody.contents[0].role).toBe('user');
            expect(geminiBody.contents[0].parts[0].text).toBe('Hello');
            expect(geminiBody.contents[1].role).toBe('model');
        });

        it('extracts system message into systemInstruction', () => {
            const openaiBody = {
                messages: [
                    { role: 'system', content: 'You are a helpful assistant' },
                    { role: 'user', content: 'Hi' }
                ]
            };
            const { geminiBody } = openaiToGemini(openaiBody);
            expect(geminiBody.systemInstruction.parts[0].text).toBe('You are a helpful assistant');
            expect(geminiBody.contents).toHaveLength(1);
        });
    });

    describe('geminiToOpenai', () => {
        it('converts basic response', () => {
            const geminiRes = {
                candidates: [
                    {
                        content: { parts: [{ text: 'Hello from Gemini' }] },
                        finishReason: 'STOP',
                        index: 0
                    }
                ],
                usageMetadata: {
                    promptTokenCount: 10,
                    candidatesTokenCount: 20,
                    totalTokenCount: 30
                }
            };
            const result = geminiToOpenai(geminiRes, 'gemini-pro');
            expect(result.choices[0].message.content).toBe('Hello from Gemini');
            expect(result.usage.total_tokens).toBe(30);
        });
    });
});