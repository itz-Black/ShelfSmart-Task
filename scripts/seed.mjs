import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const dbPath =
  process.env.DATABASE_PATH?.trim() ||
  path.join(process.cwd(), "data", "shelfsmart.db");

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
db.pragma("foreign_keys = ON");
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 5000");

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

const demoItems = [
  { name: "Basmati Rice 5kg", pricePaise: 46500, stock: 12 },
  { name: "Whole Wheat Atta 5kg", pricePaise: 24500, stock: 18 },
  { name: "Toor Dal 1kg", pricePaise: 16800, stock: 9 },
  { name: "Sunflower Oil 1L", pricePaise: 14900, stock: 4 },
  { name: "Full Cream Milk 1L", pricePaise: 6600, stock: 2 },
  { name: "Brown Bread 400g", pricePaise: 4500, stock: 3 },
  { name: "Farm Eggs (6 pcs)", pricePaise: 5400, stock: 15 },
  { name: "Assam Tea 250g", pricePaise: 13500, stock: 10 },
  { name: "Sugar 1kg", pricePaise: 4800, stock: 25 },
  { name: "Iodised Salt 1kg", pricePaise: 2800, stock: 0 },
  { name: "Filter Coffee 200g", pricePaise: 19500, stock: 1 },
  { name: "Salted Butter 100g", pricePaise: 5800, stock: 6 },
];

const existingCount = db
  .prepare("SELECT COUNT(*) AS cnt FROM items")
  .get().cnt;

if (existingCount > 0) {
  console.log(
    `Database already has ${existingCount} item(s). Skipping demo seed to avoid duplicates.`
  );
  db.close();
  process.exit(0);
}

const now = new Date().toISOString();
const insertItem = db.prepare(`
  INSERT INTO items (name, price_paise, stock, version, created_at, updated_at)
  VALUES (?, ?, ?, 1, ?, ?)
`);

const seedAll = db.transaction((items) => {
  for (const item of items) {
    insertItem.run(item.name, item.pricePaise, item.stock, now, now);
  }
});

seedAll(demoItems);
console.log(`Seeded ${demoItems.length} demo items into ${dbPath}.`);
db.close();
