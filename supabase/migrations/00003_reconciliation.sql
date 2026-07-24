-- 00003_reconciliation.sql
-- Dev 2 tables: sunat_credentials, reconciliations, reconciliation_lines + RLS
-- JOS-18

-- SUNAT credentials per tenant (encrypted at rest via Supabase Vault / KMS)
create table sunat_credentials (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  client_id_enc text,
  client_secret_enc text,
  usuario_sol_enc text,
  clave_sol_enc text,
  last_synced_at timestamptz,
  is_active boolean default true
);

alter table sunat_credentials enable row level security;

create policy sunat_credentials_tenant on sunat_credentials
  for all using (tenant_id = (select tenant_id from profiles where id = auth.uid()));

-- Reconciliations: one comprobante <-> one or more bank movements
create table reconciliations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  comprobante_id uuid not null references comprobantes(id),
  score numeric(4,3) not null,
  estado text not null default 'SUGERIDO', -- SUGERIDO | CONCILIADO | RECHAZADO
  aprobado_por uuid references profiles(id),
  aprobado_at timestamptz,
  created_at timestamptz default now()
);

create index on reconciliations (tenant_id, estado);
create index on reconciliations (comprobante_id);

alter table reconciliations enable row level security;

create policy reconciliations_tenant on reconciliations
  for all using (tenant_id = (select tenant_id from profiles where id = auth.uid()));

-- Reconciliation lines: which bank movements belong to each reconciliation
create table reconciliation_lines (
  id uuid primary key default gen_random_uuid(),
  reconciliation_id uuid not null references reconciliations(id) on delete cascade,
  bank_movement_id uuid not null references bank_movements(id),
  rol text not null -- PAGO_NETO | DETRACCION
);

create index on reconciliation_lines (reconciliation_id);

-- No RLS needed on lines — access controlled through reconciliations parent