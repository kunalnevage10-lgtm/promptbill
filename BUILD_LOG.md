## Day 1
2026-12-18
**Hours worked:** 3
**Shipped today:**
- Set up local Node.js environment, initialized Next.js 16 + TypeScript + Tailwind CSS project (`promptbill`), and pushed initial commit (`c3e518d`) to GitHub.
- Built `src/lib/models.ts` with 18 LLM models across 6 providers (OpenAI, Anthropic, Google, Mistral, DeepSeek, Groq) including flagship, mid, and small tiers plus cache and batch pricing metadata.
- Built deterministic cost engine (`src/lib/costEngine.ts`) using a strict waterfall order (downgrade -> routing -> caching -> batch -> 20% Meterline committed capacity discount) to prevent double-counting.
- Added Zod intake validation schema (`src/lib/schema.ts`), 9 unit tests in `src/lib/costEngine.test.ts` (all passing locally), `typecheck`/`test` scripts in `package.json`, and GitHub Actions workflow (`.github/workflows/ci.yml`).
- Assumption logged: Starting on 2026-12-18 with a 2026-12-21 deadline gives 4 calendar days instead of 6. Keeping all commits and logs strictly honest to actual build dates.
**Learned:**
- Next.js 16 ships with ESLint 10 and `@types/node@20`, which triggered peer dependency conflicts with `vitest@5`. Installing `vitest` and `vite` explicitly with `--legacy-peer-deps` resolved the issue both locally and for CI.
- Running `next typegen && tsc --noEmit` catches route type issues on fresh CI runners where `.next/types` does not exist yet.
- Applying caching on top of the post-downgrade, non-routed traffic share avoids wildly inflating savings on expensive baseline models.
**Stuck on:**
- Hit a PowerShell execution policy block when running `npx` and a missing `vite` module error after installing `vitest` with `--legacy-peer-deps`—both fixed after updating `CurrentUser` execution policy and adding `vite` as a devDependency.
- Brief JSON syntax mistake in `package.json` while adding scripts (placed them outside the `"scripts"` object); fixed and verified locally.
**Tomorrow:**
- Verify every official pricing URL and benchmark source for `PRICING_SOURCES.md` and `MODEL_TIERS.md`.
- Build the workload input UI with `localStorage` persistence and the plain-English LLM intake API route (with schema validation, manual fallback, and daily spend cap).
- Reach out to 3 developers/founders who pay for LLM APIs to schedule short 10-minute interviews for `CUSTOMER_CONVERSATIONS.md`.

## Day 2 — 2026-12-19 (Intake API, Fallback Parser & Workload UI)

### Built
- Added `src/lib/intakeFallback.ts` — deterministic local plain-English parser with `inferredFields` tracking and Zod validation (`validateIntakePayload`).
- Added `src/app/api/intake/route.ts` (`POST /api/intake`) — supports Gemini (`x-goog-api-key`) and OpenAI (`Authorization: Bearer`) when keys exist in `.env.local`, includes an in-memory daily usage cap (`50` calls / `$0.50` default), and falls back safely to the local parser when no key is set or upstream output fails validation.
- Added `src/components/PromptBillApp.tsx` and updated `src/app/page.tsx` — plain-English intake box with presets, editable workload cards, `Inferred` amber badges that clear on edit, `localStorage` persistence, live 4-card KPI summary, and waterfall totals strip connected to `costEngine.ts`.

### Bugs Caught & Fixed During Browser Testing
- Removed `export const dynamic = "force-dynamic"` and `export const runtime = "nodejs"` from `src/app/api/intake/route.ts` because Next.js `cacheComponents` rejects both route segment config exports.
- Fixed `buildLabel()` regex in `src/lib/intakeFallback.ts` that was stripping leading digits from labels (e.g., `80k` → `k`).
- Updated `detectRequestsPerMonth()` regex in `src/lib/intakeFallback.ts` to handle words between volume and unit (e.g., `80k internal docs RAG QA requests/month` and `60k meeting notes summaries/month`).

### Verification & Notes
- Verified locally on `http://localhost:3000`: fallback mode parsed both preset lines (`80,000` and `60,000` req/mo; `$1,040` current spend → `$31.12` optimized → `$24.89` with Meterline, saving `$1,015/mo`).
- Live Gemini/OpenAI intake calls are not tested yet because `.env.local` has no API key configured; only local fallback mode was exercised.
- Real community pain-point discovery started on `r/developersIndia` (reply posted on cost-comparison thread); source links to be logged in `CUSTOMER_CONVERSATIONS.md` on Day 3.

## Day 3 — 2026-12-20 (Charts, Model Matrix, Polish & Discovery Log)

### Built
- Added `src/components/OptimizationCharts.tsx` using Recharts (`recharts` already installed):
  - Monthly Cost Savings Waterfall chart (`Current → Downgrade → Routing → Caching → Batch → Optimized → Meterline → Final Bill`) with hover tooltips and step delta table.
  - Per-line spend comparison bar chart (`Current` vs `Optimized (API)` vs `Meterline −20%`).
  - Inline explanation callout when `repeatedPrefixShare > 0` and the recommended model has `cacheReadPer1M: null`.
  - Top 3 Eligible Models comparison matrix per workload with base monthly cost, quality tier, cache/batch support, trade-off notes, and official `pricingUrl` links.
  - **Copy Markdown Summary** button for sharing optimization reports.
- Updated `src/components/PromptBillApp.tsx` to render `<OptimizationCharts />` and refreshed the footer note to reflect current features and snapshot caveats.
- Added `CUSTOMER_CONVERSATIONS.md` documenting real `r/developersIndia` pain points (savings-comparison gap from `Consistent-Dentist46`, student budget constraints from OP, and India payment friction from `ImplementCreative106`; outreach reply posted under `Forward-Party9754`).

### Polish & Edge Case Logged
- Added `formatDeltaUsd()` in `src/components/OptimizationCharts.tsx` so zero-dollar steps display `$0.00` instead of `−$0.00`.
- **Known v1 edge case observed during browser testing:** On Line 2 (`59,997` req/mo, `2,200` in / `300` out, `summarisation`, `good_enough`), manually selecting `Ministral 8B` (`qualityScore: 1`, base cost `$15.00`) causes `costEngine.ts` to keep `Ministral 8B` because the cheapest eligible score-2 model (`Gemini 2.0 Flash-Lite`) costs `$15.30`. The Top 3 eligible table filters by `qualityScore >= 2`, so `Ministral 8B` is omitted and no `Recommended` badge appears in that table.

### Still Pending Before Submission
- Paste the exact `r/developersIndia` post and comment URL into `CUSTOMER_CONVERSATIONS.md` (and note any follow-up reply if received).
- Verify the 18 model rates in `PRICING_SOURCES.md` against the 6 official provider pages and update `src/lib/models.ts` if any rate changed.
- Live Gemini/OpenAI `/api/intake` call remains untested while `.env.local` has no API key configured.


## Day 4 — 2026-12-20 (Final Documentation & Pricing Audit)

### Completed (Docs-Only)
- Updated `CUSTOMER_CONVERSATIONS.md` with the exact `r/developersIndia` post URL (`https://www.reddit.com/r/developersIndia/comments/1ymtmdq/cant_afford_claude_best_cheap_ai_setup_for_a/`) and Reddit share link (`https://www.reddit.com/r/developersIndia/s/C2V6dNLoBi`, HTTP 301 resolves to comment `19u8trum0am2o`; comment author not independently verified in-session). No new replies as of 2026-12-20.
- Performed a read-only HTTP audit of all 6 official provider pricing pages (plus current docs pages where pricing URLs redirected) and recorded results in `PRICING_SOURCES.md` without modifying `src/lib/models.ts`:
  - `0` verified matches
  - `4` mismatches found: `mistral-large` (`mistral.ai/pricing/` FAQ reports `$0.50` in / `$1.50` out per 1M and caching up to 90%) and `deepseek-r1` / `deepseek-chat` / `deepseek-chat-offpeak` (`deepseek-reasoner` and `deepseek-chat` are absent on `api-docs.deepseek.com/quick_start/pricing/`, replaced by `deepseek-flash` and `deepseek-v4-pro` with peak/off-peak pricing)
  - `14` unverified / manual check needed across OpenAI, Anthropic, Google, Mistral (`mistral-small`, `ministral-8b`), and Groq due to redirects, omitted/superseded legacy model IDs, `Contact Sales` listings, or static HTML missing rate tables
- Updated `README.md` to remove the pending Reddit URL caveat and reflect the 2026-12-20 `PRICING_SOURCES.md` audit results. Confirmed `public/screenshots/` does not exist yet, so no screenshot embeds were added.

### Still Pending / Manual Follow-Up
- Decide whether to refresh `src/lib/models.ts` (plus unit tests and the README worked example) to current provider model IDs and rates.
- Complete manual pricing checks in authenticated/JS-rendered provider consoles for the 14 unverified rows and cross-check `MODEL_TIERS.md` heuristic scores.
- Add captured screenshots under `public/screenshots/` if visual embeds are desired in `README.md`.
- Test live Gemini/OpenAI `POST /api/intake` with `.env.local` configured.
