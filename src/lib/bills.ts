import type Database from "better-sqlite3";
import {
  InsufficientStockError,
  type StockShortage,
  ValidationError,
} from "./errors";

export interface Bill {
  id: number;
  totalPaise: number;
  createdAt: string;
}

export interface BillLine {
  id: number;
  billId: number;
  itemId: number;
  itemName: string;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
}

export interface CreateBillResult {
  bill: Bill;
  lines: BillLine[];
}

interface RawBillLineInput {
  itemId?: unknown;
  quantity?: unknown;
}

export interface CreateBillInput {
  lines: unknown;
}

interface ItemSnapshotRow {
  id: number;
  name: string;
  price_paise: number;
  stock: number;
}

function parseAndAggregateLines(
  rawLines: unknown
): Array<{ itemId: number; quantity: number }> {
  if (!Array.isArray(rawLines) || rawLines.length === 0) {
    throw new ValidationError("Bill must contain at least one line.");
  }

  const combined = new Map<number, number>();

  for (const entry of rawLines) {
    if (typeof entry !== "object" || entry === null) {
      throw new ValidationError("Each bill line must be an object.");
    }

    const { itemId, quantity } = entry as RawBillLineInput;

    if (
      typeof itemId !== "number" ||
      !Number.isSafeInteger(itemId) ||
      itemId <= 0
    ) {
      throw new ValidationError("Each bill line must reference a valid item.");
    }

    if (
      typeof quantity !== "number" ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0
    ) {
      throw new ValidationError(
        "Bill quantity must be a whole number greater than zero."
      );
    }

    const nextQty = (combined.get(itemId) ?? 0) + quantity;
    if (!Number.isSafeInteger(nextQty)) {
      throw new ValidationError("Quantity is out of supported range.");
    }
    combined.set(itemId, nextQty);
  }

  return Array.from(combined.entries()).map(([itemId, quantity]) => ({
    itemId,
    quantity,
  }));
}

export function createBill(
  db: Database.Database,
  input: CreateBillInput,
  now: Date = new Date()
): CreateBillResult {
  const aggregatedLines = parseAndAggregateLines(input.lines);
  const timestamp = now.toISOString();

  const selectItem = db.prepare(
    `SELECT id, name, price_paise, stock
     FROM items
     WHERE id = ?`
  );

  const deductStock = db.prepare(
    `UPDATE items
     SET stock = stock - ?, version = version + 1, updated_at = ?
     WHERE id = ? AND stock >= ?`
  );

  const insertBill = db.prepare(
    `INSERT INTO bills (total_paise, created_at)
     VALUES (?, ?)`
  );

  const insertBillLine = db.prepare(
    `INSERT INTO bill_lines (bill_id, item_id, item_name, unit_price_paise, quantity, line_total_paise)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  const runTransaction = db.transaction((): CreateBillResult => {
    const snapshots = new Map<number, ItemSnapshotRow>();
    const shortages: StockShortage[] = [];

    for (const line of aggregatedLines) {
      const item = selectItem.get(line.itemId) as ItemSnapshotRow | undefined;
      if (!item) {
        throw new ValidationError(`Item #${line.itemId} does not exist.`);
      }
      snapshots.set(item.id, item);
    }

    for (const line of aggregatedLines) {
      const item = snapshots.get(line.itemId)!;
      const updateResult = deductStock.run(
        line.quantity,
        timestamp,
        line.itemId,
        line.quantity
      );

      if (updateResult.changes !== 1) {
        const latest = selectItem.get(line.itemId) as
          | ItemSnapshotRow
          | undefined;
        shortages.push({
          itemId: line.itemId,
          itemName: item.name,
          requested: line.quantity,
          available: latest ? latest.stock : 0,
        });
      }
    }

    // Throwing inside better-sqlite3's transaction rolls back every previous UPDATE.
    if (shortages.length > 0) {
      throw new InsufficientStockError(shortages);
    }

    let totalPaise = 0;
    const preparedLines = aggregatedLines.map((line) => {
      const item = snapshots.get(line.itemId)!;
      const lineTotalPaise = item.price_paise * line.quantity;
      if (!Number.isSafeInteger(lineTotalPaise)) {
        throw new ValidationError("Bill line total is out of supported range.");
      }
      totalPaise += lineTotalPaise;
      if (!Number.isSafeInteger(totalPaise)) {
        throw new ValidationError("Bill total is out of supported range.");
      }
      return {
        itemId: item.id,
        itemName: item.name,
        unitPricePaise: item.price_paise,
        quantity: line.quantity,
        lineTotalPaise,
      };
    });

    const billResult = insertBill.run(totalPaise, timestamp);
    const billId = Number(billResult.lastInsertRowid);

    const savedLines: BillLine[] = preparedLines.map((line) => {
      const lineResult = insertBillLine.run(
        billId,
        line.itemId,
        line.itemName,
        line.unitPricePaise,
        line.quantity,
        line.lineTotalPaise
      );
      return {
        id: Number(lineResult.lastInsertRowid),
        billId,
        itemId: line.itemId,
        itemName: line.itemName,
        unitPricePaise: line.unitPricePaise,
        quantity: line.quantity,
        lineTotalPaise: line.lineTotalPaise,
      };
    });

    return {
      bill: {
        id: billId,
        totalPaise,
        createdAt: timestamp,
      },
      lines: savedLines,
    };
  });

  return runTransaction();
}
