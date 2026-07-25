-- 00016_tenant_settings.sql
-- Per-tenant product settings, including the AI model feature-flags that drive
-- the model router (on-device Gemma E2B/E4B vs. server "grande").
-- Owner: Dev 1 (shared/platform table — append-only migrations)
--
-- feature_flags schema (one key per flaggable component):
--   supervisor    : "auto" | "grande"     -- routing/intent classification
--   conciliacion  : "auto" | "grande"     -- reconciliation reasoning (writes stay server+human)
--   cashflow      : "auto" | "grande"     -- read-only analysis (best on-device/offline candidate)
--   ingesta       : "grande"              -- server-only (SIRE/bank/network) — locked
--   ocr           : "gemma" | "openai"    -- server-only vision model selector
--
-- "auto" = let the device-capability router pick E2B (mobile) / E4B (desktop)
--          with a server ("grande") fallback. The admin never picks E2B vs E4B.
-- Default posture (Q6): "grande" everywhere; on-device is opt-in. Offline
-- read-only still degrades to local by the router precedence rule (Q4).

create table tenant_settings (
  tenant_id     uuid primary key references tenants(id) on delete cascade,
  feature_flags jsonb not null default '{}'::jsonb,
  updated_at    timestamptz not null default now(),
  updated_by    uuid references auth.users(id)
);

alter table tenant_settings enable row level security;

-- Any authenticated user in the tenant may READ the settings (the frontend
-- router needs them to decide placement on every request).
create policy tenant_settings_select on tenant_settings
  for select using (
    tenant_id = (select tenant_id from profiles where id = auth.uid())
  );

-- Only admin/gerente of the same tenant may CREATE the settings row.
create policy tenant_settings_insert on tenant_settings
  for insert with check (
    tenant_id = (select tenant_id from profiles where id = auth.uid())
    and lower((select role from profiles where id = auth.uid())) in ('admin', 'gerente')
  );

-- Only admin/gerente of the same tenant may UPDATE the settings row.
create policy tenant_settings_update on tenant_settings
  for update using (
    tenant_id = (select tenant_id from profiles where id = auth.uid())
    and lower((select role from profiles where id = auth.uid())) in ('admin', 'gerente')
  ) with check (
    tenant_id = (select tenant_id from profiles where id = auth.uid())
    and lower((select role from profiles where id = auth.uid())) in ('admin', 'gerente')
  );

-- Backfill existing tenants with the "grande everywhere" default posture.
insert into tenant_settings (tenant_id, feature_flags)
select id,
  '{"supervisor":"grande","conciliacion":"grande","cashflow":"grande","ingesta":"grande","ocr":"gemma"}'::jsonb
from tenants
on conflict (tenant_id) do nothing;
