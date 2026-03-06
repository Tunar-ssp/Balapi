import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CacheEngine } from '../CacheEngine.js';
import * as fs from 'fs';

describe('CacheEngine', () => {
    let cacheEngine;
    const testDbPath = './test-cache.sqlite';

    beforeEach(async () => {
        cacheEngine = new CacheEngine();

        await new Promise(r => setTimeout(r, 50));
    });

    afterEach(() => {
        if (cacheEngine) {
            cacheEngine.destroy();
            try { fs.unlinkSync(testDbPath); } catch (e) {}
            try { fs.unlinkSync(testDbPath + '-wal'); } catch (e) {}
            try { fs.unlinkSync(testDbPath + '-shm'); } catch (e) {}
        }
    });

    it('generates consistent hash for same prompt', () => {
        const hash1 = cacheEngine.generateKey('test-model', { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] });
        const hash2 = cacheEngine.generateKey('test-model', { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] });
        expect(hash1).toBe(hash2);
    });

    it('generates different hash for different prompt', () => {
        const hash1 = cacheEngine.generateKey('test-model', { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] });
        const hash2 = cacheEngine.generateKey('test-model', { contents: [{ role: 'user', parts: [{ text: 'hello' }] }] });
        expect(hash1).not.toBe(hash2);
    });
});