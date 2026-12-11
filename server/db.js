import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';

export const SEED_USERS = [
  { id: 'u-talha', name: 'Talha Nisar', email: 'talha@ajaia.demo' },
  { id: 'u-reviewer', name: 'Reviewer', email: 'reviewer@ajaia.demo' },
  { id: 'u-teammate', name: 'Teammate', email: 'teammate@ajaia.demo' },
];

export function createDb(path = process.env.DB_PATH || 'data.db') {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT,email TEXT UNIQUE);
    CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY,title TEXT NOT NULL,content TEXT NOT NULL DEFAULT '',owner_id TEXT NOT NULL,created_at TEXT,updated_at TEXT);
    CREATE TABLE IF NOT EXISTS shares(doc_id TEXT,user_id TEXT,role TEXT CHECK(role IN ('view','edit')),PRIMARY KEY(doc_id,user_id));`);
  const ins = db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?)');
  SEED_USERS.forEach(u => ins.run(u.id, u.name, u.email));
  return db;
}
export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
