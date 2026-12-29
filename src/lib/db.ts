import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { getDatabasePath } from "./config";

export function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL CHECK (length(trim(name)) > 0),
      price_paise INTEGER NOT NULL CHECK (price_paise >= 0),
      stock INTEGER NOT NULL CHECK (stock >= 0),
      version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      total_paise INTEGER NOT NULL CHECK (total_paise >= 0),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bill_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bill_id INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
      item_id INTEGER NOT NULL REFERENCES items(id),
      item_name TEXT NOT NULL,
      unit_price_paise INTEGER NOT NULL CHECK (unit_price_paise >= 0),
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      line_total_paise INTEGER NOT NULL CHECK (line_total_paise >= 0)
    );

    CREATE INDEX IF NOT EXISTS idx_bills_created_at ON bills(created_at);
    CREATE INDEX IF NOT EXISTS idx_items_stock_name ON items(stock, name);
  `);
}

export function openDatabase(dbPath: string): Database.Database {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma("foreign_keys = ON");
  if (dbPath !== ":memory:") {
    db.pragma("journal_mode = WAL");
    db.pragma("busy_timeout = 5000");
  }
  initSchema(db);
  return db;
}

const globalForDb = globalThis as typeof globalThis & {
  __shelfsmartDb?: Database.Database;
  __shelfsmartDbPath?: string;
};

export function getDb(): Database.Database {
  const dbPath = getDatabasePath();

  if (globalForDb.__shelfsmartDb && globalForDb.__shelfsmartDbPath === dbPath) {
    return globalForDb.__shelfsmartDb;
  }

  if (globalForDb.__shelfsmartDb) {
    globalForDb.__shelfsmartDb.close();
  }

  const db = openDatabase(dbPath);
  globalForDb.__shelfsmartDb = db;
  globalForDb.__shelfsmartDbPath = dbPath;
  return db;
}
