-- 00002_domain_tables.sql
-- Domain tables: contactables, comprobantes, bank_movements + RLS policies
-- Owner: JOS-16

-- Contactables (clientes + proveedores)
create table contactables (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  tipo text not null,                -- CLIENTE | PROVEEDOR
  ruc varchar(11),
  razon_social text,
  estado_sunat text,                 -- ACTIVO | BAJA | SUSPENSION
  condicion_sunat text,              -- HABIDO | NO_HABIDO
  pago_score text,                   -- PUNTUAL | TARDE | MOROSO
  pago_dias_promedio int
);

-- Comprobantes (modeled on SIRE TXT format)
-- SIRE header: RUC|ID|Periodo|CAR SUNAT|Fecha de Emision|Fecha Vcto/Pago|Tipo CP/Doc.|Serie del CDP|Ano|Nro CP o Doc.|...
create table comprobantes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  contactable_id uuid references contactables(id),
  origen text not null,              -- VENTA (RVIE) | COMPRA (RCE)
  periodo char(6),                   -- 202606
  car_sunat text,
  tipo_cp varchar(2),                -- 01 factura, 03 boleta
  serie varchar(5),
  numero varchar(20),
  fecha_emision date,
  fecha_vcto date,
  ruc_contraparte varchar(11),
  razon_social_contraparte text,
  base_imponible numeric(19,2),
  igv numeric(19,2),
  total numeric(19,2),
  moneda char(3) default 'PEN',
  tipo_cambio numeric(9,3) default 1.000,
  clasif_bienes_serv text,
  detraccion_pct numeric(5,2),
  estado_sunat text,                 -- 1=aceptado, 2=anulado
  estado_tesorito text default 'NO_VALIDADO',
  created_at timestamptz default now()
);

create index on comprobantes (tenant_id, estado_tesorito);
create index on comprobantes (tenant_id, fecha_vcto) where estado_tesorito <> 'CONCILIADO';

-- Bank movements
create table bank_movements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  banco text,
  fecha date,
  glosa text,
  nro_operacion text,
  monto numeric(19,2),
  direccion text,                    -- ABONO | CARGO
  area text,                         -- TESORERIA | IMPUESTOS | COMPRAS | PLANILLA
  conciliado boolean default false
);

-- Enable RLS on all domain tables
alter table contactables enable row level security;
alter table comprobantes enable row level security;
alter table bank_movements enable row level security;

create policy tenant_isolation_contactables on contactables
  for all using (tenant_id = (select tenant_id from profiles where id = auth.uid()));

create policy tenant_isolation_comprobantes on comprobantes
  for all using (tenant_id = (select tenant_id from profiles where id = auth.uid()));

create policy tenant_isolation_bank_movements on bank_movements
  for all using (tenant_id = (select tenant_id from profiles where id = auth.uid()));
