import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { KeyStore } from '../KeyStore.js';
import fs from 'fs';

describe('KeyStore', () => {
    let store;
    const testDbPath = './test_keys_fixed.db';

    beforeEach(() => {
        if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
        store = new KeyStore(testDbPath);
    });

    afterEach(() => {
        store.db.close();
        if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
    });

    it('should add a key correctly', () => {
        const result = store.add('test-api-key', 'test-alias');
        expect(result.alias).toBe('test-alias');

        const all = store.getAll();
        expect(all.length).toBe(1);
        expect(all[0].key).toBe('test-api-key');
    });

    it('should update key state', () => {
        const result = store.add('test-api-key', 'test-alias');
        store.updateState(result.id, 'rate_limited', '2026-03-05T00:00:00Z', false);

        const all = store.getAll();
        expect(all[0].state).toBe('rate_limited');
        expect(all[0].cooldown_until).toBe('2026-03-05T00:00:00Z');
        expect(all[0].is_valid).toBe(false);
    });

    it('should toggle active status', () => {
        const result = store.add('test-api-key', 'test-alias');
        store.updateActive(result.id, false);

        const all = store.getAll();
        expect(all[0].is_active).toBe(false);
    });

    it('should remove a key', () => {
        const result = store.add('test-api-key', 'test-alias');
        store.remove(result.id);

        const all = store.getAll();
        expect(all.length).toBe(0);
    });

    it('should record usage', () => {
        const result = store.add('test-api-key', 'test-alias');
        store.recordUsage(result.id);

        const all = store.getAll();
        expect(all[0].last_used_at).toBeDefined();
        expect(all[0].last_used_at).not.toBeNull();
    });
});