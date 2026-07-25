# Decision Map: Analítica y Producto (Sprint 1 - Dev 3)

Este mapa de decisiones describe los tickets de investigación, prototipado y discusión requeridos para implementar el módulo de Analítica y Producto del Sprint 1.

---

## #1: Origen de datos y agregación para Flujo de Caja Proyectado vs. Real

**Blocked by:** Ninguno
**Type:** Discuss

### Question
¿Cuál es el origen de datos exacto y la lógica de negocio para construir la proyección y el histórico del flujo de caja? ¿Se calculará al vuelo sumando `bank_movements` (real) y `comprobantes` pendientes (proyectado), o se consumirá de forma diferida a partir de la tabla `cash_flow_entries`? Si es dinámico, ¿cómo se cruzan los comprobantes cobrados parcialmente frente a los movimientos de banco?

### Answer
Se calcula al vuelo (dinámicamente) y se descarta el uso de la tabla `cash_flow_entries` (ADR-0002).
- **Flujo Real:** Se lee de `bank_movements`, donde ingresos son `ABONO` y egresos son `CARGO`. Se agrupan por `fecha` y `area` (que determina la categoría).
- **Flujo Proyectado:** Se lee de `comprobantes` en estado `PENDIENTE` o `SUGERIDO`, agrupados por `fecha_vcto`.
- **Pagos Parciales:** Se proyecta únicamente el saldo restante del comprobante (monto total menos la suma de los cobros/pagos ya conciliados).

---

## #2: Alcance y formato de exportación de reportes en el MVP

**Blocked by:** Ninguno
**Type:** Discuss

### Question
¿Qué formato y contenido exacto deben tener los reportes exportados para cumplir con el MVP? ¿Es suficiente generar un archivo Excel `.xlsx` nativo y plano usando la librería `openpyxl`, o requerimos soportar PDFs u otros formatos? ¿Dónde se almacenará temporalmente el archivo antes de su descarga en desarrollo local frente a producción?

### Answer
Soporte exclusivo para Excel (.xlsx) diseñado con `openpyxl` aplicando estilos mínimos (negrita en cabeceras, auto-ajuste de columnas) (ADR-0003).
- **DEV Local (`DEV_MODE=true`):** Almacenamiento en archivos locales autolimpiables (módulo `tempfile`) y descarga por `/api/reports/download/{job_id}`.
- **Producción:** Almacenamiento en Supabase Storage (bucket privado) y enlace de descarga temporal vía Signed URL (24h).
- **Ciclo de Vida:** Se registra en la tabla `export_jobs` transicionando de `PENDING` a `COMPLETED` o `FAILED`.

---

## #3: Cálculo y persistencia de alertas de umbral de caja (`cash_flow_alerts`)

**Blocked by:** #1
**Type:** Discuss

### Question
¿Cómo se detectan y notifican las alertas de flujo de caja negativo? ¿Calculamos las alertas al vuelo al consultar el flujo de caja en la API, o se debe implementar un proceso programado (cron/job) que analice las proyecciones e inserte registros en la tabla `cash_flow_alerts`?

### Answer
Las alertas se calculan de manera 100% dinámica "al vuelo" en el backend y se descarta el uso de la tabla `cash_flow_alerts` y tareas programadas CRON (ADR-0004).
- **Endpoint:** El endpoint `/api/finance/cashflow` incluirá un campo `alerts: list[CashflowAlert]` en su respuesta.
- **Detección:** Si el saldo proyectado diario acumulado cae por debajo de S/ 0.00, el backend añade la alerta detallando la fecha y el déficit proyectado.
- **Consumo:** El frontend (componentes React) y el agente de IA (`CashflowQueryTool`) leen esta información dinámicamente al vuelo.

---

## #4: Sincronización de contratos de API y tipado del frontend (Codegen)

**Blocked by:** #1, #2
**Type:** Prototype

### Question
¿Cómo se integrará la generación del esquema OpenAPI de los nuevos endpoints (`/api/finance/*`, `/api/reports/*`) con el tipado estático TypeScript en `packages/shared-types`? ¿Es viable automatizar la regeneración mediante un script de desarrollo sin requerir el arranque completo de la base de datos local?

### Answer
Generación de esquema offline y compilación de tipos estáticos automatizada (ADR-0005).
- **Tipado estricto:** Definir `response_model` estricto en todos los endpoints con esquemas Pydantic para evitar propiedades `any`.
- **Orquestación:** Un comando unificado `npm run codegen` en la raíz ejecuta la exportación del JSON de FastAPI y la compilación a `api.d.ts` con `openapi-typescript`.
- **CI/CD:** El pipeline de Actions regenera los tipos y falla inmediatamente si detecta diferencias sin confirmar en Git (`uncommitted diff` de `api.d.ts`).
- **Verificación de Prototipo:** Se implementó y ejecutó exitosamente el script de prototipo `prototype_export_openapi.py`, comprobando que una instancia mínima de FastAPI puede importar módulos, registrar endpoints y exportar el esquema OpenAPI JSON al disco en modo 100% offline sin conectarse a la base de datos Supabase ni requerir variables de entorno de producción.

---

## #5: Comportamiento mock para conexiones de SUNAT y Bancos en Integraciones

**Blocked by:** Ninguno
**Type:** Discuss

### Question
Dado que el MVP opera en modo desconectado/simulado para desarrollo local (`DEV_MODE=true`), ¿cuál será el comportamiento de la pantalla de Integraciones? ¿Qué respuestas simuladas o datos mock devolveremos para emular una sincronización exitosa de SUNAT y carga de estados de cuenta sin credenciales reales?

### Answer
Simulación interactiva y robusta para la demo en vivo en `DEV_MODE=true` (ADR-0006).
- **SUNAT/Banco:** Aceptar cualquier credencial/archivo y marcar estado como "Conectado".
- **Latencia Artificial:** Añadir retraso artificial de 1.5 a 2.0 segundos en endpoints mock para visualizar estados de carga y spinners en frontend.
- **Datos Relativos:** El seed cargado usará fechas relativas a la fecha actual (`CURRENT_DATE +/- delta`) para mantener los gráficos y el aging siempre poblados.
