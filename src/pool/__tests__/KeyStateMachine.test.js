import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { KeyStateMachine } from '../KeyStateMachine.js';
import config from '../../config.js';

describe('KeyStateMachine', () => {
    let key;

    beforeEach(() => {
        key = new KeyStateMachine('test-id-1234', 'AIzaSyTestKeyValue1234567890');
    });

    afterEach(() => {
        key.destroy();
    });

    it('initializes in ready state', () => {
        expect(key.state).toBe('ready');
        expect(key.isActive).toBe(true);
        expect(key.isValid).toBe(true);
    });

    it('creates a key preview', () => {
        expect(key.keyPreview).toBe('AIzaSy...7890');
    });

    it('is available when ready', () => {
        expect(key.isAvailable()).toBe(true);
    });

    it('records requests and tracks RPM', () => {
        key.recordRequest('gemini-2.0-flash', 100);
        expect(key.totalRequestsToday).toBe(1);
        expect(key.totalTokensToday).toBe(100);
        expect(key.lastUsedAt).toBeDefined();
    });

    it('transitions to rate_limited when RPM exhausted', () => {
        for (let i = 0; i < 15; i++) {
            key.recordRequest('gemini-2.0-flash', 0);
        }
        expect(key.state).toBe('rate_limited');
        expect(key.isAvailable()).toBe(false);
    });

    it('marks key as invalid on 403', () => {
        key.markInvalid();
        expect(key.state).toBe('invalid');
        expect(key.isValid).toBe(false);
        expect(key.isAvailable()).toBe(false);
    });

    it('toggles pause state', () => {
        key.togglePause();
        expect(key.state).toBe('paused');
        expect(key.isAvailable()).toBe(false);

        key.togglePause();
        expect(key.state).toBe('ready');
        expect(key.isAvailable()).toBe(true);
    });

    it('does not toggle from rate_limited', () => {
        key.markRateLimited();
        key.togglePause();
        expect(key.state).toBe('rate_limited');
    });

    it('returns correct status snapshot', () => {
        key.recordRequest('gemini-2.0-flash', 50);
        const status = key.getStatus('gemini-2.0-flash');

        expect(status.id).toBe('test-id-1234');
        expect(status.state).toBe('ready');
        expect(status.totalRequestsToday).toBe(1);
        expect(status.totalTokensToday).toBe(50);
        expect(status.rpmUsed).toBe(1);
        expect(status.rpmLimit).toBe(15);
        expect(status.rpmRemaining).toBe(14);
    });

    it('recovers from rate_limited after cooldown', async () => {
        const origCooldown = config.pool.cooldownMs;
        config.pool.cooldownMs = 50;

        key.markRateLimited();
        expect(key.state).toBe('rate_limited');

        await new Promise(resolve => setTimeout(resolve, 100));
        expect(key.state).toBe('ready');

        config.pool.cooldownMs = origCooldown;
    });
});