# Customer Conversations & Community Discovery

This document separates **real secondary community research** from the **3 required live developer/founder interviews**. No synthetic interviews, fabricated quotes, or unverified promotional pricing are included.

---

## Conversation 1 — [PENDING REAL INTERVIEW]

- **Date:** `[YYYY-MM-DD]`
- **Initials:** `[e.g. A.K.]`
- **Role:** `[e.g. Staff AI Engineer / CTO]`
- **Company stage:** `[e.g. Seed / Series A, headcount]`
- **Monthly LLM spend:** `[$ amount / providers]`
- **Direct quotes (3+ verbatim):**
  1. `"[QUOTE 1]"`
  2. `"[QUOTE 2]"`
  3. `"[QUOTE 3]"`
- **Most surprising insight:** `[PENDING]`
- **Product change made or queued from this call:** `[PENDING]`

## Conversation 2 — [PENDING REAL INTERVIEW]

- **Date:** `[YYYY-MM-DD]`
- **Initials:** `[e.g. R.S.]`
- **Role:** `[e.g. Head of Platform]`
- **Company stage:** `[e.g. Series A B2B SaaS]`
- **Monthly LLM spend:** `[$ amount / providers]`
- **Direct quotes (3+ verbatim):**
  1. `"[QUOTE 1]"`
  2. `"[QUOTE 2]"`
  3. `"[QUOTE 3]"`
- **Most surprising insight:** `[PENDING]`
- **Product change made or queued from this call:** `[PENDING]`

## Conversation 3 — [PENDING REAL INTERVIEW]

- **Date:** `[YYYY-MM-DD]`
- **Initials:** `[e.g. M.P.]`
- **Role:** `[e.g. Technical Founder]`
- **Company stage:** `[e.g. Bootstrapped / Pre-seed]`
- **Monthly LLM spend:** `[$ amount / providers]`
- **Direct quotes (3+ verbatim):**
  1. `"[QUOTE 1]"`
  2. `"[QUOTE 2]"`
  3. `"[QUOTE 3]"`
- **Most surprising insight:** `[PENDING]`
- **Product change made or queued from this call:** `[PENDING]`

---

## Secondary Community Research (Not counted toward the 3 live interviews)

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
