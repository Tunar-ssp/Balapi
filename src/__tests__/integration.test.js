import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import Fastify from 'fastify';
import managementRoutes from '../api/management.js';
import { KeyPoolManager } from '../pool/KeyPoolManager.js';
import { KeyStore } from '../storage/KeyStore.js';
import fs from 'fs';

describe('Integration Tests', () => {
    let fastify;
    let pool;
    let store;
    const testDbPath = './int_test_keys.db';

    beforeAll(async () => {
        if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
        store = new KeyStore(testDbPath);
        pool = new KeyPoolManager();
        pool.initialize(store);

        fastify = Fastify();
        await fastify.register(managementRoutes, { pool });
        await fastify.ready();
    });

    afterAll(async () => {
        await fastify.close();
        store.db.close();
        if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
    });

    it('GET /api/status should return 200', async () => {
        const response = await request(fastify.server)
            .get('/api/status')
            .expect(200);

        expect(response.body.status).toBe('ok');
    });

    it('POST /api/keys should add a persistent key', async () => {
        const response = await request(fastify.server)
            .post('/api/keys')
            .send({ apiKey: 'test-api-key' })
            .expect(201);

        expect(response.body.key.alias).toBeDefined();

        const all = store.getAll();
        expect(all.some(k => k.id === response.body.key.id)).toBe(true);
    });

    it('DELETE /api/keys/:id should remove a persistent key', async () => {

        const addRes = await request(fastify.server)
            .post('/api/keys')
            .send({ apiKey: 'to-be-deleted' });

        const id = addRes.body.key.id;

        await request(fastify.server)
            .delete(`/api/keys/${id}`)
            .expect(200);

        const all = store.getAll();
        expect(all.some(k => k.id === id)).toBe(false);
    });
});