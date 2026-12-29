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

