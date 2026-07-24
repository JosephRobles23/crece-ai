-- 00004_zegra_tenant.sql
-- Tenant real: Inversiones Zegra Ingenieros E.I.R.L
-- RUC: 20554741097

-- Empresa
insert into companies (id, name, currency)
values (
  '24a73a81-2231-4bff-b877-58f617faeb73',
  'Inversiones Zegra Ingenieros E.I.R.L',
  'PEN'
)
on conflict (id) do nothing;

-- Tenant
insert into tenants (id, company_id, ruc, razon_social, uit_vigente)
values (
  '3e1d0c0f-e566-46cb-96c9-65af539618f8',
  '24a73a81-2231-4bff-b877-58f617faeb73',
  '20554741097',
  'Inversiones Zegra Ingenieros E.I.R.L',
  5350
)
on conflict (id) do nothing;

-- Perfil admin — requiere que el usuario exista en auth.users primero
-- Usuario: matthewzegarra0312@gmail.com
insert into public.profiles (id, tenant_id, role)
values (
  '0e50a336-0591-426c-a522-bde1020c25ff',
  '3e1d0c0f-e566-46cb-96c9-65af539618f8',
  'admin'
)
on conflict (id) do nothing;

-- Credenciales SUNAT
-- NOTA: reemplazar TU_USUARIO_SOL y TU_CLAVE_SOL antes de aplicar
insert into sunat_credentials (
  tenant_id,
  client_id_enc,
  client_secret_enc,
  usuario_sol_enc,
  clave_sol_enc,
  is_active
)
values (
  '3e1d0c0f-e566-46cb-96c9-65af539618f8',
  '463f5629-b2f2-4d5f-ac3b-3f880c5a90aa',
  'ubzPmWJDXFhESIW2PUJe0w==',
  'ENSILTEN',
  'adarocio',
  true
)
;
