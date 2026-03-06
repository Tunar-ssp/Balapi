import config from '../config.js';

export class Collector {

    constructor({ pool, cache }) {
        this.pool = pool;
        this.cache = cache;

        this.globalStats = {
            totalRequests: 0,
            totalTokensInput: 0,
            totalTokensOutput: 0,
            errors: {
                timeout: 0,
                rate_limited: 0,
                invalid_key: 0,
                other: 0,
            },
        };

        this.rpmHistory = [];

        this.interval = setInterval(() => this.#aggregateMinutely(), 60000);
    }

    record(metrics) {
        this.globalStats.totalRequests++;

        if (metrics.tokensInput) this.globalStats.totalTokensInput += metrics.tokensInput;
        if (metrics.tokensOutput) this.globalStats.totalTokensOutput += metrics.tokensOutput;

        if (metrics.error) {
            if (metrics.status === 429) this.globalStats.errors.rate_limited++;
            else if (metrics.status === 403) this.globalStats.errors.invalid_key++;
            else this.globalStats.errors.other++;
        }
    }

    getSnapshot() {
        return {
            timestamp: Date.now(),
            uptime: process.uptime(),
            global: this.globalStats,
            pool: this.pool.getPoolStatus(),
            cache: this.cache ? this.cache.getStats() : null,
            history: this.rpmHistory,
        };
    }

    #aggregateMinutely() {

        const poolStatus = this.pool.getPoolStatus('all');
        let totalRpm = 0;
        for (const key of poolStatus.keys) {
            totalRpm += key.rpmUsed || 0;
        }

        this.rpmHistory.push({
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            rpm: totalRpm,
        });

        if (this.rpmHistory.length > 60) {
            this.rpmHistory.shift();
        }
    }

    destroy() {
        clearInterval(this.interval);
    }
}