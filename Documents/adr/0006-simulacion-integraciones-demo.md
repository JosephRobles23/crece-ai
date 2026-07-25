# ADR-0006: Simulación Interactiva de Integraciones (SUNAT y Bancos) para Demostración en Vivo

## Context
Durante la demostración y evaluación del MVP (hackathon), conectar las credenciales SOL de SUNAT reales o cargar extractos bancarios de producción con llaves privadas vivas no es viable ni seguro. Sin embargo, para convencer al jurado, el producto debe verse y sentirse 100% operativo. Si los endpoints devuelven éxito de inmediato, el frontend no alcanzará a renderizar los estados de carga (spinners), restando realismo. Además, si el seed de datos usa fechas fijas pasadas, los gráficos y el cálculo de buckets de morosidad (aging) saldrán vacíos o distorsionados en el dashboard al pasar los meses.

## Decision
Implementar un sistema de **Sincronización Simulada** robusto y dinámico para el entorno de desarrollo local (`DEV_MODE=true`):

1. **Simulación de Conexión de Credenciales:** La interfaz de Integraciones aceptará cualquier valor de RUC y claves SOL, guardando de forma local un estado ficticio de "Conectado" para el tenant.
2. **Latencia Artificial Realista:** Los endpoints de sincronización de SUNAT (`/api/ingest/sync`) y subida de estados bancarios introducirán un retraso artificial de **1.5 a 2.0 segundos** (utilizando `asyncio.sleep()`) antes de retornar la respuesta exitosa. Esto permite al frontend renderizar los componentes de carga y spinners.
3. **Fechas Relativas Dinámicas en el Seed:** En lugar de poblar el sistema con fechas estáticas, el proceso de sincronización/seed en modo desarrollo calculará las fechas de los comprobantes y movimientos bancarios de forma **relativa al día actual** (por ejemplo, `fecha_emision = CURRENT_DATE - 5`, `fecha_vcto = CURRENT_DATE + 10`). Esto garantiza que los gráficos de tendencias semanales y los buckets de aging del dashboard siempre muestren datos poblados y correctos sin importar en qué año o mes se ejecute la demostración.

## Consequences
- **(+) Demo de Alta Calidad (Factor WOW):** La experiencia de usuario se siente interactiva, real y profesional con transiciones de carga fluidas.
- **(+) Gráficos Siempre Vivos:** Los componentes visuales del frontend (tendencias de caja y donut de morosidad) estarán siempre poblados con datos lógicos.
- **(-) Código de Simulación en Backend:** Se deben añadir bloques condicionales `if settings.dev_mode` en los endpoints de ingesta. Para mitigar el desorden, esta lógica se mantendrá aislada en los controladores de la API y no en el núcleo del dominio.
