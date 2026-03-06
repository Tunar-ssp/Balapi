import Database from 'better-sqlite3';
import { mkdirSync } from 'fs';
import { v4 as uuidv4 } from 'uuid';

export class KeyStore {
    constructor(dbPath = './data/geminipool.sqlite') {

        const dir = dbPath.split('/').slice(0, -1).join('/');
        if (dir) {
            mkdirSync(dir, { recursive: true });
        }

        this.db = new Database(dbPath);
        this.db.pragma('journal_mode = WAL');
        this.db.pragma('synchronous = NORMAL');

        this.#initializeSchema();
        this.#prepareStatements();
    }

    #initializeSchema() {
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS api_keys (
        id TEXT PRIMARY KEY,
        key TEXT NOT NULL,
        alias TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT 'ready',
        is_active INTEGER NOT NULL DEFAULT 1,
        is_valid INTEGER NOT NULL DEFAULT 1,
        added_at TEXT NOT NULL,
        last_used_at TEXT,
        cooldown_until TEXT
      );
    `);
    }

    #prepareStatements() {
        this.stmtGetAll = this.db.prepare('SELECT * FROM api_keys');

        this.stmtAdd = this.db.prepare(`
            INSERT INTO api_keys (id, key, alias, added_at, state, is_active, is_valid)
            VALUES (?, ?, ?, ?, 'ready', 1, 1)
        `);

        this.stmtRemove = this.db.prepare('DELETE FROM api_keys WHERE id = ?');

        this.stmtUpdateState = this.db.prepare(`
            UPDATE api_keys
            SET state = ?, cooldown_until = ?, is_valid = ?
            WHERE id = ?
        `);

        this.stmtUpdateActive = this.db.prepare(`
            UPDATE api_keys
            SET is_active = ?
            WHERE id = ?
        `);

        this.stmtUpdateLastUsed = this.db.prepare(`
            UPDATE api_keys
            SET last_used_at = ?
            WHERE id = ?
        `);
    }

    getAll() {
        return this.stmtGetAll.all().map(row => ({
            ...row,
            is_active: !!row.is_active,
            is_valid: !!row.is_valid
        }));
    }

    add(key, alias) {
        const id = uuidv4();
        const addedAt = new Date().toISOString();
        this.stmtAdd.run(id, key, alias, addedAt);
        return { id, key, alias, addedAt };
    }

    remove(id) {
        const result = this.stmtRemove.run(id);
        return result.changes > 0;
    }

    updateState(id, state, cooldownUntil = null, isValid = 1) {
        this.stmtUpdateState.run(state, cooldownUntil, isValid ? 1 : 0, id);
    }

    updateActive(id, isActive) {
        this.stmtUpdateActive.run(isActive ? 1 : 0, id);
    }

    recordUsage(id) {
        this.stmtUpdateLastUsed.run(new Date().toISOString(), id);
    }

    close() {
        this.db.close();
    }
}