/**
 * Currency helpers for INR stored as integer paise (100 paise = ₹1.00).
 * Using integer arithmetic avoids floating-point rounding bugs like 0.1 + 0.2.
 */

const PRICE_PATTERN = /^\d+(?:\.\d{1,2})?$/;

export function formatPaise(paise: number): string {
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(paise));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const formattedRupees = rupees.toLocaleString("en-IN");
  return `${sign}₹${formattedRupees}.${String(rem).padStart(2, "0")}`;
}

export function paiseToInputString(paise: number): string {
  const abs = Math.abs(Math.trunc(paise));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${rupees}.${String(rem).padStart(2, "0")}`;
}

export function parsePriceToPaise(raw: string): number {
  const trimmed = raw.trim();
  if (!PRICE_PATTERN.test(trimmed)) {
    throw new Error("Enter a non-negative price with up to 2 decimal places.");
  }

  const [wholePart = "0", fracPart = ""] = trimmed.split(".");
  const rupees = Number(wholePart);
  const paise = Number(fracPart.padEnd(2, "0"));
  const total = rupees * 100 + paise;

  if (!Number.isSafeInteger(total) || total < 0) {
    throw new Error("Price is out of supported range.");
  }

  return total;
}
