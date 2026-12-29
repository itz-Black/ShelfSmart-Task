import type Database from "better-sqlite3";
import { getShopTimeZone } from "./config";
import type { Item } from "./items";
import { localDayBoundsUtc } from "./time";

interface SummaryTotalsRow {
  total_paise: number;
  bill_count: number;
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

export interface TodaySummary {
  date: string;
  timeZone: string;
  totalPaise: number;
  billCount: number;
  lowestStockItems: Item[];
}

export function getTodaySummary(
  db: Database.Database,
  options?: { now?: Date; timeZone?: string }
): TodaySummary {
  const now = options?.now ?? new Date();
  const timeZone = options?.timeZone ?? getShopTimeZone();
  const bounds = localDayBoundsUtc(now, timeZone);

  const totals = db
    .prepare(
      `SELECT COALESCE(SUM(total_paise), 0) AS total_paise, COUNT(*) AS bill_count
       FROM bills
       WHERE created_at >= ? AND created_at < ?`
    )
    .get(bounds.startUtc, bounds.endUtc) as SummaryTotalsRow;

  const lowestRows = db
    .prepare(
      `SELECT id, name, price_paise, stock, version, created_at, updated_at
       FROM items
       ORDER BY stock ASC, name COLLATE NOCASE ASC, id ASC
       LIMIT 5`
    )
    .all() as ItemRow[];

  const lowestStockItems: Item[] = lowestRows.map((row) => ({
    id: row.id,
    name: row.name,
    pricePaise: row.price_paise,
    stock: row.stock,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  return {
    date: bounds.date,
    timeZone: bounds.timeZone,
    totalPaise: totals.total_paise,
    billCount: totals.bill_count,
    lowestStockItems,
  };
}
