import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { request } from 'undici';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { KeyPoolManager } from '../pool/KeyPoolManager.js';
import { KeyStore } from '../storage/KeyStore.js';
import { CacheEngine } from '../cache/CacheEngine.js';
import { Collector } from '../metrics/Collector.js';
import geminiRoutes from '../proxy/gemini-handler.js';
import openaiCompatRoutes from '../proxy/openai-compat.js';
import managementRoutes from '../api/management.js';
import fs from 'fs';

describe('GeminiPool E2E Test Suite', () => {
    let fastify;
    let store;
    let pool;
    let cache;
    let collector;
    const testDbPath = './e2e_test.db';
    const PORT = 4099;
    const BASE = `http://localhost:${PORT}`;

    beforeAll(async () => {

        if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);

        store = new KeyStore(testDbPath);
        pool = new KeyPoolManager();
        pool.initialize(store);
        cache = new CacheEngine();
        collector = new Collector({ pool, cache });

        fastify = Fastify();
        await fastify.register(cors, { origin: true });

        fastify.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, done) => {
            try {
                const json = JSON.parse(body);
                done(null, json);
            } catch (err) {
                err.statusCode = 400;
                done(err, undefined);
            }
        });

        await fastify.register(geminiRoutes, { pool, cache, collector });
        await fastify.register(openaiCompatRoutes, { pool, cache, collector });
        await fastify.register(managementRoutes, { pool, cache, collector });

        fastify.get('/health', async () => ({ status: 'ok', uptime: process.uptime() }));

        fastify.get('/', async () => ({
            name: 'GeminiPool',
            version: '0.1.0',
        }));

        await fastify.listen({ port: PORT });
    });

    afterAll(async () => {
        pool.destroy();
        cache.destroy();
        collector.destroy();
        await fastify.close();
        store.db.close();
        if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
    });

    describe('Health & Root', () => {
        it('GET / should return server info', async () => {
            const res = await request(`${BASE}/`);
            expect(res.statusCode).toBe(200);
            const body = await res.body.json();
            expect(body.name).toBe('GeminiPool');
            expect(body.version).toBe('0.1.0');
        });

        it('GET /health should return ok', async () => {
            const res = await request(`${BASE}/health`);
            expect(res.statusCode).toBe(200);
            const body = await res.body.json();
            expect(body.status).toBe('ok');
            expect(body.uptime).toBeGreaterThan(0);
        });
    });

    describe('Management API', () => {
        it('GET /api/status should return pool status', async () => {
            const res = await request(`${BASE}/api/status`);
            expect(res.statusCode).toBe(200);
            const body = await res.body.json();
            expect(body.status).toBe('ok');
            expect(body.pool).toBeDefined();
            expect(body.pool.totalKeys).toBeGreaterThanOrEqual(0);
            expect(body.uptime).toBeGreaterThan(0);
        });

        it('GET /api/keys should return keys array', async () => {
            const res = await request(`${BASE}/api/keys`);
            expect(res.statusCode).toBe(200);
            const body = await res.body.json();
            expect(Array.isArray(body.keys)).toBe(true);
        });

        it('POST /api/keys should add a new key', async () => {
            const res = await request(`${BASE}/api/keys`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ apiKey: 'AIzaSy_E2E_TEST_KEY_ADD' }),
            });
            expect(res.statusCode).toBe(201);
            const body = await res.body.json();
            expect(body.message).toBe('Key added successfully');
            expect(body.key).toBeDefined();
            expect(body.key.id).toBeDefined();
            expect(body.key.alias).toBeDefined();
        });

        it('POST /api/keys with empty key should return 400', async () => {
            const res = await request(`${BASE}/api/keys`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ apiKey: '' }),
            });
            expect(res.statusCode).toBe(400);
        });

        it('POST /api/keys with missing body should return 400', async () => {
            const res = await request(`${BASE}/api/keys`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(),
            });
            expect(res.statusCode).toBe(400);
        });

        it('PATCH /api/keys/:id/toggle should toggle key state', async () => {

            const addRes = await request(`${BASE}/api/keys`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ apiKey: 'AIzaSy_E2E_TOGGLE_KEY' }),
            });
            const keyId = (await addRes.body.json()).key.id;

            const toggleRes = await request(`${BASE}/api/keys/${keyId}/toggle`, {
                method: 'PATCH',
            });
            expect(toggleRes.statusCode).toBe(200);
            const toggleBody = await toggleRes.body.json();
            expect(toggleBody.key).toBeDefined();
        });

        it('DELETE /api/keys/:id should remove a key', async () => {

            const addRes = await request(`${BASE}/api/keys`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ apiKey: 'AIzaSy_E2E_DELETE_KEY' }),
            });
            const keyId = (await addRes.body.json()).key.id;

            const delRes = await request(`${BASE}/api/keys/${keyId}`, {
                method: 'DELETE',
            });
            expect(delRes.statusCode).toBe(200);
            const delBody = await delRes.body.json();
            expect(delBody.message).toBe('Key removed');

            const keysRes = await request(`${BASE}/api/keys`);
            const keys = (await keysRes.body.json()).keys;
            expect(keys.some(k => k.id === keyId)).toBe(false);
        });

        it('DELETE /api/keys/:nonexistent should return 404', async () => {
            const res = await request(`${BASE}/api/keys/nonexistent-id`, {
                method: 'DELETE',
            });
            expect(res.statusCode).toBe(404);
        });

        it('PATCH /api/keys/:nonexistent/toggle should return 404', async () => {
            const res = await request(`${BASE}/api/keys/nonexistent-id/toggle`, {
                method: 'PATCH',
            });
            expect(res.statusCode).toBe(404);
        });
    });

    describe('Cache API', () => {
        it('GET /api/cache/stats should return cache statistics', async () => {
            const res = await request(`${BASE}/api/cache/stats`);
            expect(res.statusCode).toBe(200);
            const body = await res.body.json();
            expect(body.stats).toBeDefined();
            expect(body.stats.hitRate).toBeDefined();
            expect(body.stats.l1).toBeDefined();
            expect(body.stats.l2).toBeDefined();
        });

        it('DELETE /api/cache should clear the cache', async () => {
            const res = await request(`${BASE}/api/cache`, {
                method: 'DELETE',
            });
            expect(res.statusCode).toBe(200);
            const body = await res.body.json();
            expect(body.message).toBe('Cache cleared successfully');
        });
    });

    describe('Models Listing', () => {
        it('GET /v1/models should return OpenAI-format model list', async () => {
            const res = await request(`${BASE}/v1/models`);
            expect(res.statusCode).toBe(200);
            const body = await res.body.json();
            expect(body.object).toBe('list');
            expect(Array.isArray(body.data)).toBe(true);
            expect(body.data.length).toBeGreaterThanOrEqual(3);

            const modelIds = body.data.map(m => m.id);
            expect(modelIds).toContain('gemini-3-flash-preview');
            expect(modelIds).toContain('gemini-3.1-flash-lite-preview');
            expect(modelIds).toContain('gemini-2.5-flash');
        });

        it('GET /v1beta/models should return Gemini-native model list', async () => {
            const res = await request(`${BASE}/v1beta/models`);
            expect(res.statusCode).toBe(200);
            const body = await res.body.json();
            expect(body.models).toBeDefined();
            expect(Array.isArray(body.models)).toBe(true);
            expect(body.models.length).toBeGreaterThanOrEqual(3);
        });
    });

    describe('Proxy Endpoint Resilience', () => {
        it('POST /v1beta/models/:model:generateContent should not crash with fake key', async () => {
            const res = await request(`${BASE}/v1beta/models/gemini-2.0-flash:generateContent`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: 'Hello, test!' }] }],
                }),
            });

            expect(res.statusCode).toBeDefined();
            expect([200, 400, 401, 403, 429, 502]).toContain(res.statusCode);
        });

        it('POST /v1/chat/completions should not crash with fake key', async () => {
            const res = await request(`${BASE}/v1/chat/completions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: 'gemini-2.0-flash',
                    messages: [{ role: 'user', content: 'Hello, test!' }],
                }),
            });
            expect(res.statusCode).toBeDefined();
            expect([200, 400, 401, 403, 429, 502]).toContain(res.statusCode);
        });

        it('POST /v1beta/models/:model:streamGenerateContent should not crash', async () => {
            const res = await request(`${BASE}/v1beta/models/gemini-2.0-flash:streamGenerateContent`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: 'Stream test' }] }],
                }),
            });
            expect(res.statusCode).toBeDefined();

            await res.body.text();
        });

        it('POST /v1/chat/completions with stream:true should not crash', async () => {
            const res = await request(`${BASE}/v1/chat/completions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: 'gemini-2.0-flash',
                    messages: [{ role: 'user', content: 'Stream test' }],
                    stream: true,
                }),
            });
            expect(res.statusCode).toBeDefined();
            await res.body.text();
        });

        it('POST unknown action should return 404', async () => {
            const res = await request(`${BASE}/v1beta/models/gemini-2.0-flash:unknownAction`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contents: [{ parts: [{ text: 'test' }] }] }),
            });
            expect(res.statusCode).toBe(404);
        });
    });

    describe('Concurrent Request Handling', () => {
        it('should handle 20 concurrent requests without crashing', async () => {
            const concurrency = 20;
            const requests = Array.from({ length: concurrency }).map(() =>
                request(`${BASE}/v1beta/models/gemini-2.0-flash:generateContent`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ contents: [{ parts: [{ text: 'Concurrent test' }] }] }),
                })
            );

            const results = await Promise.all(requests);

            results.forEach(res => {
                expect(res.statusCode).toBeDefined();
            });

            await Promise.all(results.map(r => r.body.text()));
        });

        it('should correctly update pool status after burst', async () => {
            const status = pool.getPoolStatus('gemini-2.0-flash');
            expect(status.totalKeys).toBeGreaterThanOrEqual(0);
            expect(typeof status.queueLength).toBe('number');
        });
    });

    describe('Metrics', () => {
        it('collector should track request statistics', () => {
            expect(collector.globalStats.totalRequests).toBeGreaterThanOrEqual(0);
            expect(typeof collector.globalStats.totalTokensInput).toBe('number');
            expect(typeof collector.globalStats.totalTokensOutput).toBe('number');
        });

        it('collector getSnapshot should return valid shape', () => {
            const snap = collector.getSnapshot();
            expect(snap.timestamp).toBeDefined();
            expect(snap.uptime).toBeGreaterThan(0);
            expect(typeof snap.global.totalRequests).toBe('number');
            expect(snap.pool).toBeDefined();
            expect(snap.pool.totalKeys).toBeGreaterThanOrEqual(0);
            expect(snap.cache).toBeDefined();
            expect(snap.cache.hitRate).toBeDefined();
        });
    });
});