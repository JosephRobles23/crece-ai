-- 00001_foundation.sql
-- Foundation tables: companies, tenants, profiles + RLS policies
-- Owner: Dev 1 (shared tables — append-only migrations)

-- Enable extensions
create extension if not exists "uuid-ossp";
create extension if not exists vector;

-- Companies
create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  currency char(3) default 'PEN',
  created_at timestamptz default now()
);

-- Tenants
create table tenants (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id),
  ruc varchar(11) not null,
  razon_social text,
  uit_vigente numeric(10,2) default 5350,
  created_at timestamptz default now()
);

-- Profiles (linked to Supabase Auth)
create table profiles (
  id uuid primary key references auth.users(id),
  tenant_id uuid not null references tenants(id),
  role text not null default 'BASIC',
  full_name text
);

-- Enable RLS on all tables
alter table companies enable row level security;
alter table tenants enable row level security;
alter table profiles enable row level security;

-- RLS policies: users can only see their own tenant's data
create policy tenant_isolation_companies on companies
  for all using (
    id in (select company_id from tenants where id = (select tenant_id from profiles where id = auth.uid()))
  );

create policy tenant_isolation_tenants on tenants
  for all using (
    id = (select tenant_id from profiles where id = auth.uid())
  );

create policy tenant_isolation_profiles on profiles
  for all using (
    tenant_id = (select tenant_id from profiles where id = auth.uid())
  );
