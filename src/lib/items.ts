import type Database from "better-sqlite3";
import { ConflictError, NotFoundError, ValidationError } from "./errors";

export interface Item {
  id: number;
  name: string;
  pricePaise: number;
  stock: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

interface ItemRow {
  id: number;
  name: string;
  price_paise: number;
  stock: number;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface CreateItemInput {
  name: unknown;
  pricePaise: unknown;
  stock: unknown;
}

export interface UpdateItemInput extends CreateItemInput {
  version: unknown;
}

function mapItemRow(row: ItemRow): Item {
  return {
    id: row.id,
    name: row.name,
    pricePaise: row.price_paise,
    stock: row.stock,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function validateItemFields(input: CreateItemInput): {
  name: string;
  pricePaise: number;
  stock: number;
} {
  if (typeof input.name !== "string") {
    throw new ValidationError("Item name is required.");
  }
  const name = input.name.trim();
  if (name.length === 0) {
    throw new ValidationError("Item name cannot be empty.");
  }

  if (
    typeof input.pricePaise !== "number" ||
    !Number.isSafeInteger(input.pricePaise) ||
    input.pricePaise < 0
  ) {
    throw new ValidationError(
      "Price must be a whole number zero or greater (in paise)."
    );
  }

  if (
    typeof input.stock !== "number" ||
    !Number.isSafeInteger(input.stock) ||
    input.stock < 0
  ) {
    throw new ValidationError("Stock must be a whole number zero or greater.");
  }

  return { name, pricePaise: input.pricePaise, stock: input.stock };
}

export function listItems(db: Database.Database): Item[] {
  const rows = db
    .prepare(
      `SELECT id, name, price_paise, stock, version, created_at, updated_at
       FROM items
       ORDER BY name COLLATE NOCASE ASC, id ASC`
    )
    .all() as ItemRow[];

  return rows.map(mapItemRow);
}

export function getItem(db: Database.Database, id: number): Item | null {
  const row = db
    .prepare(
      `SELECT id, name, price_paise, stock, version, created_at, updated_at
       FROM items
       WHERE id = ?`
    )
    .get(id) as ItemRow | undefined;

  return row ? mapItemRow(row) : null;
}

export function createItem(
  db: Database.Database,
  input: CreateItemInput,
  now: Date = new Date()
): Item {
  const { name, pricePaise, stock } = validateItemFields(input);
  const timestamp = now.toISOString();

  const result = db
    .prepare(
      `INSERT INTO items (name, price_paise, stock, version, created_at, updated_at)
       VALUES (?, ?, ?, 1, ?, ?)`
    )
    .run(name, pricePaise, stock, timestamp, timestamp);

  const created = getItem(db, Number(result.lastInsertRowid));
  if (!created) {
    throw new Error("Failed to read back created item.");
  }
  return created;
}

export function updateItem(
  db: Database.Database,
  id: number,
  input: UpdateItemInput,
  now: Date = new Date()
): Item {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ValidationError("Invalid item ID.");
  }

  const { name, pricePaise, stock } = validateItemFields(input);

  if (
    typeof input.version !== "number" ||
    !Number.isSafeInteger(input.version) ||
    input.version <= 0
  ) {
    throw new ValidationError("Item version is required for editing.");
  }

  const timestamp = now.toISOString();

  const result = db
    .prepare(
      `UPDATE items
       SET name = ?, price_paise = ?, stock = ?, version = version + 1, updated_at = ?
       WHERE id = ? AND version = ?`
    )
    .run(name, pricePaise, stock, timestamp, id, input.version);

  if (result.changes === 0) {
    const current = getItem(db, id);
    if (!current) {
      throw new NotFoundError("Item not found.");
    }
    throw new ConflictError(
      "This item was changed (for example, by a sale or another edit) after you opened it. Reload the latest values and try again.",
      current
    );
  }

  const updated = getItem(db, id);
  if (!updated) {
    throw new Error("Failed to read back updated item.");
  }
  return updated;
}
