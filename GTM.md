# PromptBill — Go-to-Market Plan

## Target User

**Primary persona:** Head of Platform / Staff AI Engineer (or technical CTO) at a **Series A–B B2B SaaS company (15–80 employees)** running 2–5 production LLM features (support chat, RAG QA, classification, summarisation) spending **$5,000–$30,000/month** across OpenAI, Anthropic, or Google APIs. They own inference reliability and cloud spend, report LLM gross-margin pressure to finance, and can approve a model-routing experiment without a six-month procurement cycle.

## Trigger Moment

Their monthly OpenAI or Anthropic invoice spikes unexpectedly after shipping a RAG feature or launching a higher-usage tier—prompting a Slack message from the CFO asking why AI COGS doubled while revenue grew 20%. Within an hour, the engineer Googles *"OpenAI vs Gemini Flash RAG cost calculator"*, *"LLM prompt caching savings without double counting"*, or *"how to reduce Claude API bill before board meeting"*. They need a defensible waterfall breakdown they can paste into Slack or a Notion memo, not another generic token multiplier.

## Channels & Communities

- **Reddit:** `r/developersIndia` (initial outreach already posted on a real LLM cost-comparison thread), `r/LocalLLaMA`, `r/LLMDevs`, and `r/SaaS`.
- **Newsletters & Dev Media:** Replies and guest teardown submissions to *Latent Space*, *TLDR AI*, and *Ben's Bites* engineering threads.
- **Discords & Slack Groups:** MLOps Community (`#cost-optimization`), LangChain / LlamaIndex Discords, and OpenRouter / AI Engineer community channels.
- **X / LinkedIn:** Short public teardown posts sharing a real `/r/[id]` OG card comparing a naive calculator (double-counted 85% "savings") against PromptBill's sequential waterfall.

## 30-Day Plan for First 100 Users ($0 Paid Budget)

- **Days 1–7 (Seeded Teardowns, target: 20 users):** Publish 3 concrete workload teardowns (Support Chat + Triage, RAG QA + Summaries, PR Review Coding) as shareable `/r/[id]` links on X, LinkedIn, and `r/LLMDevs`—leading with the exact math showing why caching applies only to non-routed traffic.
- **Days 8–14 (Community Audits, target: 45 cumulative):** Answer 10–15 live cost threads across `r/developersIndia`, `r/SaaS`, and MLOps Community Discord by pasting the user's stated workload into PromptBill, replying with the stripped `/r/[id]` link, and asking what production constraint (latency, ZDR, UPI/cards) blocked switching.
- **Days 15–21 (Founder & Infra-Lead DMs, target: 75 cumulative):** Send 25 direct messages to engineering leads posting about LLM bills or hiring AI infra engineers, offering a free 2-minute PromptBill teardown using their public product features (no cold pitch—just the report link).
- **Days 22–30 (Partner & Repo Loop, target: 100 cumulative):** Open a tiny "LLM bill checklist" post on Hacker News (`Show HN`) and invite early users to forward their shareable `/r/[id]` link to finance/CTO stakeholders via the **Copy Markdown Summary** button.

## Meterline's Unfair Distribution Channel

**Meterline Gateway Invoice-to-Waterfall Analyzer:** Unlike standalone calculators, Meterline (as an inference/committed-capacity gateway) sits in the actual billing path. During onboarding or a free API-key shadow audit, Meterline can ingest a customer's real 30-day token usage logs—auto-populating `requestsPerMonth`, `avgInputTokens`, `avgOutputTokens`, and actual prefix-cache hit rates—and emit a live PromptBill report showing exact committed-capacity savings against verified traffic. Standalone calculators cannot access real prefix-reuse ratios or convert a report straight into a single-flag gateway discount.

## Good Week-1 Numbers

- **120** unique visitors from teardown posts and community replies
- **45** completed estimates (at least one edited or parsed workload line; ~38%)
- **12** saved/emailed reports (`/api/leads` submissions; ~27% of estimators)
- **4** reports with `totalMonthlySavings > $1,000` triggering the Meterline CTA (~33% of saved reports)
- **3** inbound replies or qualified discovery conversations from engineering leads
