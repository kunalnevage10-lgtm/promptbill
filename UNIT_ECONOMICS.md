# PromptBill — Unit Economics & Path to $1M ARR

All figures below are **illustrative modeling assumptions** for planning the Meterline lead-gen funnel (Meterline is a fictional committed-capacity provider in this assignment).

## Core Customer Value & LTV Assumptions

- **Target paying customer monthly LLM spend (post-optimization list price):** **$15,000/mo** (blended Series A–B customer spending `$10k–$25k/mo` after model downgrade/routing/caching).
- **Meterline offer:** Flat **20% committed-capacity discount** on optimized list spend (`$12,000/mo` net billed to customer).
- **Meterline gross margin (assumed):** **15% of net billed revenue** (spread between wholesale reserved-GPU/provider commitments and discounted customer pricing) = **$1,800/mo gross profit** (`$21,600/yr` gross margin per customer).
  - *Alternative ARR definition:* If measuring **net SaaS/platform revenue** (margin/take-rate) rather than pass-through token GMV, each customer contributes **$21,600 ARR** in gross-margin-backed revenue (`$1,800 × 12`). This model uses **$21,600 net ARR / customer** so it does not inflate ARR with raw token pass-through.
- **Retention & churn:** **3.0% monthly logo churn** (~`33`-month average lifetime, or ~`28%` annual churn including downsizes/migrations).
- **Estimated LTV (gross-profit basis):**

```text
LTV = ($1,800 monthly gross profit) / 0.03 monthly churn = $60,000
```

At a healthy **3:1 LTV:CAC** ceiling, Meterline can spend up to **$20,000 CAC**—though self-serve/community lead-gen should aim far lower (`$1,500–$4,500`) to preserve payback under 3 months.

## Estimated CAC by GTM Channel

| Channel | Fully Loaded Monthly Effort / Cost | Qualified Calls / mo | Customers / mo | Est. CAC |
|---|---:|---:|---:|---:|
| Community & teardowns (`r/developersIndia`, `r/LLMDevs`, X/HN) | `$1,500` (founder/DevRel time) | `12` | `1.5` | **`$1,000`** |
| Organic SEO (model comparison & waterfall pages) | `$2,500` (content + eng maintenance) | `18` | `2.5` | **`$1,000`** |
| Share-link viral loop (`/r/[id]` OG cards forwarded internally) | `$300` (infra + email) | `8` | `1.5` | **`$200`** |
| Outbound targeted audits (Series A–B AI infra leads) | `$5,000` (AE/SE time + tooling) | `15` | `2.0` | **`$2,500`** |

**Blended CAC assumption:** **~$1,240** (~`0.7` months gross-margin payback; `~48:1` theoretical LTV:CAC before scaling sales headcount). In practice, adding dedicated AE salaries and enterprise onboarding would push blended CAC toward **`$4,000–$6,000`** (`2.2–3.3` months payback), which remains strong.

## Required Conversion Funnel (Break-Even & Profitable)

For every **1,000 completed PromptBill estimates**:
- **Estimate → Saved/Emailed Report (`POST /api/leads`):** **15%** (`150` leads)
- **Saved Report → Qualified Savings (`> $1,000/mo` CTA):** **30%** (`45` qualified leads)
- **Qualified Lead → Call Booked:** **20%** (`9` calls)
- **Call Booked → Paying Meterline Customer:** **25%** (`2.25` customers; **0.225%** end-to-end estimate→customer)

With `PromptBill` running costs capped at **`<= $150/mo`** (LLM intake capped at `$0.50/day` default + Vercel/Supabase/Resend free/starter tiers), even **1 closing customer every 2 months** covers infra and modest content costs comfortably.

## Step-by-Step Math to $1M ARR in 18 Months

- **Target:** `$1,000,000` net ARR (margin-backed, not pass-through tokens).
- **Customers needed at `$21,600` net ARR/customer:** `1,000,000 / 21,600 =` **`47` active customers** (accounting for ~`28%` annual churn over 18 months requires **~62 gross closed customers**, or **~3.5 new customers/month** average).
- **Monthly funnel required at `0.225%` estimate→customer:**
  - `3.5 / 0.00225 =` **`1,555` completed estimates/month** (`~52/day`)
  - **`233` saved reports/month** (`15%`)
  - **`70` qualified `$1,000+` reports/month** (`30%`)
  - **`14` booked calls/month** (`20%`)
  - **`3.5` closed customers/month** (`25%`)

## Sanity Check

Reaching `47` active customers in 18 months via a single calculator is **plausible only if** (a) organic SEO and shared `/r/[id]` links compound to `1,500+` estimates/month by month 9, and (b) sales follows up quickly on every `$1,000+` lead. If real-world conversion from report→call drops below `8%`, PromptBill alone will not hit `$1M` net ARR without pairing it with outbound sales or an invoice-upload gateway hook.
