# PromptBill

[![CI](https://github.com/kunalnevage10-lgtm/promptbill/actions/workflows/ci.yml/badge.svg)](https://github.com/kunalnevage10-lgtm/promptbill/actions/workflows/ci.yml)
![Next.js 16.5.3](https://img.shields.io/badge/Next.js-16.5.3-000000?logo=nextdotjs&logoColor=white)
![React 19.3.1](https://img.shields.io/badge/React-19.3.1-149ECA?logo=react&logoColor=white)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vitest 5.1.2](https://img.shields.io/badge/Vitest-5.1.2-6E9F18?logo=vitest&logoColor=white)

PromptBill is a deterministic LLM API cost optimizer built for engineering teams and founders managing multi-model inference spend. It turns plain-English workload descriptions or structured edits into a sequential cost waterfall (model downgrade, smart routing, prompt caching, 24h batch pricing, and a 20% committed-capacity discount) with apples-to-apples model comparisons across 18 models and 6 providers.

## Problem & Approach

Most LLM cost calculators mislead teams in two ways: they sum percentage discounts independently (double-counting caching or batch savings on top of an un-downgraded flagship rate) and they output a single headline savings number with no side-by-side quality or capability trade-offs.

PromptBill avoids both problems:

- **Sequential waterfall math:** Each optimization lever runs strictly on the remaining spend left by the previous step, so the sum of lever deltas reconciles to total monthly savings (within rounding tolerance).
- **Apples-to-apples comparisons:** Every workload displays its Top 3 eligible models at base token cost (before routing, caching, batch, or committed-capacity discounts), alongside quality tier, cache/batch support, trade-off notes, and direct links to official provider pricing pages.

Early discovery notes logged in [CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md) (from a real `r/developersIndia` cost-management thread reviewed on 2026-12-19; post URL and share link logged, no new replies as of 2026-12-20) highlighted three concrete gaps that shaped these design choices:

1. Missing side-by-side savings comparisons when teams evaluate cost-cutting options (`Consistent-Dentist46`: *"I am lacking a comparison on how much it saves"*).
2. Tight monthly budgets for early-stage and student teams (splitting `₹200–250` top-ups per member across a 4-person team), making absolute spend clarity more useful than abstract percentages.
3. Regional payment friction when switching providers from India (international card / UPI limitations noted by `ImplementCreative106`). Informal promotional rates from thread replies were intentionally excluded from the model catalog.

## Key Features

- **Plain-English intake with local deterministic fallback:** Paste multi-line descriptions (one workload per line or semicolon-separated) or pick from 3 built-in presets (`Support + Triage`, `RAG + Summaries`, `High-Scale Coding`). `POST /api/intake` calls Gemini or OpenAI when keys exist and falls back to `src/lib/intakeFallback.ts` when no key is set, the daily cap is hit, upstream fails, or output fails Zod validation.
- **`Inferred` field tracking:** Any defaulted or guessed field is tagged with an amber `Inferred` badge in the UI and clears automatically as soon as the user edits that field.
- **Editable workload cards with `localStorage` persistence:** Add, duplicate, edit, delete, or reset up to 20 workload lines in the browser (`promptbill_workload_lines_v1`), synced via `useSyncExternalStore` and validated on read with Zod.
- **Live KPI summary & threshold callouts:** Displays current spend, API-lever optimized spend, final spend with Meterline (`−20%`), and total monthly/annual savings. Surfaces a **50–100 prompt eval callout** when monthly savings exceed `$1,000` (`showMeterlineCta`), and an **already-efficient state** when modeled savings are under `$50/mo` (`isAlreadyEfficient`).
- **Interactive Recharts visualizations:**
  - Monthly Cost Savings Waterfall chart (`Current -> Downgrade -> Routing -> Caching -> Batch -> Optimized -> Meterline -> Final Bill`) with hover tooltips and a step delta table.
  - Per-line spend comparison grouped bar chart (`Current` vs `Optimized (API)` vs `Meterline (−20%)`).
- **`Caching: $0.00` explanation callout:** Explicitly explains when a workload has `repeatedPrefixShare > 0` yet shows `$0.00` caching savings because the lowest base-cost recommended model lists `cacheReadPer1M: null` in `src/lib/models.ts`.
- **Top 3 Eligible Models matrix:** Shows base monthly cost, quality tier label, cache read rate, batch discount, trade-off note, and direct official `pricingUrl` links for every workload line.
- **Copy Markdown Summary:** One-click clipboard export of the KPI totals, waterfall breakdown table, and per-line comparison table.
- **Strict validation & CI:** Zod v4 schemas validate intake responses and `localStorage` reads; GitHub Actions runs lint, typegen + `tsc --noEmit`, and Vitest unit tests on `main`.

## How the Waterfall Cost Engine Works

All cost calculations live in [src/lib/costEngine.ts](src/lib/costEngine.ts) and use the 18-model catalog in [src/lib/models.ts](src/lib/models.ts).

### Base Token-to-Dollar Formula

For any model and workload line:

```text
totalInputMillions  = (requestsPerMonth * avgInputTokens) / 1,000,000
totalOutputMillions = (requestsPerMonth * avgOutputTokens) / 1,000,000
baseMonthlyCost     = (totalInputMillions * model.inputPer1M) + (totalOutputMillions * model.outputPer1M)
```

### Sequential Waterfall Steps (Exact Order)

Constants defined in `src/lib/costEngine.ts`:
- `ROUTING_EASY_SHARE = 0.4` (40% of requests assumed suitable for a `small`-tier model)
- `METERLINE_DISCOUNT = 0.2` (flat 20% committed-capacity discount)
- `QUALITY_THRESHOLD`: `frontier -> 3`, `good_enough -> 2`, `cheapest -> 1`

1. **Downgrade:** Filters `MODELS` where `qualityScore[taskType] >= requiredScore`, sorts ascending by `baseMonthlyCost`, and picks the cheapest eligible model. If it is cheaper than `currentMonthlyCost`, it becomes `activeModel`; otherwise `currentModel` is kept and `downgrade = 0`.
2. **Smart Routing:** Estimates moving `ROUTING_EASY_SHARE` (`40%`) of requests to the cheapest `small`-tier model for the same token volume: `0.4 * (postDowngradeCost - smallCostFull)`. **Skipped (`0`)** if `activeModel.tier === "small"`, if `qualityRequirement === "cheapest"`, or if the cheapest `small` model is not cheaper than `postDowngradeCost`.
3. **Prompt Caching:** Applies discounted cached-read pricing strictly to `activeModel`'s **non-routed traffic share** (`0.6` if routing ran, otherwise `1.0`) multiplied by clamped `repeatedPrefixShare`. **Skipped (`0`)** if `activeModel.cacheReadPer1M === null` or `repeatedPrefixShare <= 0`.
4. **24h Batch API:** Applies `postCachingCost * clampedBatch * activeModel.batchDiscount`. **Skipped (`0`)** if `activeModel.batchDiscount === 0` (e.g., DeepSeek models in the current catalog) or `batchableShare <= 0`. The remainder is `optimizedMonthlyCost` (standard API levers).
5. **Meterline Committed Capacity:** Applies `optimizedMonthlyCost * METERLINE_DISCOUNT` (`20%`) strictly to the post-batch optimized spend. The remainder is `meterlineMonthlyCost`.

### Worked Example (`RAG + Summaries` Preset)

Using the built-in `RAG + Summaries` preset from [src/components/PromptBillApp.tsx](src/components/PromptBillApp.tsx) parsed in local fallback mode (defaulting unspecified `qualityRequirement` to `good_enough`, score threshold `2`):

- **Line 1 — RAG QA:** `80,000` req/mo, `2,500` in / `350` out (`200M` in, `28M` out), `gemini-2.5-pro`, `good_enough`, `55%` shared prefix, `0%` batchable.
  - Current (`Gemini 2.5 Pro`: `$1.25` in / `$10.00` out): `200 * 1.25 + 28 * 10.00 = $530.00`
  - Downgrade (`Mistral Small`: `$0.10` in / `$0.30` out, score `2`): `200 * 0.10 + 28 * 0.30 = $28.40` (saving `$501.60`)
  - Routing (`40%` to `Llama 3.1 8B Instant (Groq)` at `$12.24` full cost): `0.4 * ($28.40 - $12.24) = $6.46` -> `$21.94`
  - Caching: `$0.00` (`Mistral Small` lists `cacheReadPer1M: null`, triggering the UI explanation callout)
  - Batch: `$0.00` (`batchableShare = 0`)
  - Meterline (`20%` of `$21.94`): `$4.39` -> **$17.55** (saving `$512.45/mo`)
- **Line 2 — Summaries:** `60,000` req/mo, `2,200` in / `300` out (`132M` in, `18M` out), `gpt-4o`, `good_enough`, `0%` shared prefix, `80%` batchable.
  - Current (`GPT-4o`: `$2.50` in / `$10.00` out): `132 * 2.50 + 18 * 10.00 = $510.00`
  - Downgrade (`Gemini 2.0 Flash-Lite`: `$0.075` in / `$0.30` out, `small` tier, score `2`): `132 * 0.075 + 18 * 0.30 = $15.30` (saving `$494.70`)
  - Routing: `$0.00` (skipped because `activeModel.tier === "small"`)
  - Caching: `$0.00` (`repeatedPrefixShare = 0` and `cacheReadPer1M: null`)
  - Batch (`80%` share * `50%` discount): `$15.30 * 0.8 * 0.5 = $6.12` -> `$9.18`
  - Meterline (`20%` of `$9.18`): `$1.84` -> **$7.34** (saving `$502.66/mo`)

| Step | Line 1 (RAG QA) | Line 2 (Summaries) | Combined | Spend After |
|---|---:|---:|---:|---:|
| Current Baseline | `$530.00` | `$510.00` | `$1,040.00` | `$1,040.00` |
| 1. Downgrade | `-$501.60` | `-$494.70` | `-$996.30` | `$43.70` |
| 2. Smart Routing | `-$6.46` | `$0.00` | `-$6.46` | `$37.24` |
| 3. Prompt Caching | `$0.00` | `$0.00` | `$0.00` | `$37.24` |
| 4. 24h Batch API | `$0.00` | `-$6.12` | `-$6.12` | `$31.12` |
| 5. Meterline (`-20%`) | `-$4.39` | `-$1.84` | `-$6.23` | `$24.89` |

Total monthly savings: **`$1,015.11` (`97.6%`, `$12,181.32/yr` projected)**, which triggers `showMeterlineCta` (`> $1,000/mo`) and surfaces the 50–100 prompt eval reminder.

## Architecture & Project Structure

```text
Plain-English input / Manual edits -> POST /api/intake (Gemini/OpenAI or local fallback) -> Zod validation (schema.ts) -> localStorage -> optimizeWorkload() (costEngine.ts + models.ts) -> KPIs, Recharts Waterfall & Top 3 Matrix
```

### Directory Tree

```text
.
├── .github/workflows/ci.yml              # GitHub Actions CI (lint, typecheck, test on Node 22)
├── public/                               # Default Next.js static SVG assets
├── src/
│   ├── app/
│   │   ├── api/intake/route.ts           # POST /api/intake (AI parsing, cap, safe fallback)
│   │   ├── favicon.ico                   # App icon
│   │   ├── globals.css                   # Tailwind CSS entry
│   │   ├── layout.tsx                    # Root layout and Geist fonts
│   │   └── page.tsx                      # Entry page rendering PromptBillApp
│   ├── components/
│   │   ├── OptimizationCharts.tsx        # Waterfall chart, comparison bar chart, Top 3 matrix, Markdown export
│   │   └── PromptBillApp.tsx             # Intake panel, editable workload cards, KPIs, localStorage store
│   └── lib/
│       ├── costEngine.test.ts            # 9 Vitest unit tests (cost engine + Zod schema)
│       ├── costEngine.ts                 # Deterministic 5-step sequential waterfall engine
│       ├── intakeFallback.ts             # Regex-based local plain-English parser with inferredFields
│       ├── models.ts                     # 18-model catalog across 6 providers (pricing snapshot & scores)
│       └── schema.ts                     # Zod v4 schemas for workload lines and intake payloads
├── AGENTS.md                             # Next.js 16 agent rules block generated by next dev
├── BUILD_LOG.md                          # Dated engineering build log (Days 1–3)
├── CUSTOMER_CONVERSATIONS.md             # Real r/developersIndia discovery notes
├── MODEL_TIERS.md                        # Quality score matrix (1/2/3) and heuristic rationale
├── PRICING_SOURCES.md                    # 18-model rate table and 6 official provider URLs
├── eslint.config.mjs                     # ESLint configuration
├── next.config.ts                        # Next.js config (cacheComponents, partialPrefetching, Turbopack)
├── package.json                          # Scripts and dependency versions
└── tsconfig.json                         # TypeScript configuration
```

### Tech Stack

| Layer | Package | Version (`package.json`) |
|---|---|---|
| Framework | `next` | `16.5.3` |
| UI Runtime | `react` / `react-dom` | `19.3.1` |
| Language | `typescript` | `^5` |
| Styling | `tailwindcss` / `@tailwindcss/turbopack` | `4.3.3` |
| Validation | `zod` | `^4.6.7` |
| Charts | `recharts` | `^3.11.3` |
| Icons | `lucide-react` | `^1.94.0` |
| Testing | `vitest` / `vite` | `^5.1.2` / `^8.4.4` |
| Linting | `eslint` / `eslint-config-next` | `^10` / `16.5.3` |

## Getting Started (Local Setup)

```bash
git clone https://github.com/kunalnevage10-lgtm/promptbill.git
cd promptbill
npm install
npm run dev
```

Open `http://localhost:3000`.

> **If `npm install` reports a peer dependency conflict:** Next.js 16 ships with ESLint 10 and `@types/node@20`, which can conflict with `vitest@5`. Run `npm install --legacy-peer-deps` (CI uses `npm ci --legacy-peer-deps`).

**No API key is required to run locally.** Without `.env.local`, `POST /api/intake` automatically uses the deterministic local parser (`src/lib/intakeFallback.ts`) and marks guessed fields with `Inferred` badges.

### Optional `.env.local` Configuration

All variables read by [src/app/api/intake/route.ts](src/app/api/intake/route.ts):

| Env Var | Required | Default | Behavior |
|---|---|---|---|
| `GEMINI_API_KEY` | No | Unset | Checked first. Sent via `x-goog-api-key` header to Google Generative Language API. |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Overrides the Gemini model ID in the request URL. |
| `OPENAI_API_KEY` | No | Unset | Used only if `GEMINI_API_KEY` is unset. Sent via `Authorization: Bearer` header to OpenAI Chat Completions. |
| `OPENAI_MODEL` | No | `gpt-4o-mini` | Overrides the OpenAI model ID. |
| `DAILY_INTAKE_CALL_CAP` | No | `50` | Maximum AI intake calls per UTC day before switching to local fallback (positive integer). |
| `DAILY_INTAKE_USD_CAP` | No | `0.5` (`$0.50`) | Maximum estimated AI spend per UTC day before switching to local fallback (`$0.005` estimated per call). |

Never commit `.env.local` or expose provider keys in client code. Both API keys are read strictly server-side inside `src/app/api/intake/route.ts`.

## API Reference (`POST /api/intake`)

Converts a plain-English workload description into validated `WorkloadLine` objects.

### Request

```json
{
  "text": "80k internal docs RAG QA requests/month on Gemini 2.5 Pro, 2500 input tokens, 350 output tokens, 55% shared prefix"
}
```

- Returns HTTP `400` if the body is invalid JSON, `text` is missing/empty/non-string, or trimmed `text` exceeds `2000` characters (`MAX_INPUT_CHARS`).

### Response (`mode: "ai"` vs `mode: "fallback"`)

Always returns HTTP `200` for valid request bodies. If no API key is configured, the daily cap is reached, the upstream request fails/times out (`12s`), or the model output fails Zod validation, the route falls back to `parsePlainEnglishFallback()` rather than failing the user flow.

```json
{
  "lines": [
    {
      "id": "line-1-a1b2c3d4",
      "label": "80k internal docs RAG QA requests/month on Gemini 2.5 Pro...",
      "currentModelId": "gemini-2.5-pro",
      "requestsPerMonth": 80000,
      "avgInputTokens": 2500,
      "avgOutputTokens": 350,
      "taskType": "rag_qa",
      "qualityRequirement": "good_enough",
      "repeatedPrefixShare": 0.55,
      "batchableShare": 0,
      "inferredFields": ["qualityRequirement", "batchableShare"]
    }
  ],
  "notes": "Parsed 1 line(s) locally. Review highlighted fields before relying on totals.",
  "mode": "fallback",
  "provider": "local-rules",
  "fallbackReason": "No LLM API key configured (GEMINI_API_KEY / OPENAI_API_KEY). Parsed with local rules — review highlighted fields.",
  "dailyUsage": {
    "date": "2026-12-20",
    "calls": 0,
    "maxCalls": 50,
    "estimatedUsd": 0,
    "maxUsd": 0.5
  }
}
```

- When `mode` is `"ai"`, `provider` is `"gemini"` or `"openai"` and `fallbackReason` is omitted.
- **Validation:** Both AI and fallback payloads are checked with `intakeResponseSchema` (Zod v4): `1–10` lines, valid `currentModelId` enum from `MODELS`, integer bounds (`requestsPerMonth`: `1..1,000,000,000`, tokens: `1..1,000,000`), share bounds (`0..1`), `label` max `80` chars, `notes` max `300` chars.
- **Daily cap scope:** Tracked in memory on `globalThis.__promptbillIntakeUsage` per UTC date (`YYYY-MM-DD`). It resets on process restart and protects a single Node server instance only. Usage is incremented right before each upstream call (`+$0.005` estimated), so failed or invalid-JSON upstream calls still count against the cap.
- **Prompt-injection guard:** The system prompt explicitly instructs the model to treat the user message strictly as workload data and ignore embedded instructions; strict Zod schema validation rejects anything outside allowed enums and bounds.
- **`cacheComponents` compatibility:** `next.config.ts` enables `cacheComponents: true` (and `partialPrefetching: true`), so `export const dynamic = "force-dynamic"` and `export const runtime = "nodejs"` are intentionally omitted from `src/app/api/intake/route.ts` because Next.js rejects both route segment config exports under `cacheComponents`.

## Testing, Checks & CI

Scripts from `package.json`:

| Command | Runs | Purpose |
|---|---|---|
| `npm run lint` | `eslint` | Static lint checks |
| `npm run typecheck` | `next typegen && tsc --noEmit` | Generates `.next/types` for clean runners, then type-checks |
| `npm test` | `vitest run` | Runs 9 unit tests in `src/lib/costEngine.test.ts` |
| `npm run build` | `next build` | Production Next.js build |

What the **9 unit tests** in [src/lib/costEngine.test.ts](src/lib/costEngine.test.ts) cover:
- **Cost engine (7 tests):** baseline GPT-4o token math; sequential waterfall without double-counting routing/caching plus conservation check (`<= $0.05` rounding tolerance); already-efficient small-model state (`< $50/mo` and zero caching on Groq); `$1,000/mo` Meterline CTA threshold; routing skipped on `small`-tier models; batch savings set to `0` when `batchDiscount === 0` (`deepseek-r1`); clear error thrown for unknown model IDs.
- **Zod schema (2 tests):** accepts a valid structured workload payload with `inferredFields`; rejects invalid model IDs, out-of-range shares / negative counts, and empty `lines`.

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on pushes and pull requests to `main` on `ubuntu-latest` with Node `22`: `npm ci --legacy-peer-deps` -> `npm run lint` -> `npm run typecheck` -> `npm test`.

## Project Documentation

| File | Contents | Current Status |
|---|---|---|
| [BUILD_LOG.md](BUILD_LOG.md) | Dated daily build notes, bugs fixed, and browser-test logs (Days 1–3) | Updated through 2026-12-20; lists pending submission items |
| [MODEL_TIERS.md](MODEL_TIERS.md) | Exact `1 / 2 / 3` task quality matrix across 18 models and benchmark URLs to audit | Heuristic priors only; external leaderboard audit pending |
| [PRICING_SOURCES.md](PRICING_SOURCES.md) | 18-model USD/1M token catalog, modeling assumptions, and 6 official provider URLs | Read-only audit 2026-12-20: `0` verified, `4` mismatches found, `14` unverified / manual check needed (`models.ts` unchanged) |
| [CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md) | Observed developer pain points from `r/developersIndia` and outreach status | Thread URL and share link logged (2026-12-20); awaiting follow-up reply |
| [AGENTS.md](AGENTS.md) | Next.js 16 agent rules block written by `next dev` | Auto-maintained; keep committed with repo |

## Known Limitations & Honest Caveats

- **Live AI intake untested:** `GEMINI_API_KEY` and `OPENAI_API_KEY` are not configured in `.env.local` in this workspace; only local fallback mode (`src/lib/intakeFallback.ts`) has been exercised end to end.
- **Pricing snapshot drift / unverified rows (audit 2026-12-20):** Read-only checks against the 6 official provider pages found **`0` verified matches**, **`4` mismatches** (`mistral-large` FAQ `$0.50 / $1.50` + caching vs `$2.00 / $6.00` snapshot; DeepSeek retired `deepseek-chat`/`deepseek-reasoner` in favor of `deepseek-flash`/`deepseek-v4-pro` with peak/off-peak rates), and **`14` unverified** rows (redirected pages, absent legacy model IDs, `Contact Sales`, or static HTML missing rate tables). `src/lib/models.ts` was left unchanged; do not treat snapshot rates as live billing quotes.
- **Heuristic quality scores:** The `1 / 2 / 3` scores in `MODEL_TIERS.md` are initial capability priors, not benchmark-derived rankings. Reasoning-token surcharges, long-context tiered cliffs, image/audio tokens, latency SLAs, and data-residency/ZDR constraints are not modeled in v1.
- **Steady-state cache reads only:** `cacheWriteMultiplier` (e.g., `1.25x` on Anthropic models) is stored in `src/lib/models.ts` for reference, but v1 calculates steady-state cache read savings without subtracting cache write overhead or TTL amortization.
- **Single-instance daily spend cap:** The `/api/intake` daily cap lives in process memory (`globalThis.__promptbillIntakeUsage`). In multi-instance or serverless deployments, separate instances will not share the counter.
- **Manual sub-threshold selection edge case (v1):** On Line 2 (`59,997` req/mo, `2,200` in / `300` out, `summarisation`, `good_enough`), manually selecting `Ministral 8B` (`qualityScore: 1`, base cost `$15.00`) causes `costEngine.ts` to keep `Ministral 8B` because the cheapest eligible score-`2` model (`Gemini 2.0 Flash-Lite`) costs `$15.30`. Because `topOptions` filters by `qualityScore >= 2`, `Ministral 8B` is absent from the Top 3 Eligible Models table and no `Recommended` badge renders there.

## Next Steps / Roadmap

- [ ] Audit all 18 model rates and cache/batch flags in `src/lib/models.ts` and `PRICING_SOURCES.md` against the 6 official provider pricing pages (and cross-check `MODEL_TIERS.md` scores).
- [ ] Configure `.env.local` and verify live Gemini/OpenAI `POST /api/intake` parsing, schema validation, and daily quota tracking end to end.
- [ ] Back the daily `/api/intake` call/spend counter with Redis/KV before deploying to multi-instance serverless hosting.
- [ ] Account for `cacheWriteMultiplier` and TTL amortization in `src/lib/costEngine.ts` rather than modeling steady-state read savings only.
- [ ] Handle manual sub-threshold model selections cleanly in `topOptions` so the kept model and its trade-off note remain visible in the comparison table.

---

_Optional visual note: No screenshot image files exist in this repository yet, so no image embeds are included above. Drop captured screenshots under `public/screenshots/` and add Markdown embeds here once ready._
