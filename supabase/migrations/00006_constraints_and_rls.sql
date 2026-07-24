-- 00006_constraints_and_rls.sql
-- 1. Add missing unique constraints needed for upsert ON CONFLICT
-- 2. Fix recursive RLS policies on domain tables (same issue as 00005 fixed
--    for profiles/tenants/companies — all policies using subqueries on profiles
--    were causing infinite recursion)

-- ── Unique constraints ────────────────────────────────────────────────────────

-- comprobantes: natural key for SIRE upsert
alter table comprobantes
  add constraint comprobantes_natural_key
  unique (tenant_id, serie, numero, tipo_cp);

-- bank_movements: natural key for bank statement upsert
alter table bank_movements
  add constraint bank_movements_natural_key
  unique (tenant_id, nro_operacion, fecha);

-- ── Fix recursive RLS policies on domain tables ───────────────────────────────
-- These policies used (select tenant_id from profiles where id = auth.uid())
-- which triggered the same infinite recursion that 00005 fixed for core tables.
-- Replace with the get_my_tenant_id() SECURITY DEFINER function.

drop policy if exists tenant_isolation_contactables on contactables;
drop policy if exists tenant_isolation_comprobantes on comprobantes;
drop policy if exists tenant_isolation_bank_movements on bank_movements;
drop policy if exists sunat_credentials_tenant on sunat_credentials;
drop policy if exists reconciliations_tenant on reconciliations;

create policy tenant_isolation_contactables on contactables
  for all using (tenant_id = get_my_tenant_id());

create policy tenant_isolation_comprobantes on comprobantes
  for all using (tenant_id = get_my_tenant_id());

create policy tenant_isolation_bank_movements on bank_movements
  for all using (tenant_id = get_my_tenant_id());

create policy sunat_credentials_tenant on sunat_credentials
  for all using (tenant_id = get_my_tenant_id());

create policy reconciliations_tenant on reconciliations
  for all using (tenant_id = get_my_tenant_id());
