# PromptBill — Automated Testing & Verification

All automated tests run via **Vitest 5.1.2** with zero network calls or external API keys required.

- **Test files:** `2` (`src/lib/costEngine.test.ts`, `src/lib/validation.test.ts`)
- **Total unit tests:** `16` (`9` + `7`)
- **CI execution:** `.github/workflows/ci.yml` runs `npm ci --legacy-peer-deps`, `npm run lint`, `npm run typecheck`, and `npm test` on pushes and pull requests to `main` (Ubuntu, Node `22`).

## Run Commands

```bash
npm run lint       # ESLint static analysis
npm run typecheck  # next typegen && tsc --noEmit
npm test           # vitest run (16 unit tests)
npm run build      # next build (production build incl. cacheComponents checks)
```

## Test Inventory

### 1. `src/lib/costEngine.test.ts` (9 tests)

| Suite | Test Name | What It Verifies |
|---|---|---|
| `costEngine` | `calculates baseline monthly cost accurately for GPT-4o` | Exact input/output per-1M formula (`100k` reqs × `1,000` in / `500` out = `$750.00`). |
| `costEngine` | `applies waterfall levers without double-counting caching or routing` | **Core anti-double-counting test:** verifies downgrade (`gpt-4o` → `gemini-2.5-flash`, `$705` saved), routing (`40%` delta vs `llama-3.1-8b-groq`), caching applied **only** to non-routed `60%` share on the active model (`~$3.38`, not GPT-4o's `$62.50`), Meterline `20%` on post-batch spend, and waterfall conservation (`|sum(levers) - totalMonthlySavings| <= $0.05`). |
| `costEngine` | `flags an already-efficient small-model workload honestly` | Verifies `isAlreadyEfficient === true`, `showMeterlineCta === false`, and zero downgrade/routing/caching on Groq `llama-3.1-8b-groq`. |
| `costEngine` | `surfaces Meterline CTA when monthly savings exceed $1,000` | Verifies `showMeterlineCta === true`, `isAlreadyEfficient === false`, and `annualSavings === totalMonthlySavings * 12`. |
| `costEngine` | `skips routing when active model is already in the small tier` | Verifies `levers.routing === 0` for `llama-3.1-8b-groq`. |
| `costEngine` | `sets batch savings to 0 when the active model does not support batch pricing` | Verifies `levers.batch === 0` when `deepseek-r1` (`batchDiscount: 0`) is selected despite `batchableShare: 0.9`. |
| `costEngine` | `throws a clear error when given an unknown model ID` | Verifies explicit `/Unknown model ID/` throw on invalid baseline model ID. |
| `intake schema validation` | `accepts a valid structured LLM workload payload` | **LLM output validation #1:** accepts valid structured output with `inferredFields` and `notes`. |
| `intake schema validation` | `rejects invalid model IDs, empty lines, and out-of-range shares` | **LLM output validation #2:** rejects hallucinated model ID (`gpt-99-ultra`), negative requests / `repeatedPrefixShare: 1.5`, and empty `lines: []`. |

### 2. `src/lib/validation.test.ts` (7 tests)

| Suite | Test Name | What It Verifies |
|---|---|---|
| `LLM intake output validation` | `accepts a valid structured LLM intake response` | **LLM output validation #3:** confirms `validateIntakePayload()` accepts valid JSON and preserves `currentModelId`. |
| `LLM intake output validation` | `rejects hallucinated model IDs, out-of-range fields, and >10 lines` | **LLM output validation #4:** rejects `gpt-99-imaginary`, `repeatedPrefixShare: 1.5`, `avgInputTokens: 0`, and `11` lines (`max: 10`). |
| `leadSubmissionSchema & public report PII stripping` | `accepts a valid lead submission and trims optional strings` | Verifies email trimming, optional `company` trimming, whitespace-only `role` normalized to `undefined`, and `spendBand` enum. |
| `leadSubmissionSchema & public report PII stripping` | `rejects invalid emails, oversized strings, and >20 workload lines` | Rejects malformed email, `121`-char company name, and `21`-line payload. |
| `leadSubmissionSchema & public report PII stripping` | `strictly strips email, company, role, and spend_band in toPublicReport` | Confirms none of the PII keys exist on the object returned for `/r/[id]` and OG images. |
| `rateLimit` | `blocks requests after hitting limit and allows again after window reset` | Deterministic window test verifying `allowed`, `remaining`, `retryAfterSec` (`58s`), and reset after `60_001ms`. |
| `rateLimit` | `extracts the first IP from x-forwarded-for, then x-real-ip, then unknown` | Verifies IP extraction precedence in `getClientIp()`. |

## Latest Local Verification (Commit `e37d39e`, 2026-12-20)

- `npm run lint`: passed
- `npm run typecheck`: passed
- `npm test`: `2` test files passed, **`16 passed (16)`**
- `npm run build`: passed (Next.js 16.5.3 Turbopack, `cacheComponents: true` & `partialPrefetching: true`)

## Known Uncovered Areas (Not Yet Automated)
- Live Gemini / OpenAI HTTP calls (requires `.env.local` keys; mocked/integration tests not yet added).
- Supabase PostgREST insert/select and Resend delivery end-to-end against real credentials.
- Browser E2E tests (Playwright/Cypress) for the intake form, slider editing, and `SaveReportCard` states.
