# PromptBill — Pricing Sources & Audit Log

All catalog values in `src/lib/models.ts` (baseline snapshot `2026-12-18`) remain **unchanged** after the `2026-12-20` read-only HTTP audit.

**Audit summary (`2026-12-20`):** `0` verified matches · `4` mismatches found (`mistral-large`, `deepseek-r1`, `deepseek-chat`, `deepseek-chat-offpeak`) · `14` unverified / manual check needed.

## OpenAI
checked 2026-12-20
- `gpt-4o`: snapshot input `$2.50` / output `$10.00` per 1M tokens — **Unverified — manual check needed** https://openai.com/api/pricing/ (redirects to `https://openai.com/business/pricing/`; standard API row absent from static HTML of `https://developers.openai.com/api/docs/pricing`)
- `gpt-4.1-mini`: snapshot input `$0.40` / output `$1.60` per 1M tokens — **Unverified — manual check needed** https://openai.com/api/pricing/ (only `gpt-4.1-mini-2025-04-14` fine-tuning table appears in static HTML, marked **Deprecated**: `$0.80` in / `$3.20` out / `$0.20` cached standard; `$0.40` / `$1.60` / `$0.10` batch; standard inference row absent)
- `gpt-4o-mini`: snapshot input `$0.15` / output `$0.60` per 1M tokens — **Unverified — manual check needed** https://openai.com/api/pricing/ (standard inference table not visible in static HTML of `https://developers.openai.com/api/docs/pricing`)
Prompt caching: snapshot write `1.0×` / read `$1.25` (`gpt-4o`), `$0.10` (`gpt-4.1-mini`), `$0.075` (`gpt-4o-mini`) per 1M tokens; batch `50%` off — https://developers.openai.com/api/docs/pricing checked 2026-12-20 (standard inference rows unverified in static HTML)

## Anthropic
checked 2026-12-20
- `claude-3-5-sonnet`: snapshot input `$3.00` / output `$15.00` per 1M tokens — **Unverified — manual check needed** https://www.anthropic.com/pricing (redirects to `https://claude.com/pricing`; absent from `https://platform.claude.com/docs/en/about-claude/pricing`, which lists Claude 4+ / 5.5 series only)
- `claude-3-5-haiku`: snapshot input `$0.80` / output `$4.00` per 1M tokens — **Unverified — manual check needed** https://www.anthropic.com/pricing (absent from official docs pricing table; earliest Haiku listed is 4.5 / 5.5)
- `claude-3-haiku`: snapshot input `$0.25` / output `$1.25` per 1M tokens — **Unverified — manual check needed** https://www.anthropic.com/pricing (absent from official docs pricing table)
Prompt caching: snapshot write `1.25×` / read `$0.30` (`claude-3-5-sonnet`), `$0.08` (`claude-3-5-haiku`), `$0.03` (`claude-3-haiku`) per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing checked 2026-12-20 (`1.25×` 5-min cache write and `50%` Batch API discount confirmed generally for current Claude 4+/5.5 models; Claude 3/3.5 rows absent)

## Google Gemini
checked 2026-12-20
- `gemini-2.5-pro`: snapshot input `$1.25` / output `$10.00` per 1M tokens — **Unverified — manual check needed** https://ai.google.dev/gemini-api/docs/pricing (redirects to `https://aistudio.google.com/docs/pricing`; only `Gemini 2.5 Pro Preview TTS` heading appears, standard text row absent)
- `gemini-2.5-flash`: snapshot input `$0.15` / output `$0.60` per 1M tokens — **Unverified — manual check needed** https://ai.google.dev/gemini-api/docs/pricing (standard text heading absent; only Flash-Lite, Native Audio, deprecated Image, and TTS appear)
- `gemini-2.0-flash-lite`: snapshot input `$0.075` / output `$0.30` per 1M tokens — **Unverified — manual check needed** https://ai.google.dev/gemini-api/docs/pricing (`0` occurrences on live page; superseded by `2.5` / `3.1` / `3.5` Flash-Lite)
Prompt caching: snapshot write `1.0×` / read `$0.3125` (`gemini-2.5-pro`), `$0.0375` (`gemini-2.5-flash`), `N/A` (`gemini-2.0-flash-lite`) per 1M tokens — https://aistudio.google.com/docs/pricing checked 2026-12-20 (`50%` Batch API discount confirmed globally; legacy 2.5/2.0 text caching rows absent)

## Mistral
checked 2026-12-20
- `mistral-large`: **Mismatch found (models.ts unchanged)** — live FAQ states input `$0.50` / output `$1.50` per 1M tokens (snapshot: `$2.00` / `$6.00`) https://mistral.ai/pricing/
- `mistral-small`: snapshot input `$0.10` / output `$0.30` per 1M tokens — **Unverified — manual check needed** https://mistral.ai/pricing/ (referenced in FAQ, but no per-1M dollar rate table in static HTML)
- `ministral-8b`: snapshot input `$0.10` / output `$0.10` per 1M tokens — **Unverified — manual check needed** https://mistral.ai/pricing/ (absent from fetched static HTML)
Prompt caching: snapshot write `1.0×` / read `N/A` for all 3 models — https://mistral.ai/pricing/ checked 2026-12-20 (FAQ explicitly states **cached input tokens reduce input cost by up to 90%** and **batch processing reduces price by 50%** — mismatch vs `cacheReadPer1M: null` for `mistral-large`)

## DeepSeek
checked 2026-12-20
- `deepseek-r1` (`deepseek-reasoner`): **Mismatch found (models.ts unchanged)** — `deepseek-reasoner` absent; current `deepseek-v4-pro` (`DeepSeek-V4-Pro-0813`): off-peak input `$0.66` miss / `$0.022` hit / output `$1.98`; peak input `$1.32` miss / `$0.044` hit / output `$3.96` per 1M tokens (snapshot: `$0.55` / `$2.19`, hit `$0.14`) https://api-docs.deepseek.com/quick_start/pricing
- `deepseek-chat`: **Mismatch found (models.ts unchanged)** — `deepseek-chat` absent; current `deepseek-flash` (`DeepSeek-V4.1-Flash-1214`): off-peak input `$0.15` miss / `$0.003` hit / output `$0.60`; peak input `$0.30` miss / `$0.006` hit / output `$1.20` per 1M tokens (snapshot: `$0.27` / `$1.10`, hit `$0.07`) https://api-docs.deepseek.com/quick_start/pricing
- `deepseek-chat-offpeak`: **Mismatch found (models.ts unchanged)** — snapshot off-peak `$0.135` in / `$0.55` out / `$0.035` hit does not match live `deepseek-flash` off-peak (`$0.15` miss / `$0.60` out / `$0.003` hit) or `deepseek-v4-pro` off-peak https://api-docs.deepseek.com/quick_start/pricing
Prompt caching: write `1.0×` / live read (`cache hit`) `$0.003` off-peak (`$0.006` peak) on `deepseek-flash`, `$0.022` off-peak (`$0.044` peak) on `deepseek-v4-pro` per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing checked 2026-12-20 (batch discount remains `0%` in snapshot)

## Groq (Hosted Llama)
checked 2026-12-20
- `llama-3.3-70b-groq`: snapshot input `$0.59` / output `$0.79` per 1M tokens — **Unverified — manual check needed** https://groq.com/pricing/ (redirects to `https://groq.com/`; `https://console.groq.com/docs/models` lists `llama-3.3-70b-versatile` as Enterprise / `Contact Sales`)
- `llama-4-scout-groq`: snapshot input `$0.11` / output `$0.34` per 1M tokens — **Unverified — manual check needed** https://groq.com/pricing/ (absent from fetched HTML of `groq.com/` and `console.groq.com/docs/models`)
- `llama-3.1-8b-groq`: snapshot input `$0.05` / output `$0.08` per 1M tokens — **Unverified — manual check needed** https://groq.com/pricing/ (`console.groq.com/docs/models` lists `llama-3.1-8b-instant` as Enterprise / `Contact Sales`)
Prompt caching: snapshot write `1.0×` / read `N/A` for all 3 models; `50%` Batch API discount (24h–7d window) confirmed at https://console.groq.com/docs/batch checked 2026-12-20

## Cost Engine Modeling Assumptions
- **Waterfall order:** Downgrade → Smart Routing → Prompt Caching → Batch API → Meterline Committed Capacity (20% off optimized list price) to prevent double-counting.
- **Smart Routing split (`ROUTING_EASY_SHARE`):** Assumes 40% of requests can route to the cheapest `small`-tier model when the active model is not already `small` and `qualityRequirement !== "cheapest"`.
- **Caching scope:** Calculated only on the active model's non-routed traffic share; `cacheWriteMultiplier` is cataloged in `models.ts` for reference (v1 models steady-state read savings only).
- **Batch pricing:** Applied only to `batchableShare` on post-caching cost, and only when `batchDiscount > 0`.
- **Meterline discount (`METERLINE_DISCOUNT`):** Flat 20% committed-capacity discount applied strictly to post-batch optimized list spend (assignment parameter).
- **Not modeled in v1:** Long-context tiered pricing cliffs, reasoning/thinking token surcharges, image/audio tokens, cache TTL write amortization, or regional hosting surcharges.
