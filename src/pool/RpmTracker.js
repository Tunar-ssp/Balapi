
export class RpmTracker {
    #buckets;
    #windowMs;
    #totalCount;

    constructor(windowMs = 60_000) {
        this.#windowMs = windowMs;
        this.#buckets = [];
        this.#totalCount = 0;
    }

    record() {
        const now = Date.now();
        this.#cleanup(now);

        const currentSecond = Math.floor(now / 1000);
        const lastBucket = this.#buckets[this.#buckets.length - 1];

        if (lastBucket && lastBucket.second === currentSecond) {
            lastBucket.count++;
        } else {
            this.#buckets.push({ second: currentSecond, count: 1 });
        }

        this.#totalCount++;
    }

    getCount() {
        this.#cleanup(Date.now());
        return this.#totalCount;
    }

    getRemaining(limit) {
        return Math.max(0, limit - this.getCount());
    }

    isExhausted(limit) {
        return this.getCount() >= limit;
    }

    reset() {
        this.#buckets = [];
        this.#totalCount = 0;
    }

    #cleanup(now) {
        const cutoff = Math.floor((now - this.#windowMs) / 1000);

        while (this.#buckets.length > 0 && this.#buckets[0].second <= cutoff) {
            this.#totalCount -= this.#buckets[0].count;
            this.#buckets.shift();
        }
    }
}