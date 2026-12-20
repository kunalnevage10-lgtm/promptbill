# PromptBill — Build Log

Strictly grounded in actual `git log` history across the 6-day assignment window (`2026-12-16` to `2026-12-21`). No commits or hours are backdated or fabricated.

## Day 1
2026-12-16
**Hours worked:** 0
**Shipped today:** Pre-start — repository not initialized yet (no commits on this date).
**Learned:** N/A
**Stuck on:** N/A
**Tomorrow:** Pre-start.

## Day 2
2026-12-17
**Hours worked:** 0
**Shipped today:** Pre-start — repository not initialized yet (no commits on this date).
**Learned:** N/A
**Stuck on:** N/A
**Tomorrow:** Start building PromptBill on 2026-12-18 (compressed 4-day sprint into the 2026-12-21 deadline).

## Day 3
2026-12-18
**Hours worked:** 3
**Shipped today:**
- Initialized Next.js 16 + TypeScript + Tailwind CSS project (`d9ae978`, `c3e518d`) and GitHub Actions CI (`4e5b0a0`, `.github/workflows/ci.yml`).
- Added 18-model catalog (`src/lib/models.ts`), 5-step sequential waterfall engine (`src/lib/costEngine.ts`), and Zod intake schema (`src/lib/schema.ts`) (`0e1d578`).
- Added 9 unit tests in `src/lib/costEngine.test.ts` (`37c266f`), initial `PRICING_SOURCES.md` and `MODEL_TIERS.md` (`602bfe1`), and Day 1 build log (`eee6839`).
**Learned:**
- Next.js 16 ships with ESLint 10 and `@types/node@20`, requiring `vite` as an explicit devDependency and `--legacy-peer-deps` with `vitest@5` locally and in CI.
- Running `next typegen && tsc --noEmit` catches route type issues on fresh CI runners where `.next/types` does not exist yet.
- Applying caching on top of the post-downgrade, non-routed traffic share avoids inflating savings on expensive baseline models.
**Stuck on:**
- Hit a PowerShell execution policy block running `npx` and a missing `vite` module error after `--legacy-peer-deps`; also fixed a brief JSON placement typo in `package.json` scripts.
**Tomorrow:**
- Build `POST /api/intake` with fallback parser and editable workload UI with `localStorage` persistence; start community pain-point discovery.

## Day 4
2026-12-19
**Hours worked:** Unrecorded (hours not tracked during session; see commit `ad11087`)
**Shipped today:**
- Built `src/lib/intakeFallback.ts` (deterministic local parser with `inferredFields`), `src/app/api/intake/route.ts` (Gemini/OpenAI support, daily cap, safe fallback), and `src/components/PromptBillApp.tsx` with presets, `Inferred` amber badges, `localStorage` persistence, and live KPI cards (`ad11087`).
- Posted outreach reply on a real `r/developersIndia` LLM cost-comparison thread.
**Learned:**
- Next.js 16 `cacheComponents` rejects `export const dynamic = "force-dynamic"` and `export const runtime = "nodejs"` on route handlers.
- Real user phrasing puts descriptor words between volumes and units (e.g., `80k internal docs RAG QA requests/month`), so regexes need bounded wildcard words while ignoring model names and token counts.
**Stuck on:**
- Fixed `buildLabel()` stripping leading digits (`80k -> k`) and `detectRequestsPerMonth()` missing volumes with words between number and unit.
- Live Gemini/OpenAI intake calls remained untested without `.env.local` keys.
**Tomorrow:**
- Build Recharts waterfall/comparison visualizations, Top 3 model matrix, discovery log, backend lead capture, and final documentation.

## Day 5
2026-12-20
**Hours worked:** Unrecorded (hours not tracked during session; see commits `87dfa8d`, `abcc9df`, `a9a92fa`, `e37d39e`)
**Shipped today:**
- Added `src/components/OptimizationCharts.tsx` (waterfall chart + step delta table, per-line bar chart, `Caching: $0.00` explanation callout, Top 3 Eligible Models matrix with `pricingUrl` links, Markdown summary export) and `CUSTOMER_CONVERSATIONS.md` (`87dfa8d`).
- Rewrote `README.md` from verified source facts and fixed the double-minus `deltaLabel` bug in `src/components/OptimizationCharts.tsx` (`abcc9df`).
- Logged real `r/developersIndia` post URL and share link (`s/C2V6dNLoBi` -> comment `19u8trum0am2o`) and completed read-only HTTP pricing audit across all 6 providers in `PRICING_SOURCES.md` (`a9a92fa`: `0` verified, `4` mismatches, `14` unverified; `src/lib/models.ts` unchanged).
- Added MVP backend/sharing/security stack with zero new dependencies (`e37d39e`): `supabase/schema.sql`, `src/lib/rateLimit.ts`, `src/lib/reportSchema.ts`, `src/lib/supabaseRest.ts`, `src/lib/email.ts`, `POST /api/leads`, per-IP rate limiting + `$5/day` clamp in `POST /api/intake`, `src/components/SaveReportCard.tsx`, `/r/[id]/page.tsx`, `/r/[id]/opengraph-image.tsx`, 7 new tests in `src/lib/validation.test.ts` (`16/16` total passing), `.env.example`, and `vercel.json`.
- Created/updated full documentation set (`ARCHITECTURE.md`, `PROMPTS.md`, `TESTS.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, `METRICS.md`, `RETRO.md`, `BUILD_LOG.md`, `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `CUSTOMER_CONVERSATIONS.md`, `README.md`).
**Learned:**
- Calling `await connection()` inside `<Suspense>` keeps dynamic Supabase reads compatible with Next.js 16 `cacheComponents: true` (Partial Prerender static shell + streamed content).
- DeepSeek retired `deepseek-chat`/`deepseek-reasoner` in favor of `deepseek-flash`/`deepseek-v4-pro`, and Mistral's FAQ lists Mistral Large at `$0.50/$1.50` — verifying live pages prevents stale catalog claims.
**Stuck on:**
- Logged v1 edge case: manually selecting `Ministral 8B` (score `1`) on a `good_enough` summarisation line causes `costEngine.ts` to keep it while `topOptions` filters by score `>= 2`.
- 14 provider pricing rows still require manual console/JS verification; no live Supabase/Resend/Gemini `.env.local` keys configured in this workspace yet.
- Deployed live on Vercel (`https://promptbill-one.vercel.app`, sample report `/r/fKkeIVJ510QC`), captured 3 screenshots under `public/screenshots/`, and added the silent MP4 walkthrough at `public/demo/promptbill-demo.mp4` (`586ea1a`, `2026-12-20`).
- Logged 3 peer interviews (`Komal`, `Nakul`, `Tejswini`, free-tier AI users) in `CUSTOMER_CONVERSATIONS.md` (`2026-12-20`).
**Tomorrow:**
- Review `RETRO.md` Q5 ratings, schedule follow-up interviews with paid API buyers to test WTP, and decide whether to refresh `src/lib/models.ts`.

## Day 6
2026-12-21
**Hours worked:** 0
**Shipped today:** Pending (future date relative to 2026-12-20; live deploy at `https://promptbill-one.vercel.app`, `/r/fKkeIVJ510QC`, `public/screenshots/`, `public/demo/promptbill-demo.mp4`, and 3 peer interviews already logged — reserved for final submission polish).
**Learned:** N/A
**Stuck on:** N/A
**Tomorrow:** Submission deadline.
