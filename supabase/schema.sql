-- PromptBill reports table
-- Access strictly via server-side SUPABASE_SERVICE_ROLE_KEY (bypasses RLS).
-- No anon/public policies are granted so PII (email, company, role) cannot be read directly from the browser.

create table if not exists public.reports (
  id text primary key,
  created_at timestamptz not null default now(),
  lines_json jsonb not null,
  summary_json jsonb not null,
  email text not null,
  company text,
  role text,
  spend_band text,
  is_price_drop_alert boolean not null default false
);

alter table public.reports enable row level security;

revoke all on table public.reports from anon, authenticated;
