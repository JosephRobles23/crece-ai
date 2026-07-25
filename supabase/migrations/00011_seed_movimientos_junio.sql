-- 00011_seed_movimientos_junio.sql
-- Movimientos bancarios y comprobantes de Junio 2026
-- Tenant: Inversiones Zegra Ingenieros E.I.R.L (3e1d0c0f-e566-46cb-96c9-65af539618f8)
-- Los comprobantes de junio (RVIE) son nuevas facturas emitidas al periodo 202606.
-- Los bank_movements son cobros de mayo y nuevos pagos de junio.
-- Algunos movimientos ya están en 00010 (OP-202606001-003) — este script no los duplica.

-- ============================================================
-- 1. Comprobantes RVIE — Ventas Junio 2026 (nuevas facturas)
-- ============================================================
insert into comprobantes (id, tenant_id, contactable_id, origen, periodo, tipo_cp, serie, numero, fecha_emision, fecha_vcto, ruc_contraparte, razon_social_contraparte, base_imponible, igv, total, moneda, estado_sunat, estado_tesorito) values
  ('a1060001-0000-4000-b000-000000000001','3e1d0c0f-e566-46cb-96c9-65af539618f8','c1000001-0000-4000-a000-000000000001','VENTA','202606','01','F001','00001295','2026-06-03','2026-07-03','20601847523','Constructora Santa Rosa S.A.C.',       2118.64, 381.36, 2500.00,'PEN','1','PENDIENTE'),
  ('a1060001-0000-4000-b000-000000000002','3e1d0c0f-e566-46cb-96c9-65af539618f8','c1000001-0000-4000-a000-000000000002','VENTA','202606','01','F001','00001296','2026-06-06','2026-08-05','20100289231','Inmobiliaria Los Portales S.A.',         1525.42, 274.58, 1800.00,'PEN','1','PENDIENTE'),
  ('a1060001-0000-4000-b000-000000000003','3e1d0c0f-e566-46cb-96c9-65af539618f8','c1000001-0000-4000-a000-000000000004','VENTA','202606','01','F001','00001297','2026-06-09','2026-07-09','20517382914','Promotora Inmobiliaria del Sur E.I.R.L.', 1016.95, 183.05, 1200.00,'PEN','1','PENDIENTE'),
  ('a1060001-0000-4000-b000-000000000004','3e1d0c0f-e566-46cb-96c9-65af539618f8','c1000001-0000-4000-a000-000000000005','VENTA','202606','01','F001','00001298','2026-06-12','2026-08-11','20392017456','Consorcio Vial Mantaro',                 2966.10, 533.90, 3500.00,'PEN','1','PENDIENTE'),
  ('a1060001-0000-4000-b000-000000000005','3e1d0c0f-e566-46cb-96c9-65af539618f8','c1000001-0000-4000-a000-000000000003','VENTA','202606','01','F001','00001299','2026-06-16','2026-07-16','20451876392','Minera Volcán Compañía Minera S.A.A.',    805.08, 144.92,  950.00,'PEN','1','PENDIENTE'),
  ('a1060001-0000-4000-b000-000000000006','3e1d0c0f-e566-46cb-96c9-65af539618f8','c1000001-0000-4000-a000-000000000001','VENTA','202606','01','F001','00001300','2026-06-20','2026-07-20','20601847523','Constructora Santa Rosa S.A.C.',       3559.32, 640.68, 4200.00,'PEN','1','PENDIENTE')
on conflict (id) do nothing;

-- ============================================================
-- 2. Bank Movements — ABONOS Junio 2026
--    Cobros de facturas de Mayo 2026 que llegaron en Junio
--    (matchean con comprobantes PENDIENTE/SUGERIDO de mayo)
-- ============================================================
insert into bank_movements (id, tenant_id, banco, fecha, glosa, nro_operacion, monto, direccion, area, conciliado) values
  ('b1060001-0000-4000-c000-000000000010','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-06-03','TRF CONSTRUCTORA SANTA ROSA F001-1285','3841905',3000.00,'ABONO','TESORERIA',false),
  ('b1060001-0000-4000-c000-000000000011','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-06-05','TRF INMOBILIARIA LOS PORTALES F001-1286','1927483',2000.00,'ABONO','TESORERIA',false),
  ('b1060001-0000-4000-c000-000000000012','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-06-09','TRF PROMOTORA INMOB SUR F001-1287','6348902',1500.00,'ABONO','TESORERIA',false),
  ('b1060001-0000-4000-c000-000000000013','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-06-12','TRF VOLCAN MINERA F001-1288','4017256',1250.00,'ABONO','TESORERIA',false),
  ('b1060001-0000-4000-c000-000000000014','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-06-16','TRF CONSORCIO VIAL MANTARO F001-1289','8924371',1750.00,'ABONO','TESORERIA',false),
  ('b1060001-0000-4000-c000-000000000015','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-06-18','TRF CONSTRUCTORA SANTA ROSA F001-1290','5103847',1000.00,'ABONO','TESORERIA',false),
  ('b1060001-0000-4000-c000-000000000016','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-06-20','DEP INMOBILIARIA PORTALES F001-1291','7231045',  600.00,'ABONO','TESORERIA',false),
  ('b1060001-0000-4000-c000-000000000017','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-06-23','TRF PROMOTORA INMOB SUR F001-1292','2905831',  450.00,'ABONO','TESORERIA',false),
  ('b1060001-0000-4000-c000-000000000018','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-06-24','TRF VOLCAN MINERA F001-1293','3718420',  750.00,'ABONO','TESORERIA',false),
  ('b1060001-0000-4000-c000-000000000019','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-06-26','TRF CONSTRUCTORA SANTA ROSA F001-1294','4829103',  751.40,'ABONO','TESORERIA',false),
  ('b1060001-0000-4000-c000-000000000020','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP','2026-06-26','TRF INMOBILIARIA PORTALES F001-1276 ABR','7563012',  750.00,'ABONO','TESORERIA',false)
on conflict (id) do nothing;

-- ============================================================
-- 3. Bank Movements — CARGOS Junio 2026
--    Pagos a proveedores por compras pendientes de abril y mayo
-- ============================================================
insert into bank_movements (id, tenant_id, banco, fecha, glosa, nro_operacion, monto, direccion, area, conciliado) values
  ('b1060001-0000-4000-c000-000000000030','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP',           '2026-06-04','PAG CEMENTOS PACASMAYO F003-45124',   '5837290',1750.00,'CARGO','COMPRAS',false),
  ('b1060001-0000-4000-c000-000000000031','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP',           '2026-06-09','PAG FERRETERIA INDUSTRIAL F004-12344','2183047',1000.00,'CARGO','COMPRAS',false),
  ('b1060001-0000-4000-c000-000000000032','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP',           '2026-06-13','PAG DIST NORTE PACASMAYO F005-98716', '7459301',  750.00,'CARGO','COMPRAS',false),
  ('b1060001-0000-4000-c000-000000000033','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP',           '2026-06-17','PAG ACEROS AREQUIPA F002-87238',      '3021847',1250.00,'CARGO','COMPRAS',false),
  ('b1060001-0000-4000-c000-000000000034','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP',           '2026-06-19','PAG CEMENTOS PACASMAYO F003-45123 NETO','4902815',2200.00,'CARGO','COMPRAS',false),
  ('b1060001-0000-4000-c000-000000000035','3e1d0c0f-e566-46cb-96c9-65af539618f8','Banco de la Nación','2026-06-19','DETRACCION CEMENTOS PACASMAYO F003-45123','6718340',300.00,'CARGO','COMPRAS',false),
  ('b1060001-0000-4000-c000-000000000036','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP',           '2026-06-21','PAG FERRETERIA INDUSTRIAL F004-12343','8019374',1500.00,'CARGO','COMPRAS',false),
  ('b1060001-0000-4000-c000-000000000037','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP',           '2026-06-23','PAG ACEROS AREQUIPA F002-87236',      '5380192',2000.00,'CARGO','COMPRAS',false),
  ('b1060001-0000-4000-c000-000000000038','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP',           '2026-06-25','PAG DIST NORTE PACASMAYO F005-98715', '2741039',  600.00,'CARGO','COMPRAS',false),
  ('b1060001-0000-4000-c000-000000000039','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP',           '2026-06-27','PLANILLA JUNIO 2026',                 '9102847',4800.00,'CARGO','PLANILLA',false),
  ('b1060001-0000-4000-c000-000000000040','3e1d0c0f-e566-46cb-96c9-65af539618f8','BCP',           '2026-06-30','PAGO IGV JUNIO 2026 SUNAT',           '1748302',1450.00,'CARGO','IMPUESTOS',false)
on conflict (id) do nothing;

-- ============================================================
-- FIN — Datos Junio 2026:
--   6 comprobantes RVIE nuevos (F001-1295 a F001-1300), estado PENDIENTE
--   11 bank_movements ABONO (cobros de mayo + 1 cobro de abril rezagado)
--   11 bank_movements CARGO (pagos a proveedores abril/mayo + planilla + IGV)
--   Total ABONO: S/ 13,801.40 | Total CARGO: S/ 17,600.00
-- ============================================================
