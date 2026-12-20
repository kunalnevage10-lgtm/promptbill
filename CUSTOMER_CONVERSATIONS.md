# Customer Conversations & Community Discovery

This document separates **3 peer interviews conducted on 2026-12-20** from **real secondary community research** (`r/developersIndia`). No synthetic quotes, fabricated job titles, assumed channels, or unverified promotional pricing are included.

> **Segment disclosure:** All 3 respondents below are peers/friends using free-tier AI tools (not paid enterprise LLM API buyers). These interviews test comprehension, UX appeal, and perceived usefulness rather than active paid-bill willingness-to-pay (WTP). Channel, verbatim quotes, job titles, and exact spend figures were not captured and are intentionally left blank rather than invented.

---

## Conversation 1 — Komal

- **Date:** 2026-12-20
- **Initials / Name:** Komal
- **Segment / Spend:** Free-tier user (no paid LLM API spend)
- **Tools / Usage:** ChatGPT (OpenAI), used almost daily; hits usage limits very quickly.
- **Cost estimation pain:** Free-tier user — currently unfamiliar with API cost estimation.
- **Feedback on PromptBill (`https://promptbill-one.vercel.app`):** Opened the link; liked the cost-saving waterfall breakdown and found it useful.
- **Shareable report for a paid project:** No (does not currently have a paid project).
- **Channel / Verbatim quotes / Additional friction:** Not recorded.

## Conversation 2 — Nakul

- **Date:** 2026-12-20
- **Initials / Name:** Nakul
- **Segment / Spend:** Free-tier user (no paid LLM API spend)
- **Tools / Usage:** Gemini (free-tier usage context).
- **Cost estimation pain:** Similar to Komal — unfamiliar with paid API cost estimation.
- **Feedback on PromptBill:** Liked the Email & Shareable Report flow and found it useful.
- **Shareable report for a paid project:** No (similar to Komal; no current paid project).
- **Channel / Verbatim quotes / Additional friction:** Not recorded.

## Conversation 3 — Tejswini

- **Date:** 2026-12-20
- **Initials / Name:** Tejswini
- **Segment / Spend:** Free-tier user (no confirmed paid budget recorded)
- **Tools / Usage:** Gemini (free-tier usage context).
- **Cost estimation pain:** Unfamiliar with paid API cost estimation.
- **Feedback on PromptBill:** Also liked the shareable report feature.
- **Shareable report for a paid project:** Yes — mentioned having a project, though it is a team project (team-level context applies; no confirmed paid budget recorded).
- **Channel / Verbatim quotes / Additional friction:** Not recorded.

## Cross-Interview Synthesis & Honest Takeaway

- **What resonated:**
  - Sequential cost-saving waterfall breakdown (specifically highlighted by `1/3`: Komal).
  - Email & Shareable Report flow (specifically highlighted by `2/3`: Nakul and Tejswini).
- **Honest limitation & next step:** Because all 3 interviewees are free-tier users (mostly hitting usage limits rather than managing paid API bills), validating real willingness-to-pay requires follow-up interviews with paid API developers or engineering leads managing monthly LLM invoices.

---

## Secondary Community Research (Not counted toward the 3 interviews above)

### Thread 1 — `r/developersIndia` (LLM Cost-Management Discussion)

- **Date reviewed:** 2026-12-19
- **Platform:** Reddit (`r/developersIndia`)
- **My reply handle:** `Forward-Party9754`
- **Post URL:** https://www.reddit.com/r/developersIndia/comments/1ymtmdq/cant_afford_claude_best_cheap_ai_setup_for_a/
- **Share link:** https://www.reddit.com/r/developersIndia/s/C2V6dNLoBi (HTTP 301 resolves to comment `19u8trum0am2o` on post `1ymtmdq`; comment author not independently verified in-session)
- **Status:** Initial outreach reply posted; awaiting follow-up response (no new replies as of 2026-12-20)

#### Observed Pain Points

1. **Direct savings comparison gap (`Consistent-Dentist46`)**
   - Working on a company cost-saving project and specifically asked for more detail because of missing comparison visibility.
   - Verbatim excerpt:
     > "I am working on a company project for saving costs, glad I saw someone suggesting it. But I am lacking a comparison on how much it saves"
   - **How PromptBill addresses this:** Provides a sequential waterfall breakdown (`Downgrade → Routing → Caching → Batch → Meterline −20%`) and a per-line **Top 3 Eligible Models** comparison matrix showing baseline cost, quality tier, cache/batch support, and trade-off notes.
   - **Outreach sent:** Asked what the biggest gap is between test comparisons and real usage, and what makes cutting API spend hardest for their team right now.

2. **Budget constraints for student teams (Original Poster)**
   - Reported splitting smaller DeepSeek top-ups (`₹200–250` per member across a 4-person college team) combined with free tiers because frontier plans (Claude) were unaffordable, and asked for ways to conserve credits.
   - **Product takeaway:** Early-stage and student builders care about absolute monthly dollar/INR impact and clear model fallback choices before worrying about enterprise committed-capacity discounts.

3. **Regional payment friction (`ImplementCreative106`)**
   - Flagged that switching to lower-cost providers from India can be blocked by lack of UPI support and the need for international cards.
   - **Note:** Any informal promotional rates mentioned in replies were intentionally excluded from `src/lib/models.ts` because they are not verified against official provider pricing pages.

#### Takeaways Mapped to Product Decisions

- **Show apples-to-apples comparisons**, not just a single headline saving number (implemented via the Waterfall chart + Top 3 table).
- **Avoid double-counting discounts** so teams trust the projected number (implemented via sequential waterfall calculation in `costEngine.ts`).
- **Keep pricing transparent and auditable** by linking every model row directly to its official provider pricing page (`pricingUrl` in `models.ts`, tracked in `PRICING_SOURCES.md`).
