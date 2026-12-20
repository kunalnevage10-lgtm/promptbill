# PromptBill — System Architecture

PromptBill is a full-stack Next.js 16 application that estimates LLM API cost savings deterministically and turns estimates into PII-stripped shareable reports. The core architectural principle is separating **LLM-assisted input parsing** from **deterministic financial math**.

## System Diagram

```mermaid
flowchart LR
  subgraph Client["Browser Client (React 19)"]
    UI["PromptBillApp.tsx\n(Intake + Editor + KPIs)"]
    Charts["OptimizationCharts.tsx\n(Recharts Waterfall + Top 3)"]
    Save["SaveReportCard.tsx\n(Lead / Price-Drop Form)"]
    LS[("localStorage\npromptbill_workload_lines_v1")]
    UI <--> LS
    UI --> Charts
    UI --> Save
  end

  subgraph Server["Next.js 16.5.3 App Router (cacheComponents: true)"]
    Intake["POST /api/intake\n(IP Limit + Daily Cap + Zod)"]
    Fallback["intakeFallback.ts\n(Deterministic Regex Parser)"]
    Engine["costEngine.ts + models.ts\n(5-Step Waterfall Engine)"]
    Leads["POST /api/leads\n(IP Limit + Body Cap + Recompute)"]
    PublicPage["GET /r/[id]\n(page.tsx · Suspense + connection())"]
    OG["GET /r/[id]/opengraph-image\n(1200x630 ImageResponse PNG)"]
  end

  subgraph External["External Services (Native fetch)"]
    LLM["Gemini / OpenAI API\n(Optional, server-side key)"]
    DB[("Supabase PostgREST\npublic.reports · RLS enabled")]
    Mail["Resend REST API\n(Optional email delivery)"]
  end

  UI -->|"POST { text }"| Intake
  Intake -->|"If key & under cap"| LLM
  Intake -->|"No key / cap / error / invalid JSON"| Fallback
  UI --> Engine
  Save -->|"POST { email, company?, role?, spendBand?, lines }"| Leads
  Leads -->|"Recomputes server-side"| Engine
  Leads -->|"INSERT report + PII"| DB
  Leads -->|"Non-blocking POST"| Mail
  PublicPage -->|"SELECT non-PII columns only"| DB
  OG -->|"SELECT non-PII summary"| DB
```

## End-to-End Data Flow

1. **Input capture (`src/components/PromptBillApp.tsx`):** Users paste plain-English usage descriptions (up to `2,000` chars) or edit structured workload cards directly. State persists automatically to `localStorage` under `promptbill_workload_lines_v1` via `useSyncExternalStore` and is validated on read with Zod.
2. **Structured intake (`POST /api/intake`):**
   - Extracts client IP via `getClientIp()` and checks `checkIpRateLimit(ip, "intake", 10, 60_000)`.
   - Validates JSON body and length (`1..2,000` chars).
   - If `GEMINI_API_KEY` or `OPENAI_API_KEY` is configured and daily UTC caps (`DAILY_INTAKE_CALL_CAP`, `DAILY_INTAKE_USD_CAP`) allow, calls the LLM with `temperature: 0.1`, JSON output mode, and a `12s` timeout.
   - Validates the LLM JSON response with `intakeResponseSchema` (`src/lib/schema.ts`). If keys are missing, caps are hit, upstream fails, or validation fails, falls back cleanly to `parsePlainEnglishFallback()` (`src/lib/intakeFallback.ts`).
   - Returns HTTP `200` with `lines`, `notes`, `mode` (`"ai"` | `"fallback"`), `provider`, optional `fallbackReason`, and `dailyUsage`.
3. **Deterministic calculation (`src/lib/costEngine.ts` + `src/lib/models.ts`):** Computes the 5-step sequential waterfall (`Downgrade → Smart Routing → Prompt Caching → 24h Batch API → Meterline −20%`) strictly client-side for instant feedback in KPIs and Recharts (`src/components/OptimizationCharts.tsx`).
4. **Lead capture & server-side verification (`POST /api/leads`):**
   - Enforces `checkIpRateLimit(ip, "leads", 5, 600_000)` and a `64KB` raw body limit (`413`).
   - Validates payload via `leadSubmissionSchema` (`src/lib/reportSchema.ts`).
   - Fails honestly with HTTP `503` if `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are absent.
   - **Recomputes** the full `OptimizationReport` server-side via `optimizeWorkload(parsed.data.lines)` so clients cannot forge savings figures.
   - Generates a random `base64url` report ID (`crypto.randomBytes(9).toString("base64url")`), persists the row to `public.reports` via Supabase PostgREST (`src/lib/supabaseRest.ts`), and triggers a non-blocking Resend email (`src/lib/email.ts`).
5. **Public shareable report (`/r/[id]`):**
   - `src/app/r/[id]/page.tsx` wraps dynamic loading in `<Suspense>` + `await connection()` to stay compatible with `cacheComponents: true` (Partial Prerender static shell + dynamic stream).
   - `getPublicReportById()` explicitly validates `id` against `/^[A-Za-z0-9_-]{8,32}$/` and selects only `id,created_at,lines_json,summary_json,is_price_drop_alert`. `email`, `company`, `role`, and `spend_band` are never queried or returned.
   - `src/app/r/[id]/opengraph-image.tsx` renders a `1200×630` PNG via `next/og` `ImageResponse` for LinkedIn / X link previews (falling back to a generic PromptBill card if missing or unconfigured).

## Why This Stack

| Choice | Reason |
|---|---|
| **Next.js 16.5.3 App Router + TypeScript 5** | Co-locates UI, API route handlers, dynamic metadata, and `opengraph-image.tsx` in one deployable unit with strict `next typegen && tsc --noEmit`. |
| **Tailwind CSS 4.3.3 (`@tailwindcss/turbopack`)** | Fast styling without runtime CSS overhead. |
| **Zod 4.6.7** | Single runtime validation contract shared across AI output parsing, `localStorage` reads, and `POST /api/leads`. |
| **Recharts 3.11.3** | Declarative React charts for the stacked waterfall and per-line grouped comparison bar chart. |
| **Vitest 5.1.2** | Fast unit testing for waterfall math, schema guards, PII stripping, and rate-limit windows. |
| **Native `fetch` + `node:crypto` (no Supabase/Resend/OpenAI SDKs)** | Zero extra bundle weight or dependency conflicts with Next.js 16 / ESLint 10 / `vitest@5`, explicit timeouts via `AbortSignal.timeout()`, and minimal attack surface. |

## Cost, Latency & Abuse Boundaries

- **LLM spend ceiling:** `POST /api/intake` defaults to `50` calls/day and `$0.50`/day UTC (`ESTIMATED_USD_PER_CALL = $0.005`), and hard-clamps `DAILY_INTAKE_USD_CAP` to a maximum of **`$5.00`/day** (`MAX_DAILY_USD_CAP = 5.0`).
- **Per-IP rate limiting (`src/lib/rateLimit.ts`):** `10` requests / `60s` on `POST /api/intake` and `5` requests / `10 min` on `POST /api/leads`, returning HTTP `429` with `Retry-After`.
- **Payload & prompt bounds:** `2,000`-char limit on intake text; `64KB` raw body cap on `/api/leads`; `1–10` lines from intake / `1–20` lines in editor & leads; `12s` timeout on LLM calls and `10s` timeout on Supabase/Resend calls.
- **Database privacy (`supabase/schema.sql`):** Row Level Security is enabled and all privileges are revoked from `anon` and `authenticated`; only server-side `SUPABASE_SERVICE_ROLE_KEY` accesses `public.reports`.
- **Honest failure posture:** Unconfigured Supabase returns `503` (never fake-succeeds); unconfigured/failing Resend returns `emailStatus: "skipped" | "failed"` without discarding the saved report.

## Scaling to 10,000 Reports / Day

Current v1 limitations are intentional for single-instance MVP simplicity. At `10,000` reports/day (~`7` writes/min average, ~`50–100` writes/min peak spikes), five concrete changes are needed:

1. **Shared rate-limit & quota store:** Replace the in-memory `Map` (`src/lib/rateLimit.ts`) and `globalThis.__promptbillIntakeUsage` counter (`src/app/api/intake/route.ts`) with Redis / Upstash atomic counters so serverless instances share limits and caps.
2. **Async email queue:** Move Resend delivery off the `POST /api/leads` critical path into a background queue (e.g., QStash / SQS / Inngest) with retries and dead-letter monitoring so email latency never slows report creation.
3. **Database indexing & connection pooling:** Add a B-tree index on `created_at` (for ops/retention queries) and `email` (for price-drop notifications), use Supabase PgBouncer pooling if migrating off PostgREST, and archive stale rows per retention policy.
4. **Caching on `/r/[id]` and OG images:** Immutable saved reports can be cached via CDN `Cache-Control` / `"use cache"` keyed by `id` (with `public` non-PII responses), avoiding repeat DB reads on viral link previews.
5. **Scheduled pricing refresh pipeline:** Add a cron job + admin review PR workflow to audit official provider pricing pages automatically, preventing silent catalog drift (like the `2026-12-20` DeepSeek/Mistral findings documented in `PRICING_SOURCES.md`).
