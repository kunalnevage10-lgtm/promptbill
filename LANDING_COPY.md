# PromptBill — Landing Page Copy

## Hero Headline (8 words)

**Stop double-counting LLM discounts. Model real API savings.**

## Subheadline (21 words)

Paste your workloads in plain English to compare 18 models with sequential waterfall math—downgrade, routing, caching, batch, and 20% committed capacity.

## Primary CTA Copy

- **Primary button:** `Estimate My Savings` (scrolls to intake box / runs parser)
- **Secondary button:** `Try Sample Workload` (loads `Support + Triage` preset)
- **Post-result CTA (`> $1,000/mo`):** `Save & Share This Report`

## Social Proof Block `[MOCKED FOR DEMO]`

> `[MOCKED FOR DEMO — replace with verified customer quotes and logos before public launch]`
>
> *"Most calculators told us we'd save 85% by multiplying discounts together. PromptBill showed caching added $0 on Mistral Small and saved our team a bad migration pitch."* — **[MOCKED] Staff Infra Engineer, Series A SaaS**
>
> *"We pasted the shareable link into Slack and finance approved our model-routing eval in one afternoon."* — **[MOCKED] CTO, B2B Analytics Startup**
>
> **Illustrative logos:** `[MOCKED] Northstar AI` · `[MOCKED] RelayDocs` · `[MOCKED] MetricLoop`

## FAQ

### 1. Is my data stored?
By default, workload lines stay strictly in your browser's `localStorage` (`promptbill_workload_lines_v1`). When you use plain-English parsing (`POST /api/intake`), your text is sent server-side to Gemini or OpenAI (if configured) or parsed locally with regex rules—we do not store intake prompts. Data is saved to Supabase (`public.reports`) **only** when you explicitly submit **Save & Get Shareable Link** or **Track Price Drops**. Public share links (`/r/[id]`) and OG preview images strictly strip your `email`, `company`, `role`, and `spend_band`.

### 2. How accurate is this?
PromptBill uses deterministic sequential waterfall math so discounts are never double-counted—caching only applies to non-routed traffic, and batch pricing only applies to post-caching spend. However, the current 18-model rate table (`src/lib/models.ts`) is a static baseline snapshot: our `2026-12-20` read-only audit recorded `4` mismatches (`mistral-large` and DeepSeek's retired `deepseek-chat`/`deepseek-reasoner` entries) and `14` unverified rows where live HTML omitted standard rate tables. Treat results as directional modeling, verify live provider pricing pages before committing budgets, and run a 50–100 prompt task eval before downgrading models.

### 3. Do I need an API key to try PromptBill?
No. Without `.env.local` keys, `POST /api/intake` falls back cleanly to our deterministic local parser and tags guessed fields with amber `Inferred` badges so you can review and adjust everything before relying on totals.

### 4. Why does Prompt Caching sometimes show `$0.00` when I have a repeated prefix?
Model downgrade runs first and selects the lowest base-cost eligible model. If that recommended model lists `cacheReadPer1M: null` (for example, `Mistral Small` or Groq-hosted Llama models), PromptBill sets caching savings to `$0.00` and displays an inline explanation instead of inventing a fake cache discount.

### 5. What is Meterline's 20% committed-capacity discount?
It is a flat `20%` discount applied strictly to your post-batch optimized spend—not your un-optimized flagship bill. In this demo, Meterline is a fictional provider used to illustrate committed-capacity upside (there is no external sales/booking checkout attached).
