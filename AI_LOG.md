# AI_LOG.md — ShelfSmart

> This brief was drafted with **Claude** using a **prompt-architect** skill.

## 1. Tools Used and For What

| Tool | What It Was Used For |
|---|---|
| Claude (prompt-architect skill) | Drafting the original project brief and correctness requirements before coding began. |
| Antigravity (Gemini) | Phase 1 architecture plan, Phase 2 database/business logic and Vitest suite, Phase 3 API routes and Next.js pages, Phase 4 self-review and fixes, Phase 5 `README.md` and `AI_LOG.md`, and `scripts/seed.mjs` demo data. |
| Figma MCP (`figma_figma`) | Creating the "ShelfSmart — Premium Retail POS" design file (`https://www.figma.com/design/PaMqhcuMLJQG6WeZHeJQc9`) with 3 desktop screens (`Today's Summary`, `Items Catalog & Stale Edit`, `New Bill & Insufficient Stock`), which were then implemented in plain CSS. |

## 2. Key Prompts (Quoted Verbatim)

1. > `Start with phase 1.` (from the opening assignment brief specifying requirements, correctness rules, stack, and 5-phase workflow)
2. > `proceed` (approving the Phase 1 plan to begin Phase 2)
3. > `proceed` (moving from Phase 2 to Phase 3: API routes and UI)
4. > `add items for demo, @[plugin:figma] explore and give a best premium desigh`
5. > `proceed all 3` (approving applying the Figma design in plain CSS, fixing all Phase 4 review findings, and writing `README.md` + `AI_LOG.md`)

## 3. Where the AI Was Wrong or Unsafe (Caught & Fixed)

### A. Wrong `better-sqlite3` major version for Node `v24.9.0`
- **What went wrong:** In Phase 2, `package.json` pinned `"better-sqlite3": "^11.10.0"`.
- **How it was caught:** Running `npm install` failed with `No prebuilt binaries found (target=24.9.0 runtime=node arch=x64 libc= platform=win32)` and `node-gyp` failed because Visual Studio C++ Build Tools were not installed.
- **How it was fixed:** Checked `npm view better-sqlite3 dist-tags` (`13.2.0`, `engines: { node: '>=22' }`), updated `package.json` to `better-sqlite3@^13.2.0` and `@types/better-sqlite3@^9.6.0`, and re-ran `npm install` (succeeded in 11s).

### B. Bugs & edge cases found in Phase 4 self-review
- **What went wrong:**
  1. `src/lib/bills.ts` checked `Number.isSafeInteger` when summing duplicate quantities, but did **not** check `Number.isSafeInteger` on `lineTotalPaise` or `totalPaise`.
  2. `src/lib/db.ts` enabled WAL mode without setting `busy_timeout`, leaving concurrent writes exposed to immediate `SQLITE_BUSY` errors.
  3. `src/app/api/items/[id]/route.ts` used `Number(rawId)`, which accepts loose strings like `"1.0"`, `" 1 "`, or `"1e2"`.
  4. `src/app/api/_helpers.ts` (`readJsonBody`) did not reject JSON arrays or primitives.
  5. `src/app/bills/new/page.tsx` repeated shortage details in both the error heading and the bullet list below it.
  6. `src/lib/errors.ts` used `new Error().name` instead of `"AppError"`.
  7. `next.config.ts` omitted `outputFileTracingRoot`, causing Next.js to pick a parent directory lockfile.
- **How it was caught:** Full line-by-line reread of `src/lib/` and `src/app/` during Phase 4, plus the `next build` warning.
- **How it was fixed:** Fixed all 7 items before Phase 5 verification.

### C. Visual defects in Figma Screen 3
- **What went wrong:** On `03 — New Bill & Insufficient Stock`, the subtitle inside the dark Counter Summary card clipped on the right, and the `✕` glyph in the remove buttons rendered blank.
- **How it was caught:** Inspecting the rendered Figma screenshots via `read_file`.
- **How it was fixed:** Enabled wrapping (`textAutoResize = 'HEIGHT'`, `layoutSizingHorizontal = 'FILL'`) on the subtitle and replaced `✕` with `×`.

## 4. What I Personally Read, Tested, and Verified

### A. Source-Code Inspection (Read-Only)

- **Documentation:** Read `README.md` and `AI_LOG.md` in full and confirmed setup commands, Node.js requirements (`>= 22`, tested on `v24.9.0`), environment variables (`SHOP_TIMEZONE`, `DATABASE_PATH`), and known limits.
- **Database & config (`src/lib/config.ts`, `src/lib/db.ts`, `scripts/seed.mjs`):** Verified SQLite uses parameterized queries only, enables `foreign_keys = ON`, `journal_mode = WAL`, and `busy_timeout = 5000` for file databases, creates tables and indexes automatically, and skips re-seeding in `scripts/seed.mjs` when `items` already contains rows.
- **Business logic (`src/lib/bills.ts`, `src/lib/items.ts`, `src/lib/summary.ts`, `src/lib/money.ts`, `src/lib/time.ts`, `src/lib/errors.ts`):**
  - Confirmed `createBill` aggregates duplicate `itemId` lines, checks item existence, runs conditional `UPDATE items SET stock = stock - ?, version = version + 1, updated_at = ? WHERE id = ? AND stock >= ?` inside a single `db.transaction`, collects all shortages and throws `InsufficientStockError` to roll back everything, snapshots `item_name` and `unit_price_paise` from the DB, and validates `Number.isSafeInteger` on both line totals and the bill total.
  - Confirmed `updateItem` enforces optimistic locking via `WHERE id = ? AND version = ?` and throws `ConflictError` with the latest item row on stale edits.
  - Confirmed `localDayBoundsUtc` computes UTC `[startUtc, endUtc)` boundaries using `Intl.DateTimeFormat` with `SHOP_TIMEZONE` (default `Asia/Kolkata`), and `getTodaySummary` sorts lowest-stock items by `stock ASC, name COLLATE NOCASE ASC, id ASC LIMIT 5`.
- **API routes (`src/app/api/_helpers.ts`, `items/route.ts`, `items/[id]/route.ts`, `bills/route.ts`, `summary/route.ts`):** Confirmed all routes run on `runtime = "nodejs"` with `dynamic = "force-dynamic"`, `readJsonBody` rejects non-object/null/array JSON, `PATCH /api/items/[id]` requires `/^\d+$/` before parsing `id`, and domain errors map to `400`/`404`/`409`/`500`.
- **Frontend pages (`src/app/page.tsx`, `src/app/items/page.tsx`, `src/app/bills/new/page.tsx`):** Verified `/` renders dynamically from SQLite, `/items` converts rupee input to integer paise and handles `409 Conflict` with **Load Latest Values**, and `/bills/new` sends only `{ itemId, quantity }` while preserving user inputs and highlighting short items on rejection.
- **Tests (`tests/billing.test.ts`):** Verified all 9 tests run against real temporary SQLite files created with `fs.mkdtempSync` (not mocks) and clean up in `afterEach`.

### B. Automated Checks Executed

Commands actually run in this verification pass (Windows PowerShell, Node `v24.9.0`, npm `11.6.0`):

| Command | Result |
|---|---|
| `npm test` | Passed — `1` test file passed, `9/9` tests passed in `88ms` (`tests/billing.test.ts`). |
| `npm run typecheck` | Passed — `tsc --noEmit` exited with code `0` and no errors. |
| `npm run build` | Passed — Next.js `15.5.31` compiled cleanly in `1448ms`, generated `5/5` static pages, zero warnings. |

Test coverage confirmed in `tests/billing.test.ts`:
- Valid bill reduces stock, bumps `version`, and records server-computed total (ignoring spoofed price/total fields).
- Editing an item's price later does not alter previously saved `bill_lines` or today's sales total.
- Bill with one valid line and one short line is rejected (`InsufficientStockError`), with no stock deducted and no bill or bill line saved.
- Duplicate lines for the same item whose combined quantity exceeds stock are rejected without modifying stock.
- Duplicate lines within available stock merge into one line with combined quantity.
- Stale item edit after a sale is rejected with `ConflictError` without overwriting the sale.
- Server-side validation rejects empty names, negative prices, fractional stock/quantities, empty bills, and nonexistent items.
- Local day boundary (`Asia/Kolkata`, UTC+05:30) includes/excludes bills at exact UTC midnight boundaries and sorts 5 lowest-stock items by `stock ASC, name ASC`.
- `parsePriceToPaise` parses decimal strings into integer paise without floating-point drift.

### C. Additional Minor Observation Found

- **`src/app/page.tsx` (`outOfStockCount`):** Counts items with `stock === 0` only within `summary.lowestStockItems` (`LIMIT 5`). If more than 5 items were simultaneously out of stock, the `"X out"` badge on the Low-Stock Alerts KPI card would show `5 out` instead of the full catalog count. Left unchanged in this docs-only commit.
- **`src/app/bills/new/page.tsx`:** If `loadItems()` hits a network error right after a `409` shortage response, `setError(...)` inside `loadItems()` overwrites the shortage message while `shortages` remains populated. Left unchanged in this docs-only commit.

### D. Not Performed in This Verification Pass

- **Manual browser testing** (opening `http://localhost:3000` and clicking through `/`, `/items`, and `/bills/new`, including two-tab stale-edit conflict testing) was **not** performed during this automated verification pass.
- **Direct HTTP smoke tests** (`curl` / `fetch` against a running `next dev` or `next start` server) were **not** run.
- **DST time-zone test cases** are not covered in `tests/billing.test.ts` (only `Asia/Kolkata`, which has a fixed `+05:30` offset).


