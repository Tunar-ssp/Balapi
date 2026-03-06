import { RpmTracker } from './RpmTracker.js';
import config from '../config.js';

export class KeyStateMachine {
    constructor(id, apiKey, store = null) {
        this.id = id;
        this.apiKey = apiKey;
        this.store = store;
        this.alias = `key_${id.slice(0, 4)}`;
        this.keyPreview = `${apiKey.slice(0, 6)}...${apiKey.slice(-4)}`;
        this.state = 'ready';
        this.isActive = true;
        this.isValid = true;
        this.addedAt = new Date().toISOString();
        this.lastUsedAt = null;
        this.cooldownUntil = null;
        this.totalRequestsToday = 0;
        this.totalTokensToday = 0;

        this.rpmTrackers = new Map();

        this.tpmTrackers = new Map();

        this._cooldownTimer = null;
    }

    getRpmTracker(model) {
        if (!this.rpmTrackers.has(model)) {
            this.rpmTrackers.set(model, new RpmTracker());
        }
        return this.rpmTrackers.get(model);
    }

    getTpmTracker(model) {
        if (!this.tpmTrackers.has(model)) {
            this.tpmTrackers.set(model, new RpmTracker());
        }
        return this.tpmTrackers.get(model);
    }

    getRpmLimit(model) {
        return config.rpmLimits[model] || config.defaultRpmLimit;
    }

    getRpmRemaining(model) {
        return this.getRpmTracker(model).getRemaining(this.getRpmLimit(model));
    }

    getTpmRemaining(model) {
        return this.getTpmTracker(model).getRemaining(config.tpmLimit);
    }

    isAvailable() {
        return this.state === 'ready' && this.isActive && this.isValid;
    }

    recordRequest(model, tokensUsed = 0) {
        this.lastUsedAt = new Date().toISOString();
        this.totalRequestsToday++;
        this.totalTokensToday += tokensUsed;

        this.getRpmTracker(model).record();
        if (this.store) {
            this.store.recordUsage(this.id);
        }

        if (tokensUsed > 0) {
            const tpmTracker = this.getTpmTracker(model);
            for (let i = 0; i < tokensUsed; i++) {
                tpmTracker.record();
            }
        }

        if (this.getRpmTracker(model).isExhausted(this.getRpmLimit(model))) {
            this.markRateLimited();
        }
    }

    markRateLimited() {
        if (this.state === 'rate_limited') return;

        this.state = 'rate_limited';
        this.cooldownUntil = new Date(Date.now() + config.pool.cooldownMs).toISOString();

        if (this.store) {
            this.store.updateState(this.id, 'rate_limited', this.cooldownUntil, this.isValid);
        }

        this._cooldownTimer = setTimeout(() => {
            if (this.state === 'rate_limited') {
                this.state = 'ready';
                this.cooldownUntil = null;
                if (this.store) {
                    this.store.updateState(this.id, 'ready', null, this.isValid);
                }
            }
        }, config.pool.cooldownMs);
    }

    markInvalid() {
        this.state = 'invalid';
        this.isValid = false;
        if (this.store) {
            this.store.updateState(this.id, 'invalid', null, false);
        }
        if (this._cooldownTimer) {
            clearTimeout(this._cooldownTimer);
            this._cooldownTimer = null;
        }
    }

    togglePause() {
        if (this.state === 'paused') {
            this.state = 'ready';
        } else if (this.state === 'ready') {
            this.state = 'paused';
        }
    }

    getStatus(model = null) {
        const snapshot = {
            id: this.id,
            alias: this.alias,
            keyPreview: this.keyPreview,
            state: this.state,
            isActive: this.isActive,
            isValid: this.isValid,
            lastUsedAt: this.lastUsedAt,
            addedAt: this.addedAt,
            totalRequestsToday: this.totalRequestsToday,
            totalTokensToday: this.totalTokensToday,
            cooldownUntil: this.cooldownUntil,
        };

        if (model) {
            const rpmLimit = this.getRpmLimit(model);
            snapshot.rpmUsed = this.getRpmTracker(model).getCount();
            snapshot.rpmLimit = rpmLimit;
            snapshot.rpmRemaining = this.getRpmRemaining(model);
            snapshot.tpmUsed = this.getTpmTracker(model).getCount();
            snapshot.tpmLimit = config.tpmLimit;
        }

        return snapshot;
    }

    destroy() {
        if (this._cooldownTimer) {
            clearTimeout(this._cooldownTimer);
            this._cooldownTimer = null;
        }
    }
}