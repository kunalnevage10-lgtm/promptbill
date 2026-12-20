export interface SendReportEmailInput {
  to: string;
  reportUrl: string;
  currentSpend: number;
  optimizedSpend: number;
  totalSavings: number;
  isPriceDropAlert: boolean;
}

export interface SendReportEmailResult {
  status: "sent" | "skipped" | "failed";
  detail?: string;
}

function formatUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const decimals = Math.abs(safe) >= 1000 ? 0 : 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export async function sendReportEmail(
  input: SendReportEmailInput
): Promise<SendReportEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: "skipped",
      detail: "RESEND_API_KEY is not configured.",
    };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || "PromptBill <onboarding@resend.dev>";

  const subject = input.isPriceDropAlert
    ? `Your PromptBill Price-Drop Tracking Link (${formatUsd(input.currentSpend)}/mo baseline)`
    : `Your PromptBill Report: Save ${formatUsd(input.totalSavings)}/mo`;

  const headline = input.isPriceDropAlert
    ? "Your LLM workload is already efficient."
    : `Modeled savings: ${formatUsd(input.totalSavings)}/month`;

  const text = [
    headline,
    "",
    `Current Monthly Spend: ${formatUsd(input.currentSpend)}`,
    `Optimized Spend (API Levers): ${formatUsd(input.optimizedSpend)}`,
    `Total Monthly Savings (incl. Meterline -20%): ${formatUsd(input.totalSavings)}`,
    "",
    `View and share your report (email/company stripped):`,
    input.reportUrl,
    "",
    "Rates are modeled from the PromptBill catalog snapshot; verify live provider pricing before budget changes.",
  ].join("\n");

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;color:#0f172a;line-height:1.5;">
      <h2 style="margin:0 0 8px;font-size:20px;">${headline}</h2>
      <p style="margin:0 0 16px;font-size:14px;color:#475569;">
        Here is your shareable PromptBill breakdown. Your email, company, and role are never displayed on the public link.
      </p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:14px;">
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#475569;">Current Monthly Spend</td>
          <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${formatUsd(input.currentSpend)}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#475569;">Optimized Spend (API Levers)</td>
          <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${formatUsd(input.optimizedSpend)}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#065f46;font-weight:600;">Total Monthly Savings (incl. Meterline −20%)</td>
          <td style="padding:8px 0;text-align:right;color:#065f46;font-weight:700;">${formatUsd(input.totalSavings)}</td>
        </tr>
      </table>
      <p style="margin:0 0 20px;">
        <a href="${input.reportUrl}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:600;">Open Shareable Report</a>
      </p>
      <p style="margin:0;font-size:12px;color:#64748b;">
        Or copy this link: <a href="${input.reportUrl}" style="color:#4f46e5;">${input.reportUrl}</a>
      </p>
    </div>
  `;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject,
        text,
        html,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      return {
        status: "failed",
        detail: `Resend API returned HTTP ${response.status}.`,
      };
    }

    return { status: "sent" };
  } catch (err) {
    return {
      status: "failed",
      detail: err instanceof Error ? err.message : "Email request failed.",
    };
  }
}
