import { z } from "zod";
import type { OptimizationReport } from "./costEngine";
import { ValidatedWorkloadLine, workloadLineSchema } from "./schema";

export const SPEND_BANDS = [
  "<$500/mo",
  "$500–$2k/mo",
  "$2k–$10k/mo",
  "$10k–$50k/mo",
  "$50k+/mo",
] as const;

export type SpendBand = (typeof SPEND_BANDS)[number];

export const REPORT_ID_PATTERN = /^[A-Za-z0-9_-]{8,32}$/;

const optionalTrimmedString = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

export const leadSubmissionSchema = z.object({
  email: z.string().trim().min(1, "Email is required").max(254).email("Enter a valid email address"),
  company: optionalTrimmedString(120),
  role: optionalTrimmedString(120),
  spendBand: z
    .union([z.enum(SPEND_BANDS), z.literal("")])
    .optional()
    .transform((value) => (value ? value : undefined)),
  lines: z.array(workloadLineSchema).min(1, "Add at least one workload line").max(20),
});

export type LeadSubmission = z.infer<typeof leadSubmissionSchema>;

export interface StoredReportRow {
  id: string;
  created_at: string;
  lines_json: ValidatedWorkloadLine[];
  summary_json: OptimizationReport;
  email?: string;
  company?: string | null;
  role?: string | null;
  spend_band?: string | null;
  is_price_drop_alert: boolean;
}

export interface PublicReport {
  id: string;
  created_at: string;
  lines_json: ValidatedWorkloadLine[];
  summary_json: OptimizationReport;
  is_price_drop_alert: boolean;
}

/**
 * Strips all PII (email, company, role, spend_band) so public report pages
 * and OG images never expose lead metadata.
 */
export function toPublicReport(row: StoredReportRow): PublicReport {
  return {
    id: row.id,
    created_at: row.created_at,
    lines_json: row.lines_json,
    summary_json: row.summary_json,
    is_price_drop_alert: Boolean(row.is_price_drop_alert),
  };
}
