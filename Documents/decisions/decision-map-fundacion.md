# Decision Map: Esqueleto del Monorepo Krece

> Bootstrap del monorepo, auth, design system y contratos iniciales.
> Fuentes: `Krece_Arquitectura_MVP.md`, `Krece-reparto-dev.md`, `Mockup_Web_Krece.html`, `BRANDING-SKILL.md`, `informe-see-sire-api-sunat.html`

---

## #1: ¿App Router o Pages Router para Next.js?

Blocked by: —
Type: Discuss

### Question
¿Qué router de Next.js usar para el monorepo con 3 devs y ownership por carpeta?

### Answer
**App Router.** Permite route groups — `(asistente)/`, `(documentos)/`, `(analisis)/` — que no generan segmentos de URL pero sí separan ownership por carpeta. Alinea con CODEOWNERS.

---

## #2: ¿Qué paleta y tipografía usa el design system del producto?

Blocked by: —
Type: Discuss

### Question
El BRANDING-SKILL define una estética editorial (clay/oat/ivory). El mockup del producto usa verde oliva + verde lima. ¿Cuál es la fuente de verdad?

### Answer
**El mockup es la fuente de verdad para el producto.** Valores exactos extraídos del CSS renderizado:

#### Paleta de colores

| Token | Hex | RGB | Uso |
|-------|-----|-----|-----|
| `--olive` | `#3F4633` | `rgb(63, 70, 51)` | Color primario: sidebar active, logo bg, texto principal, headings |
| `--olive-mid` | `#637051` | `rgb(99, 112, 81)` | Texto secundario: nav items inactivos, labels |
| `--olive-light` | `#8A9181` | `rgb(138, 145, 129)` | Texto terciario: timestamps, hints |
| `--lime` | `#E7FE7B` | `rgb(231, 254, 123)` | Acento primario: logo, badges activos, botón FAB |
| `--ivory` | `#FBFAF7` | `rgb(251, 250, 247)` | Fondo de página |
| `--white` | `#FFFFFF` | `rgb(255, 255, 255)` | Fondo de sidebar, cards |
| `--terracotta` | `#A35543` | `rgb(163, 85, 67)` | Semántico danger: montos vencidos, alertas críticas |
| `--terracotta-bg` | `#FBEeE9` | `rgb(251, 238, 233)` | Fondo sutil de danger |
| `--gold` | `#8A7B1E` | `rgb(138, 123, 30)` | Semántico warning: alertas, caution |
| `--gold-bg` | `#FFFCD4` | `rgb(255, 252, 212)` | Fondo sutil de warning |
| `--green` | `#5E7A3E` | `rgb(94, 122, 62)` | Semántico success: positivo, confirmado |
| `--green-bg` | `#EEF3EC` | `rgb(238, 243, 236)` | Fondo sutil de success |
| `--muted` | `#D7E0D8` | `rgb(215, 224, 216)` | Bordes, separadores, fondos neutros |
| `--muted-light` | `#C3CBB6` | `rgb(195, 203, 182)` | Bordes sutiles |

#### Tipografía

| Contexto | Font family | Weight | Size | Color |
|----------|------------|--------|------|-------|
| H1 (hero) | `Fraunces, serif` | 600 | 32px | `--olive` |
| H2, H3, labels | `IBM Plex Sans, system-ui, sans-serif` | 600 | 16px | `--olive` |
| Body text | `IBM Plex Sans, system-ui, sans-serif` | 400 | 14-15px | `--olive` |
| Nav items | `IBM Plex Sans, system-ui, sans-serif` | 400 | 14px | `--olive-mid` |
| Nav active | `IBM Plex Sans, system-ui, sans-serif` | 500 | 14px | `--ivory` (sobre bg `--olive`) |

#### Componentes base

| Componente | Border radius | Detalle |
|------------|--------------|---------|
| Sidebar nav items | 12px | bg `--olive` cuando activo, transparente inactivo |
| Cards | 12-16px | bg `--white`, borde sutil `--muted` |
| Card "Saldo actual" | 16px | bg con borde/tinte `--olive`, texto `--ivory` |
| Alertas | 12px | bg semántico (`--gold-bg`, `--terracotta-bg`), sin borde |
| Badge (aprobaciones) | 999px (pill) | bg `--lime`, texto `--olive` |
| Botón FAB "Preguntar" | 999px | bg `--olive`, texto `--lime`, ícono chat |

#### Logo
- Fuente: `Caveat, cursive` (handwritten)
- "T" en cuadrado redondeado (`rx=48`): fondo `--lime`, letra `--olive`
- Nombre "Krece" al lado en `Caveat` o sans-serif según contexto

El BRANDING-SKILL (clay/oat/ivory) se reserva para documentación interna (`Documents/html/`). No mezclar.

---

## #3: ¿Cómo se construye el design system en packages/ui?

Blocked by: #2
Type: Discuss

### Question
¿Shadcn/ui con theme custom, componentes totalmente custom, o una librería diferente?

### Answer
**Shadcn/ui como base con theme Krece.** Shadcn es headless — los estilos se overridean completamente. Se aplica la paleta exacta del ticket #2 (olive/lime/ivory + semánticos) y las fuentes `Fraunces` (serif, H1 only) + `IBM Plex Sans` (todo lo demás). Border radius 12-16px para cards, 999px para badges. ADR-0001 creado.

---

## #4: ¿Cómo registran Dev 2/3 sus tools en el agente?

Blocked by: —
Type: Discuss

### Question
¿Autodiscovery, registry explícito, o plugin system?

### Answer
**Autodiscovery por convención.** El supervisor busca archivos `tools.py` en cada subdirectorio de `app/` y registra clases que hereden de `BaseTool`. Cero configuración para Dev 2/3 — solo crean `tools.py` con la interfaz correcta.

---

## #5: ¿Cómo se comunica el frontend con el backend?

Blocked by: —
Type: Research

### Question
¿SDK generado, fetch manual, u openapi-typescript?

### Answer
**`openapi-typescript` + `openapi-fetch`.** FastAPI genera `/openapi.json` automáticamente. Script de codegen: `npx openapi-typescript http://localhost:8000/openapi.json -o api.d.ts`. Cliente type-safe sin runtime pesado. Se guarda en `packages/shared-types/`. CI regenera en cada push al API.

---

## #6: ¿Cómo maneja el frontend la autenticación?

Blocked by: —
Type: Discuss

### Question
¿Frontend directo con Supabase Auth o backend como proxy?

### Answer
**Frontend directo con Supabase SDK** (`@supabase/supabase-js`) para login/signup/logout. El JWT viaja en cada request al backend FastAPI. El backend solo: (a) valida el JWT con la clave pública de Supabase, (b) extrae `user.id` → lookup en `profiles` → obtiene `tenant_id`, (c) inyecta en el contexto del request para que RLS funcione. ~20 líneas de middleware.

---

## #7: ¿Cómo se manejan las migraciones de Supabase?

Blocked by: —
Type: Discuss

### Question
¿Supabase CLI nativo o scripts custom de migración?

### Answer
**Supabase CLI nativo.** `supabase migration new "descripcion"` crea archivo con timestamp en `supabase/migrations/`. Append-only por convención. Tablas compartidas (`companies`, `tenants`, `profiles`) las migra solo Dev 1. Dev 2/3 crean migraciones solo para sus tablas de dominio.

---

## #8: ¿Un solo endpoint de chat o endpoints por dominio?

Blocked by: —
Type: Discuss

### Question
¿Todo pasa por `/api/chat`, o los subagentes también exponen REST directo?

### Answer
**Híbrido.** Un solo `/api/chat` para conversación en lenguaje natural (SSE streaming, supervisor LangGraph enruta). Los dominios también exponen endpoints REST directos para acciones de UI (botones, pantallas):

```
/api/chat                    → NL → supervisor → tools (SSE)
/api/ingest/sync             → REST directo (botón "Sincronizar")
/api/reconcile/suggestions   → REST directo (pantalla Conciliación)
/api/finance/cashflow        → REST directo (pantalla Flujo de caja)
```

Beneficios: Dev 2/3 independientes desde el día 1 con sus endpoints REST. El chat se conecta después cuando el supervisor está listo. Acciones directas no pagan latencia de clasificación LLM.

Contrato SSE del chat:
```
POST /api/chat  →  {message, conversation_id}
SSE events: token | tool_call | card | done
```

---

## #9: ¿Configuración compartida Python?

Blocked by: —
Type: Discuss

### Question
¿packages/python-config/ paralelo al frontend, o solo pyproject.toml en apps/api/?

### Answer
**Solo `pyproject.toml` en `apps/api/`.** Hay un solo proyecto Python en el monorepo — un paquete de config compartido para un solo consumidor es YAGNI. Ruff, pytest y dependencias todo en `apps/api/pyproject.toml`. Para el frontend, `packages/config/` sí tiene sentido porque `apps/web` y `packages/ui` ambos consumen eslint/tsconfig/tailwind.

---

## #10: ¿Cómo se estructura el seed data?

Blocked by: —
Type: Research

### Question
¿Seed ficticio o respuesta real de la API SIRE?

### Answer
**Seed ficticio fiel al formato TXT SIRE.** No hay acceso a la API SIRE real aún. Se fabrican datos que respeten el encabezado exacto del TXT:

```
RUC|ID|Periodo|CAR SUNAT|Fecha de Emisión|Fecha Vcto/Pago|Tipo CP/Doc.|Serie del CDP|Año|Nro CP o Doc. Nro Inicial (Rango)|Nro Final (Rango)|Tipo Doc Identidad|Nro Doc Identidad|Apellidos Nombres/ Razón Social|BI Gravado DG|IGV / IPM DG|BI Gravado DGNG|IGV / IPM DGNG|BI Gravado DNG|IGV / IPM DNG|Valor Adq. NG|ISC|ICBPER|Otros Trib/ Cargos|Total CP|Moneda|Tipo de Cambio|...
```

Tenant de ejemplo: "Distribuidora San Martín SAC" (como el mockup).
- ~20 comprobantes de venta (RVIE)
- ~15 comprobantes de compra (RCE)
- ~15 movimientos bancarios (con matches intencionalmente matcheables)
- ~5 contactables (clientes + proveedores)
- Incluir casos de detracción (2 movimientos: neto + BN)
- Incluir un comprobante vencido y uno anómalo (estadoCp=anulado)

Cuando haya acceso a la API SIRE real, se reemplaza con respuesta grabada.

---

## Fog of war — Tickets que pueden emerger

Estos no están resueltos pero se descubrirán al implementar:

- ¿Cómo se manejan los refresh tokens del OAuth2 de SUNAT? (emergerá cuando Dev 2 implemente el cliente SIRE)
- ¿El streaming SSE necesita reconnection logic en el frontend? (emergerá cuando Dev 1 arme el chat)
- ¿Cómo se despliega el monorepo? Vercel para web + Cloud Run para API, ¿o un solo deploy? (emergerá en CI/CD)
- ¿Los reportes Excel se generan en el backend o en un worker separado? (emergerá cuando Dev 3 implemente exports)

---

*Decision map de la fundación. Todos los tickets resueltos — listo para `/to-prd` y `/to-issues`.*
