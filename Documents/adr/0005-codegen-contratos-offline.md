# ADR-0005: Generación Offline de Contratos API y Tipado Estático para Desarrollo Paralelo

## Context
Para cumplir con el principio de "Contratos Primero" del proyecto Krece, el frontend en Next.js debe consumir de manera segura y tipada los endpoints de FastAPI en el backend. Sin embargo, depender de que la base de datos de Supabase o la API estén activas en producción para extraer el esquema OpenAPI genera bloqueos de desarrollo y hace que las pruebas locales y la integración continua (CI) sean lentas y vulnerables a caídas de red.

## Decision
Adoptar un flujo de **Generación Offline y Compilación Estática** para los contratos de la API y tipos TypeScript bajo las siguientes reglas:

1. **Independencia en el Arranque:** La clase `Settings` del backend se diseñará con valores vacíos por defecto. Esto permite inicializar la app FastAPI de forma aislada y offline. El script `scripts/export_openapi.py` importará la app y exportará el archivo `openapi.json` en disco sin conectarse a Supabase ni requerir secretos en el entorno.
2. **Tipado Estricto de Endpoints:** Todos los endpoints en `finance/router.py` y `reports/router.py` (y demás controladores) deberán definir explícitamente su parámetro `response_model` y usar esquemas Pydantic estrictos. Se prohíbe el retorno de diccionarios genéricos o respuestas sin tipo que generen propiedades `any` en el frontend.
3. **Orquestación en Monorepo:** Se definirá la tarea `codegen` en Turborepo y un atajo en el `package.json` raíz (`npm run codegen`) para ejecutar secuencialmente:
   - Exportación de `openapi.json` desde FastAPI.
   - Compilación a TypeScript (`api.d.ts`) usando `openapi-typescript` en `packages/shared-types`.
4. **Validación Obligatoria en CI/CD:** El pipeline de GitHub Actions ejecutará la tarea de generación en cada Push o Pull Request. La tarea fallará automáticamente si detecta cualquier diferencia no confirmada (*uncommitted diff*) en el archivo `packages/shared-types/api.d.ts`. Esto obliga a los desarrolladores a ejecutar `npm run codegen` y subir los tipos actualizados cada vez que realicen un cambio en el backend.

## Consequences
- **(+) Desarrollo Desacoplado:** El frontend y el backend pueden avanzar en paralelo de manera 100% tipada desde el primer día usando mocks locales (e.g. MSW o stubs tipados).
- **(+) Prevención de Errores en Producción:** La validación en la CI elimina por completo el riesgo de subir cambios en los endpoints del backend que rompan silenciosamente el frontend.
- **(+) Cero Infraestructura Requerida para Codegen:** La generación de tipos no requiere Docker, bases de datos o servicios de nube.
- **(-) Disciplina del Desarrollador:** Si el desarrollador olvida ejecutar y confirmar la actualización de tipos locales, la CI rechazará el PR. Esto es una fricción menor y aceptable en pos de la robustez del sistema.
