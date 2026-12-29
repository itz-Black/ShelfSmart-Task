/**
 * Helpers for computing the shop's local calendar day boundaries in UTC
 * using only the built-in Intl API (no external date library required).
 */

interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function getDatePartsInTimeZone(date: Date, timeZone: string): DateParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(date);
  const lookup = (type: Intl.DateTimeFormatPartTypes): number => {
    const part = parts.find((p) => p.type === type);
    return part ? Number(part.value) : 0;
  };

  return {
    year: lookup("year"),
    month: lookup("month"),
    day: lookup("day"),
    hour: lookup("hour"),
    minute: lookup("minute"),
    second: lookup("second"),
  };
}

function getTimeZoneOffsetMs(utcMs: number, timeZone: string): number {
  const p = getDatePartsInTimeZone(new Date(utcMs), timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, 0);
  return asUtc - utcMs;
}

function localMidnightUtcMs(
  year: number,
  month: number,
  day: number,
  timeZone: string
): number {
  // Date.UTC handles month/year rollovers such as day = 32 cleanly.
  const guess = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  const firstOffset = getTimeZoneOffsetMs(guess, timeZone);
  const candidate = guess - firstOffset;
  // Re-evaluate offset once at the candidate to stay accurate across DST transitions.
  const secondOffset = getTimeZoneOffsetMs(candidate, timeZone);
  return guess - secondOffset;
}

export interface LocalDayBounds {
  date: string;
  timeZone: string;
  startUtc: string;
  endUtc: string;
}

export function localDayBoundsUtc(now: Date, timeZone: string): LocalDayBounds {
  const local = getDatePartsInTimeZone(now, timeZone);
  const date = [
    String(local.year).padStart(4, "0"),
    String(local.month).padStart(2, "0"),
    String(local.day).padStart(2, "0"),
  ].join("-");

  const startMs = localMidnightUtcMs(local.year, local.month, local.day, timeZone);
  const endMs = localMidnightUtcMs(local.year, local.month, local.day + 1, timeZone);

  return {
    date,
    timeZone,
    startUtc: new Date(startMs).toISOString(),
    endUtc: new Date(endMs).toISOString(),
  };
}
