-- 00005_fix_rls_recursion.sql
-- Fix infinite recursion in RLS policies on profiles, tenants, companies
--
-- Root cause: tenant_isolation_profiles used a subquery ON profiles to check
-- access TO profiles — PostgreSQL detects this as infinite recursion and
-- raises an error, preventing ANY read from the profiles table.
--
-- Fix: a SECURITY DEFINER function reads profiles without RLS and returns the
-- caller's tenant_id. All policies then use this function instead of a
-- recursive subquery.

-- Helper: returns the tenant_id for the currently authenticated user.
-- SECURITY DEFINER = runs as function owner (bypasses RLS on profiles).
-- set search_path prevents search_path injection.
create or replace function get_my_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select tenant_id from profiles where id = auth.uid()
$$;

-- Drop the broken recursive policies
drop policy if exists tenant_isolation_profiles on profiles;
drop policy if exists tenant_isolation_tenants on tenants;
drop policy if exists tenant_isolation_companies on companies;

-- profiles: users can read/write all profiles in their own tenant
create policy tenant_isolation_profiles on profiles
  for all using (tenant_id = get_my_tenant_id());

-- tenants: users can read/write their own tenant row
create policy tenant_isolation_tenants on tenants
  for all using (id = get_my_tenant_id());

-- companies: users can read/write their company row
create policy tenant_isolation_companies on companies
  for all using (
    id = (select company_id from tenants where id = get_my_tenant_id())
  );
