# PromptBill

[![CI](https://github.com/kunalnevage10-lgtm/promptbill/actions/workflows/ci.yml/badge.svg)](https://github.com/kunalnevage10-lgtm/promptbill/actions/workflows/ci.yml)
![Next.js 16.5.3](https://img.shields.io/badge/Next.js-16.5.3-000000?logo=nextdotjs&logoColor=white)
![React 19.3.1](https://img.shields.io/badge/React-19.3.1-149ECA?logo=react&logoColor=white)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vitest 5.1.2](https://img.shields.io/badge/Vitest-5.1.2-6E9F18?logo=vitest&logoColor=white)

PromptBill is a deterministic LLM API cost optimizer built for engineering leads, platform teams, and founders managing multi-model inference spend. It turns plain-English workload descriptions or structured edits into a sequential cost waterfall (model downgrade, smart routing, prompt caching, 24h batch pricing, and Meterline's 20% committed-capacity discount) with apples-to-apples comparisons across 18 models and 6 providers. Users can also save PII-stripped shareable reports (`/r/[id]`) with dynamic Open Graph preview images.

- **Live Deployed URL:** [https://promptbill-one.vercel.app](https://promptbill-one.vercel.app) · Sample Report: [https://promptbill-one.vercel.app/r/fKkeIVJ510QC](https://promptbill-one.vercel.app/r/fKkeIVJ510QC)
- **Demo Video:** [Watch Demo Video](public/demo/promptbill-demo.mp4) · Direct stream: [https://promptbill-one.vercel.app/demo/promptbill-demo.mp4](https://promptbill-one.vercel.app/demo/promptbill-demo.mp4)

## Problem & Approach

Most LLM cost calculators mislead teams in two ways: they sum percentage discounts independently (double-counting caching or batch savings on top of an un-downgraded flagship rate) and they output a single headline savings number with no quality or capability trade-offs.

PromptBill enforces **sequential waterfall math** (every lever runs strictly on remaining spend from the prior step) and **apples-to-apples comparisons** (Top 3 eligible models shown at base token cost alongside quality tier, cache/batch support, trade-off notes, and official provider `pricingUrl` links). Secondary community discovery on `r/developersIndia` ([CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md)) confirmed the need for direct savings comparisons, clear budget impact, and transparent pricing sources.

## Key Features

- **Plain-English intake with local fallback:** Multi-line parsing via `POST /api/intake` (Gemini or OpenAI when keys exist) with deterministic fallback (`src/lib/intakeFallback.ts`) and 3 presets (`Support + Triage`, `RAG + Summaries`, `High-Scale Coding`).
- **`Inferred` field tracking & `localStorage` persistence:** Guessed fields display amber `Inferred` badges that clear on edit; up to 20 workload lines persist locally under `promptbill_workload_lines_v1` via `useSyncExternalStore` + Zod validation.
- **Live KPIs & threshold callouts:** Current spend, API-lever optimized spend, final spend with Meterline (`−20%`), 50–100 prompt eval callout when savings exceed `$1,000/mo`, and an already-efficient state under `$50/mo`.
- **Recharts visualizations & comparison matrix:** Monthly Cost Savings Waterfall chart + step delta table, per-line grouped comparison bar chart, `Caching: $0.00` explanation callout when `cacheReadPer1M: null`, Top 3 Eligible Models table, and one-click Markdown summary export.
- **Lead capture, email & shareable report links:** `SaveReportCard` posts to `POST /api/leads`, which recomputes savings server-side, stores reports in Supabase (`public.reports`, RLS enabled), optionally sends a Resend email, and generates a PII-stripped public page at `/r/[id]` with a dynamic `1200×630` OG image (`/r/[id]/opengraph-image`).
- **Rate limits & spend guards:** Per-IP fixed-window rate limits (`10/min` intake, `5/10 min` leads), `2,000`-char intake limit, `64KB` leads body cap, daily UTC AI quota (`50` calls / `$0.50` default, hard-clamped at **`$5.00`/day**), and strict Zod v4 schemas.

## How the Waterfall Cost Engine Works

All math lives in [src/lib/costEngine.ts](src/lib/costEngine.ts) over the 18-model catalog in [src/lib/models.ts](src/lib/models.ts):

```text
totalInputMillions  = (requestsPerMonth * avgInputTokens) / 1,000,000
totalOutputMillions = (requestsPerMonth * avgOutputTokens) / 1,000,000
baseMonthlyCost     = (totalInputMillions * model.inputPer1M) + (totalOutputMillions * model.outputPer1M)
```

Constants: `ROUTING_EASY_SHARE = 0.4`, `METERLINE_DISCOUNT = 0.2`, `QUALITY_THRESHOLD`: `frontier -> 3`, `good_enough -> 2`, `cheapest -> 1`.

1. **Downgrade:** Picks the cheapest eligible model (`qualityScore[taskType] >= requiredScore`). Keeps `currentModel` if none is cheaper.
2. **Smart Routing:** Moves `40%` of requests to the cheapest `small`-tier model (`0.4 * (postDowngradeCost - smallCostFull)`). Skipped if already `small`, `qualityRequirement === "cheapest"`, or not cheaper.
3. **Prompt Caching:** Applies `cacheReadPer1M` strictly to the active model's **non-routed share** (`0.6` if routed, else `1.0`) × `repeatedPrefixShare`. Skipped if `cacheReadPer1M === null` or share is `0`.
4. **24h Batch API:** Applies `postCachingCost * batchableShare * activeModel.batchDiscount`. Skipped if `batchDiscount === 0`. Result is `optimizedMonthlyCost`.
5. **Meterline Committed Capacity:** Flat `20%` off `optimizedMonthlyCost`. Result is `meterlineMonthlyCost`.

### Worked Example (`RAG + Summaries` Preset, Local Fallback Mode)

- **Line 1 — RAG QA:** `80,000` req/mo, `2,500` in / `350` out, `gemini-2.5-pro` (`$530.00`) → `mistral-small` (`$28.40`), `55%` prefix, `0%` batch.
- **Line 2 — Summaries:** `60,000` req/mo, `2,200` in / `300` out, `gpt-4o` (`$510.00`) → `gemini-2.0-flash-lite` (`$15.30`), `0%` prefix, `80%` batch.

| Step | Line 1 (RAG QA) | Line 2 (Summaries) | Combined | Spend After |
|---|---:|---:|---:|---:|
| Current Baseline | `$530.00` | `$510.00` | `$1,040.00` | `$1,040.00` |
| 1. Downgrade | `-$501.60` | `-$494.70` | `-$996.30` | `$43.70` |
| 2. Smart Routing | `-$6.46` | `$0.00` | `-$6.46` | `$37.24` |
| 3. Prompt Caching | `$0.00` | `$0.00` | `$0.00` | `$37.24` |
| 4. 24h Batch API | `$0.00` | `-$6.12` | `-$6.12` | `$31.12` |
| 5. Meterline (`-20%`) | `-$4.39` | `-$1.84` | `-$6.23` | `$24.89` |

Total monthly savings: **`$1,015.11` (`97.6%`, `$12,181.32/yr` projected)**, triggering `showMeterlineCta` (`> $1,000/mo`).

## Quick Start

### Local Development (No API Key Required)

```bash
git clone https://github.com/kunalnevage10-lgtm/promptbill.git
cd promptbill
npm install --legacy-peer-deps
npm run dev
```

Open `http://localhost:3000`. Without `.env.local`, `/api/intake` uses the local deterministic parser (`src/lib/intakeFallback.ts`). To enable persistence and email, copy `.env.example` to `.env.local` and run [supabase/schema.sql](supabase/schema.sql) in your Supabase SQL editor.

*(Note: `--legacy-peer-deps` avoids ESLint 10 / `@types/node@20` peer conflicts with `vitest@5`; both `.github/workflows/ci.yml` and `vercel.json` use it.)*

### Deploy to Vercel

1. Import `kunalnevage10-lgtm/promptbill` in Vercel (`vercel.json` already configures `npm install --legacy-peer-deps`).
2. Add the desired server-side environment variables from `.env.example` in Vercel Project Settings (**never** prefix `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `GEMINI_API_KEY`, or `OPENAI_API_KEY` with `NEXT_PUBLIC_`).
3. Run [supabase/schema.sql](supabase/schema.sql) on your Supabase project before calling `POST /api/leads`.

### Environment Variables (`.env.example`)

| Env Var | Required | Default | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | No | Unset | Checked first by `POST /api/intake` (`x-goog-api-key`). |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Overrides Gemini model ID. |
| `OPENAI_API_KEY` | No | Unset | Used if `GEMINI_API_KEY` is unset (`Authorization: Bearer`). |
| `OPENAI_MODEL` | No | `gpt-4o-mini` | Overrides OpenAI model ID. |
| `DAILY_INTAKE_CALL_CAP` | No | `50` | Max AI intake calls per UTC day (in-memory). |
| `DAILY_INTAKE_USD_CAP` | No | `0.5` | Max est. AI spend per UTC day (hard-clamped `<= 5.00`). |
| `SUPABASE_URL` | For `/api/leads` & `/r/[id]` | Unset | Supabase project URL for PostgREST. Without it, `/api/leads` returns `503`. |
| `SUPABASE_SERVICE_ROLE_KEY` | For `/api/leads` & `/r/[id]` | Unset | Server-only key bypassing RLS on `public.reports`. |
| `RESEND_API_KEY` | No | Unset | Sends saved report email via Resend. Skipped cleanly when unset. |
| `RESEND_FROM_EMAIL` | No | `PromptBill <onboarding@resend.dev>` | Sender address for Resend. |
| `APP_URL` | No | Request origin | Canonical origin used in emailed `/r/[id]` links. |

## Decisions

1. **Sequential waterfall over additive percentages:** Naive calculators double-count caching and batch discounts on top of un-downgraded flagship rates. PromptBill strictly applies each lever to remaining spend and verifies conservation in Vitest (`<= $0.05` rounding tolerance).
2. **Native `fetch` + `node:crypto` over third-party SDKs:** Avoids `@supabase/supabase-js`, `resend`, and AI SDK dependency weight and ESLint 10 / `vitest@5` peer conflicts, while giving explicit `AbortSignal.timeout()` limits and `cache: "no-store"` control.
3. **LLM strictly for parsing, never for cost math:** `POST /api/intake` only converts plain English to Zod-validated JSON with `inferredFields`; `POST /api/leads` always recomputes the full report server-side so clients cannot forge savings figures.
4. **Honest degradation without `.env.local`:** Intake falls back to local deterministic parsing; unconfigured Supabase returns HTTP `503` (never fake-saves); missing/failing Resend returns `emailStatus: "skipped" | "failed"` without discarding saved reports.
5. **PII isolation + Next.js 16 `cacheComponents` compliance:** `public.reports` enables RLS with `anon`/`authenticated` revoked, and `getPublicReportById()` never selects `email`, `company`, `role`, or `spend_band`. Dynamic report pages use `<Suspense>` + `await connection()` instead of disallowed `dynamic`/`runtime` exports.

## Testing, Checks & CI

```bash
npm run lint       # ESLint
npm run typecheck  # next typegen && tsc --noEmit
npm test           # Vitest: 2 files, 16 tests (costEngine.test.ts: 9, validation.test.ts: 7)
npm run build      # Next.js 16.5.3 production build (Turbopack + cacheComponents)
```

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs `npm ci --legacy-peer-deps`, `lint`, `typecheck`, and `test` on `main`. See [TESTS.md](TESTS.md) for the full test inventory.

## Documentation Index

| Document | Purpose | Current Status |
|---|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | System diagram, data flow, stack rationale, abuse bounds, and 10k/day scaling plan | Complete |
| [PROMPTS.md](PROMPTS.md) | Exact system prompt, Zod schema, guardrails, and early parsing fixes | Complete |
| [TESTS.md](TESTS.md) | Exact inventory of 16 unit tests, run commands, and uncovered gaps | Complete (`16/16` passing) |
| [GTM.md](GTM.md) | Target persona, trigger moment, 30-day first-100 plan, Meterline channel, Week-1 targets | Complete |
| [UNIT_ECONOMICS.md](UNIT_ECONOMICS.md) | Illustrative LTV, channel CAC, funnel conversion math, and `$1M` net ARR path | Complete (modeled assumptions) |
| [LANDING_COPY.md](LANDING_COPY.md) | Hero headline, subheadline, CTAs, mocked social proof, and 5 FAQs | Complete |
| [METRICS.md](METRICS.md) | North Star (`QSR/mo`), 3 input metrics, 5 initial events, pivot threshold | Complete |
| [RETRO.md](RETRO.md) | 5-question build retrospective (bugs, reversals, intake evolution, AI tools, self-rating) | Review Q5 ratings before submitting |
| [BUILD_LOG.md](BUILD_LOG.md) | 6-day window log (`2026-12-16`–`2026-12-21`) grounded in real `git log` | Honest to actual dates/commits |
| [PRICING_SOURCES.md](PRICING_SOURCES.md) | 18-model catalog & `2026-12-20` read-only HTTP audit | `0` verified, `4` mismatches, `14` unverified (`models.ts` unchanged) |
| [MODEL_TIERS.md](MODEL_TIERS.md) | Exact `1/2/3` quality matrix with explicit source/heuristic column | Heuristic priors; external leaderboards not fetched |
| [CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md) | 3 peer interviews (free-tier AI users, `2026-12-20`) + real `r/developersIndia` secondary research | Completed (paid-API buyer WTP follow-up still ahead) |
| [AGENTS.md](AGENTS.md) | Auto-maintained Next.js 16 agent rules block | Keep committed |

## Known Limitations & Honest Caveats

- **Pricing snapshot drift / unverified rows (`2026-12-20` audit):** `0` verified matches, `4` mismatches (`mistral-large` FAQ `$0.50/$1.50` + caching; DeepSeek retired `deepseek-chat`/`deepseek-reasoner`), and `14` unverified rows where static HTML omitted standard rates. `src/lib/models.ts` is intentionally unchanged until a coordinated catalog update.
- **Heuristic quality scores:** `MODEL_TIERS.md` scores are capability priors, not benchmark rankings; reasoning tokens, long-context cliffs, latency SLAs, and data-residency/ZDR rules are not modeled in v1.
- **Steady-state cache reads only:** `cacheWriteMultiplier` is cataloged in `src/lib/models.ts` but not subtracted from cache-read savings in v1.
- **In-memory limits & quota counters:** Both `src/lib/rateLimit.ts` and `POST /api/intake` daily usage live in process memory (single Node instance). Swap to Redis / Upstash before multi-instance production scaling.
- **Live external services untested locally:** Gemini/OpenAI intake, Supabase persistence, and Resend email have not yet been exercised against live `.env.local` credentials in this workspace.
- **Manual sub-threshold selection edge case (v1):** Selecting `Ministral 8B` (score `1`, `$15.00`) on a `good_enough` summarisation line (`59,997` req/mo, `2,200` in / `300` out) keeps `Ministral 8B` in `costEngine.ts` while `topOptions` filters to score `>= 2`, omitting its `Recommended` badge from the Top 3 table.
- **Interview segment limitation:** All 3 interviews in [CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md) (`Komal`, `Nakul`, `Tejswini`) are free-tier AI users rather than paid API buyers; follow-up interviews with teams paying monthly LLM invoices are still needed to validate WTP.

## Screenshots

### Estimator (`https://promptbill-one.vercel.app`)
![PromptBill Estimator](public/screenshots/01-estimator.png)

### Shareable Report (`https://promptbill-one.vercel.app/r/fKkeIVJ510QC`)
![Shareable Report](public/screenshots/02-shareable-report.png)

### Open Graph Preview Card (`https://promptbill-one.vercel.app/r/fKkeIVJ510QC/opengraph-image`)
![Open Graph Preview Card](public/screenshots/03-og-image.png)
