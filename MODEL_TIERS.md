# PromptBill — Model Tiers & Quality Mapping

This document mirrors the exact `tier` and `qualityScore` matrix in `src/lib/models.ts` and the eligibility logic in `src/lib/costEngine.ts`.

**Last updated:** 2026-12-18
**Status note:** Current `1 / 2 / 3` task scores are initial heuristic capability priors designed to keep routing and downgrade math deterministic. No unverified external benchmark scores are claimed here; before final submission, cross-check each assignment against official model cards and public leaderboards (e.g., Chatbot Arena / LMArena, Artificial Analysis, SWE-bench / LiveCodeBench) and adjust scores if needed.

## Score Scale & Thresholds

| Score | Label in UI (`costEngine.ts`) | Quality Requirement Satisfied | Typical Use |
|---:|---|---|---|
| **3** | Frontier | `frontier`, `good_enough`, `cheapest` | Complex reasoning, high-stakes code, multi-step agents, ambiguous queries |
| **2** | Mid-Tier / Strong | `good_enough`, `cheapest` | Production chat, standard RAG QA, structured extraction, routine summarisation |
| **1** | Budget / Fast | `cheapest` | High-volume triage, simple routing, latency-sensitive low-risk prompts |

*Engine rule:* For any workload line, `optimizeWorkloadLine()` filters models where `qualityScore[taskType] >= requiredScore`, selects the lowest-cost eligible model, and then (if the active model is not already `small` and `qualityRequirement !== "cheapest"`) estimates smart routing of `40%` (`ROUTING_EASY_SHARE`) of requests to the lowest-cost `small`-tier model.

## Task-by-Task Quality Matrix (18 Models)

| Provider | Model ID | Tier | Chat | Classification / Extraction | Summarisation | Code Generation | RAG QA | Agentic Multi-Step |
|---|---|---|---:|---:|---:|---:|---:|---:|
| OpenAI | `gpt-4o` | flagship | 3 | 3 | 3 | 3 | 3 | 3 |
| OpenAI | `gpt-4.1-mini` | mid | 2 | 3 | 3 | 2 | 2 | 2 |
| OpenAI | `gpt-4o-mini` | small | 1 | 2 | 2 | 1 | 1 | 1 |
| Anthropic | `claude-3-5-sonnet` | flagship | 3 | 3 | 3 | 3 | 3 | 3 |
| Anthropic | `claude-3-5-haiku` | mid | 2 | 3 | 2 | 2 | 2 | 2 |
| Anthropic | `claude-3-haiku` | small | 1 | 2 | 2 | 1 | 1 | 1 |
| Google | `gemini-2.5-pro` | flagship | 3 | 3 | 3 | 3 | 3 | 3 |
| Google | `gemini-2.5-flash` | mid | 2 | 3 | 3 | 2 | 2 | 2 |
| Google | `gemini-2.0-flash-lite` | small | 1 | 2 | 2 | 1 | 1 | 1 |
| Mistral | `mistral-large` | flagship | 3 | 3 | 3 | 2 | 3 | 2 |
| Mistral | `mistral-small` | mid | 2 | 2 | 2 | 1 | 2 | 1 |
| Mistral | `ministral-8b` | small | 1 | 2 | 1 | 1 | 1 | 1 |
| DeepSeek | `deepseek-r1` | flagship | 3 | 3 | 3 | 3 | 3 | 3 |
| DeepSeek | `deepseek-chat` | mid | 2 | 3 | 3 | 2 | 2 | 2 |
| DeepSeek | `deepseek-chat-offpeak` | small | 1 | 2 | 2 | 1 | 1 | 1 |
| Groq (Llama) | `llama-3.3-70b-groq` | flagship | 2 | 3 | 3 | 2 | 2 | 2 |
| Groq (Llama) | `llama-4-scout-groq` | mid | 2 | 2 | 2 | 1 | 2 | 1 |
| Groq (Llama) | `llama-3.1-8b-groq` | small | 1 | 2 | 1 | 1 | 1 | 1 |

## Key Rationale & Limitations
- **Why structured tasks (`classification_extraction`, `summarisation`) score higher on mid/small models:** Fixed-schema extraction and extractive summaries generally tolerate smaller models far better than open-ended coding or multi-step tool calling, which matches real-world LLM downgrade patterns.
- **Why `llama-3.3-70b-groq` is `flagship` tier yet scores `2` on chat/code/agentic:** Within Groq's hosted Llama lineup it is the largest tier option, while open-weight 70B models typically trail top proprietary frontier models on complex multi-step reasoning and difficult coding benchmarks.
- **Why `deepseek-r1` often wins frontier cost checks:** At its snapshot rate (`$0.55` in / `$2.19` out per 1M tokens) it undercuts proprietary flagships on cost, so teams with latency, data-residency, or batch-API requirements should validate trade-offs rather than blindly switching (note: `batchDiscount: 0` in `models.ts`).
- **Known v1 limitation — eval requirement:** Any recommended downgrade should be tested against a 50–100 prompt task-specific eval set before production cutover.
- **Known v1 limitation — provider/compliance filters:** Data residency, zero-data-retention (ZDR), latency SLAs, and reasoning-token billing (e.g., hidden thinking tokens) are not yet factored into automatic filtering.

## Benchmark References to Audit Before Submission
- **LMArena / Chatbot Arena:** https://lmarena.ai/
- **Artificial Analysis (price, speed, intelligence):** https://artificialanalysis.ai/
- **SWE-bench (coding / agentic):** https://www.swebench.com/
- **LiveCodeBench (code generation):** https://livecodebench.github.io/
- **Provider model cards & docs:** Linked per provider in `PRICING_SOURCES.md`