# Product Requirement Document (PRD) — Módulo de Analítica y Producto (Sprint 1)

**Dominio:** Analítica & Producto · **Responsable:** Dev 3  
**Estado:** `ready-for-agent` · **Fecha:** Junio 2026  
**Tecnologías:** Next.js · FastAPI · openpyxl · Supabase (Postgres + Storage)

---

## 1. Problem Statement

Las micro y pequeñas empresas (MYPE/PYME) en el Perú enfrentan serias dificultades para gestionar su liquidez y planificar su flujo de caja mensual. La conciliación de cobros se realiza típicamente en hojas de cálculo manuales ("contador-en-Excel"), lo cual quita tiempo, introduce errores y no permite anticipar quiebres de caja debido a detracciones, pagos de IGV o facturas vencidas.

El **Módulo de Analítica y Producto (Sprint 1)** resuelve esto proporcionando visibilidad ejecutiva e interactiva de la caja de la empresa:
1. Un **flujo de caja proyectado vs. real** calculado en tiempo real.
2. Un **reporte de morosidad (aging)** dinámico de las cuentas por cobrar de clientes.
3. Un **centro de exportación** para descargar estos reportes en formatos Excel limpios y estructurados.
4. Una **interfaz de integraciones y configuración** que permite parametrizar reglas locales de negocio (UIT, tolerancia) y simular la conexión con bancos y SUNAT de forma fluida durante demostraciones comerciales (modo *golden path*).

---

## 2. User Stories

### A. Flujo de Caja Dinámico y Alertas al Vuelo
- **US-1.1 (Trayectoria Diaria):** Como *Gerente*, quiero visualizar en un gráfico de tendencias (SVG nativo en el dashboard) la trayectoria de mi saldo de caja proyectado diario y compararlo con el flujo real histórico, para identificar tendencias de ingresos y egresos.
- **US-1.2 (Alertas Dinámicas):** Como *Administrador*, quiero que la interfaz web (vía `AlertCard` terracotta) y el asistente de IA (mediante el chat) me alerten si el saldo acumulado proyectado cae por debajo de S/ 0.00 en los próximos 30 días, detallando la fecha exacta del quiebre y el déficit estimado.
- **US-1.3 (Saldos de Pagos Parciales):** Como *Contador*, quiero que el cálculo del flujo proyectado reste los cobros o pagos parciales ya conciliados de las facturas pendientes, proyectando únicamente el saldo neto restante, para evitar inflar artificialmente la caja futura.

### B. Reportes en Excel Formateados (Nativos)
- **US-2.1 (Exportación a Hoja de Cálculo):** Como *Administrador*, quiero poder descargar en formato Excel `.xlsx` el reporte detallado de Morosidad (Aging) y Flujo de Caja desde la web, para realizar análisis personalizados.
- **US-2.2 (Formato Profesional):** Como *Contador/Gerente*, quiero que el archivo Excel descargado cuente con un diseño corporativo limpio (cabeceras destacadas con la paleta olive del sistema, columnas auto-ajustadas en base a su contenido para evitar textos cortados, y formateo explícito de celdas monetarias), para poder entregarlo a la dirección sin modificaciones de formato manuales.
- **US-2.3 (Ciclo del Reporte):** Como *Usuario*, quiero ver el estado en tiempo real de mi solicitud de exportación (desde la cola `PENDING` hasta su finalización `COMPLETED` o fallo `FAILED`) con un spinner de carga en la web.

### C. Integraciones Simuladas (Demo Golden Path)
- **US-3.1 (Simulación de Conexión SUNAT):** Como *Evaluador/Jurado*, quiero poder ingresar credenciales SOL simuladas (RUC, Usuario, Clave SOL) en la pantalla de integraciones, ver un distintivo verde "Conectado", e iniciar una sincronización de facturas que responda tras una latencia realista de 1.5 a 2.0 segundos, para simular una experiencia de producto real.
- **US-3.2 (Carga de Estados de Cuenta Bancarios):** Como *Usuario*, quiero poder arrastrar y soltar un archivo Excel de extracto bancario simulado, visualizar una barra de carga de 2 segundos, y ver que las transacciones se actualizan para la conciliación en el backend.
- **US-3.3 (Datos Relativos en Demo):** Como *Presentador del Demo*, quiero que al simular la sincronización de SUNAT o bancos, los datos cargados utilicen fechas relativas a la fecha actual (`CURRENT_DATE +/- delta días`), para que los gráficos y métricas del dashboard de Inicio y Aging salgan poblados y vigentes sin importar la fecha en que se ejecute la demostración.

### D. Ajustes y Configuraciones Contables
- **US-4.1 (Parámetros del Sistema):** Como *Contador*, quiero configurar la UIT vigente del ejercicio (ej. S/ 5,350 para 2026) y la tolerancia de redondeo de ITF (ej. S/ 0.50) en el panel de configuración, para que los cálculos contables y sugerencias del motor de conciliación se ajusten automáticamente a la normativa.

---

## 3. Implementation Decisions

1. **Cálculo al Vuelo:** Se descarta la persistencia diferida en la tabla `cash_flow_entries` (ADR-0002). Toda la agregación de saldos reales (desde `bank_movements` agrupados por fecha y área) y proyectados (desde `comprobantes` en estado `PENDIENTE` o `SUGERIDO` agrupados por `fecha_vcto`) se ejecuta de manera dinámica al vuelo en la base de datos y backend FastAPI.
2. **Alertas Dinámicas en Payload:** Se elimina la tabla `cash_flow_alerts` y el proceso CRON (ADR-0004). El endpoint `/api/finance/cashflow` calculará los saldos acumulados de la trayectoria de caja en memoria y retornará un arreglo `alerts: list[CashflowAlert]` en la respuesta HTTP en caso de detectar déficit.
3. **openpyxl para Excel:** La generación del archivo Excel se realiza en el backend usando la librería estándar `openpyxl`. Se definen estilos básicos: cabeceras con fondo olive (`#3F4633`) y texto blanco, tipografía uniforme, auto-ajuste de anchos de columna dinámico y formato de celdas de tipo número (`S/ #,##0.00`).
4. **Almacenamiento por Entorno:** 
   - **Local (`DEV_MODE=true`):** Los archivos Excel se guardan en el directorio temporal mediante el módulo `tempfile` de Python y se descargan a través de `/api/reports/download/{job_id}`. Cuenta con auto-limpieza al finalizar o arrancar para evitar basura.
   - **Producción:** Se suben a un bucket privado en **Supabase Storage** y se accede mediante signed URLs seguras con TTL de 24 horas.
5. **Codegen Offline Estricto:** La sincronización de tipos TypeScript se realiza offline a través de `npm run codegen` combinando `export_openapi.py` y `openapi-typescript` sin requerir bases de datos locales activas (ADR-0005). La CI/CD falla ante cualquier diff no confirmado en `api.d.ts`.
6. **Latencia y Fechas Dinámicas en Ingesta:** Los endpoints mock en `DEV_MODE` implementan un delay artificial de 1.5s a 2.0s (`asyncio.sleep`) y remapean los campos de fecha de los comprobantes y movimientos bancarios a fechas relativas (`today +/- N días`) para asegurar que el dashboard se visualice siempre con datos dinámicos.

---

## 4. Testing Decisions (Seams)

- **Test de Flujo de Caja Dinámico:** Validación del cálculo del saldo acumulado diario a partir de comprobantes (ventas/compras) y movimientos de banco, comprobando el manejo de montos pendientes en facturas cobradas parcialmente.
- **Test de buckets de Aging:** Validación de que los comprobantes pendientes de cobro se clasifiquen correctamente en los buckets de morosidad ("0-30", "31-60", "61-90", "90+") calculados de forma relativa a la fecha actual del sistema.
- **Test de Ciclo de Exportación:** Comprobación del cambio de estado del job de exportación en la tabla `export_jobs` (`PENDING` → `COMPLETED`).
- **Verificación de Codegen:** Tarea en el pipeline de GitHub Actions que falla si `api.d.ts` difiere del esquema OpenAPI actual.

---

## 5. Out of Scope

- Exportación en formato PDF para reportes (se posterga a la Fase 2).
- Persistencia física de alertas en base de datos (`cash_flow_alerts`) o notificaciones vía correo/SMS en el MVP.
- Scraping o conexión real bancaria automática mediante agregadores externos (como Belvo o Prometeo). La subida del extracto bancario se realiza manualmente por Excel.
- Conexión e integración interactiva real con la API del SIRE en el entorno local de desarrollo (se simula mediante el seed de datos reactivo y con fechas dinámicas).
