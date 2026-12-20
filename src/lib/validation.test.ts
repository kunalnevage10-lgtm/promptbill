import { describe, expect, it } from "vitest";
import { optimizeWorkload } from "./costEngine";
import { checkIpRateLimit, getClientIp } from "./rateLimit";
import { leadSubmissionSchema, toPublicReport } from "./reportSchema";
import { validateIntakePayload } from "./schema";

const SAMPLE_LINE = {
  id: "line-1",
  label: "Support chat",
  currentModelId: "gpt-4o",
  requestsPerMonth: 50_000,
  avgInputTokens: 1_000,
  avgOutputTokens: 250,
  taskType: "chat" as const,
  qualityRequirement: "good_enough" as const,
  repeatedPrefixShare: 0.5,
  batchableShare: 0.2,
  inferredFields: ["avgInputTokens"],
};

describe("LLM intake output validation", () => {
  it("accepts a valid structured LLM intake response", () => {
    const result = validateIntakePayload({
      lines: [SAMPLE_LINE],
      notes: "Parsed cleanly.",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.lines).toHaveLength(1);
      expect(result.data.lines[0].currentModelId).toBe("gpt-4o");
    }
  });

  it("rejects hallucinated model IDs, out-of-range fields, and >10 lines", () => {
    const hallucinated = validateIntakePayload({
      lines: [{ ...SAMPLE_LINE, currentModelId: "gpt-99-imaginary" }],
    });
    expect(hallucinated.success).toBe(false);

    const outOfRange = validateIntakePayload({
      lines: [{ ...SAMPLE_LINE, repeatedPrefixShare: 1.5, avgInputTokens: 0 }],
    });
    expect(outOfRange.success).toBe(false);

    const tooManyLines = validateIntakePayload({
      lines: Array.from({ length: 11 }, (_, idx) => ({
        ...SAMPLE_LINE,
        id: `line-${idx + 1}`,
      })),
    });
    expect(tooManyLines.success).toBe(false);
  });
});

describe("leadSubmissionSchema & public report PII stripping", () => {
  it("accepts a valid lead submission and trims optional strings", () => {
    const result = leadSubmissionSchema.safeParse({
      email: "  founder@example.com  ",
      company: "  Acme AI  ",
      role: "   ",
      spendBand: "$2k–$10k/mo",
      lines: [SAMPLE_LINE],
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("founder@example.com");
      expect(result.data.company).toBe("Acme AI");
      expect(result.data.role).toBeUndefined();
      expect(result.data.spendBand).toBe("$2k–$10k/mo");
    }
  });

  it("rejects invalid emails, oversized strings, and >20 workload lines", () => {
    expect(
      leadSubmissionSchema.safeParse({
        email: "not-an-email",
        lines: [SAMPLE_LINE],
      }).success
    ).toBe(false);

    expect(
      leadSubmissionSchema.safeParse({
        email: "ok@example.com",
        company: "x".repeat(121),
        lines: [SAMPLE_LINE],
      }).success
    ).toBe(false);

    expect(
      leadSubmissionSchema.safeParse({
        email: "ok@example.com",
        lines: Array.from({ length: 21 }, (_, idx) => ({
          ...SAMPLE_LINE,
          id: `line-${idx + 1}`,
        })),
      }).success
    ).toBe(false);
  });

  it("strictly strips email, company, role, and spend_band in toPublicReport", () => {
    const summary = optimizeWorkload([SAMPLE_LINE]);
    const publicReport = toPublicReport({
      id: "AbCdEf123456",
      created_at: "2026-12-20T00:00:00.000Z",
      lines_json: [SAMPLE_LINE],
      summary_json: summary,
      email: "secret@company.com",
      company: "Secret Corp",
      role: "CTO",
      spend_band: "$10k–$50k/mo",
      is_price_drop_alert: false,
    });

    expect("email" in publicReport).toBe(false);
    expect("company" in publicReport).toBe(false);
    expect("role" in publicReport).toBe(false);
    expect("spend_band" in publicReport).toBe(false);
    expect(publicReport.id).toBe("AbCdEf123456");
    expect(publicReport.summary_json.currentMonthlySpend).toBe(summary.currentMonthlySpend);
  });
});

describe("rateLimit", () => {
  it("blocks requests after hitting limit and allows again after window reset", () => {
    const key = "test-window-reset";
    const ip = "203.0.113.42";
    const t0 = 1_700_000_000_000;

    const r1 = checkIpRateLimit(ip, key, 2, 60_000, t0);
    const r2 = checkIpRateLimit(ip, key, 2, 60_000, t0 + 1_000);
    const r3 = checkIpRateLimit(ip, key, 2, 60_000, t0 + 2_000);

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(1);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(0);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
    expect(r3.retryAfterSec).toBe(58);

    const afterReset = checkIpRateLimit(ip, key, 2, 60_000, t0 + 60_001);
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.remaining).toBe(1);
  });

  it("extracts the first IP from x-forwarded-for, then x-real-ip, then unknown", () => {
    const reqForwarded = new Request("http://localhost/api/intake", {
      headers: { "x-forwarded-for": "198.51.100.10, 10.0.0.1" },
    });
    expect(getClientIp(reqForwarded)).toBe("198.51.100.10");

    const reqReal = new Request("http://localhost/api/intake", {
      headers: { "x-real-ip": "192.0.2.5" },
    });
    expect(getClientIp(reqReal)).toBe("192.0.2.5");

    const reqNone = new Request("http://localhost/api/intake");
    expect(getClientIp(reqNone)).toBe("unknown");
  });
});
