# Crece — Kickoff con Skills Agénticas (ejemplo de flujo)

> Ejemplo práctico de cómo arrancar el proyecto Crece usando las 12 skills, considerando 3 devs y que **Dev 1 lidera Sprint 0** (esqueleto del monorepo + issues iniciales).
>
> **Prerrequisitos:** Leer `Crece_Arquitectura_MVP.md`, `Crece-reparto-dev.md`, `BRANDING-SKILL.md`.

---

## Tabla de contenidos

1. [Visión general del flujo](#1-visión-general-del-flujo)
2. [Sprint 0 — Dev 1 lidera la fundación](#2-sprint-0--dev-1-lidera-la-fundación)
3. [Sprint 1 — Los 3 devs en paralelo](#3-sprint-1--los-3-devs-en-paralelo)
4. [Sprint 2 — Profundización por dominio](#4-sprint-2--profundización-por-dominio)
5. [Sprint 3 — Integración y demo](#5-sprint-3--integración-y-demo)
6. [Mapa de skills por sprint y dev](#6-mapa-de-skills-por-sprint-y-dev)

---

## 1. Visión general del flujo

Cada dev sigue el pipeline agéntico pero a **distintas velocidades y fases** según su dominio:

```
         Sprint 0 (Dev 1 lidera)         Sprint 1 (3 en paralelo)
         ┌────────────────────┐           ┌────────────────────┐
Dev 1    │ /decision-mapping   │           │ /tdd + /ponytail   │
         │ /grill-with-docs   │           │ Agente + Chat      │
         │ /to-issues (funda- │           │                    │
         │  ción para todos)  │           │                    │
         └────────────────────┘           └────────────────────┘
Dev 2    │ Aporta contratos   │           │ /tdd + /ponytail   │
         │ de ingest/reconcile│           │ SIRE + Motor       │
         └────────────────────┘           └────────────────────┘
Dev 3    │ Aporta contratos   │           │ /tdd + /ponytail   │
         │ de finance/reports │           │ CashFlow + Dash    │
         └────────────────────┘           └────────────────────┘

         Sprint 2 (profundizar)           Sprint 3 (integración)
         ┌────────────────────┐           ┌────────────────────┐
         │ /tdd + /ponytail   │           │ /ponytail-review   │
         │ por dominio        │           │ /improve-architect. │
         │                    │           │ Golden path e2e    │
         └────────────────────┘           └────────────────────┘
```

---

## 2. Sprint 0 — Dev 1 lidera la fundación

Dev 1 es quien ejecuta la mayoría de skills en este sprint. Dev 2 y Dev 3 participan en las sesiones de grilling para aportar contratos de sus dominios.

### Día 1: Decision Mapping + Grilling

#### Paso 1 — Mapear las decisiones abiertas de la fundación

```
Dev 1 > /decision-mapping "Esqueleto del monorepo Crece: estructura,
         auth, design system, contratos iniciales"
```

El agente lanza un `/grilling` para descubrir las incógnitas. Ejemplo de preguntas:

> **Agente:** "La arquitectura define Turborepo con `apps/web` y `apps/api`. ¿El API de FastAPI va a servir también el websocket/SSE para el chat, o va a ser un servicio separado? **Mi recomendación:** un solo servicio FastAPI con endpoint SSE — Cloud Run lo soporta y evita complejidad de múltiples servicios en el MVP."

> **Agente:** "Supabase Auth con JWT — ¿el frontend habla directo con Supabase Auth o todo pasa por el backend FastAPI? **Mi recomendación:** frontend usa el SDK de Supabase para login (menos código), backend valida el JWT en cada request. Así Dev 2 y Dev 3 no necesitan implementar auth en sus endpoints."

El decision map resultante:

```markdown
# Decision Map: Fundación Monorepo

## #1: ¿Monorepo con Turborepo o workspaces de pnpm vanilla?
Type: Discuss · Blocked by: —
### Question
Turborepo agrega cache de builds pero es otra dependencia. ¿Vale la pena para 3 devs?
### Answer
Turborepo. El cache de `turbo affected` hace que CI solo reconstruya lo tocado.
Esencial con 3 devs pushando a diario.

## #2: ¿Cómo se genera el SDK tipado del API para el frontend?
Type: Research · Blocked by: —
### Question
¿OpenAPI auto-generado desde FastAPI + codegen a TypeScript?
¿O tipos manuales en shared-types?

## #3: ¿El design system usa Shadcn/ui, Radix, o componentes custom?
Type: Discuss · Blocked by: —
### Question
BRANDING-SKILL define una estética editorial (serif + clay + ivory).
¿Se puede implementar sobre Shadcn/ui con theme override o necesita custom?

## #4: ¿Estructura de migraciones Supabase para 3 devs sin conflictos?
Type: Discuss · Blocked by: —

## #5: ¿Cómo registran Dev 2 y Dev 3 sus tools en el agente sin tocar agent/?
Type: Discuss · Blocked by: —

## #6 – #N: (fog of war)
```

#### Paso 2 — Resolver tickets con `/grill-with-docs`

Dev 1 resuelve #2 (Research) investigando la generación de SDK:

```
Dev 1 > /decision-mapping resume decision-map-fundacion.md #2
```

El agente investiga opciones, produce:

```markdown
### Answer
FastAPI genera OpenAPI spec automáticamente en /openapi.json.
Usar `openapi-typescript` + `openapi-fetch` para generar tipos TS.
Guardar el schema generado en packages/shared-types/api.d.ts.
CI regenera en cada push al API.
```

Dev 1 resuelve #3 (Discuss) con grilling + los 3 devs presentes:

```
Dev 1 > /grill-with-docs
```

> **Agente:** "El BRANDING-SKILL define serif para títulos, sans para body, paleta ivory/clay/oat. Shadcn/ui usa Tailwind y es headless — los estilos se pueden overridear completamente. ¿Usamos Shadcn como base y aplicamos el branding como theme, o construimos componentes desde cero?"
>
> **Dev 1:** "Shadcn como base con theme custom."
>
> **Agente:** "Actualizo CONTEXT.md con: 'Design System Galo: sistema de componentes basado en Shadcn/ui con theme Crece (serif para títulos, clay como acento primario, ivory como fondo). Vive en packages/ui.'"

Mientras tanto, `/domain-modeling` actualiza `CONTEXT.md`:

```markdown
# Domain Glossary

## Tenant
Una empresa cliente de Crece, identificada por RUC. Toda la data se aísla
por tenant_id + RLS de Postgres. Un Company puede tener múltiples tenants.

## Comprobante
Registro de transacción modelado sobre el formato TXT del SIRE de SUNAT.
Tiene un ciclo de vida: NO_VALIDADO → SUSTENTADO → PENDIENTE → SUGERIDO →
CONCILIADO (terminal). También puede ser VENCIDO o ANOMALIA.

## Conciliado
Estado terminal de un comprobante. SOLO se alcanza mediante confirmación
humana explícita. Nunca automático, sin importar el score.

## Propuesta SIRE
Borrador que SUNAT genera a partir de los CPEs del período. Para ventas
(RVIE) suele ser 100% correcta. Para compras (RCE) requiere revisión porque
depende de que el proveedor haya emitido correctamente.

## Design System Galo
Sistema de componentes basado en Shadcn/ui con theme Crece (paleta
ivory/clay/oat/olive, serif para títulos, sans para body). Vive en packages/ui.

## Tool (agente)
Función determinística que un subagente puede invocar. Registrada via interfaz
estándar en agent/tools/. Cada dominio (ingest, reconcile, finance) registra
sus propias tools sin tocar el código del agente.
```

Y un ADR:

```markdown
# ADR-0001: Shadcn/ui como base del design system

## Context
Necesitamos un design system que implemente la estética editorial del branding
de Crece (serif, clay, ivory) pero sin construir todo desde cero.

## Decision
Usar Shadcn/ui como base de componentes con un theme custom que aplique la
paleta y tipografía del BRANDING-SKILL. Los componentes viven en packages/ui.

## Consequences
- (+) Componentes accesibles y probados out-of-the-box
- (+) Shadcn es headless — el branding se aplica sin hacks
- (-) Los devs deben usar el theme, no los defaults de Shadcn
```

### Día 2: Generar PRD e Issues de Sprint 0

#### Paso 3 — Sintetizar PRD de la fundación

```
Dev 1 > /to-prd
```

El agente sintetiza todo lo discutido en un PRD publicado en Linear:

```markdown
## Problem Statement
Los 3 devs necesitan una base compartida (monorepo, auth, design system,
contratos) antes de poder trabajar en paralelo en sus dominios verticales.

## User Stories
1. Como dev, quiero clonar el repo y correr `pnpm install && pnpm dev` y
   tener el frontend y backend funcionando, para no perder tiempo en setup.
2. Como dev, quiero que las migraciones de Supabase sean append-only con
   timestamps, para no tener conflictos de merge.
3. Como dev, quiero tipos TypeScript auto-generados del OpenAPI de FastAPI,
   para no duplicar definiciones entre front y back.
4. Como Dev 2/3, quiero registrar una tool del agente implementando una
   interfaz estándar, sin tocar el código del supervisor.
5. Como dev, quiero que el login con Supabase Auth funcione y el JWT incluya
   el tenant_id, para que RLS aísle mis datos.
6. Como dev, quiero un design system en packages/ui con componentes base
   (Button, Card, Badge, Layout, StatusChip) usando el branding Crece.
7. Como dev, quiero seed data (comprobantes SIRE, movimientos banco, clientes
   de ejemplo) para no trabajar con la DB vacía.
...
```

#### Paso 4 — Romper en vertical slices

```
Dev 1 > /to-issues
```

El agente produce los issues de Sprint 0 para Linear:

```
TEZ-001: Scaffold monorepo Turborepo (apps/web + apps/api + packages/*)
  Blocked by: None
  Label: ready-for-agent
  Acceptance:
  - [ ] pnpm install desde raíz instala todo
  - [ ] pnpm dev levanta Next.js en :3000 y FastAPI en :8000
  - [ ] turbo build pasa sin errores

TEZ-002: Setup Supabase + migraciones base (companies, tenants, profiles, RLS)
  Blocked by: TEZ-001
  Label: ready-for-agent
  Acceptance:
  - [ ] Tablas companies, tenants, profiles creadas
  - [ ] RLS habilitado con policy por tenant_id
  - [ ] Supabase Auth configurado con email/password

TEZ-003: Auth flow completo (login → JWT → tenant_id en backend)
  Blocked by: TEZ-002
  Label: ready-for-agent
  Acceptance:
  - [ ] Frontend: login con Supabase SDK
  - [ ] Backend: middleware que extrae tenant_id del JWT
  - [ ] Request sin JWT retorna 401

TEZ-004: Design system Galo en packages/ui (5 componentes base)
  Blocked by: TEZ-001
  Label: ready-for-agent
  Acceptance:
  - [ ] Button, Card, Badge, StatusChip, AppLayout
  - [ ] Theme aplicado: serif titles, clay accent, ivory bg
  - [ ] Storybook o page de preview

TEZ-005: Generación de tipos TS desde OpenAPI de FastAPI
  Blocked by: TEZ-001
  Label: ready-for-agent
  Acceptance:
  - [ ] Script que genera packages/shared-types/api.d.ts
  - [ ] El frontend importa tipos del API tipados

TEZ-006: Framework de tools del agente + 2 tools de ejemplo
  Blocked by: TEZ-002, TEZ-003
  Label: ready-for-agent
  Acceptance:
  - [ ] Interfaz BaseTool con schema de registro
  - [ ] 2 tools de ejemplo: health_check, tenant_info
  - [ ] Supervisor LangGraph enruta a tools registradas

TEZ-007: App shell + navegación + pantalla Asistente (chat básico)
  Blocked by: TEZ-003, TEZ-004
  Label: ready-for-agent
  Acceptance:
  - [ ] Layout con sidebar nav (rutas del mockup)
  - [ ] Pantalla /asistente con input de chat
  - [ ] Streaming SSE conectado al backend

TEZ-008: Seed data (comprobantes SIRE + movimientos banco + contactables)
  Blocked by: TEZ-002
  Label: ready-for-agent
  Acceptance:
  - [ ] Script que inserta datos de ejemplo para un tenant
  - [ ] 20 comprobantes, 15 movimientos bancarios, 5 contactables

TEZ-009: CI/CD básico (GitHub Actions + Vercel + Cloud Run)
  Blocked by: TEZ-001
  Label: ready-for-human
  Acceptance:
  - [ ] Push a main → deploy frontend a Vercel
  - [ ] Push a main → build y push imagen Docker del API
  - [ ] turbo affected limita CI a lo cambiado

TEZ-010: Contratos OpenAPI iniciales (endpoints stub de todos los dominios)
  Blocked by: TEZ-001
  Label: ready-for-agent
  Acceptance:
  - [ ] Endpoints stub para ingest, reconcile, finance, reports
  - [ ] Cada stub retorna 501 Not Implemented
  - [ ] Documentados en /docs (Swagger UI de FastAPI)
```

### Resultado de Sprint 0

Al terminar Sprint 0, Dev 1 ha producido:

| Artefacto | Generado por | Ubicación |
|-----------|-------------|-----------|
| Decision map de la fundación | `/decision-mapping` | `Documents/decisions/decision-map-fundacion.md` |
| Glosario de dominio inicial | `/domain-modeling` | `CONTEXT.md` |
| ADR-0001 (Shadcn) | `/grill-with-docs` | `Documents/adr/0001-shadcn-design-system.md` |
| PRD de Sprint 0 | `/to-prd` | Linear |
| 10 issues verticales | `/to-issues` | Linear (TEZ-001 a TEZ-010) |
| Monorepo con esqueleto | `/tdd` + `/ponytail` | Código en `main` |

---

## 3. Sprint 1 — Los 3 devs en paralelo

Con la fundación lista, cada dev toma sus issues y trabaja en paralelo.

### Dev 1: Agente + Chat

```
Dev 1 > /grill-with-docs
(sobre el diseño del supervisor LangGraph y el framework de tools)
```

Preguntas tipo:

> "¿El supervisor clasifica intención con un LLM call, con un router regex, o con embeddings? **Mi recomendación:** LLM call vía OpenRouter — más flexible para lenguaje natural, y el costo es mínimo (una clasificación por mensaje)."

Después:

```
Dev 1 > /to-issues
(rompe el trabajo del agente en slices verticales)
```

Implementa con TDD + Ponytail:

```
Dev 1 > /tdd

RED:   test_supervisor_routes_to_correct_subagent()
GREEN: Router basado en LLM classification
       # ponytail: single prompt classification, upgrade a fine-tuned
       # classifier si latency > 500ms

RED:   test_tool_registration_and_execution()
GREEN: Registry de tools con schema validation
       # ponytail: dict registry, upgrade a plugin system si > 20 tools

RED:   test_sse_streams_agent_response()
GREEN: SSE endpoint con FastAPI StreamingResponse
```

### Dev 2: SIRE + Conciliación

```
Dev 2 > /decision-mapping "Integración API SIRE + Motor de conciliación"
```

Decision map con tickets de Research (endpoints reales del SIRE), Prototype (state machine de comprobantes), y Discuss (pesos del motor).

```
Dev 2 > /prototype "¿El parsing de Excel del BCP funciona con openpyxl o pandas?"
→ Prototipo logic: script que parsea 3 formatos de Excel
→ Respuesta: openpyxl directo, sin pandas (Ponytail: stdlib-adjacent, no dep pesada)
```

Implementa el motor con TDD:

```
Dev 2 > /tdd

RED:   test_sire_sync_returns_comprobantes()
GREEN: Cliente API SIRE con OAuth2

RED:   test_exact_amount_match_scores_above_threshold()
GREEN: Motor de matching con reglas ponderadas

RED:   test_detraccion_subset_sum_two_movements()
GREEN: itertools.combinations para subset-sum
       # ponytail: brute-force ≤3 items, upgrade a DP si N > 10
```

### Dev 3: CashFlow + Dashboard

```
Dev 3 > /grill-with-docs
(sobre el modelo de cash flow proyectado vs real)
```

> "¿El cash flow proyectado se calcula desde los comprobantes pendientes de cobro, o el usuario ingresa proyecciones manuales? **Mi recomendación:** desde comprobantes pendientes — ya tienes fecha_vcto y monto. Proyecciones manuales son Fase 2."

Implementa con TDD:

```
Dev 3 > /tdd

RED:   test_cashflow_projection_from_pending_comprobantes()
GREEN: Query de comprobantes pendientes agrupados por fecha_vcto

RED:   test_aging_buckets_30_60_90_plus()
GREEN: SQL con CASE WHEN para tramos de antigüedad
       # ponytail: raw SQL con CASE, no ORM custom para buckets

RED:   test_dashboard_summary_endpoint()
GREEN: Endpoint que agrega métricas de todos los dominios
```

---

## 4. Sprint 2 — Profundización por dominio

Cada dev continúa su slice vertical. Se conectan las piezas.

### Dev 1: NL → tools de otros dominios

Dev 2 y Dev 3 registran sus tools en el agente:

```python
# ingest/tools.py (Dev 2)
class SireSyncTool(BaseTool):
    name = "sire_sync"
    description = "Sincronizar comprobantes de SUNAT para un período"
    # ...

# finance/tools.py (Dev 3)
class CashflowQueryTool(BaseTool):
    name = "cashflow_query"
    description = "Consultar flujo de caja proyectado vs real"
    # ...
```

Dev 1 conecta: "sincronizar mis comprobantes de junio" → supervisor → `sire_sync`.

### Dev 2: UI de conciliación + aprobaciones

```
Dev 2 > /prototype "¿Cómo se ve la bandeja de aprobación con split-view?"
→ 3 variaciones UI
→ Se elige variant=3 (split view: comprobante izquierda, movimiento(s) derecha)
```

### Dev 3: Reportes + integraciones

```
Dev 3 > /tdd
RED:   test_export_excel_morosidad()
GREEN: openpyxl directo, sin template engine
       # ponytail: openpyxl raw, upgrade a Jinja+XLSX template si > 5 report types
```

### Antes de cada PR

```
Todos > /ponytail-review
```

```
L42-68: yagni: AbstractExporter with only ExcelExporter. Inline.
L15: stdlib: custom date formatter. date.strftime(), 1 line.
net: -30 lines possible.
```

---

## 5. Sprint 3 — Integración y demo

Los 3 devs integran el golden path end-to-end:

```
Captura foto → OCR → match con SUNAT → Conciliar → Aprobar → Dashboard → Reporte
```

### Sesión conjunta de grilling

```
Los 3 > /grilling
```

> "Vamos a recorrer el golden path completo. Paso 1: el gerente abre el chat y dice 'sincronizar junio'. ¿Qué pasa exactamente? ¿Quién maneja el error si SUNAT está caído?"

### Auditoría de arquitectura (si hay tiempo)

```
Dev 1 > /improve-architecture
```

Genera un reporte HTML con Tailwind + Mermaid mostrando módulos que podrían profundizarse. Ejemplo:

```
Candidate: reconcile/engine.py
  Problem: score_match() tiene 5 if/elif para cada regla de matching —
           cada nueva regla requiere editar la función.
  Solution: Rule registry pattern — cada regla se registra con peso y
            función de scoring.
  Strength: Worth exploring (post-MVP)
```

---

## 6. Mapa de skills por sprint y dev

| Sprint | Dev 1 (Plataforma) | Dev 2 (Conciliación) | Dev 3 (Analítica) |
|--------|-------------------|---------------------|-------------------|
| **S0** | `/decision-mapping` | Participa en grilling | Participa en grilling |
| | `/grill-with-docs` | Aporta contratos ingest/reconcile | Aporta contratos finance/reports |
| | `/to-prd` → Linear | | |
| | `/to-issues` → Linear (TEZ-001 a TEZ-010) | | |
| | `/tdd` + `/ponytail` (implementa fundación) | | |
| **S1** | `/grill-with-docs` (agente) | `/decision-mapping` (SIRE + motor) | `/grill-with-docs` (cashflow) |
| | `/to-issues` (agente slices) | `/prototype` (parser banco) | `/to-issues` (finance slices) |
| | `/tdd` + `/ponytail` | `/tdd` + `/ponytail` | `/tdd` + `/ponytail` |
| **S2** | `/tdd` (NL→tools) | `/prototype` (bandeja UI) | `/tdd` (reportes) |
| | `/ponytail-review` | `/tdd` + `/ponytail-review` | `/ponytail-review` |
| **S3** | `/grilling` (golden path) | `/grilling` (golden path) | `/grilling` (golden path) |
| | `/improve-architecture` | `/ponytail-review` (final) | `/ponytail-review` (final) |

### Skills siempre activas (model-invoked)

Estas se activan automáticamente sin que nadie las invoque:

| Skill | Cuándo se activa sola |
|-------|----------------------|
| `/ponytail` | En cada respuesta del agente durante implementación |
| `/grilling` | Cuando cualquier dev plantea un plan por validar |
| `/domain-modeling` | Cuando se usan términos de dominio en sesiones de diseño |
| `/tdd` | Cuando se implementa lógica de negocio |

### Artefactos acumulados al final

```
CONTEXT.md                                  ← ~30 términos de dominio
Documents/adr/                              ← ~5-8 ADRs
Documents/decisions/                        ← 3-4 decision maps
Linear                                     ← ~30-40 issues con labels de triage
Código                                      ← monorepo funcional con tests
Marcadores ponytail:                        ← ~10-15 atajos rastreables
```

---

## Resumen: cómo arrancar mañana

```
1. Dev 1 abre Claude Code en el repo:
   > /decision-mapping "Esqueleto del monorepo Crece"

2. Resuelve tickets del mapa con:
   > /grill-with-docs  (los 3 devs presentes para contratos)

3. Sintetiza:
   > /to-prd   → publica en Linear
   > /to-issues → 10 vertical slices en Linear

4. Implementa Sprint 0:
   > /tdd  (con /ponytail activo automáticamente)

5. Dev 2 y Dev 3 toman sus issues de Sprint 1 y repiten el ciclo:
   /decision-mapping → /grill-with-docs → /to-issues → /tdd

6. Antes de cada PR:
   > /ponytail-review

7. Sprint 3: los 3 hacen /grilling del golden path.
   Si hay tiempo: /improve-architecture para el reporte HTML.
```

---

*Ejemplo de flujo de trabajo para Crece con 12 skills agénticas. Acompaña a `Skills_Agenticas_Crece.md` y `Crece-reparto-dev.md`.*
