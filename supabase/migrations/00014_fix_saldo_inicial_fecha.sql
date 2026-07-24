-- 00014_fix_saldo_inicial_fecha.sql
-- Mueve el saldo inicial al 30-Nov-2025 para garantizar que siempre
-- sea el primer evento en el cálculo acumulado del flujo de caja.
-- Si el saldo permaneciera en Dec-31, los CARGOs de esa misma fecha
-- podrían procesarse primero (orden indeterminado), generando alertas falsas.

update bank_movements
set fecha = '2025-11-30',
    glosa = 'SALDO INICIAL DISPONIBLE — APERTURA EJERCICIO 2026'
where id = 'b0000001-0000-4000-c000-000000000001'
  and tenant_id = '3e1d0c0f-e566-46cb-96c9-65af539618f8';