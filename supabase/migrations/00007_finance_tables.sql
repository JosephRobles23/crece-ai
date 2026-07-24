-- 00007_finance_tables.sql
-- Finance and reports tables: export_jobs + RLS policies
-- Owner: Dev 3 (Analítica y Producto)

-- Export jobs
create table export_jobs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  report_type text not null,         -- aging | cashflow
  format text not null,              -- xlsx
  status text not null default 'PENDING', -- PENDING | COMPLETED | FAILED
  file_path text,                    -- local file path in DEV or Supabase Storage path in PROD
  filter jsonb,
  created_at timestamptz default now()
);

-- Enable RLS on export_jobs
alter table export_jobs enable row level security;

-- Tenant isolation policy
create policy tenant_isolation_export_jobs on export_jobs
  for all using (tenant_id = get_my_tenant_id());
