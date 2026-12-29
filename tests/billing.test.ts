import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createBill } from "@/lib/bills";
import { openDatabase } from "@/lib/db";
import {
  ConflictError,
  InsufficientStockError,
  ValidationError,
} from "@/lib/errors";
import { createItem, getItem, updateItem } from "@/lib/items";
import { parsePriceToPaise } from "@/lib/money";
import { getTodaySummary } from "@/lib/summary";

describe("ShelfSmart database & billing logic", () => {
  let tempDir: string;
  let db: Database.Database;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "shelfsmart-test-"));
    db = openDatabase(path.join(tempDir, "test.db"));
  });

  afterEach(() => {
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("reduces stock and records server-computed total on a valid bill", () => {
    const milk = createItem(db, { name: "Milk 1L", pricePaise: 6250, stock: 10 });
    const bread = createItem(db, { name: "Bread", pricePaise: 4000, stock: 5 });

    // Even if a caller slips in fake price/total fields, createBill ignores them.
    const result = createBill(db, {
      lines: [
        { itemId: milk.id, quantity: 2, pricePaise: 1 },
        { itemId: bread.id, quantity: 3, totalPaise: 1 },
      ],
    });

    expect(result.bill.totalPaise).toBe(2 * 6250 + 3 * 4000);
    expect(result.lines).toHaveLength(2);
    expect(result.lines[0]?.unitPricePaise).toBe(6250);
    expect(result.lines[0]?.lineTotalPaise).toBe(12500);

    expect(getItem(db, milk.id)?.stock).toBe(8);
    expect(getItem(db, milk.id)?.version).toBe(2);
    expect(getItem(db, bread.id)?.stock).toBe(2);
    expect(getItem(db, bread.id)?.version).toBe(2);
  });

  it("keeps past bill prices unchanged when an item price is later edited", () => {
    const tea = createItem(db, { name: "Tea Pack", pricePaise: 15000, stock: 10 });
    const now = new Date("2026-12-29T06:00:00.000Z");

    const { bill, lines } = createBill(
      db,
      { lines: [{ itemId: tea.id, quantity: 2 }] },
      now
    );
    expect(bill.totalPaise).toBe(30000);
    expect(lines[0]?.unitPricePaise).toBe(15000);

    const afterSale = getItem(db, tea.id)!;
    updateItem(db, tea.id, {
      name: "Tea Pack",
      pricePaise: 20000,
      stock: afterSale.stock,
      version: afterSale.version,
    });

    const storedLine = db
      .prepare("SELECT unit_price_paise, line_total_paise FROM bill_lines WHERE bill_id = ?")
      .get(bill.id) as { unit_price_paise: number; line_total_paise: number };

    expect(storedLine.unit_price_paise).toBe(15000);
    expect(storedLine.line_total_paise).toBe(30000);
    expect(getTodaySummary(db, { now, timeZone: "Asia/Kolkata" }).totalPaise).toBe(
      30000
    );
  });

  it("rejects a bill with one valid line and one short line without changing anything", () => {
    const soap = createItem(db, { name: "Soap", pricePaise: 3500, stock: 10 });
    const oil = createItem(db, { name: "Cooking Oil", pricePaise: 18000, stock: 2 });

    let caught: unknown;
    try {
      createBill(db, {
        lines: [
          { itemId: soap.id, quantity: 3 },
          { itemId: oil.id, quantity: 4 },
        ],
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(InsufficientStockError);
    const stockErr = caught as InsufficientStockError;
    expect(stockErr.shortages).toEqual([
      {
        itemId: oil.id,
        itemName: "Cooking Oil",
        requested: 4,
        available: 2,
      },
    ]);

    // Valid line must also be rolled back.
    expect(getItem(db, soap.id)?.stock).toBe(10);
    expect(getItem(db, soap.id)?.version).toBe(1);
    expect(getItem(db, oil.id)?.stock).toBe(2);
    expect(getItem(db, oil.id)?.version).toBe(1);

    const billCount = (
      db.prepare("SELECT COUNT(*) AS cnt FROM bills").get() as { cnt: number }
    ).cnt;
    const lineCount = (
      db.prepare("SELECT COUNT(*) AS cnt FROM bill_lines").get() as { cnt: number }
    ).cnt;

    expect(billCount).toBe(0);
    expect(lineCount).toBe(0);
  });

  it("rejects duplicate lines for the same item whose combined quantity exceeds stock", () => {
    const sugar = createItem(db, { name: "Sugar 1kg", pricePaise: 4800, stock: 5 });

    let caught: unknown;
    try {
      createBill(db, {
        lines: [
          { itemId: sugar.id, quantity: 3 },
          { itemId: sugar.id, quantity: 3 },
        ],
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(InsufficientStockError);
    const stockErr = caught as InsufficientStockError;
    expect(stockErr.shortages).toEqual([
      {
        itemId: sugar.id,
        itemName: "Sugar 1kg",
        requested: 6,
        available: 5,
      },
    ]);

    expect(getItem(db, sugar.id)?.stock).toBe(5);
    expect(
      (db.prepare("SELECT COUNT(*) AS cnt FROM bills").get() as { cnt: number }).cnt
    ).toBe(0);
  });

  it("merges duplicate lines when combined quantity is available", () => {
    const pen = createItem(db, { name: "Blue Pen", pricePaise: 1000, stock: 10 });

    const result = createBill(db, {
      lines: [
        { itemId: pen.id, quantity: 2 },
        { itemId: pen.id, quantity: 3 },
      ],
    });

    expect(result.bill.totalPaise).toBe(5000);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]?.quantity).toBe(5);
    expect(getItem(db, pen.id)?.stock).toBe(5);
  });

  it("rejects stale item edits after a sale has occurred", () => {
    const rice = createItem(db, { name: "Rice 5kg", pricePaise: 32000, stock: 10 });

    // Form opened when stock was 10 and version was 1.
    const openedVersion = rice.version;

    // Meanwhile, a sale reduces stock to 7 and bumps version to 2.
    createBill(db, { lines: [{ itemId: rice.id, quantity: 3 }] });

    expect(() =>
      updateItem(db, rice.id, {
        name: "Rice 5kg Premium",
        pricePaise: 35000,
        stock: 10,
        version: openedVersion,
      })
    ).toThrow(ConflictError);

    // Sale is preserved, not overwritten.
    expect(getItem(db, rice.id)?.stock).toBe(7);
    expect(getItem(db, rice.id)?.name).toBe("Rice 5kg");
    expect(getItem(db, rice.id)?.version).toBe(2);
  });

  it("validates item and bill inputs on the server", () => {
    expect(() =>
      createItem(db, { name: "   ", pricePaise: 100, stock: 5 })
    ).toThrow(ValidationError);
    expect(() =>
      createItem(db, { name: "Bad Price", pricePaise: -1, stock: 5 })
    ).toThrow(ValidationError);
    expect(() =>
      createItem(db, { name: "Bad Stock", pricePaise: 100, stock: 1.5 })
    ).toThrow(ValidationError);

    const item = createItem(db, { name: "Salt", pricePaise: 2000, stock: 5 });

    expect(() => createBill(db, { lines: [] })).toThrow(ValidationError);
    expect(() =>
      createBill(db, { lines: [{ itemId: item.id, quantity: 0 }] })
    ).toThrow(ValidationError);
    expect(() =>
      createBill(db, { lines: [{ itemId: item.id, quantity: 1.5 }] })
    ).toThrow(ValidationError);
    expect(() =>
      createBill(db, { lines: [{ itemId: 9999, quantity: 1 }] })
    ).toThrow(ValidationError);
  });

  it("handles the shop local day boundary (Asia/Kolkata, UTC+05:30) and lowest-stock sorting", () => {
    const a = createItem(db, { name: "Zebra", pricePaise: 1000, stock: 2 });
    const b = createItem(db, { name: "Apple", pricePaise: 1000, stock: 2 });
    createItem(db, { name: "Butter", pricePaise: 1000, stock: 1 });
    createItem(db, { name: "Flour", pricePaise: 1000, stock: 4 });
    createItem(db, { name: "Ghee", pricePaise: 1000, stock: 5 });
    createItem(db, { name: "Honey", pricePaise: 1000, stock: 10 });
    createItem(db, { name: "Jam", pricePaise: 1000, stock: 0 });

    // For Asia/Kolkata (UTC+05:30), local day 2026-12-29 is:
    //   start: 2026-12-28T18:30:00.000Z
    //   end:   2026-12-29T18:30:00.000Z
    // Insert bills right at the UTC boundaries directly to avoid mutating stock.
    const insertBill = db.prepare(
      "INSERT INTO bills (total_paise, created_at) VALUES (?, ?)"
    );
    insertBill.run(10000, "2026-12-28T18:29:59.999Z"); // Yesterday 23:59:59 IST -> excluded
    insertBill.run(2500, "2026-12-28T18:30:00.000Z"); // Today 00:00:00 IST -> included
    insertBill.run(3500, "2026-12-29T18:29:59.999Z"); // Today 23:59:59 IST -> included
    insertBill.run(99000, "2026-12-29T18:30:00.000Z"); // Tomorrow 00:00:00 IST -> excluded

    // Still early morning UTC (01:00Z = 06:30 IST on 2026-12-29)
    const summary = getTodaySummary(db, {
      now: new Date("2026-12-29T01:00:00.000Z"),
      timeZone: "Asia/Kolkata",
    });

    expect(summary.date).toBe("2026-12-29");
    expect(summary.timeZone).toBe("Asia/Kolkata");
    expect(summary.totalPaise).toBe(6000);
    expect(summary.billCount).toBe(2);

    // 5 lowest-stock items sorted by stock ASC, then name ASC.
    expect(summary.lowestStockItems.map((i) => `${i.name}:${i.stock}`)).toEqual([
      "Jam:0",
      "Butter:1",
      `${b.name}:2`,
      `${a.name}:2`,
      "Flour:4",
    ]);
  });

  it("parses decimal price strings to integer paise without float drift", () => {
    expect(parsePriceToPaise("0")).toBe(0);
    expect(parsePriceToPaise("19.99")).toBe(1999);
    expect(parsePriceToPaise("12.5")).toBe(1250);
    expect(parsePriceToPaise("100")).toBe(10000);
    expect(() => parsePriceToPaise("-5")).toThrow();
    expect(() => parsePriceToPaise("1.234")).toThrow();
    expect(() => parsePriceToPaise("abc")).toThrow();
  });
});
