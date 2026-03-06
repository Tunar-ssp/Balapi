import { KeyStateMachine } from './KeyStateMachine.js';
import { v4 as uuidv4 } from 'uuid';
import config from '../config.js';

export class KeyPoolManager {
    constructor() {

        this.keys = new Map();

        this.waitQueue = [];
    }

    initialize(store = null) {
        this.store = store;

        if (this.store) {
            const storedKeys = this.store.getAll();
            if (storedKeys.length > 0) {
                console.log(`📦 Loading ${storedKeys.length} keys from KeyStore`);
                for (const k of storedKeys) {
                    const keyState = new KeyStateMachine(k.id, k.key, this.store);

                    keyState.alias = k.alias;
                    keyState.state = k.state;
                    keyState.isActive = !!k.is_active;
                    keyState.isValid = !!k.is_valid;
                    keyState.addedAt = k.added_at;
                    keyState.lastUsedAt = k.last_used_at;
                    keyState.cooldownUntil = k.cooldown_until;

                    this.keys.set(k.id, keyState);
                }
                return;
            }
        }

        const apiKeys = config.geminiApiKeys;
        for (const key of apiKeys) {
            this.addKey(key);
        }
        console.log(`🔑 KeyPool initialized with ${this.keys.size} key(s) from config`);
    }

    addKey(apiKey, alias = null) {
        let id;
        let finalAlias = alias;

        if (this.store) {
            const result = this.store.add(apiKey, alias || `key_${Math.random().toString(36).slice(2, 6)}`);
            id = result.id;
            finalAlias = result.alias;
        } else {
            id = uuidv4();
            finalAlias = alias || `key_${id.slice(0, 4)}`;
        }

        const keyState = new KeyStateMachine(id, apiKey, this.store);
        keyState.alias = finalAlias;
        this.keys.set(id, keyState);
        return id;
    }

    removeKey(id) {
        const key = this.keys.get(id);
        if (key) {
            key.destroy();
            this.keys.delete(id);
            if (this.store) {
                this.store.remove(id);
            }
            return true;
        }
        return false;
    }

    toggleKey(id) {
        const key = this.keys.get(id);
        if (key) {
            key.togglePause();
            if (this.store) {
                this.store.updateActive(id, key.isActive);
            }
            return key.getStatus();
        }
        return null;
    }

    selectKey(model) {
        let bestKey = null;
        let bestRpm = -1;
        let bestTpm = -1;

        for (const key of this.keys.values()) {
            if (!key.isAvailable()) continue;

            const rpmRemaining = key.getRpmRemaining(model);
            const tpmRemaining = key.getTpmRemaining(model);

            if (rpmRemaining <= 0) continue;

            if (
                rpmRemaining > bestRpm ||
                (rpmRemaining === bestRpm && tpmRemaining > bestTpm)
            ) {
                bestKey = key;
                bestRpm = rpmRemaining;
                bestTpm = tpmRemaining;
            }
        }

        return bestKey;
    }

    async acquireKey(model) {

        const key = this.selectKey(model);
        if (key) return key;

        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {

                const idx = this.waitQueue.findIndex(w => w.timer === timer);
                if (idx !== -1) this.waitQueue.splice(idx, 1);

                reject(new PoolExhaustedError(
                    `All API keys exhausted for model ${model}. Try again shortly.`
                ));
            }, config.pool.queueTimeoutMs);

            this.waitQueue.push({ resolve, reject, model, timer });
        });
    }

    reportSuccess(keyId, model, tokensUsed = 0) {
        const key = this.keys.get(keyId);
        if (key) {
            key.recordRequest(model, tokensUsed);
        }

        this.#drainQueue();
    }

    reportError(keyId, model, statusCode) {
        const key = this.keys.get(keyId);
        if (!key) return null;

        switch (statusCode) {
            case 429:
                key.markRateLimited();
                console.log(`⏳ Key ${key.alias} rate-limited for ${model}, cooling down`);
                break;
            case 403:
                key.markInvalid();
                console.error(`🔴 Key ${key.alias} marked INVALID (403)`);
                break;
            default:

                console.error(`❌ Key ${key.alias} returned ${statusCode} for ${model}`);
        }

        if (statusCode === 429) {
            return this.selectKey(model);
        }

        return null;
    }

    getPoolStatus(model = null) {
        const keys = [];
        let totalReady = 0;
        let totalRpmRemaining = 0;

        for (const key of this.keys.values()) {
            const status = key.getStatus(model);
            keys.push(status);
            if (key.isAvailable()) {
                totalReady++;
                if (model) {
                    totalRpmRemaining += key.getRpmRemaining(model);
                }
            }
        }

        return {
            totalKeys: this.keys.size,
            activeKeys: totalReady,
            model: model || 'all',
            aggregateRpmRemaining: model ? totalRpmRemaining : null,
            queueLength: this.waitQueue.length,
            keys,
        };
    }

    #drainQueue() {
        while (this.waitQueue.length > 0) {
            const next = this.waitQueue[0];
            const key = this.selectKey(next.model);

            if (!key) break;

            this.waitQueue.shift();
            clearTimeout(next.timer);
            next.resolve(key);
        }
    }

    destroy() {
        for (const key of this.keys.values()) {
            key.destroy();
        }
        this.keys.clear();

        for (const waiter of this.waitQueue) {
            clearTimeout(waiter.timer);
            waiter.reject(new Error('Pool destroyed'));
        }
        this.waitQueue = [];
    }
}

export class PoolExhaustedError extends Error {
    constructor(message) {
        super(message);
        this.name = 'PoolExhaustedError';
        this.statusCode = 429;
    }
}