import { describe, it, expect, beforeEach } from 'vitest';
import { KeyPoolManager } from '../KeyPoolManager.js';

describe('KeyPoolManager', () => {
    let pool;

    beforeEach(() => {
        pool = new KeyPoolManager();

        pool.keys.clear();
    });

    it('should be empty initially', () => {
        expect(pool.keys.size).toBe(0);
    });

    it('selects a key for a model', () => {
        const id = pool.addKey('test-key', 'test-alias');
        const key = pool.selectKey('gemini-1.5-flash');
        expect(key).toBeDefined();
        expect(key.apiKey).toBe('test-key');
    });

    it('returns null when all keys exhausted', () => {
        const key = pool.selectKey('gemini-1.5-flash');
        expect(key).toBeNull();
    });
});