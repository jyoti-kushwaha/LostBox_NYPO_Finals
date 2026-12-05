import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";

// Loaded at runtime so the bundler never tries to resolve the built-in module.
const { DatabaseSync } = process.getBuiltinModule("node:sqlite");

const DATA_DIR = process.env.LOSTBOX_DATA_DIR ?? path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "lostbox.db");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

/** Bumped whenever the app's own tables change. Better Auth migrates its tables itself. */
const SCHEMA_VERSION = 3;

declare global {
  var __lostboxAppDb: DatabaseSyncType | undefined;
  var __lostboxAuthDb: DatabaseSyncType | undefined;
}

export type Row = Record<string, unknown>;

export function str(row: Row, key: string): string {
  const value = row[key];
  if (typeof value !== "string") throw new Error(`Column ${key} is not text`);
  return value;
}

export function num(row: Row, key: string): number {
  const value = row[key];
  if (typeof value === "number") return value;
  if (typeof value === "bigint") return Number(value);
  throw new Error(`Column ${key} is not a number`);
}

export function optStr(row: Row, key: string): string | null {
  const value = row[key];
  return value === null || value === undefined ? null : str(row, key);
}

export function optNum(row: Row, key: string): number | null {
  const value = row[key];
  return value === null || value === undefined ? null : num(row, key);
}

export function newId(): string {
  return randomBytes(9).toString("base64url");
}

// "user" is Better Auth's table; SQLite accepts the reference before that table exists.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS items (
  num INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('lost', 'found')),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  spot TEXT NOT NULL,
  lat REAL,
  lng REAL,
  happened_on TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  photo TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'returned')),
  owner_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  returned_at INTEGER
);
CREATE INDEX IF NOT EXISTS items_status_created ON items(status, created_at DESC);
CREATE INDEX IF NOT EXISTS items_owner ON items(owner_id);
CREATE TABLE IF NOT EXISTS threads (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  starter_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  last_message_at INTEGER NOT NULL,
  UNIQUE (item_id, starter_id)
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_thread ON messages(thread_id, id);
CREATE TABLE IF NOT EXISTS thread_reads (
  thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  last_read_id INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (thread_id, user_id)
);
`;

/** Version 3 split the single place field into a required address and exact spot, plus an optional pin. */
function addAddressAndPin(database: DatabaseSyncType): void {
  database.exec(`
    ALTER TABLE items RENAME COLUMN location TO spot;
    ALTER TABLE items ADD COLUMN address TEXT NOT NULL DEFAULT '';
    ALTER TABLE items ADD COLUMN lat REAL;
    ALTER TABLE items ADD COLUMN lng REAL;
  `);
}

function open(): DatabaseSyncType {
  const database = new DatabaseSync(DB_FILE);
  database.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  return database;
}

/**
 * Databases from before accounts existed tie posts to anonymous browser cookies, which
 * can't be matched to accounts. Keep that file as a backup and start a fresh one.
 */
function setAsideAnonymousDatabase(): void {
  if (!fs.existsSync(DB_FILE)) return;
  const probe = open();
  const version = num(probe.prepare("PRAGMA user_version").get() ?? { user_version: 0 }, "user_version");
  const anonymous =
    version < SCHEMA_VERSION &&
    probe.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'users'").get() !== undefined;
  if (anonymous) probe.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  probe.close();
  if (!anonymous) return;
  fs.renameSync(DB_FILE, path.join(DATA_DIR, `lostbox-before-accounts-${Date.now()}.db`));
  // The write-ahead log was just checkpointed into the backup, so these are empty.
  for (const suffix of ["-wal", "-shm"]) fs.rmSync(`${DB_FILE}${suffix}`, { force: true });
}

/** Connection for the app's own tables (items, conversations). */
export function db(): DatabaseSyncType {
  if (!globalThis.__lostboxAppDb) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    setAsideAnonymousDatabase();
    const database = open();
    const row = database.prepare("PRAGMA user_version").get();
    const version = row ? num(row, "user_version") : 0;
    database.exec("BEGIN");
    try {
      if (version === 2) addAddressAndPin(database);
      database.exec(SCHEMA);
      database.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
      database.exec("COMMIT");
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    }
    globalThis.__lostboxAppDb = database;
  }
  return globalThis.__lostboxAppDb;
}

/** A separate connection for Better Auth, so its transactions never wrap the app's writes. */
export function authDatabase(): DatabaseSyncType {
  if (!globalThis.__lostboxAuthDb) {
    db();
    globalThis.__lostboxAuthDb = open();
  }
  return globalThis.__lostboxAuthDb;
}
