# Backlog Sprint 1 — Módulo de Analítica y Producto (Dev 3)

Este documento detalla el backlog de issues de desarrollo (*vertical slices*) para el Módulo de Analítica y Producto del Sprint 1. Cada issue está estructurado para cruzar las distintas capas y ser demostrable de forma independiente.

---

## TEZ-301: Migraciones Base de Datos y Orquestación de Codegen (Prefactoring)
- **Parent:** Ninguno
- **Blocked by:** Ninguno
- **User Stories:** US-2.3 (Base de datos), US-4.1 (Setup de variables)
- **What to build:**
  - Archivo de migración de base de datos SQL append-only para crear la tabla de control de exportaciones `export_jobs` con políticas de aislamiento de tenant (RLS).
  - Tarea y atajo de generación de tipos TypeScript `npm run codegen` en el package.json raíz que orqueste la exportación offline de OpenAPI de FastAPI y su compilación estática a `api.d.ts` en `packages/shared-types`.
- **Acceptance criteria:**
  - [ ] El archivo de migración `00003_finance_tables.sql` existe en `supabase/migrations/` con RLS habilitado y policies filtrando por tenant.
  - [ ] El comando `npm run codegen` en el package.json raíz funciona localmente sin dependencias de base de datos activa.
  - [ ] El archivo `packages/shared-types/api.d.ts` se actualiza correctamente tras la ejecución del comando.

---

## TEZ-302: Motor y Endpoint de Flujo de Caja Dinámico con Alertas (Backend)
- **Parent:** Ninguno
- **Blocked by:** TEZ-301
- **User Stories:** US-1.1, US-1.2, US-1.3
- **What to build:**
  - Endpoint `/api/finance/cashflow` en FastAPI.
  - Lógica dinámica de agregación para Flujo de Caja Real (desde `bank_movements`) y Flujo de Caja Proyectado (desde `comprobantes` en estado `PENDIENTE`/`SUGERIDO` restando montos conciliados de pagos parciales).
  - Cálculo al vuelo del array `alerts` inyectando alertas `NEGATIVE_PROJECTED` si el saldo acumulado diario proyectado cae por debajo de S/ 0.00.
  - Clase `CashflowQueryTool` registrada en `app/finance/tools.py`.
- **Acceptance criteria:**
  - [ ] Endpoint responde con un código 200 y JSON estructurado.
  - [ ] Los comprobantes cobrados parcialmente solo proyectan su saldo restante.
  - [ ] La respuesta incluye alertas dinámicas con la fecha exacta del quiebre y déficit si el saldo acumulado proyectado cae por debajo de cero.
  - [ ] La herramienta `cashflow_query` es autodescubierta y ejecutable por el Supervisor.

---

## TEZ-303: Motor y Endpoint de Morosidad / Aging de Clientes (Backend)
- **Parent:** Ninguno
- **Blocked by:** TEZ-301
- **User Stories:** US-2.1 (Obtención de cartera)
- **What to build:**
  - Endpoint `/api/finance/aging` en FastAPI.
  - Lógica dinámica en Python para agrupar facturas de venta (`origen='VENTA'`) pendientes en tramos de vencimiento relativos al día actual: "0-30", "31-60", "61-90" y "90+" días.
  - Clase `AgingQueryTool` registrada en `app/finance/tools.py`.
- **Acceptance criteria:**
  - [ ] Endpoint `/api/finance/aging` responde con los buckets acumulados (total y conteo).
  - [ ] La antigüedad de las facturas se calcula respecto a la fecha actual del sistema.
  - [ ] La herramienta `aging_query` es autodescubierta y utilizable por el chat de IA.

---

## TEZ-304: Dashboard de Inicio y Pantalla de Flujo de Caja con Gráficos (UI/Frontend)
- **Parent:** Ninguno
- **Blocked by:** TEZ-302, TEZ-303
- **User Stories:** US-1.1, US-1.2, US-1.3
- **What to build:**
  - Componentes del dashboard de Next.js en `/inicio` y `/flujo-de-caja`.
  - Renderización de métricas clave (Saldo Caja, Cuentas por Cobrar/Aging, Cuentas por Pagar) y gráficos en SVG nativo (tendencia de caja y donut de morosidad).
  - Integración de `AlertCard` terracotta si la respuesta de caja contiene alertas de saldo negativo.
- **Acceptance criteria:**
  - [ ] Acceso a `/inicio` renderiza tarjetas y gráficos SVG funcionales.
  - [ ] Acceso a `/flujo-de-caja` renderiza la proyección temporal interactiva.
  - [ ] Se muestra el banner de alerta terracotta dinámicamente si se recibe un quiebre de caja proyectado.

---

## TEZ-305: Motor y Endpoint de Exportación de Reportes a Excel (Backend)
- **Parent:** Ninguno
- **Blocked by:** TEZ-302, TEZ-303
- **User Stories:** US-2.1, US-2.2, US-2.3
- **What to build:**
  - Endpoints `/api/reports/export`, `/api/reports/{job_id}` y `/api/reports/download/{job_id}`.
  - Lógica de generación con `openpyxl` aplicando formato corporativo mínimo (cabeceras en negrita, anchos auto-ajustados y celdas con formato de moneda).
  - Flujo de almacenamiento dinámico: módulo `tempfile` autolimpiable en desarrollo local y subida a Supabase Storage privado con signed URLs (24h TTL) en producción.
  - Registro de `ExportReportTool` en `app/reports/tools.py`.
- **Acceptance criteria:**
  - [ ] `/api/reports/export` registra la tarea y retorna un `job_id` en estado `PENDING`.
  - [ ] El Excel generado abre correctamente y cuenta con formato estilizado.
  - [ ] En desarrollo local, el archivo se puede descargar desde `/download/{job_id}` y se elimina de forma limpia tras la descarga.
  - [ ] En producción, se genera y retorna una URL firmada de Supabase Storage.

---

## TEZ-306: Pantalla de Reportes y Previsualizador de Exportaciones (UI/Frontend)
- **Parent:** Ninguno
- **Blocked by:** TEZ-305
- **User Stories:** US-2.1, US-2.2, US-2.3
- **What to build:**
  - Página `/reportes` en Next.js.
  - Controles de selección de reportes (Aging / Cash Flow), selector de rango de fechas y formato.
  - Lógica de polling al backend para monitorear el estado del reporte con spinners dinámicos de carga.
  - Botón de descarga interactivo y tabla de previsualización inline de los datos del reporte.
- **Acceptance criteria:**
  - [ ] `/reportes` permite configurar y enviar la solicitud.
  - [ ] Muestra spinner dinámico de carga durante el procesamiento.
  - [ ] Descarga de forma exitosa el archivo Excel generado.
  - [ ] Previsualiza los datos de morosidad y caja en formato tabular antes/después de exportar.

---

## TEZ-307: Pantalla de Integraciones con Mocks y Ajustes de Configuración (UI/Mocks)
- **Parent:** Ninguno
- **Blocked by:** TEZ-301
- **User Stories:** US-3.1, US-3.2, US-3.3, US-4.1
- **What to build:**
  - Páginas `/integraciones` y `/configuracion` en Next.js.
  - Simulación de guardado de credenciales SOL y arrastre de extracto de banco inyectando un delay artificial de 1.5s–2.0s.
  - Modificación del seed de datos de comprobantes y movimientos bancarios en `DEV_MODE` para remapear fechas de forma relativa al día actual (`CURRENT_DATE +/- delta`).
  - Formulario de configuración para UIT y tolerancia.
- **Acceptance criteria:**
  - [ ] `/integraciones` permite introducir credenciales ficticias y muestra estado "Conectado".
  - [ ] Las acciones de sincronización/carga muestran spinner durante 1.5s–2s antes de dar éxito.
  - [ ] Tras la sincronización mock, el dashboard visualiza datos con fechas relativas correctas (no vacíos ni desfasados).
  - [ ] Panel `/configuracion` guarda y refleja los cambios en los parámetros del tenant.
