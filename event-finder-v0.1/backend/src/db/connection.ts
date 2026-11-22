import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { config } from '../config.js';

export type Db = Database.Database;

fs.mkdirSync(path.dirname(config.database_path), { recursive: true });

export const db: Db = new Database(config.database_path);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
