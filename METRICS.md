# PromptBill — Metrics & Instrumentation Plan

## North Star Metric

**Qualified Shareable Reports Created per Month (`QSR/mo`):** the count of saved `/r/[id]` reports (`POST /api/leads`) with `totalMonthlySavings >= $1,000/mo`.

DAU is the wrong metric for a cost calculator—teams audit LLM bills once a quarter or after an invoice spike, not daily. A single saved `$1,000+` report that gets shared with a CTO or CFO indicates genuine pain, completed modeling, and sales-ready intent for Meterline.

## 3 Input Metrics Driving It

1. **Estimate Completion Rate:** `%` of sessions that parse plain English or edit at least one workload field and view the waterfall (`>= 35%` target).
2. **Report Save Rate:** `%` of completed estimates that submit `SaveReportCard` (`>= 15%` target; splits between `$1,000+` savings reports and `< $50/mo` price-drop signups).
3. **Share-to-Estimate Viral Ratio:** new estimator sessions originating from a `/r/[id]` *"Run your own estimate"* CTA divided by total saved reports (`>= 0.25` target).

## First Instrumentation Events to Add

Ship these 5 events first (e.g., PostHog or Plausible custom events—never send `email`, `company`, or raw prompt text in analytics payloads):

| Event Name | Properties |
|---|---|
| `intake_submitted` | `mode` (`"ai" \| "fallback"`), `provider`, `line_count`, `used_preset` (bool), `char_length_bucket` |
| `workload_edited` | `field` (`currentModelId \| requestsPerMonth \| ...`), `cleared_inferred` (bool), `total_lines` |
| `summary_copied` | `export_type` (`"markdown_summary" \| "share_link"`), `savings_bucket`, `line_count` |
| `report_saved` | `is_price_drop_alert` (bool), `show_meterline_cta` (bool), `spend_band`, `email_status`, `savings_bucket` |
| `shared_report_viewed` | `report_id`, `is_price_drop_alert` (bool), `referrer_domain` |

## Pivot / Direction-Change Threshold

After **200 completed estimates** (or **30 days live**, whichever comes first):

- If **Report Save Rate `< 5%`** (fewer than `10` saved reports per `200` estimates) **OR** fewer than **`2` of `20` qualified `$1,000+` leads reply** to follow-up, **pivot the intake UX** away from manual/plain-English estimation toward a **CSV / JSON provider invoice upload** (OpenAI/Anthropic billing export), where teams get zero-friction verified numbers rather than typing token guesses.
