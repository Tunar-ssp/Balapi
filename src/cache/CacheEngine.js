import { L1Cache } from './L1Cache.js';
import { L2Cache } from './L2Cache.js';
import hash from 'object-hash';

export class CacheEngine {
    constructor() {
        this.l1 = new L1Cache(200_000);
        this.l2 = new L2Cache();

        this.cleanupInterval = setInterval(() => {
            this.l2.cleanupExpired();
        }, 60 * 60 * 1000);
    }

    generateKey(model, body) {

        return hash({ model, body }, { algorithm: 'sha256', unorderedArrays: false });
    }

    get(model, body) {
        const key = this.generateKey(model, body);

        const l1Entry = this.l1.get(key);
        if (l1Entry) {
            return l1Entry.response;
        }

        const l2Entry = this.l2.get(key);
        if (l2Entry) {

            this.l1.set(key, l2Entry);
            return l2Entry.response;
        }

        return null;
    }

    set(model, requestBody, responseText) {
        try {
            const response = JSON.parse(responseText);
            const key = this.generateKey(model, requestBody);

            const tokens_input = response.usageMetadata?.promptTokenCount || 0;
            const tokens_output = response.usageMetadata?.candidatesTokenCount || 0;

            const cacheEntry = {
                model,
                response,
                tokens_input,
                tokens_output,
                ttl_seconds: 86400,
            };

            this.l1.set(key, cacheEntry);

            setTimeout(() => {
                this.l2.set(key, cacheEntry);
            }, 0);

        } catch (err) {
            console.warn('⚠️ CacheEngine: Failed to cache response', err.message);
        }
    }

    getStats() {
        const l1Stats = this.l1.getStats();
        const l2Stats = this.l2.getStats();

        return {
            status: 'active',
            hitRate: this.#calculateHitRate(l1Stats, l2Stats),
            totalTokensSaved: l1Stats.tokensSaved + l2Stats.tokensSaved,
            l1: {
                hits: l1Stats.hits,
                misses: l1Stats.misses,
                items: l1Stats.itemCount,
                tokensInRam: l1Stats.sizeTokens,
            },
            l2: {
                hits: l2Stats.hits,
                misses: l2Stats.misses,
                items: l2Stats.entries,
                tokensOnDisk: l2Stats.totalTokensStored,
            }
        };
    }

    #calculateHitRate(l1, l2) {
        const totalHits = l1.hits + l2.hits;

        const totalRequests = totalHits + l2.misses;

        if (totalRequests === 0) return 0;
        return Math.round((totalHits / totalRequests) * 100);
    }

    destroy() {
        clearInterval(this.cleanupInterval);
        this.l2.close();
    }
}