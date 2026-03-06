import Database from 'better-sqlite3';
import { join } from 'path';
import { mkdirSync } from 'fs';

export class L2Cache {
    constructor(dbPath = './data/geminipool.sqlite') {

        const dir = dbPath.split('/').slice(0, -1).join('/');
        mkdirSync(dir, { recursive: true });

        this.db = new Database(dbPath);
        this.db.pragma('journal_mode = WAL');
        this.db.pragma('synchronous = NORMAL');

        this.#initializeSchema();
        this.#prepareStatements();

        this.stats = {
            hits: 0,
            misses: 0,
            tokensSaved: 0,
        };
    }

    #initializeSchema() {
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS cache_entries (
        hash_key TEXT PRIMARY KEY,
        model TEXT NOT NULL,
        response_json TEXT NOT NULL,
        tokens_input INTEGER NOT NULL DEFAULT 0,
        tokens_output INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        last_hit_at INTEGER NOT NULL,
        hit_count INTEGER NOT NULL DEFAULT 0,
        ttl_seconds INTEGER NOT NULL DEFAULT 86400
      );

      CREATE INDEX IF NOT EXISTS idx_cache_created ON cache_entries(created_at);
      CREATE INDEX IF NOT EXISTS idx_cache_hit_count ON cache_entries(hit_count DESC);
    `);
    }

    #prepareStatements() {
        this.stmtGet = this.db.prepare(`
      SELECT response_json, tokens_input, tokens_output, created_at, ttl_seconds
      FROM cache_entries
      WHERE hash_key = ?
    `);

        this.stmtSet = this.db.prepare(`
      INSERT INTO cache_entries (hash_key, model, response_json, tokens_input, tokens_output, created_at, last_hit_at, hit_count, ttl_seconds)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
      ON CONFLICT(hash_key) DO UPDATE SET
        hit_count = hit_count + 1,
        last_hit_at = excluded.last_hit_at
    `);

        this.stmtRecordHit = this.db.prepare(`
      UPDATE cache_entries
      SET hit_count = hit_count + 1, last_hit_at = ?
      WHERE hash_key = ?
    `);

        this.stmtDeleteExpired = this.db.prepare(`
      DELETE FROM cache_entries
      WHERE (created_at + (ttl_seconds * 1000)) < ?
    `);

        this.stmtStats = this.db.prepare(`
      SELECT count(*) as count, sum(tokens_input + tokens_output) as tokens
      FROM cache_entries
    `);
    }

    get(key) {
        try {
            const row = this.stmtGet.get(key);
            if (!row) {
                this.stats.misses++;
                return null;
            }

            const now = Date.now();
            const expiresAt = row.created_at + (row.ttl_seconds * 1000);

            if (now > expiresAt) {
                this.stats.misses++;
                return null;
            }

            this.stats.hits++;
            const savedTokens = row.tokens_input + row.tokens_output;
            this.stats.tokensSaved += savedTokens;

            try { this.stmtRecordHit.run(now, key); } catch (e) {}

            return {
                response: JSON.parse(row.response_json),
                tokens_input: row.tokens_input,
                tokens_output: row.tokens_output,
                tier: 'L2',
            };
        } catch (err) {
            console.error('L2 Cache GET error:', err.message);
            return null;
        }
    }

    set(key, value) {
        try {
            const now = Date.now();
            this.stmtSet.run(
                key,
                value.model || 'unknown',
                JSON.stringify(value.response),
                value.tokens_input || 0,
                value.tokens_output || 0,
                now,
                now,
                value.ttl_seconds || 86400
            );
        } catch (err) {
            console.error('L2 Cache SET error:', err.message);
        }
    }

    cleanupExpired() {
        try {
            const result = this.stmtDeleteExpired.run(Date.now());
            if (result.changes > 0) {
                console.log(`🗑️ L2 Cache: Removed ${result.changes} expired entries`);
            }
        } catch (err) {
            console.error('L2 Cache cleanup error:', err.message);
        }
    }

    close() {
        this.db.close();
    }

    getStats() {
        let dbStats = { count: 0, tokens: 0 };
        try {
            dbStats = this.stmtStats.get() || dbStats;
        } catch (e) {}

        return {
            entries: dbStats.count,
            totalTokensStored: dbStats.tokens || 0,
            ...this.stats,
        };
    }
}