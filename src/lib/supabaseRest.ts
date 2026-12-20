import {
  PublicReport,
  REPORT_ID_PATTERN,
  StoredReportRow,
  toPublicReport,
} from "./reportSchema";

function getSupabaseConfig(): { url: string; serviceRoleKey: string } | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) return null;
  return { url, serviceRoleKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export interface InsertReportInput {
  id: string;
  lines_json: StoredReportRow["lines_json"];
  summary_json: StoredReportRow["summary_json"];
  email: string;
  company?: string;
  role?: string;
  spend_band?: string;
  is_price_drop_alert: boolean;
}

export async function insertReport(row: InsertReportInput): Promise<PublicReport> {
  const config = getSupabaseConfig();
  if (!config) {
    throw new Error("Supabase is not configured (missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).");
  }

  const response = await fetch(`${config.url}/rest/v1/reports`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      id: row.id,
      lines_json: row.lines_json,
      summary_json: row.summary_json,
      email: row.email,
      company: row.company ?? null,
      role: row.role ?? null,
      spend_band: row.spend_band ?? null,
      is_price_drop_alert: row.is_price_drop_alert,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`Supabase insert failed with HTTP ${response.status}.`);
  }

  const rows = (await response.json()) as StoredReportRow[];
  const inserted = rows[0];
  if (!inserted) {
    return toPublicReport({
      id: row.id,
      created_at: new Date().toISOString(),
      lines_json: row.lines_json,
      summary_json: row.summary_json,
      is_price_drop_alert: row.is_price_drop_alert,
    });
  }

  return toPublicReport(inserted);
}

export async function getPublicReportById(id: string): Promise<PublicReport | null> {
  if (!REPORT_ID_PATTERN.test(id)) return null;

  const config = getSupabaseConfig();
  if (!config) return null;

  const query = `id=eq.${encodeURIComponent(id)}&select=id,created_at,lines_json,summary_json,is_price_drop_alert&limit=1`;
  const response = await fetch(`${config.url}/rest/v1/reports?${query}`, {
    method: "GET",
    headers: {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`Supabase lookup failed with HTTP ${response.status}.`);
  }

  const rows = (await response.json()) as StoredReportRow[];
  const row = rows[0];
  if (!row) return null;

  return toPublicReport(row);
}
