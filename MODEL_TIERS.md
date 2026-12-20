# PromptBill — Model Tiers & Quality Mapping

This document mirrors the exact `tier` and `qualityScore` matrix in `src/lib/models.ts` and the eligibility logic in `src/lib/costEngine.ts`.

**Last updated:** 2026-12-20
**Status note:** All `1 / 2 / 3` task scores below are **heuristic capability priors**, not verified external leaderboard rankings. No external benchmark scores were fetched directly in-session; every row explicitly distinguishes provider doc pages checked on `2026-12-20` (for model-listing confirmation only) from heuristic tier scoring.

## Score Scale & Thresholds

| Score | Label in UI (`costEngine.ts`) | Quality Requirement Satisfied | Typical Use |
|---:|---|---|---|
| **3** | Frontier | `frontier`, `good_enough`, `cheapest` | Complex reasoning, high-stakes code, multi-step agents, ambiguous queries |
| **2** | Mid-Tier / Strong | `good_enough`, `cheapest` | Production chat, standard RAG QA, structured extraction, routine summarisation |
| **1** | Budget / Fast | `cheapest` | High-volume triage, simple routing, latency-sensitive low-risk prompts |

*Engine rule:* For any workload line, `optimizeWorkloadLine()` filters models where `qualityScore[taskType] >= requiredScore`, selects the lowest-cost eligible model, and then (if the active model is not already `small` and `qualityRequirement !== "cheapest"`) estimates smart routing of `40%` (`ROUTING_EASY_SHARE`) of requests to the lowest-cost `small`-tier model.

## Task-by-Task Quality Matrix (18 Models)

| Provider | Model ID | Tier | Chat | Class./Extract | Summarisation | Code Gen | RAG QA | Agentic | Source / Verification Status |
|---|---|---|---:|---:|---:|---:|---:|---:|---|
| OpenAI | `gpt-4o` | flagship | 3 | 3 | 3 | 3 | 3 | 3 | Heuristic prior (no external benchmark fetched; provider link: https://developers.openai.com/api/docs/pricing) |
| OpenAI | `gpt-4.1-mini` | mid | 2 | 3 | 3 | 2 | 2 | 2 | Heuristic prior (fine-tuning row marked Deprecated in 2026-12-20 HTML check) |
| OpenAI | `gpt-4o-mini` | small | 1 | 2 | 2 | 1 | 1 | 1 | Heuristic prior (no external benchmark fetched) |
| Anthropic | `claude-3-5-sonnet` | flagship | 3 | 3 | 3 | 3 | 3 | 3 | Heuristic prior (absent from `platform.claude.com/docs/en/about-claude/pricing` on 2026-12-20) |
| Anthropic | `claude-3-5-haiku` | mid | 2 | 3 | 2 | 2 | 2 | 2 | Heuristic prior (absent from current pricing table on 2026-12-20) |
| Anthropic | `claude-3-haiku` | small | 1 | 2 | 2 | 1 | 1 | 1 | Heuristic prior (absent from current pricing table on 2026-12-20) |
| Google | `gemini-2.5-pro` | flagship | 3 | 3 | 3 | 3 | 3 | 3 | Heuristic prior (text row absent from `aistudio.google.com/docs/pricing` on 2026-12-20) |
| Google | `gemini-2.5-flash` | mid | 2 | 3 | 3 | 2 | 2 | 2 | Heuristic prior (text row absent from `aistudio.google.com/docs/pricing` on 2026-12-20) |
| Google | `gemini-2.0-flash-lite` | small | 1 | 2 | 2 | 1 | 1 | 1 | Heuristic prior (`0` occurrences on `aistudio.google.com/docs/pricing` on 2026-12-20) |
| Mistral | `mistral-large` | flagship | 3 | 3 | 3 | 2 | 3 | 2 | Heuristic prior (https://mistral.ai/pricing/ fetched 2026-12-20 lists Mistral Large 4 for coding/general tasks) |
| Mistral | `mistral-small` | mid | 2 | 2 | 2 | 1 | 2 | 1 | Heuristic prior (https://mistral.ai/pricing/ fetched 2026-12-20 notes Mistral Small for cost-sensitive projects) |
| Mistral | `ministral-8b` | small | 1 | 2 | 1 | 1 | 1 | 1 | Heuristic prior (absent from fetched HTML of https://mistral.ai/pricing/) |
| DeepSeek | `deepseek-r1` | flagship | 3 | 3 | 3 | 3 | 3 | 3 | Heuristic prior (`deepseek-reasoner` absent from https://api-docs.deepseek.com/quick_start/pricing on 2026-12-20) |
| DeepSeek | `deepseek-chat` | mid | 2 | 3 | 3 | 2 | 2 | 2 | Heuristic prior (`deepseek-chat` absent from official pricing page on 2026-12-20) |
| DeepSeek | `deepseek-chat-offpeak` | small | 1 | 2 | 2 | 1 | 1 | 1 | Heuristic prior (off-peak window confirmed conceptually on official page; ID replaced by `deepseek-flash`) |
| Groq (Llama) | `llama-3.3-70b-groq` | flagship | 2 | 3 | 3 | 2 | 2 | 2 | Heuristic prior (https://console.groq.com/docs/models lists `llama-3.3-70b-versatile` as Enterprise) |
| Groq (Llama) | `llama-4-scout-groq` | mid | 2 | 2 | 2 | 1 | 2 | 1 | Heuristic prior (absent from fetched HTML of https://console.groq.com/docs/models) |
| Groq (Llama) | `llama-3.1-8b-groq` | small | 1 | 2 | 1 | 1 | 1 | 1 | Heuristic prior (https://console.groq.com/docs/models lists `llama-3.1-8b-instant` as Enterprise) |

## Key Rationale & Limitations
- **Why structured tasks (`classification_extraction`, `summarisation`) score higher on mid/small models:** Fixed-schema extraction and extractive summaries generally tolerate smaller models far better than open-ended coding or multi-step tool calling.
- **Why `llama-3.3-70b-groq` is `flagship` tier yet scores `2` on chat/code/agentic:** Within Groq's hosted Llama lineup it is the largest tier option, while open-weight 70B models are conservatively capped at `2` pending task-specific evaluation.
- **Why `deepseek-r1` often wins frontier cost checks:** At its snapshot rate (`$0.55` in / `$2.19` out per 1M tokens) it undercuts proprietary flagships on cost, with `batchDiscount: 0` in `models.ts`.
- **Known v1 limitation — eval requirement:** Any recommended downgrade should be tested against a 50–100 prompt task-specific eval set before production cutover.
- **Known v1 limitation — provider/compliance filters:** Data residency, zero-data-retention (ZDR), latency SLAs, and reasoning-token billing are not factored into automatic filtering.

## External Leaderboards to Audit Manually (Not Fetched In-Session)
No unverified scores from these sites are cited above; cross-check manually before changing `qualityScore`:
- **LMArena / Chatbot Arena:** https://lmarena.ai/
- **Artificial Analysis:** https://artificialanalysis.ai/
- **SWE-bench:** https://www.swebench.com/
- **LiveCodeBench:** https://livecodebench.github.io/
