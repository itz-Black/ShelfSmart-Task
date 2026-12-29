export interface StockShortage {
  itemId: number;
  itemName: string;
  requested: number;
  available: number;
}

export class AppError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400);
    this.name = "ValidationError";
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends AppError {
  public readonly current?: unknown;

  constructor(message: string, current?: unknown) {
    super(message, 409);
    this.name = "ConflictError";
    this.current = current;
  }
}

export class InsufficientStockError extends AppError {
  public readonly shortages: StockShortage[];

  constructor(shortages: StockShortage[]) {
    const details = shortages
      .map(
        (s) =>
          `${s.itemName}: need ${s.requested}, only ${s.available} available`
      )
      .join("; ");
    super(`Not enough stock (${details}).`, 409);
    this.name = "InsufficientStockError";
    this.shortages = shortages;
  }
}
