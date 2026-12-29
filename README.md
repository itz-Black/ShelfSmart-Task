# ShelfSmart

A tiny billing and stock-tracking app for a single retail shop, built with Next.js (App Router), strict TypeScript, Node.js API route handlers, SQLite (`better-sqlite3`), and Vitest.

## Requirements

- **Node.js:** `>= 22` (developed and tested on Node `v24.9.0` and npm `11.6.0`).
  - `better-sqlite3@^13.2.0` requires Node 22+ and installs cleanly without local C++ build tools on Node 24.

## Quick Start (3 Commands)

From a fresh clone:

```bash
git clone https://github.com/itz-Black/ShelfSmart-Task.git
cd ShelfSmart-Task
npm install
npm run dev
```

Open `http://localhost:3000`. The SQLite database (`data/shelfsmart.db`) and its tables/indexes are created automatically on first request.

*(Optional)* Load 12 sample grocery items (including stock `0`–`4` so the lowest-stock list is populated immediately):

```bash
node scripts/seed.mjs
```

The seed script is safe to re-run — it skips seeding if the `items` table already has rows.

## Running Tests & Checks

```bash
npm test          # Vitest integration tests against real temporary SQLite files
npm run typecheck # TypeScript strict-mode check (tsc --noEmit)
npm run build     # Production Next.js build
```

## Configuration (Environment Variables)

| Variable | Default | Purpose |
|---|---|---|
| `SHOP_TIMEZONE` | `Asia/Kolkata` | IANA time zone used to define "today" for Today's Summary |
| `DATABASE_PATH` | `data/shelfsmart.db` | Path to the SQLite database file (created automatically) |

## What It Does

- **Today's Summary (`/`):** Total sales for the shop's local day (computed from stored bill line prices), bill count, and the 5 lowest-stock items sorted by `stock ASC, name ASC`.
- **Items (`/items`):** Add, list, and edit items (name, price in ₹ converted to integer paise, stock). Each item has a `version` column; edits made from a stale form are rejected with `409 Conflict` instead of silently overwriting a sale.
- **New Bill (`/bills/new`):** Create a bill with one or more lines. Saving runs in a single SQLite transaction using conditional stock updates (`WHERE id = ? AND stock >= ?`). Duplicate lines for the same item are checked against their combined quantity. If any item is short, the entire transaction rolls back and the UI keeps what the user typed while listing the shortages.

## Known Limits

- **No login or authentication** — intended for a single local shop counter only.
- **Single shop only** — no multi-store support.
- **No bill history, editing, voiding, invoices, or charts** — kept intentionally minimal to match the brief.
- **Duplicate item names are allowed** — items are identified by numeric `id`.
- **Local SQLite file** — suitable for one small server process, not horizontal multi-instance deployment.
- **Audit warning:** During `npm install`, npm reported `5 vulnerabilities (2 moderate, 1 high, 2 critical)`. No `npm audit fix --force` was run.
