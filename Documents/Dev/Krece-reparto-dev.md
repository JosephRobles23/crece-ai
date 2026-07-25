# Krece — Reparto de responsabilidades (4 devs)

> Guía de división de trabajo para desarrollar Krece entre **4 desarrolladores** sobre un **monorepo**, minimizando conflictos de merge. El principio rector: **dividir por dominios verticales** (cada dev dueño de su slice front-to-back) con **fronteras de carpeta claras** y **contratos acordados temprano** — no dividir por capas. Dev 4 (Arianna) es perfil frontend/UI/UX y opera transversalmente en la capa visual.

**Stack:** Python · FastAPI · Cloud Run · LangGraph · OpenRouter · Next.js · Turborepo · Vercel · Supabase (Postgres + pgvector)

---

## 1. Principio de división

| Enfoque | Resultado |
|---------|-----------|
| ❌ Por capas (uno hace todo el front, otro todo el back) | Bloqueos: el front espera al back; cuellos de botella. |
| ✅ **Por dominios verticales** (cada dev es dueño FE + BE de su slice) | Cada uno edita carpetas distintas → casi nunca chocan; ownership claro. |

Asunción: Dev 1–3 son razonablemente **full-stack**. Dev 4 (Arianna) es **frontend/UI/UX puro** — opera transversalmente en la capa visual y pública sin tocar lógica de backend.

---

## 2. Estructura del monorepo

```
krece/
├─ apps/
│  ├─ web/                 # Next.js (frontend)
│  │  └─ app/(routes)/     # cada dev dueño de sus rutas
│  └─ api/                 # FastAPI (backend)
│     └─ app/
│        ├─ core/          # auth, tenant, RLS, db, config   → Dev 1
│        ├─ agent/         # LangGraph supervisor + tools    → Dev 1
│        ├─ ingest/        # SIRE, banco, OCR/captura        → Dev 2
│        ├─ reconcile/     # motor de conciliación           → Dev 2
│        ├─ approvals/     # bandeja de aprobaciones         → Dev 2
│        ├─ finance/       # cashflow, aging                 → Dev 3
│        └─ reports/       # export, dashboards              → Dev 3
├─ packages/
│  ├─ ui/                  # design system Galo (compartido) → Dev 1 + Dev 4
│  ├─ shared-types/        # tipos TS generados del OpenAPI
│  └─ config/              # eslint, tsconfig, tailwind preset
├─ supabase/migrations/    # SQL append-only (1 archivo por cambio)
└─ infra/                  # Cloud Run, Vercel, GitHub Actions
```

---

## 3. Reparto por dev

### Dev 1 — Plataforma & Agente (la columna)

La base técnica y el agente que todo lo conecta.

- **Backend:** `core/` (auth, multi-tenant, RLS, db, config), `agent/` (supervisor LangGraph, framework de tools, integración OpenRouter, memoria + pgvector, streaming SSE).
- **Frontend / compartido:** `packages/ui` (design system Galo), app shell + navegación, pantalla **Asistente** (chat).
- **Entregables clave:** login multi-tenant, motor del agente con registro de tools, chat en streaming con tarjetas ricas.

### Dev 2 — Conciliación & SUNAT (el core financiero)

El corazón de datos y la lógica más crítica.

- **Backend:** `ingest/` (cliente API SIRE, parser de estado de cuenta, OCR/captura), `reconcile/` (motor de reglas ponderadas + subset-sum de detracciones), `approvals/` (bandeja).
- **Frontend:** pantallas **Captura, Comprobantes, Propuesta SIRE, Conciliación, Aprobaciones**.
- **Entregables clave:** sync SIRE en vivo, comprobantes en formato SIRE, motor de conciliación con score, flujo "IA propone → humano aprueba".

### Dev 3 — Analítica & Producto (la capa de valor)

Los insights y las superficies de cara al usuario.

- **Backend:** `finance/` (cash flow proyectado vs real, aging), `reports/` (export Excel/PDF, dashboards embebidos), integraciones y configuración.
- **Frontend:** pantallas **Inicio (dashboard), Flujo de caja, Reportes, Integraciones, Configuración**.
- **Entregables clave:** dashboard ejecutivo, flujo de caja con alertas de umbral, generación de reportes, pantalla de integraciones.

> Cada dev construye su backend **y** sus pantallas, consumiendo datos de los otros **vía API**. Ej.: Dev 3 arma el dashboard de Inicio leyendo los conteos de conciliación de Dev 2 por endpoint, sin tocar su código.

### Dev 4 — Arianna — Landing, Branding & UI/UX (la cara del producto)

La capa pública y el pulido visual que diferencia al producto.

- **Landing page pública:** diseño y desarrollo de la landing en `apps/web/src/components/landing/`. Ruta `/` para visitantes no autenticados. Completamente independiente del app autenticado.
- **Logo e identidad visual:** diseño del logo definitivo (SVG, favicon, OG image para social), variantes (light/dark, icon-only, horizontal). Assets en `public/`.
- **Design system — expansión:** nuevos componentes en `packages/ui` (Input, Select, Table, Modal, Toast, Tabs, Skeleton, EmptyState). Coordinación con Dev 1 que mantiene la base.
- **UX transversal:** empty states, loading states, error states, microcopy, responsive/mobile para las pantallas que Dev 2 y Dev 3 construyan.
- **No toca:** lógica de backend, migraciones de base de datos, endpoints API.

### Resumen de ownership

| Dev | Dominio | Backend | Pantallas / UI |
|-----|---------|---------|----------------|
| **Dev 1** | Plataforma & Agente | `core/`, `agent/`, `packages/ui`, shell | Asistente + layout global |
| **Dev 2** | Conciliación & SUNAT | `ingest/`, `reconcile/`, `approvals/` | Captura, Comprobantes, Propuesta SIRE, Conciliación, Aprobaciones |
| **Dev 3** | Analítica & Producto | `finance/`, `reports/` | Inicio, Flujo de caja, Reportes, Integraciones, Configuración |
| **Dev 4 (Arianna)** | Landing, Branding & UI/UX | — | Landing page, logo/assets, design system expansion, UX polish |

---

## 4. Sprint 0 (días 1–2): la fundación que desbloquea a todos

Antes de repartirse, **Dev 1 lidera** (con aportes de los 3) el cimiento compartido, para que Dev 2 y Dev 3 no choquen después:

- Monorepo Turborepo con `apps/web` y `apps/api` esqueleto.
- Proyecto Supabase + **migraciones base** (`tenants`, `profiles`, RLS, Auth).
- **Design system Galo** en `packages/ui` (botones, cards, chips de estado, layout).
- CI/CD en GitHub Actions.
- **Contratos OpenAPI iniciales** + generación de tipos a `packages/shared-types`.
- **Seed de datos de muestra** (comprobantes SIRE, movimientos de banco, clientes).

Cuando esto está listo, Dev 2 y Dev 3 arrancan **en paralelo** sin pisarse.

---

## 5. Reglas anti-conflicto

La regla de oro es **propiedad por carpeta**: declárenla en `CODEOWNERS` para que un PR que toque carpeta ajena exija review del dueño. Sobre eso:

1. **Contratos primero.** El día 1 acuerden endpoints y esquemas Pydantic; el frontend trabaja contra **mocks (MSW)** hasta que el endpoint exista. Desacopla front/back.
2. **Migraciones append-only.** Un archivo nuevo por cambio (con timestamp); nunca editen uno existente. Cada dominio tiene sus tablas → casi nunca colisionan. Las tablas compartidas (`tenants`, `profiles`) las toca **solo Dev 1**.
3. **El shell se congela en Sprint 0.** Nav, layout, auth y `packages/ui` los mantiene Dev 1; Dev 2 y Dev 3 **consumen**, no editan. Cambios al design system entran por PR a Dev 1. **Dev 4 (Arianna) puede agregar componentes nuevos** a `packages/ui` con review de Dev 1.
4. **Tools del agente como contrato.** Dev 1 arma el framework del agente; Dev 2 y Dev 3 **registran sus propias tools** (`reconcile`, `cashflow_query`, etc.) implementando una interfaz acordada.
5. **Trunk-based con PRs chicos y diarios.** Ramas cortas, merge a `main` a diario para evitar drift; `turbo affected` hace que CI solo reconstruya lo tocado.
6. **Daily de 10 min** solo para sincronizar contratos que cambien.

### Ejemplo de `CODEOWNERS`

```
# Plataforma & Agente
/apps/api/app/core/        @dev1
/apps/api/app/agent/       @dev1
/packages/ui/              @dev1
/apps/web/app/(asistente)/ @dev1

# Conciliación & SUNAT
/apps/api/app/ingest/      @dev2
/apps/api/app/reconcile/   @dev2
/apps/api/app/approvals/   @dev2
/apps/web/app/(documentos)/ @dev2
/apps/web/app/(conciliacion)/ @dev2

# Analítica & Producto
/apps/api/app/finance/     @dev3
/apps/api/app/reports/     @dev3
/apps/web/app/(analisis)/  @dev3
/apps/web/app/(sistema)/   @dev3

# Landing, Branding & UI/UX
/apps/web/src/components/landing/ @arianna
/apps/web/public/                 @arianna
/packages/ui/                     @dev1 @arianna

# Compartido — requiere review de todos
/supabase/migrations/      @dev1 @dev2 @dev3
/packages/shared-types/    @dev1 @dev2 @dev3
```

---

## 6. Orden de dependencias

```mermaid
flowchart LR
  S0["Sprint 0<br/>Fundación (Dev 1 lidera)"] --> D1["Dev 1<br/>agente + chat + 2 tools demo"]
  S0 --> D2["Dev 2<br/>SIRE sync + comprobantes + motor"]
  S0 --> D3["Dev 3<br/>cashflow + dashboard + aging"]
  S0 --> D4["Dev 4 (Arianna)<br/>landing + logo + assets"]
  D1 --> INT["Integración golden path<br/>captura → concilia → aprueba → reporte"]
  D2 --> INT
  D3 --> INT
  D4 --> POLISH["UX polish<br/>empty states + responsive + microcopy"]
  INT --> DEMO["Pulido + demo"]
  POLISH --> DEMO
```

---

## 7. Mini-cronograma sugerido

| Sprint | Dev 1 | Dev 2 | Dev 3 | Dev 4 (Arianna) |
|--------|-------|-------|-------|-----------------|
| **S0 (días 1–2)** | Fundación (lidera): monorepo, auth/RLS, design system, contratos | Aporta contratos de `ingest`/`reconcile` | Aporta contratos de `finance`/`reports` | Landing page + logo + assets (favicon, OG image) |
| **S1** | Agente + chat + 2 tools de ejemplo | SIRE sync + comprobantes + motor base | Cash flow + dashboard Inicio + aging | Componentes nuevos en `packages/ui` (Input, Table, Modal, Toast) |
| **S2** | NL→tools conectando dominios + memoria | Conciliación UI + aprobaciones + detracciones | Reportes/export + integraciones + config | UX polish: empty states, loading, responsive, microcopy |
| **S3** | Integración end-to-end del golden path + pulido + demo (los 4) ||||

---

## 8. Notas sobre Dev 4 (Arianna) — perfil frontend/UI/UX

Arianna opera **transversalmente** sobre la capa visual. Reglas de integración:

1. **Landing es 100% suya.** `apps/web/src/components/landing/` y `apps/web/public/` (assets). No depende de nadie para empezar.
2. **Design system con review.** Puede agregar componentes nuevos a `packages/ui`, pero los PRs requieren review de Dev 1 para mantener consistencia.
3. **UX polish sobre pantallas ajenas.** Cuando Dev 2 o Dev 3 suban una pantalla funcional, Arianna puede hacer PRs de UX (empty states, responsive, microcopy) con review del dueño de la pantalla.
4. **No toca backend.** Cero `apps/api/`, cero `supabase/migrations/`. Si necesita datos mock, usa MSW o datos estáticos.

---

*Documento de reparto de trabajo para el desarrollo de Krece. Acompaña a `Krece_Arquitectura_MVP.md`.*