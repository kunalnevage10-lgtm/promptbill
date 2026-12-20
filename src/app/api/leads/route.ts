import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { optimizeWorkload } from "../../../lib/costEngine";
import { sendReportEmail } from "../../../lib/email";
import { checkIpRateLimit, getClientIp } from "../../../lib/rateLimit";
import { leadSubmissionSchema } from "../../../lib/reportSchema";
import { insertReport, isSupabaseConfigured } from "../../../lib/supabaseRest";

const MAX_BODY_BYTES = 64 * 1024;
const LEADS_RATE_LIMIT = 5;
const LEADS_WINDOW_MS = 10 * 60 * 1000;

function getAppOrigin(request: Request): string {
  const configured = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  return new URL(request.url).origin;
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkIpRateLimit(ip, "leads", LEADS_RATE_LIMIT, LEADS_WINDOW_MS);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many report submissions from this IP. Please try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSec),
        },
      }
    );
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json({ error: "Could not read request body." }, { status: 400 });
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "Request body is too large." },
      { status: 413 }
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = leadSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue
          ? `${firstIssue.path.join(".") || "input"}: ${firstIssue.message}`
          : "Invalid lead submission payload.",
      },
      { status: 400 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Database is not configured on this environment (missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).",
      },
      { status: 503 }
    );
  }

  let report;
  try {
    // Recompute server-side so clients cannot forge savings figures.
    report = optimizeWorkload(parsed.data.lines);
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Could not calculate optimization report.",
      },
      { status: 400 }
    );
  }

  const id = crypto.randomBytes(9).toString("base64url");
  const isPriceDropAlert = report.isAlreadyEfficient;
  const origin = getAppOrigin(request);
  const path = `/r/${id}`;
  const reportUrl = `${origin}${path}`;

  try {
    await insertReport({
      id,
      lines_json: parsed.data.lines,
      summary_json: report,
      email: parsed.data.email,
      company: parsed.data.company,
      role: parsed.data.role,
      spend_band: parsed.data.spendBand,
      is_price_drop_alert: isPriceDropAlert,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Failed to save report: ${err.message}`
            : "Failed to save report.",
      },
      { status: 502 }
    );
  }

  const emailResult = await sendReportEmail({
    to: parsed.data.email,
    reportUrl,
    currentSpend: report.currentMonthlySpend,
    optimizedSpend: report.optimizedMonthlySpend,
    totalSavings: report.totalMonthlySavings,
    isPriceDropAlert,
  });

  return NextResponse.json(
    {
      id,
      url: path,
      emailStatus: emailResult.status,
      emailDetail: emailResult.detail,
      isPriceDropAlert,
    },
    { status: 201 }
  );
}
