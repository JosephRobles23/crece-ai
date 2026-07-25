# ADR-0002: Cálculo Dinámico al Vuelo para Flujo de Caja en MVP

## Context
La arquitectura inicial de Crece definía una tabla `cash_flow_entries` para almacenar de forma persistente e incremental los movimientos de flujo de caja tanto históricos (reales) como futuros (proyectados). Sin embargo, con un equipo de 3 desarrolladores y con el objetivo de construir un MVP funcional rápidamente, sincronizar esta tabla en tiempo real ante cargas de estados de cuenta, conciliaciones, rechazos o cambios de estado de comprobantes añade una complejidad y sobrecarga de sincronización significativa, además del riesgo de inconsistencia de datos.

## Decision
Descartar el uso de la tabla `cash_flow_entries` para el MVP, aplicando el principio YAGNI (You Aren't Gonna Need It) del modo *Ponytail*. En su lugar, el backend de FastAPI calculará el flujo de caja dinámicamente ("al vuelo") realizando consultas directas sobre las tablas fuente de datos:

1. **Flujo de Caja Real (Histórico):** Se obtiene directamente de `bank_movements`. Los ingresos corresponden a transacciones de tipo `ABONO` y los egresos a transacciones de tipo `CARGO`. Se agrupan por fecha (`fecha`) y área contable (`area`), que se mapea directamente a la categoría del flujo (e.g. `COMPRAS` -> `PROVEEDORES`, `PLANILLA` -> `PLANILLA`, `IMPUESTOS` -> `IMPUESTOS`, `TESORERIA` -> `VENTAS`).
2. **Flujo de Caja Proyectado:** Se obtiene directamente de `comprobantes` pendientes de pago o cobro, filtrando estrictamente aquellos en estado `PENDIENTE` o `SUGERIDO`, y agrupándolos por fecha de vencimiento (`fecha_vcto`).
3. **Manejo de Pagos Parciales:** Al proyectar un comprobante con conciliaciones parciales existentes, el motor proyectará únicamente el **saldo restante** (monto total original del comprobante menos la suma de los movimientos de banco ya vinculados), en lugar de la totalidad del comprobante.

## Consequences
- **(+) Consistencia Absoluta:** Los datos reportados en el dashboard y flujo de caja son siempre el reflejo fiel y en tiempo real del estado de los bancos y facturas.
- **(+) Simplicidad de Código:** Reducción de lógica de sincronización compleja y disparadores en la base de datos o backend. Menos líneas de código que mantener.
- **(+) Mayor Velocidad de Entrega:** Permite implementar y verificar los endpoints del Sprint 1 en menor tiempo.
- **(-) Rendimiento a Escala:** Para miles de registros por tenant, las agregaciones al vuelo pueden volverse costosas en la base de datos. Sin embargo, para la escala del MVP (<1,000 registros por empresa), el tiempo de respuesta es de microsegundos, y puede optimizarse en el futuro mediante índices o cacheo si fuera necesario.
