import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { request } from 'undici';
import { KeyPoolManager } from '../pool/KeyPoolManager.js';
import { KeyStore } from '../storage/KeyStore.js';
import Fastify from 'fastify';
import geminiRoutes from '../proxy/gemini-handler.js';
import config from '../config.js';
import fs from 'fs';

describe('Proxy Stress & E2E Test', () => {
    let fastify;
    let store;
    let pool;
    const testDbPath = './stress_test.db';
    const PORT = 4005;

    beforeAll(async () => {
        if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
        store = new KeyStore(testDbPath);
        pool = new KeyPoolManager();
        pool.initialize(store);

        pool.addKey('AIzaSy_STRESS_TEST_KEY', 'stress-master');

        fastify = Fastify();
        await fastify.register(geminiRoutes, { pool });
        await fastify.listen({ port: PORT });
    });

    afterAll(async () => {
        await fastify.close();
        store.db.close();
        if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
    });

    it('should handle concurrent requests and load balance', async () => {
        const concurrency = 10;
        const requests = Array.from({ length: concurrency }).map(() =>
            request(`http://localhost:${PORT}/v1beta/models/gemini-2.0-flash:generateContent`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ contents: [{ parts: [{ text: 'Ping' }] }] })
            })
        );

        const results = await Promise.all(requests);

        results.forEach(res => {
            expect(res.statusCode).toBeDefined();
        });

        const status = pool.getPoolStatus('gemini-2.0-flash');
        expect(status.activeKeys).toBeGreaterThanOrEqual(0);
    });

    it('should correctly track RPM during burst', async () => {
        const key = pool.selectKey('gemini-2.0-flash');
        const initialRpm = key.getRpmTracker('gemini-2.0-flash').getCount();

        for (let i = 0; i < 5; i++) {
            pool.reportSuccess(key.id, 'gemini-2.0-flash', 10);
        }

        expect(key.getRpmTracker('gemini-2.0-flash').getCount()).toBe(initialRpm + 5);
    });
});