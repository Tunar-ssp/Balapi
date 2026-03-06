import { describe, it, expect, beforeEach } from 'vitest';
import { RpmTracker } from '../RpmTracker.js';

describe('RpmTracker', () => {
    let tracker;
    const limit = 15;

    beforeEach(() => {
        tracker = new RpmTracker();
    });

    it('starts with zero count', () => {
        expect(tracker.getCount()).toBe(0);
        expect(tracker.getRemaining(limit)).toBe(limit);
    });

    it('increments count on record', () => {
        tracker.record();
        expect(tracker.getCount()).toBe(1);
        expect(tracker.getRemaining(limit)).toBe(limit - 1);
    });

    it('reports exhausted when at limit', () => {
        for (let i = 0; i < limit; i++) {
            tracker.record();
        }
        expect(tracker.isExhausted(limit)).toBe(true);
        expect(tracker.getRemaining(limit)).toBe(0);
    });

    it('reports not exhausted when below limit', () => {
        tracker.record();
        expect(tracker.isExhausted(limit)).toBe(false);
    });

    it('resets correctly', () => {
        tracker.record();
        tracker.reset();
        expect(tracker.getCount()).toBe(0);
    });
});