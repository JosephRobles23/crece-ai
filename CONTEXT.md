# Domain Glossary

## Tenant
A client company of Krece, identified by RUC. All data is isolated by `tenant_id` + Postgres RLS. A Company can have multiple Tenants.

## Comprobante
A transaction record modeled on SUNAT's SIRE TXT format. Lifecycle: NO_VALIDADO → SUSTENTADO → PENDIENTE → SUGERIDO → CONCILIADO (terminal). Also: VENCIDO, ANOMALIA.

## Chat Messages vs Agent Trace
Two separate persistence layers. `chat_messages` stores only what the user saw: the user's message and the subagent's final natural-language response. A separate `agent_traces` table (or similar) stores the full execution trace: which subagent was invoked, which tools it called, with what parameters, what they returned, token cost, and latency. The conversation history sent to the LLM comes from `chat_messages` (clean, human-visible turns). The trace is for auditing and debugging — supports the "AI proposes, human approves" traceability guarantee.

## Conciliado
Terminal state of a Comprobante. Only reached through explicit human confirmation. Never automatic, regardless of score.

## Propuesta SIRE
Draft that SUNAT generates from CPEs of a period. For sales (RVIE) it's usually 100% correct. For purchases (RCE) it requires review because it depends on the supplier having issued correctly.

## RVIE
Registro de Ventas e Ingresos Electrónico. The sales register in SIRE. Contains CPEs issued BY the company.

## RCE
Registro de Compras Electrónico. The purchases register in SIRE. Contains CPEs issued TO the company by suppliers.

## Detracción
Mandatory SPOT withholding on certain goods and services. Splits a payment into two bank movements: the net amount to the supplier's commercial bank, and the withholding deposit to Banco de la Nación. Percentage varies by good/service type.

## Subagent
A domain-specialized agent: a system prompt tuned to one domain plus the subset of tools belonging to that domain. MVP ships 3 subagents: Ingesta, Conciliación, CashFlow. Cobranza and Reporting are deferred — their core use cases (aging queries, export dashboards) are covered by the viz tools + query builder. Post-MVP subagents if needed. Each subagent's system prompt follows a strict boundary: it knows its own domain deeply but nothing about other domains' internals.

### Ingesta subagent
Knows: SIRE API (RVIE/RCE, periods YYYYMM), comprobantes enter as NO_VALIDADO, OCR pipeline crosses photos against SIRE records to mark SUSTENTADO, bank statements parsed into bank_movements. Can only transition: NO_VALIDADO → SUSTENTADO, NO_VALIDADO → ANOMALIA. Tone: operational, confirmatory.

### Conciliación subagent
Knows: weighted matching engine (monto 0.35, contraparte 0.25, referencia 0.20, fecha 0.15, moneda 0.05), full state machine, detracciones subset-sum (≤3 movements), ±S/0.50 tolerance for ITF. GOLDEN RULE: never set CONCILIADO automatically — all matches enter as SUGERIDO, only human confirms. CONCILIADO is terminal — no re-reconciliation. Tone: analytical, always propositional ("¿Quieres revisarlos?"), never affirmative about reconciliation. Three tools: `reconcile` (runs the engine, returns match list with scores), `match_detail` (shows breakdown of a specific match — score per criterion, bank movements involved, comprobante data; closes the trust cycle: suggest → explain → confirm), `confirm_match` (approve/reject a suggestion). The `match_detail` tool exposes the score breakdown already computed by the engine — no new logic needed.

### CashFlow subagent
Knows: flow categories (VENTAS, PROVEEDORES, PLANILLA, IMPUESTOS), projection from pending comprobantes by vencimiento date, projected vs actual comparison against bank_movements, alert thresholds (negative projected balance, high variance). Tone: advisory, forward-looking. Projections always communicated as estimates, never certainties. The supervisor classifies intent into one of the 5 domains and delegates to the matching subagent. The subagent makes its own LLM call (via OpenRouter, tool_use) and autonomously decides which of its tools to invoke and how to combine results — it is a reasoning agent, not a proxy. Capped at a max tool-call loop (e.g., 3–5 iterations) to prevent runaway cost. The subagent has no persistent state of its own — conversational context comes from two sources: (1) the last 20 messages in `chat_messages` history, and (2) semantic memory via pgvector (`memory_embeddings`) — retrieved by similarity before each subagent call to inject relevant past context (e.g., "proveedor X always pays 5 days late", "last sync had 3 anomalies"). Embeddings are generated via OpenAI's `text-embedding-3-small` model (1536 dimensions) — called directly with `OPENAI_API_KEY` from env, not through OpenRouter (OpenRouter does not proxy embeddings reliably). Content embedded: conversation summaries generated at conversation end (1 embedding per conversation, not per message). Before each subagent call, the K most similar summaries are retrieved to inject relevant past context. Encapsulation boundary: each subagent lives in its own `app/{domain}/` package. CashFlow tools are separated by concern: `cashflow_query` returns entries only (historical + projected), `cashflow_alert` returns only alerts (dates where cumulative projected balance < S/ 0.00). The alert calculation logic lives in a shared function that both tools (and the REST endpoint) can call — no duplication. The LLM chooses which tool to invoke based on user intent.

## Tool (agent)
A deterministic function that a subagent can invoke. Registered via autodiscovery: any class inheriting `BaseTool` in a `tools.py` file under `app/` is automatically registered by the supervisor at startup. Tools are grouped by domain via package convention: the registry indexes by package name (e.g., `app.reconcile.tools` → domain `reconcile`), so each subagent receives only the tools from its own `app/{domain}/` package. No `domain` attribute on BaseTool needed. Exception: `app/viz/tools.py` contains shared visualization tools (`render_bar_chart`, `render_line_chart`, `render_kpi_card`, `render_data_table`, `render_donut_chart`) that are injected into every subagent alongside their domain tools. Viz tools are read-only (analytics/BI). Interactive cards with write actions (e.g., reconciliation approval card with "Aprobar" button) belong to their domain package (e.g., `app/reconcile/tools.py`) — not to viz. This keeps the analytics layer (viz) separated from business operations (domain tools). The registry treats `viz` as a shared package — not a subagent domain. Viz tools are "smart": they receive a declarative query spec from the subagent (table, filters, group_by, aggregate, order_by, limit) and execute it via a generic query builder, then emit the result as a frontend component event. The subagent (which knows its domain) constructs the right spec; the viz tool is a domain-agnostic executor. This enables cross-domain conversational BI — users can ask ad-hoc analytical questions the developer never pre-programmed. Security: allowlist of tables and columns, RLS enforces tenant isolation, max 1000 rows, 5s query timeout, no arbitrary JOINs. BaseTool interface: `name`, `description`, `parameters_schema` (JSON Schema dict for function calling), and `execute(tenant, **kwargs) -> ToolResult`. ToolResult has `content` (human-readable string for the final response) and `data` (structured dict for the subagent to reason over). Total tools: 15. By domain: 3 ingesta (sire_sync, bank_parse, ocr_extract), 3 conciliación (reconcile, match_detail, confirm_match), 3 cashflow (cashflow_query, cashflow_alert, aging_query), 1 reports (export_report), 5 viz (render_bar_chart, render_line_chart, render_donut_chart, render_kpi_card, render_data_table). `aging_query` and `export_report` are adopted from Sprint 1 — already implemented, need `parameters_schema` added. `export_report` lives in `app/reports/tools.py` and is injected as a shared package alongside viz (SHARED_PACKAGES = {"viz", "reports"}).

## Design System Galo
Component system based on Shadcn/ui with the Krece product theme. Lives in `packages/ui`. Two font families: `Fraunces` (serif, hero headings only) and `IBM Plex Sans` (everything else). Core palette: olive `#3F4633` (primary), lime `#E7FE7B` (accent), ivory `#FBFAF7` (background). Semantic colors: terracotta `#A35543` (danger), gold `#8A7B1E` (warning), green `#5E7A3E` (success). Border radius: 12-16px for cards and nav, 999px for badges and FAB. Full spec in decision-map-fundacion.md ticket #2.

## Chat UI Stack
assistant-ui (MIT, React component library) + Vercel AI SDK (Apache 2.0, transport layer). assistant-ui provides chat primitives (Thread, Message, Composer) built on shadcn/ui — exact match with Design System Galo. Vercel AI SDK provides the `useChat` hook and the UI Message Stream Protocol (SSE). The LLM chooses which visualization to render via tool calling from a pre-defined catalog; the frontend maps tool names to branded React components via an allowlist. The LLM controls data and component selection; colors, fonts, spacing come from Galo design tokens — the AI cannot override branding. No CopilotKit — it conflicts with the existing LangGraph supervisor and requires a third server process. Charts rendered with Recharts or Nivo inside Galo wrapper components.

## Supervisor
The orchestrator that classifies user intent and delegates to specialized subagents. Single entry point via `/api/chat` (SSE streaming). SSE uses the Vercel AI SDK UI Message Stream Protocol — the FastAPI endpoint emits events in the format that `useChat` expects (`start`, `text`, `tool-input-start`, `tool-input-available`, `tool-output-available`, `finish`, `[DONE]`). The previous custom contract (`token | tool_call | card | done`) is replaced. Subagent tool invocations emit tool events (so the UI can show "Consultando SIRE..."); the subagent's final LLM response streams text tokens in real time via OpenRouter streaming. Intermediate reasoning iterations are not streamed — only tool events and the final answer. Concurrency: MVP uses Cloud Run `max-instances=1` + frontend disables send button while awaiting response. No distributed lock needed. Post-MVP: `pg_advisory_lock` by `conversation_id` if scaling to multiple instances. MVP uses a flat router: one LLM call via OpenRouter with function calling (tool_use) classifies intent into one of the 5 domains and extracts parameters in a single step (e.g., `route_to_reconcile(periodo="202606")`). If the LLM calls no function, the supervisor responds directly as general chat. The supervisor's system prompt includes product context: what Krece is, what each domain does, Peruvian accounting terminology (RUC, SIRE, detracción, IGV, UIT), and communication tone (friendly assistant for PYME managers). This enables informed general responses and better intent classification on ambiguous messages. No multi-step flows between subagents — each request is independent, with conversational context provided by `chat_messages` history. Model strategy is tiered: supervisor uses a cheap/fast model (e.g., gpt-4o-mini, claude-haiku) for intent classification; subagents use a capable model (e.g., gpt-4o, claude-sonnet) for domain reasoning. Both configurable via OpenRouter model parameter per call. LLM client: a thin `httpx` async wrapper (~50 lines) calling OpenRouter's OpenAI-compatible REST API directly. No provider SDK imported — respects the OpenRouter-only principle. Handles streaming, function calling, and retries in one module. LangGraph StateGraph is deferred to post-MVP for multi-agent orchestrated flows (e.g., ingesta → auto-conciliación). Subagents also expose direct REST endpoints for UI actions. SSE + Chat UI migration strategy: big bang in a single PR — backend protocol and frontend page are replaced simultaneously. No dual protocol or feature flag. The custom SSE implementation (`token|tool_call|done` + manual `getReader()` parser) is discarded entirely; both JOS-39 and JOS-45 ship together.

## Flujo de Caja Real
Historical cash inflows and outflows extracted directly from `bank_movements` (filter by date, amount, direction=ABONO/CARGO, and mapped to category based on bank area).

## Flujo de Caja Proyectado
Future cash inflows and outflows calculated dynamically from unpaid `comprobantes` (status `PENDIENTE` or `SUGERIDO`) based on their `fecha_vcto`. In case of partial payments, only the remaining outstanding balance (total minus already reconciled payments) is counted.

## Export Job
A recorded task tracking the status (`PENDING` → `COMPLETED` / `FAILED`) of report exports. In development, exports generate formatted Excel files locally with self-cleaning temp files. In production, files are uploaded to private Supabase Storage buckets accessible via short-lived signed URLs.

## Alerta de Flujo de Caja
A dynamically calculated warning generated at runtime when the cumulative projected cash balance drops below S/ 0.00. It includes the exact break date and the projected deficit. These alerts are calculated dynamically on every cash flow request, avoiding database persistence and stale alert states.

## Contrato OpenAPI
The offline autogenerated JSON schema representing the FastAPI backend endpoints, request parameters, and response models. It is the single source of truth for the communication contract between frontend and backend.

## Codegen
The automated pipeline that translates the Contrato OpenAPI (`openapi.json`) into static TypeScript declarations (`api.d.ts`) located in `packages/shared-types`, enabling strict, type-safe API consumption in the Next.js frontend.

## Módulo de Conciliación (decisiones de diseño — grilling 2026-06-26)

Ruta única `/conciliacion` con tabs de estado local: "Conciliar ingresos" / "Todos los ingresos" / "Conciliar egresos" / "Todos los egresos". El tipo activo (ingresos|egresos) y el tab (conciliar|todos) se controlan por `useState`, sin subrutas.

Panel de conciliación: drawer overlay sobre la misma ruta, activado por `selectedMovimientoId`. No es una ruta `[id]` separada. El backdrop oscurece la lista de fondo.

Banner de progreso ("N por conciliar, X% conciliado"): solo visible en el tab "Conciliar" (ingresos o egresos). No aparece en "Todos".

Colores: Design System Galo completo (olive/lime/ivory/terracotta/gold/success). No se introduce naranja — el módulo usará los mismos tokens que el resto de la app. Los badges de estado: "Pendiente" → gold-bg/gold, "Conciliado" → success-bg/success, "Parcial" → muted/olive-mid.

La página existente de conciliación (motor SUNAT) fue reemplazada por este módulo visual. Los datos son mock hasta la integración con Supabase.

## Sincronización Simulada
The connection and data load simulation mechanism active in local development (`DEV_MODE=true`). It introduces a realistic delay of 1.5 to 2 seconds to allow visual rendering of loaders in the frontend, and maps the loaded testing data using relative dates to ensure correct rendering in dashboard charts and aging calculations.
