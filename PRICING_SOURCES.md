# PromptBill — Pricing Sources & Assumptions

All catalog rates below mirror `src/lib/models.ts` (USD per 1M tokens) and serve as our initial baseline snapshot.

**Last updated:** 2026-12-18
**Verification note:** Live provider pages have not yet been audited against this snapshot. Before final submission, each provider page should be opened and confirmed (update `Status` to `Verified YYYY-MM-DD` and note any changed or retired models).

## Official Provider Pages
- **OpenAI:** https://openai.com/api/pricing/
- **Anthropic:** https://www.anthropic.com/pricing
- **Google Gemini:** https://ai.google.dev/gemini-api/docs/pricing
- **Mistral:** https://mistral.ai/pricing/
- **DeepSeek:** https://api-docs.deepseek.com/quick_start/pricing
- **Groq:** https://groq.com/pricing/

## Model Pricing Catalog (18 Models)

| Provider | Model ID | Display Name | Tier | Input ($/1M) | Output ($/1M) | Cache Read ($/1M) | Cache Write Mult. | Batch Discount | Status |
|---|---|---|---|---:|---:|---:|---:|---:|---|
| OpenAI | `gpt-4o` | GPT-4o | flagship | $2.50 | $10.00 | $1.25 | 1.0× | 50% | Pending live check |
| OpenAI | `gpt-4.1-mini` | GPT-4.1 Mini | mid | $0.40 | $1.60 | $0.10 | 1.0× | 50% | Pending live check |
| OpenAI | `gpt-4o-mini` | GPT-4o Mini | small | $0.15 | $0.60 | $0.075 | 1.0× | 50% | Pending live check |
| Anthropic | `claude-3-5-sonnet` | Claude 3.5 Sonnet | flagship | $3.00 | $15.00 | $0.30 | 1.25× | 50% | Pending live check |
| Anthropic | `claude-3-5-haiku` | Claude 3.5 Haiku | mid | $0.80 | $4.00 | $0.08 | 1.25× | 50% | Pending live check |
| Anthropic | `claude-3-haiku` | Claude 3 Haiku | small | $0.25 | $1.25 | $0.03 | 1.25× | 50% | Pending live check |
| Google | `gemini-2.5-pro` | Gemini 2.5 Pro | flagship | $1.25 | $10.00 | $0.3125 | 1.0× | 50% | Pending live check |
| Google | `gemini-2.5-flash` | Gemini 2.5 Flash | mid | $0.15 | $0.60 | $0.0375 | 1.0× | 50% | Pending live check |
| Google | `gemini-2.0-flash-lite` | Gemini 2.0 Flash-Lite | small | $0.075 | $0.30 | N/A | 1.0× | 50% | Pending live check |
| Mistral | `mistral-large` | Mistral Large | flagship | $2.00 | $6.00 | N/A | 1.0× | 50% | Pending live check |
| Mistral | `mistral-small` | Mistral Small | mid | $0.10 | $0.30 | N/A | 1.0× | 50% | Pending live check |
| Mistral | `ministral-8b` | Ministral 8B | small | $0.10 | $0.10 | N/A | 1.0× | 50% | Pending live check |
| DeepSeek | `deepseek-r1` | DeepSeek Reasoner (R1) | flagship | $0.55 | $2.19 | $0.14 | 1.0× | 0% | Pending live check |
| DeepSeek | `deepseek-chat` | DeepSeek Chat (V3) | mid | $0.27 | $1.10 | $0.07 | 1.0× | 0% | Pending live check |
| DeepSeek | `deepseek-chat-offpeak` | DeepSeek V3 (Off-Peak) | small | $0.135 | $0.55 | $0.035 | 1.0× | 0% | Pending live check |
| Groq (Llama) | `llama-3.3-70b-groq` | Llama 3.3 70B (Groq) | flagship | $0.59 | $0.79 | N/A | 1.0× | 50% | Pending live check |
| Groq (Llama) | `llama-4-scout-groq` | Llama 4 Scout 17B (Groq) | mid | $0.11 | $0.34 | N/A | 1.0× | 50% | Pending live check |
| Groq (Llama) | `llama-3.1-8b-groq` | Llama 3.1 8B Instant (Groq) | small | $0.05 | $0.08 | N/A | 1.0× | 50% | Pending live check |

## Cost Engine Modeling Assumptions
- **Waterfall order:** Downgrade → Smart Routing → Prompt Caching → Batch API → Meterline Committed Capacity (20% off optimized list price) to prevent double-counting.
- **Smart Routing split (`ROUTING_EASY_SHARE`):** Assumes 40% of requests can route to the cheapest `small`-tier model when the active model is not already `small` and `qualityRequirement !== "cheapest"`.
- **Caching scope:** Calculated only on the active model's non-routed traffic share; `cacheWriteMultiplier` is cataloged in `models.ts` for reference and write-overhead modeling (current v1 engine computes steady-state read savings only).
- **Batch pricing:** Applied only to the user-specified `batchableShare` on the post-caching cost, and only for models with `batchDiscount > 0`.
- **Meterline discount (`METERLINE_DISCOUNT`):** Flat 20% committed-capacity discount applied strictly to the post-batch optimized list spend (assignment parameter).
- **Not modeled in v1:** Long-context tiered pricing cliffs, reasoning/thinking token surcharges, image/audio tokens, cache TTL write amortization, or regional hosting surcharges.