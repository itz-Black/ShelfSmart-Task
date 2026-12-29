import path from "node:path";

export const DEFAULT_SHOP_TIMEZONE = "Asia/Kolkata";

export function getShopTimeZone(): string {
  const configured = process.env.SHOP_TIMEZONE?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_SHOP_TIMEZONE;
}

export function getDatabasePath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (configured && configured.length > 0) {
    return configured;
  }
  return path.join(process.cwd(), "data", "shelfsmart.db");
}
