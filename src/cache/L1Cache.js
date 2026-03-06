import { LRUCache } from 'lru-cache';

export class L1Cache {

    constructor(maxTokens = 200_000) {
        this.cache = new LRUCache({
            maxSize: maxTokens,

            sizeCalculation: (entry) => {

                return (entry.tokens_input || 0) + (entry.tokens_output || 0) + 100;
            },

            ttl: 1000 * 60 * 60,
        });

        this.stats = {
            hits: 0,
            misses: 0,
            tokensSaved: 0,
        };
    }

    get(key) {
        const entry = this.cache.get(key);
        if (entry) {
            this.stats.hits++;
            this.stats.tokensSaved += (entry.tokens_input || 0) + (entry.tokens_output || 0);
            return entry;
        }
        this.stats.misses++;
        return null;
    }

    set(key, value) {
        this.cache.set(key, value);
    }

    clear() {
        this.cache.clear();
        this.stats = { hits: 0, misses: 0, tokensSaved: 0 };
    }

    getStats() {
        return {
            sizeTokens: this.cache.calculatedSize,
            itemCount: this.cache.size,
            maxTokens: this.cache.maxSize,
            ...this.stats,
        };
    }
}