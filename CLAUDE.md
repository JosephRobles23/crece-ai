# Crece — Development Directives

Multi-tenant SaaS for Peruvian SMEs. Reads SUNAT invoices (API SIRE), reconciles against bank statements, projects cash flow. Chat-based AI agent inside the web app.

Full architecture: `Documents/architecture/Crece_Arquitectura_MVP.md`
Foundation decisions: `Documents/decisions/decision-map-fundacion.md`
Domain glossary: `CONTEXT.md`

## Architecture Invariants

### Multi-tenancy
Every new table MUST include a `tenant_id uuid NOT NULL REFERENCES tenants(id)` column and an RLS policy that filters by the authenticated user's tenant.
Exceptions: `companies` (parent of tenants), any future global lookup/config table.
Every new endpoint MUST resolve tenant context from the JWT via the FastAPI middleware.
Exceptions: health checks, auth callbacks.

### Human approval (conciliation only)
NEVER set `estado_tesorito = 'CONCILIADO'` without explicit human confirmation. The reconciliation engine produces a confidence score and marks matches as `SUGERIDO`. Only a human action transitions to `CONCILIADO`. This is the product's core trust guarantee.
Other AI-suggested fields (classification, area routing, sustentation) MAY use automatic defaults with user override.

### Read-only SUNAT (MVP)
Crece reads proposals from the SIRE API (RVIE sales, RCE purchases) and validates CPE status. It MUST NOT emit comprobantes. No digital certificate, no OSE integration, no write endpoints to SUNAT.

### Comprobante state machine
Valid transitions: NO_VALIDADO -> SUSTENTADO -> PENDIENTE -> SUGERIDO -> CONCILIADO. Also: PENDIENTE -> VENCIDO -> SUGERIDO, NO_VALIDADO -> ANOMALIA. Do not invent new states or skip transitions.

## Conventions

### Monorepo layout
```
apps/api/       Python + FastAPI (single pyproject.toml, Ruff, Cloud Run)
apps/web/       Next.js App Router (route groups: (asistente)/, (documentos)/, (analisis)/)
packages/ui/    Design System Galo (Shadcn/ui + Crece theme)
packages/config/ Shared eslint/tsconfig/tailwind for frontend
supabase/       Migrations (Supabase CLI, append-only)
```

### Agent tools — autodiscovery
Subagent tools are registered automatically. Create a `tools.py` in any subdirectory of `app/` with a class inheriting `BaseTool`. The supervisor discovers and registers it at startup. No manual registry.

### API pattern — hybrid
- `/api/chat` — natural language entry point. SSE streaming. Supervisor (LangGraph) routes to subagents.
- `/api/{domain}/...` — REST endpoints for direct UI actions (buttons, screens). No LLM latency.
SSE contract: `POST /api/chat` with `{message, conversation_id}`. Events: `token | tool_call | card | done`.

### Frontend-backend contract
FastAPI auto-generates `/openapi.json`. Frontend uses `openapi-typescript` + `openapi-fetch` for type-safe clients. Generated types live in `packages/shared-types/`.

### Database migrations
Use `supabase migration new "description"`. Append-only. Shared tables (`companies`, `tenants`, `profiles`) are owned by the platform team. Domain tables are owned by their respective subagent team.

### Authentication flow
Frontend authenticates directly with Supabase Auth (`@supabase/supabase-js`). JWT travels to FastAPI on every request. Backend middleware validates JWT, resolves `user.id` -> `profiles.tenant_id`, injects tenant context.

### UI design system
Follow the Design System Galo spec in `packages/ui` and `decision-map-fundacion.md` ticket #2. Fonts: Fraunces (serif, hero H1 only) + IBM Plex Sans (everything else). Palette: olive/lime/ivory + semantic colors.

## Anti-patterns

- **No arbitrary SQL from the agent.** The agent uses parameterized tools or views with RLS. Exception: viz tools use a controlled query builder that translates declarative specs (table, filters, group_by, aggregate) into parameterized SQL. This is allowed because: allowlist of tables and columns, only predefined operations (sum/count/avg/min/max), parameterized filters (never string concatenation), RLS enforces tenant isolation. The LLM never writes SQL directly — it writes a structured spec. The user never sees SQL.
- **No WhatsApp / external messaging.** The agent lives inside the web app (SSE chat). No webhook layer, no phone-number resolution.
- **No comprobante emission.** MVP is read-only. Do not build write endpoints to SUNAT.
- **LLM calls only through OpenRouter.** Never import a provider SDK directly. OpenRouter abstracts the model, enabling provider switch without code changes. Exception: embeddings use OpenAI's `text-embedding-3-small` (1536d) directly via `OPENAI_API_KEY` — OpenRouter does not reliably proxy embedding models.
- **No cross-tenant data access.** Every query MUST be scoped to the current tenant. Never build admin screens that bypass RLS without explicit SUPER_ADMIN role check.
