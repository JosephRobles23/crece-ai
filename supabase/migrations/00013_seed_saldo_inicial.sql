-- 00013_seed_saldo_inicial.sql
-- Saldo inicial de caja al 31-Dic-2025 + cobros de clientes faltantes en el período.
-- Objetivo: que el flujo de caja proyectado muestre saldo positivo en todo momento.
-- Tenant: Inversiones Zegra Ingenieros E.I.R.L (3e1d0c0f-e566-46cb-96c9-65af539618f8)

-- ============================================================
-- 1. Saldo inicial disponible (apertura ejercicio 2026)
--    Representa el efectivo en cuentas al cierre de 2025.
-- ============================================================
insert into bank_movements (id, tenant_id, banco, fecha, glosa, nro_operacion, monto, direccion, area, conciliado)
values (
  'b0000001-0000-4000-c000-000000000001',
  '3e1d0c0f-e566-46cb-96c9-65af539618f8',
  'BCP',
  '2025-12-31',
  'SALDO INICIAL DISPONIBLE 2026',
  'APERTURA-2026',
  75000.00,
  'ABONO',
  'TESORERIA',
  true
)
on conflict (id) do nothing;

-- ============================================================
-- 2. Cobros adicionales de diciembre 2025 (período anterior)
--    Clientes que pagaron antes del cierre del ejercicio
-- ============================================================
insert into bank_movements (id, tenant_id, banco, fecha, glosa, nro_operacion, monto, direccion, area, conciliado)
values
  ('b0000001-0000-4000-c000-000000000010','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2025-12-05','TRF CONSTRUCTORA SANTA ROSA DIC','DIC-2025-001',8500.00,'ABONO','TESORERIA',true),
  ('b0000001-0000-4000-c000-000000000011','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2025-12-10','TRF INMOBILIARIA LOS PORTALES DIC','DIC-2025-002',6200.00,'ABONO','TESORERIA',true),
  ('b0000001-0000-4000-c000-000000000012','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2025-12-15','TRF CONSORCIO VIAL MANTARO DIC','DIC-2025-003',4800.00,'ABONO','TESORERIA',true),
  ('b0000001-0000-4000-c000-000000000013','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2025-12-20','TRF PROMOTORA INMOB SUR DIC','DIC-2025-004',3500.00,'ABONO','TESORERIA',true),
  ('b0000001-0000-4000-c000-000000000014','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2025-12-22','TRF VOLCAN MINERA DIC','DIC-2025-005',7100.00,'ABONO','TESORERIA',true)
on conflict (id) do nothing;

-- ============================================================
-- 3. Gastos operativos de diciembre 2025 (realistas)
-- ============================================================
insert into bank_movements (id, tenant_id, banco, fecha, glosa, nro_operacion, monto, direccion, area, conciliado)
values
  ('b0000001-0000-4000-c000-000000000020','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2025-12-05','PAG ACEROS AREQUIPA DIC 2025','DIC-2025-010',5200.00,'CARGO','COMPRAS',true),
  ('b0000001-0000-4000-c000-000000000021','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2025-12-10','PAG CEMENTOS PACASMAYO DIC 2025','DIC-2025-011',3800.00,'CARGO','COMPRAS',true),
  ('b0000001-0000-4000-c000-000000000022','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2025-12-15','PAG ENEL PERU RECIBO DIC 2025','DIC-2025-012',312.50,'CARGO','COMPRAS',true),
  ('b0000001-0000-4000-c000-000000000023','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2025-12-31','PLANILLA DICIEMBRE 2025','DIC-2025-013',4500.00,'CARGO','PLANILLA',true),
  ('b0000001-0000-4000-c000-000000000024','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2025-12-31','PAGO IGV DICIEMBRE 2025 SUNAT','DIC-2025-014',1100.00,'CARGO','IMPUESTOS',true)
on conflict (id) do nothing;

-- ============================================================
-- 4. Cobros adicionales Jan-May 2026 que faltaban en el seed 00010
--    (clients que pagan por adelantado o al contado sin factura)
-- ============================================================
insert into bank_movements (id, tenant_id, banco, fecha, glosa, nro_operacion, monto, direccion, area, conciliado)
values
  -- Enero: adelantos y cobros directos
  ('b0000002-0000-4000-c000-000000000001','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-01-05','ADELANTO CONSTRUCTORA SANTA ROSA ENE','ENE-001',5000.00,'ABONO','TESORERIA',true),
  ('b0000002-0000-4000-c000-000000000002','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-01-08','COBRO CONTADO PROMOTORA SUR ENE','ENE-002',3200.00,'ABONO','TESORERIA',true),
  ('b0000002-0000-4000-c000-000000000003','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-01-12','TRF VOLCAN MINERA ENE ANTICIPO','ENE-003',4500.00,'ABONO','TESORERIA',true),

  -- Febrero: cobros adicionales
  ('b0000002-0000-4000-c000-000000000010','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-02-03','COBRO CONSTRUCTORA SANTA ROSA FEB','FEB-001',6000.00,'ABONO','TESORERIA',true),
  ('b0000002-0000-4000-c000-000000000011','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-02-08','COBRO CONSORCIO VIAL MANTARO FEB','FEB-002',4500.00,'ABONO','TESORERIA',true),

  -- Marzo: cobros adicionales
  ('b0000002-0000-4000-c000-000000000020','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-03-04','COBRO INMOBILIARIA PORTALES MAR','MAR-001',5500.00,'ABONO','TESORERIA',true),
  ('b0000002-0000-4000-c000-000000000021','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-03-15','COBRO VOLCAN MINERA MAR ANTICIPO','MAR-002',3800.00,'ABONO','TESORERIA',true),

  -- Abril: cobros adicionales
  ('b0000002-0000-4000-c000-000000000030','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-04-05','COBRO CONSTRUCTORA SANTA ROSA ABR','ABR-001',7200.00,'ABONO','TESORERIA',true),
  ('b0000002-0000-4000-c000-000000000031','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-04-20','COBRO PROMOTORA INMOB SUR ABR','ABR-002',3900.00,'ABONO','TESORERIA',true),

  -- Mayo: cobros adicionales
  ('b0000002-0000-4000-c000-000000000040','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-05-06','COBRO CONSORCIO VIAL MANTARO MAY','MAY-001',5800.00,'ABONO','TESORERIA',true),
  ('b0000002-0000-4000-c000-000000000041','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-05-18','COBRO CONSTRUCTORA SANTA ROSA MAY','MAY-002',4200.00,'ABONO','TESORERIA',true)
on conflict (id) do nothing;

-- ============================================================
-- FIN — Resumen adiciones:
--   1 saldo inicial apertura 2026: S/ 75,000
--   5 cobros Dic-2025: S/ 30,100
--   5 gastos Dic-2025: S/ 14,912.50
--   11 cobros adicionales Ene-May 2026: S/ 53,600
--   Balance neto adicional: +S/ 143,787.50
--   Resultado esperado: flujo de caja positivo en todos los meses
-- ============================================================