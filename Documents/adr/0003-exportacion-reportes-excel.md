# ADR-0003: Exportación de Reportes en Formato Excel con openpyxl para el MVP

## Context
Krece requiere una funcionalidad para exportar reportes financieros (tales como la antigüedad de la cartera/aging y proyecciones de flujo de caja). Las pequeñas empresas y sus contadores necesitan formatos legibles, editables y profesionales. Construir generadores de reportes PDF y Excel simultáneamente introduce duplicidad de lógica de formateo y mayor mantenimiento en una fase temprana del producto.

## Decision
Soportar **únicamente el formato Excel (.xlsx)** para el MVP de Krece, utilizando la librería `openpyxl` directamente en el backend (sin motores de plantillas complejos). El diseño y ciclo de vida de las exportaciones se regirá bajo los siguientes lineamientos:

1. **Diseño y Formato Profesional:** Las hojas de cálculo no serán volcados crudos de datos. Se usará `openpyxl` para dar formato corporativo mínimo:
   - Cabeceras en negrita y con colores del Design System Galo (e.g. fondo olive y texto blanco/ivory).
   - Anchos de columna auto-ajustados dinámicamente según el contenido de las celdas para evitar que los números o textos aparezcan truncados.
   - Formateo explícito de celdas numéricas como moneda (`S/ #,##0.00`).
2. **Ciclo de Vida de la Exportación:** Cada solicitud de exportación se registrará en la tabla `export_jobs`:
   - Nace en estado `PENDING`.
   - Se ejecuta el proceso de generación.
   - Finaliza en estado `COMPLETED` (guardando la ruta del archivo o URL firmada en `file_path`) o `FAILED` si ocurre un error inesperado.
3. **Estrategia de Almacenamiento por Entorno:**
   - **Desarrollo Local (`DEV_MODE=true`):** Los archivos Excel se guardarán localmente usando el módulo estándar `tempfile` de Python (o una ruta `/tmp` autolimpiable dentro de `apps/api`) y se servirán a través de un endpoint local `/api/reports/download/{job_id}`. Se implementará una limpieza de archivos antiguos al arrancar o tras la descarga exitosa para no saturar el almacenamiento local.
   - **Producción:** Los archivos se subirán a un bucket privado en **Supabase Storage** y la base de datos almacenará la referencia. El endpoint `/api/reports/{job_id}` generará un *signed URL* de Supabase con un tiempo de vida (TTL) corto de 24 horas para garantizar la seguridad del multi-tenancy.

## Consequences
- **(+) YAGNI en PDFs:** Ahorro considerable de tiempo de desarrollo al evitar layouts PDF complejos que los contadores suelen importar a Excel de todos modos.
- **(+) Experiencia de Usuario Premium:** El formato mínimo corporativo asegura que el Excel exportado esté listo para ser presentado a gerencia.
- **(+) Seguridad y Multi-tenancy:** El uso de buckets privados y signed URLs en producción garantiza que una empresa no pueda descargar el reporte de otra empresa por fuerza bruta.
- **(-) Carga de CPU en Backend:** La generación de archivos Excel grandes con `openpyxl` consume CPU, pero dado el volumen del MVP, no representa un riesgo de rendimiento.
