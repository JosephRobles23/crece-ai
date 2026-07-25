# ADR-0004: Generación Dinámica de Alertas de Flujo de Caja para el MVP

## Context
La arquitectura propuesta para Crece definía una tabla `cash_flow_alerts` y un job programado (`cashflow_alert` corriendo vía Cloud Scheduler) para escanear las proyecciones financieras diariamente a fin de detectar quiebres de caja (saldos menores a cero). Sin embargo, dado que en el **ADR-0002** se decidió calcular el flujo de caja dinámicamente ("al vuelo") en el backend, desacoplar el flujo de caja de la persistencia física hace que mantener una tabla de alertas sincronizada sea extremadamente propenso a errores, generando falsos positivos de morosidad o quiebres que el usuario ya resolvió en el sistema pero que el job programado no ha procesado aún.

## Decision
Descartar el uso de la tabla `cash_flow_alerts` y de jobs CRON para el MVP (YAGNI). En su lugar, el backend de FastAPI calculará las alertas de flujo de caja de manera **100% dinámica**:

1. **Inclusión en Endpoint:** El endpoint REST de consulta de caja `/api/finance/cashflow` y su respectivo modelo de respuesta de FastAPI (`CashflowResponse`) incorporará un campo `alerts: list[CashflowAlert]` en su payload.
2. **Cálculo del Quiebre:** Durante la ejecución del algoritmo de proyección del flujo de caja, el backend calculará el saldo acumulado diario proyectado. Si en alguna fecha futura dicho saldo cae por debajo de **S/ 0.00**, se generará dinámicamente una alerta de tipo `NEGATIVE_PROJECTED`, registrando la fecha exacta del quiebre y el monto del déficit proyectado.
3. **Consumo por Clientes:**
   - **Frontend (Next.js):** Leerá la propiedad `alerts` para mostrar en la interfaz de usuario tarjetas de alerta (`AlertCard` en color terracotta).
   - **Agente IA (FastAPI):** A través de la herramienta `CashflowQueryTool`, el agente de lenguaje natural consumirá directamente el endpoint de caja, pudiendo advertir verbalmente al usuario sobre cualquier quiebre proyectado.

## Consequences
- **(+) Cero Falsos Positivos:** Las alertas se actualizan y resuelven instantáneamente cuando el usuario registra nuevos comprobantes o sube estados de cuenta, ya que el cálculo se computa en tiempo real.
- **(+) Reducción de Costos y Complejidad:** No es necesario configurar servidores de tareas programadas (Cloud Scheduler) ni colas de mensajería (Cloud Tasks) en esta fase del producto.
- **(+) Simplicidad de Implementación:** Menos tablas y lógica en base de datos.
- **(-) Pérdida de Historial de Alertas:** No se guarda una bitácora histórica de alertas en la base de datos para auditorías o analítica posterior. Esto se considera aceptable y fuera del alcance de un MVP.
