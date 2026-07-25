-- seed.sql
-- Two test tenants for development and RLS isolation testing.
-- Run after migrations: supabase db reset (applies migrations + seed)

-- Company A
insert into companies (id, name, currency)
values ('a0000000-0000-0000-0000-000000000001', 'Grupo San Martín', 'PEN');

-- Company B
insert into companies (id, name, currency)
values ('b0000000-0000-0000-0000-000000000002', 'Grupo Lima', 'PEN');

-- Tenant A — main demo tenant (matches UI mockup)
insert into tenants (id, company_id, ruc, razon_social, uit_vigente)
values (
  'a1111111-1111-1111-1111-111111111111',
  'a0000000-0000-0000-0000-000000000001',
  '20512345678',
  'Distribuidora San Martín SAC',
  5350
);

-- Tenant B — second tenant for RLS isolation testing
insert into tenants (id, company_id, ruc, razon_social, uit_vigente)
values (
  'b2222222-2222-2222-2222-222222222222',
  'b0000000-0000-0000-0000-000000000002',
  '20587654321',
  'Importaciones Lima SAC',
  5350
);

-- NOTE: Profiles require auth.users rows.
-- When Supabase Auth is running locally, create test users first:
--
--   supabase auth admin create-user --email admin-a@demo.crece --password demo1234
--   supabase auth admin create-user --email admin-b@demo.crece --password demo1234
--
-- Then insert profiles linking those user IDs to the tenants above.

-- ============================================================================
-- JOS-16: Domain seed data for Tenant A
-- All data belongs to tenant_id = a1111111-1111-1111-1111-111111111111
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Contactables (5 total: 3 clientes + 2 proveedores)
-- ---------------------------------------------------------------------------

insert into contactables (id, tenant_id, tipo, ruc, razon_social, estado_sunat, condicion_sunat, pago_score, pago_dias_promedio)
values
  -- Clientes
  ('c0000000-0000-0000-0000-000000000001', 'a1111111-1111-1111-1111-111111111111', 'CLIENTE', '20456789012', 'ABC Construcciones SAC',    'ACTIVO', 'HABIDO',    'PUNTUAL', 5),
  ('c0000000-0000-0000-0000-000000000002', 'a1111111-1111-1111-1111-111111111111', 'CLIENTE', '20345678901', 'Ferretería Central EIRL',   'ACTIVO', 'HABIDO',    'TARDE',   18),
  ('c0000000-0000-0000-0000-000000000003', 'a1111111-1111-1111-1111-111111111111', 'CLIENTE', '20567890123', 'Minera Andina SAC',          'ACTIVO', 'HABIDO',    'MOROSO',  45),
  -- Proveedores
  ('c0000000-0000-0000-0000-000000000004', 'a1111111-1111-1111-1111-111111111111', 'PROVEEDOR', '20678901234', 'Aceros del Perú SAC',       'ACTIVO', 'HABIDO', null, null),
  ('c0000000-0000-0000-0000-000000000005', 'a1111111-1111-1111-1111-111111111111', 'PROVEEDOR', '20789012345', 'Distribuidora Nacional SAC', 'ACTIVO', 'HABIDO', null, null);

-- ---------------------------------------------------------------------------
-- Comprobantes de Venta — RVIE (20)
-- origen='VENTA', periodo='202606'
-- base_imponible = total / 1.18, igv = total - base_imponible
-- ---------------------------------------------------------------------------

insert into comprobantes (
  id, tenant_id, contactable_id, origen, periodo, car_sunat,
  tipo_cp, serie, numero, fecha_emision, fecha_vcto,
  ruc_contraparte, razon_social_contraparte,
  base_imponible, igv, total, moneda, tipo_cambio,
  clasif_bienes_serv, detraccion_pct, estado_sunat, estado_tesorito
) values
  -- 1. F001-00001, ABC Construcciones, total=5000.00
  ('d0000000-0000-0000-0000-000000000001', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000001', 'VENTA', '202606', 'CAR-202606-001',
   '01', 'F001', '00001', '2026-06-02', '2026-06-17',
   '20456789012', 'ABC Construcciones SAC',
   4237.29, 762.71, 5000.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 2. F001-00002, ABC Construcciones, total=8500.00
  ('d0000000-0000-0000-0000-000000000002', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000001', 'VENTA', '202606', 'CAR-202606-002',
   '01', 'F001', '00002', '2026-06-03', '2026-06-18',
   '20456789012', 'ABC Construcciones SAC',
   7203.39, 1296.61, 8500.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 3. F001-00003, Ferreteria Central, total=3200.00
  ('d0000000-0000-0000-0000-000000000003', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000002', 'VENTA', '202606', 'CAR-202606-003',
   '01', 'F001', '00003', '2026-06-03', '2026-06-18',
   '20345678901', 'Ferretería Central EIRL',
   2711.86, 488.14, 3200.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 4. F001-00004, Ferreteria Central, total=1500.00
  ('d0000000-0000-0000-0000-000000000004', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000002', 'VENTA', '202606', 'CAR-202606-004',
   '01', 'F001', '00004', '2026-06-04', '2026-06-19',
   '20345678901', 'Ferretería Central EIRL',
   1271.19, 228.81, 1500.00, 'PEN', 1.000,
   'SERVICIOS', null, '1', 'PENDIENTE'),

  -- 5. F001-00005, Minera Andina, total=15000.00
  ('d0000000-0000-0000-0000-000000000005', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000003', 'VENTA', '202606', 'CAR-202606-005',
   '01', 'F001', '00005', '2026-06-05', '2026-06-20',
   '20567890123', 'Minera Andina SAC',
   12711.86, 2288.14, 15000.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 6. F001-00006, ABC Construcciones, total=7400.00
  ('d0000000-0000-0000-0000-000000000006', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000001', 'VENTA', '202606', 'CAR-202606-006',
   '01', 'F001', '00006', '2026-06-05', '2026-06-20',
   '20456789012', 'ABC Construcciones SAC',
   6271.19, 1128.81, 7400.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 7. F001-00007, Minera Andina, total=12000.00
  ('d0000000-0000-0000-0000-000000000007', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000003', 'VENTA', '202606', 'CAR-202606-007',
   '01', 'F001', '00007', '2026-06-06', '2026-06-21',
   '20567890123', 'Minera Andina SAC',
   10169.49, 1830.51, 12000.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 8. F001-00008, Ferreteria Central, total=2800.00
  ('d0000000-0000-0000-0000-000000000008', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000002', 'VENTA', '202606', 'CAR-202606-008',
   '01', 'F001', '00008', '2026-06-07', '2026-06-22',
   '20345678901', 'Ferretería Central EIRL',
   2372.88, 427.12, 2800.00, 'PEN', 1.000,
   'SERVICIOS', null, '1', 'PENDIENTE'),

  -- 9. B001-00001, ABC Construcciones, total=950.00 (boleta)
  ('d0000000-0000-0000-0000-000000000009', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000001', 'VENTA', '202606', 'CAR-202606-009',
   '03', 'B001', '00001', '2026-06-08', '2026-06-23',
   '20456789012', 'ABC Construcciones SAC',
   805.08, 144.92, 950.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 10. B001-00002, Ferreteria Central, total=680.00 (boleta)
  ('d0000000-0000-0000-0000-000000000010', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000002', 'VENTA', '202606', 'CAR-202606-010',
   '03', 'B001', '00002', '2026-06-09', '2026-06-24',
   '20345678901', 'Ferretería Central EIRL',
   576.27, 103.73, 680.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 11. F001-00009, Minera Andina, total=6300.00
  ('d0000000-0000-0000-0000-000000000011', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000003', 'VENTA', '202606', 'CAR-202606-011',
   '01', 'F001', '00009', '2026-06-10', '2026-06-25',
   '20567890123', 'Minera Andina SAC',
   5338.98, 961.02, 6300.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 12. F001-00010, ABC Construcciones, total=4200.00
  ('d0000000-0000-0000-0000-000000000012', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000001', 'VENTA', '202606', 'CAR-202606-012',
   '01', 'F001', '00010', '2026-06-10', '2026-06-25',
   '20456789012', 'ABC Construcciones SAC',
   3559.32, 640.68, 4200.00, 'PEN', 1.000,
   'SERVICIOS', null, '1', 'PENDIENTE'),

  -- 13. F001-00011, Ferreteria Central, total=1800.00
  ('d0000000-0000-0000-0000-000000000013', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000002', 'VENTA', '202606', 'CAR-202606-013',
   '01', 'F001', '00011', '2026-06-11', '2026-06-26',
   '20345678901', 'Ferretería Central EIRL',
   1525.42, 274.58, 1800.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 14. F001-00012, Minera Andina, total=9500.00
  ('d0000000-0000-0000-0000-000000000014', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000003', 'VENTA', '202606', 'CAR-202606-014',
   '01', 'F001', '00012', '2026-06-12', '2026-06-27',
   '20567890123', 'Minera Andina SAC',
   8050.85, 1449.15, 9500.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 15. F001-00013, ABC Construcciones, total=3600.00
  ('d0000000-0000-0000-0000-000000000015', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000001', 'VENTA', '202606', 'CAR-202606-015',
   '01', 'F001', '00013', '2026-06-13', '2026-06-28',
   '20456789012', 'ABC Construcciones SAC',
   3050.85, 549.15, 3600.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 16. F001-00014, Ferreteria Central, total=2100.00
  ('d0000000-0000-0000-0000-000000000016', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000002', 'VENTA', '202606', 'CAR-202606-016',
   '01', 'F001', '00014', '2026-06-14', '2026-06-29',
   '20345678901', 'Ferretería Central EIRL',
   1779.66, 320.34, 2100.00, 'PEN', 1.000,
   'SERVICIOS', null, '1', 'PENDIENTE'),

  -- 17. B001-00003, Minera Andina, total=750.00 (boleta)
  ('d0000000-0000-0000-0000-000000000017', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000003', 'VENTA', '202606', 'CAR-202606-017',
   '03', 'B001', '00003', '2026-06-15', '2026-06-30',
   '20567890123', 'Minera Andina SAC',
   635.59, 114.41, 750.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 18. B001-00004, ABC Construcciones, total=500.00 (boleta)
  ('d0000000-0000-0000-0000-000000000018', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000001', 'VENTA', '202606', 'CAR-202606-018',
   '03', 'B001', '00004', '2026-06-16', '2026-06-30',
   '20456789012', 'ABC Construcciones SAC',
   423.73, 76.27, 500.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 19. F001-00015, Minera Andina, total=11000.00 (SUSTENTADO)
  ('d0000000-0000-0000-0000-000000000019', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000003', 'VENTA', '202606', 'CAR-202606-019',
   '01', 'F001', '00015', '2026-06-01', '2026-06-16',
   '20567890123', 'Minera Andina SAC',
   9322.03, 1677.97, 11000.00, 'PEN', 1.000,
   'BIENES', null, '1', 'SUSTENTADO'),

  -- 20. F001-00016, ABC Construcciones, total=4800.00 (SUSTENTADO)
  ('d0000000-0000-0000-0000-000000000020', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000001', 'VENTA', '202606', 'CAR-202606-020',
   '01', 'F001', '00016', '2026-06-02', '2026-06-17',
   '20456789012', 'ABC Construcciones SAC',
   4067.80, 732.20, 4800.00, 'PEN', 1.000,
   'SERVICIOS', null, '1', 'SUSTENTADO');

-- ---------------------------------------------------------------------------
-- Comprobantes de Compra — RCE (15)
-- origen='COMPRA', periodo='202606', tipo_cp='01'
-- Includes: 1 anulado/ANOMALIA, 1 VENCIDO, 1 with detraccion 12%
-- ---------------------------------------------------------------------------

insert into comprobantes (
  id, tenant_id, contactable_id, origen, periodo, car_sunat,
  tipo_cp, serie, numero, fecha_emision, fecha_vcto,
  ruc_contraparte, razon_social_contraparte,
  base_imponible, igv, total, moneda, tipo_cambio,
  clasif_bienes_serv, detraccion_pct, estado_sunat, estado_tesorito
) values
  -- 1. F002-00301, Aceros del Peru, total=8000.00
  ('d0000000-0000-0000-0000-000000000101', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000004', 'COMPRA', '202606', 'CAR-202606-101',
   '01', 'F002', '00301', '2026-06-02', '2026-06-17',
   '20678901234', 'Aceros del Perú SAC',
   6779.66, 1220.34, 8000.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 2. F002-00302, Aceros del Peru, total=3500.00
  ('d0000000-0000-0000-0000-000000000102', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000004', 'COMPRA', '202606', 'CAR-202606-102',
   '01', 'F002', '00302', '2026-06-03', '2026-06-18',
   '20678901234', 'Aceros del Perú SAC',
   2966.10, 533.90, 3500.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 3. F003-00101, Distribuidora Nacional, total=5600.00
  ('d0000000-0000-0000-0000-000000000103', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000005', 'COMPRA', '202606', 'CAR-202606-103',
   '01', 'F003', '00101', '2026-06-04', '2026-06-19',
   '20789012345', 'Distribuidora Nacional SAC',
   4745.76, 854.24, 5600.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 4. F002-00303, Aceros del Peru, total=12000.00
  ('d0000000-0000-0000-0000-000000000104', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000004', 'COMPRA', '202606', 'CAR-202606-104',
   '01', 'F002', '00303', '2026-06-05', '2026-06-20',
   '20678901234', 'Aceros del Perú SAC',
   10169.49, 1830.51, 12000.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 5. F003-00102, Distribuidora Nacional, total=2400.00
  ('d0000000-0000-0000-0000-000000000105', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000005', 'COMPRA', '202606', 'CAR-202606-105',
   '01', 'F003', '00102', '2026-06-06', '2026-06-21',
   '20789012345', 'Distribuidora Nacional SAC',
   2033.90, 366.10, 2400.00, 'PEN', 1.000,
   'SERVICIOS', null, '1', 'PENDIENTE'),

  -- 6. F002-00304, Aceros del Peru, total=6800.00
  ('d0000000-0000-0000-0000-000000000106', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000004', 'COMPRA', '202606', 'CAR-202606-106',
   '01', 'F002', '00304', '2026-06-07', '2026-06-22',
   '20678901234', 'Aceros del Perú SAC',
   5762.71, 1037.29, 6800.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 7. F003-00103, Distribuidora Nacional, total=1900.00
  ('d0000000-0000-0000-0000-000000000107', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000005', 'COMPRA', '202606', 'CAR-202606-107',
   '01', 'F003', '00103', '2026-06-08', '2026-06-23',
   '20789012345', 'Distribuidora Nacional SAC',
   1610.17, 289.83, 1900.00, 'PEN', 1.000,
   'SERVICIOS', null, '1', 'PENDIENTE'),

  -- 8. F002-00305, Aceros del Peru, total=4500.00
  ('d0000000-0000-0000-0000-000000000108', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000004', 'COMPRA', '202606', 'CAR-202606-108',
   '01', 'F002', '00305', '2026-06-09', '2026-06-24',
   '20678901234', 'Aceros del Perú SAC',
   3813.56, 686.44, 4500.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 9. F003-00104, Distribuidora Nacional, total=3200.00
  ('d0000000-0000-0000-0000-000000000109', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000005', 'COMPRA', '202606', 'CAR-202606-109',
   '01', 'F003', '00104', '2026-06-10', '2026-06-25',
   '20789012345', 'Distribuidora Nacional SAC',
   2711.86, 488.14, 3200.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 10. F002-00306, Aceros del Peru, total=800.00
  ('d0000000-0000-0000-0000-000000000110', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000004', 'COMPRA', '202606', 'CAR-202606-110',
   '01', 'F002', '00306', '2026-06-11', '2026-06-26',
   '20678901234', 'Aceros del Perú SAC',
   677.97, 122.03, 800.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 11. F003-00105, Distribuidora Nacional, total=7500.00
  ('d0000000-0000-0000-0000-000000000111', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000005', 'COMPRA', '202606', 'CAR-202606-111',
   '01', 'F003', '00105', '2026-06-12', '2026-06-27',
   '20789012345', 'Distribuidora Nacional SAC',
   6355.93, 1144.07, 7500.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE'),

  -- 12. F002-00307, Aceros del Peru, total=10000.00 (DETRACCION 12%)
  ('d0000000-0000-0000-0000-000000000112', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000004', 'COMPRA', '202606', 'CAR-202606-112',
   '01', 'F002', '00307', '2026-06-13', '2026-06-28',
   '20678901234', 'Aceros del Perú SAC',
   8474.58, 1525.42, 10000.00, 'PEN', 1.000,
   'BIENES', 12.00, '1', 'PENDIENTE'),

  -- 13. F003-00106, Distribuidora Nacional, total=2800.00 (ANULADO / ANOMALIA)
  ('d0000000-0000-0000-0000-000000000113', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000005', 'COMPRA', '202606', 'CAR-202606-113',
   '01', 'F003', '00106', '2026-06-05', '2026-06-20',
   '20789012345', 'Distribuidora Nacional SAC',
   2372.88, 427.12, 2800.00, 'PEN', 1.000,
   'SERVICIOS', null, '2', 'ANOMALIA'),

  -- 14. F002-00308, Aceros del Peru, total=5200.00 (VENCIDO — fecha_vcto in the past)
  ('d0000000-0000-0000-0000-000000000114', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000004', 'COMPRA', '202606', 'CAR-202606-114',
   '01', 'F002', '00308', '2026-05-20', '2026-06-01',
   '20678901234', 'Aceros del Perú SAC',
   4406.78, 793.22, 5200.00, 'PEN', 1.000,
   'BIENES', null, '1', 'VENCIDO'),

  -- 15. F003-00107, Distribuidora Nacional, total=9200.00
  ('d0000000-0000-0000-0000-000000000115', 'a1111111-1111-1111-1111-111111111111',
   'c0000000-0000-0000-0000-000000000005', 'COMPRA', '202606', 'CAR-202606-115',
   '01', 'F003', '00107', '2026-06-14', '2026-06-29',
   '20789012345', 'Distribuidora Nacional SAC',
   7796.61, 1403.39, 9200.00, 'PEN', 1.000,
   'BIENES', null, '1', 'PENDIENTE');

-- ---------------------------------------------------------------------------
-- Bank Movements (15)
--
-- 10 movements match comprobante totals within +/-S/0.50 (ITF deductions)
-- 2 movements for the detraccion case (neto + deposit)
-- 3 non-matching movements (planilla, impuestos, transfer)
--
-- Matcheable pairs:
--   BM-01  ABONO  4999.75  <->  RVIE #1  total  5000.00  (diff 0.25)
--   BM-02  ABONO  8499.57  <->  RVIE #2  total  8500.00  (diff 0.43)
--   BM-03  ABONO 14999.55  <->  RVIE #5  total 15000.00  (diff 0.45)
--   BM-04  ABONO  7399.63  <->  RVIE #6  total  7400.00  (diff 0.37)
--   BM-05  ABONO  6299.68  <->  RVIE #11 total  6300.00  (diff 0.32)
--   BM-06  ABONO 11999.50  <->  RVIE #7  total 12000.00  (diff 0.50)
--   BM-07  CARGO  7999.60  <->  RCE  #1  total  8000.00  (diff 0.40)
--   BM-08  CARGO  5599.72  <->  RCE  #3  total  5600.00  (diff 0.28)
--   BM-09  CARGO 12000.00  <->  RCE  #4  total 12000.00  (diff 0.00)
--   BM-10  CARGO  6799.66  <->  RCE  #6  total  6800.00  (diff 0.34)
-- Detraccion:
--   BM-11  CARGO  8800.00  (neto 10000 - 12%)  for RCE #12
--   BM-12  CARGO  1200.00  (detraccion deposit)  for RCE #12
-- Non-matching:
--   BM-13  CARGO 15800.00  (planilla)
--   BM-14  CARGO  4200.00  (impuestos - same amount as RVIE #12 but CARGO, conceptually different)
--   BM-15  ABONO 22000.00  (large transfer, no matching comprobante)
-- ---------------------------------------------------------------------------

insert into bank_movements (
  id, tenant_id, banco, fecha, glosa, nro_operacion,
  monto, direccion, area, conciliado
) values
  -- BM-01: matches RVIE #1 (total=5000.00)
  ('e0000000-0000-0000-0000-000000000001', 'a1111111-1111-1111-1111-111111111111',
   'BCP', '2026-06-17', 'TRANSF BCO COM NRO OPE 10001 / ABC CONSTRUCCIONES SAC', '10001',
   4999.75, 'ABONO', 'TESORERIA', false),

  -- BM-02: matches RVIE #2 (total=8500.00)
  ('e0000000-0000-0000-0000-000000000002', 'a1111111-1111-1111-1111-111111111111',
   'BCP', '2026-06-18', 'TRANSF BCO COM NRO OPE 10002 / ABC CONSTRUCCIONES SAC', '10002',
   8499.57, 'ABONO', 'TESORERIA', false),

  -- BM-03: matches RVIE #5 (total=15000.00)
  ('e0000000-0000-0000-0000-000000000003', 'a1111111-1111-1111-1111-111111111111',
   'BCP', '2026-06-20', 'TRANSF BCO COM NRO OPE 10003 / MINERA ANDINA SAC', '10003',
   14999.55, 'ABONO', 'TESORERIA', false),

  -- BM-04: matches RVIE #6 (total=7400.00)
  ('e0000000-0000-0000-0000-000000000004', 'a1111111-1111-1111-1111-111111111111',
   'BCP', '2026-06-20', 'TRANSF BCO COM NRO OPE 10004 / ABC CONSTRUCCIONES SAC', '10004',
   7399.63, 'ABONO', 'TESORERIA', false),

  -- BM-05: matches RVIE #11 (total=6300.00)
  ('e0000000-0000-0000-0000-000000000005', 'a1111111-1111-1111-1111-111111111111',
   'BCP', '2026-06-25', 'TRANSF BCO COM NRO OPE 10005 / MINERA ANDINA SAC', '10005',
   6299.68, 'ABONO', 'TESORERIA', false),

  -- BM-06: matches RVIE #7 (total=12000.00)
  ('e0000000-0000-0000-0000-000000000006', 'a1111111-1111-1111-1111-111111111111',
   'Interbank', '2026-06-21', 'TRANSF INTERBANCARIA NRO OPE 20001 / MINERA ANDINA SAC', '20001',
   11999.50, 'ABONO', 'TESORERIA', false),

  -- BM-07: matches RCE #1 (total=8000.00)
  ('e0000000-0000-0000-0000-000000000007', 'a1111111-1111-1111-1111-111111111111',
   'BCP', '2026-06-17', 'PAGO PROV NRO OPE 10006 / ACEROS DEL PERU SAC', '10006',
   7999.60, 'CARGO', 'COMPRAS', false),

  -- BM-08: matches RCE #3 (total=5600.00)
  ('e0000000-0000-0000-0000-000000000008', 'a1111111-1111-1111-1111-111111111111',
   'BCP', '2026-06-19', 'PAGO PROV NRO OPE 10007 / DISTRIBUIDORA NACIONAL SAC', '10007',
   5599.72, 'CARGO', 'COMPRAS', false),

  -- BM-09: matches RCE #4 (total=12000.00) — exact match
  ('e0000000-0000-0000-0000-000000000009', 'a1111111-1111-1111-1111-111111111111',
   'BCP', '2026-06-20', 'PAGO PROV NRO OPE 10008 / ACEROS DEL PERU SAC F002-00303', '10008',
   12000.00, 'CARGO', 'COMPRAS', false),

  -- BM-10: matches RCE #6 (total=6800.00)
  ('e0000000-0000-0000-0000-000000000010', 'a1111111-1111-1111-1111-111111111111',
   'Interbank', '2026-06-22', 'PAGO PROV NRO OPE 20002 / ACEROS DEL PERU SAC', '20002',
   6799.66, 'CARGO', 'COMPRAS', false),

  -- BM-11: detraccion neto (10000 - 12% = 8800) for RCE #12
  ('e0000000-0000-0000-0000-000000000011', 'a1111111-1111-1111-1111-111111111111',
   'BCP', '2026-06-28', 'PAGO PROV NRO OPE 10009 / ACEROS DEL PERU SAC F002-00307 NETO DETRAC', '10009',
   8800.00, 'CARGO', 'COMPRAS', false),

  -- BM-12: detraccion deposit for RCE #12
  ('e0000000-0000-0000-0000-000000000012', 'a1111111-1111-1111-1111-111111111111',
   'Banco de la Nación', '2026-06-28', 'DEPOSITO DETRACCION F002-00307 ACEROS DEL PERU SAC', '80001',
   1200.00, 'CARGO', 'COMPRAS', false),

  -- BM-13: non-matching — planilla
  ('e0000000-0000-0000-0000-000000000013', 'a1111111-1111-1111-1111-111111111111',
   'BCP', '2026-06-15', 'PAGO PLANILLA JUNIO 2026 1RA QUINCENA', '10010',
   15800.00, 'CARGO', 'PLANILLA', false),

  -- BM-14: non-matching — impuestos
  ('e0000000-0000-0000-0000-000000000014', 'a1111111-1111-1111-1111-111111111111',
   'BCP', '2026-06-16', 'PAGO IGV PERIODO 202605 FORMULARIO 621', '10011',
   4350.00, 'CARGO', 'IMPUESTOS', false),

  -- BM-15: non-matching — large transfer with no matching comprobante
  ('e0000000-0000-0000-0000-000000000015', 'a1111111-1111-1111-1111-111111111111',
   'Interbank', '2026-06-10', 'TRANSF INTERBANCARIA NRO OPE 20003 / DEPOSITO CAPITAL SOCIO', '20003',
   22000.00, 'ABONO', 'TESORERIA', false);
