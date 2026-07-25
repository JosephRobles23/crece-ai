# Crece

> **Crece** es un SaaS multi-tenant para micro y pequeñas empresas peruanas (MYPE/PYME) que reemplaza al "contador-en-Excel" con automatización y un **agente de IA conversacional dentro de la plataforma**. Lee los comprobantes de SUNAT vía la **API SIRE**, los concilia contra el estado de cuenta del banco, proyecta el flujo de caja y genera reportes — todo desde un chat en lenguaje natural.

**Stack:** Python · FastAPI · Cloud Run · LangGraph · OpenRouter · **Gemma 4** · Next.js · Vercel · Supabase (Postgres + pgvector)

> Este README es la puerta de entrada técnica al repositorio. La especificación de diseño completa vive en [`Documents/architecture/Crece_Arquitectura_MVP.md`](Documents/architecture/Crece_Arquitectura_MVP.md); aquí se resume y se explican las decisiones de arquitectura con diagramas. Todos los diagramas están en Mermaid y renderizan en GitHub.

---

## Tabla de contenidos

1. [Qué es Crece](#qué-es-crece)
2. [Stack tecnológico](#stack-tecnológico)
3. [Estructura del monorepo](#estructura-del-monorepo)
4. [Principios de diseño](#principios-de-diseño)
5. [Arquitectura del sistema](#arquitectura-del-sistema)
6. [Arquitectura agéntica](#arquitectura-agéntica)
7. [Gemma 4: un modelo, dos planos](#gemma-4-un-modelo-dos-planos)
8. [Integración SUNAT (SIRE)](#integración-sunat-sire)
9. [Motor de conciliación](#motor-de-conciliación)
10. [Modelo de datos](#modelo-de-datos)
11. [Seguridad y multi-tenancy](#seguridad-y-multi-tenancy)
12. [Jobs programados](#jobs-programados)
13. [Puesta en marcha](#puesta-en-marcha)
14. [Roadmap](#roadmap)
15. [Documentación](#documentación)

---

## Qué es Crece

Crece ataca el dolor más caro de la PYME peruana: **no saber si va a alcanzar la plata del mes** y **perder horas en tareas administrativas manuales** (registrar compras, conciliar banco vs SUNAT, armar reportes). El producto se apoya en tres pilares:

1. **Estándar SIRE como columna vertebral.** El modelo de datos se construye sobre el formato del SIRE de SUNAT (RVIE ventas / RCE compras). Esto vuelve trivial la incorporación de datos y alinea a Crece con el estándar al que el ecosistema peruano está migrando.
2. **Agente conversacional in-app.** Un orquestador de IA responde en lenguaje natural, ejecuta consultas por detrás, concilia, proyecta caja y genera reportes — sin que el usuario aprenda a navegar menús.
3. **"La IA propone, el humano aprueba".** Toda automatización (clasificación contable, conciliación) pasa por una confirmación humana con trazabilidad, porque en contabilidad la validación es obligatoria.

**Alcance del MVP:** solo lectura de SUNAT (API SIRE en vivo, sin emisión) + conciliación bidireccional (ventas y compras) + flujo de caja + reportes. La emisión de comprobantes, el agregador bancario automático y el motor predictivo/what-if quedan como fases posteriores.

### Actores y roles

```mermaid
flowchart LR
  G["👤 Gerente / Dueño PYME<br/>(decide, aprueba, consulta)"]
  T["👷 Trabajador de campo<br/>(sube fotos de comprobantes)"]
  C["🧾 Contador / Admin<br/>(revisa, parametriza)"]
  S(["Crece<br/>App Web + Agente IA"])
  G --> S
  T --> S
  C --> S
```

| Rol | En Crece | Acceso |
|-----|----------|--------|
| **Gerente / Dueño PYME** | Usuario principal: consulta caja, aprueba sugerencias, pide reportes. | `ADMIN` del tenant |
| **Trabajador de campo** | Captura comprobantes por foto desde el chat. | `BASIC` (captura) |
| **Contador / Admin** | Parametriza reglas (UIT, pesos de conciliación, áreas), revisa. | `ADMIN` |
| **Super Admin** | Operador de Crece; gestiona varias empresas (consultoras). | `SUPER_ADMIN` |

---

## Stack tecnológico

| Capa | Tecnología | Nota |
|------|-----------|------|
| Backend | **Python / FastAPI** en **Cloud Run** | Async nativo para SSE y llamadas a SUNAT; escala a cero |
| Orquestación IA | **LangGraph** | Supervisor + subagentes como grafo de estados |
| LLM | **Gemma 4** vía **OpenRouter** (servidor) + **WebGPU** (on-device) | Desacople total de proveedor; inferencia local opcional |
| Frontend | **Next.js (App Router) / Turborepo** en **Vercel** | Monorepo, dashboards embebidos, PWA |
| Base de datos | **Supabase** (Postgres + pgvector) | + Auth + Storage + RLS gestionados |
| Cola / jobs | **Cloud Tasks / Pub-Sub + Cloud Scheduler** | Sync SIRE, alertas, exports |
| Almacenamiento | **Supabase Storage** | URLs firmadas con TTL |
| Embeddings | **OpenAI `text-embedding-3-small`** (1536d) | La única llamada cloud que **no** pasa por OpenRouter |

---

## Estructura del monorepo

Monorepo gestionado con **pnpm workspaces + Turborepo**.

```
apps/
  api/            Python + FastAPI (Ruff, Cloud Run) — el agente, tools y jobs
  web/            Next.js App Router — chat, dashboards, motores on-device
                  route groups: (asistente)/, (documentos)/, (analisis)/
packages/
  ui/             Design System Galo (Shadcn/ui + tema Crece), importado como @crece/ui
  config/         eslint / tsconfig / tailwind compartidos
  shared-types/   Tipos generados desde el OpenAPI del backend (openapi-typescript)
supabase/
  migrations/     Migraciones append-only (Supabase CLI)
Documents/        Arquitectura, ADRs y decisiones de fundación
```

**Contrato frontend-backend:** FastAPI autogenera `/openapi.json`; el frontend usa `openapi-typescript` + `openapi-fetch` para clientes tipados. Los tipos generados viven en `packages/shared-types/`.

---

## Principios de diseño

| Principio | Qué significa | Por qué |
|-----------|---------------|---------|
| **Web-first, sin WhatsApp** | El agente vive como panel de chat dentro del SaaS, con streaming por SSE. | Elimina la capa de webhook y resolución por teléfono. Tenant resuelto por login. |
| **SIRE como estándar de datos** | Las entidades se modelan sobre los campos del TXT SIRE. | Onboarding trivial, exportación nativa, diferenciador validado por contadores. |
| **Solo lectura (MVP)** | Crece lee, valida y concilia; no emite. | Sin certificado digital ni homologación: 80% menos de fricción técnica. |
| **IA propone, humano aprueba (siempre)** | El motor solo calcula un score; *toda* conciliación la confirma un humano. Nada se concilia solo. | Confianza contable y auditabilidad. |
| **Modelos desacoplados** | Todo LLM de servidor pasa por OpenRouter. | Probar/cambiar proveedor sin reescribir código. |
| **Multi-tenant por diseño** | `tenant_id` en cada fila + RLS de Postgres. | Aislamiento total entre empresas. |

---

## Arquitectura del sistema

El frontend (Next en Vercel) habla con FastAPI (Cloud Run) por HTTPS y recibe la respuesta del agente en streaming (SSE). El **Supervisor LangGraph** enruta cada intención hacia un subagente; los subagentes usan modelos vía OpenRouter y el **motor de conciliación** como herramienta determinística. Toda la persistencia es **Supabase**: Postgres con RLS para datos, pgvector para memoria semántica, Storage para documentos, y Auth para el login multi-tenant. SUNAT entra por la API SIRE (OAuth2) y el banco por subida manual.

```mermaid
flowchart TB
  subgraph U["Usuarios"]
    G[Gerente / Dueño]
    T[Trabajador de campo]
  end

  subgraph FE["Frontend · Next.js + Turborepo · Vercel"]
    UI["Chat Crece + Dashboards<br/>widgets embebidos"]
  end

  subgraph BE["Backend · FastAPI · Cloud Run"]
    API["API REST + SSE (streaming)"]
    SUP["Supervisor (LangGraph)"]
    subgraph SUB["Subagentes"]
      A1[Ingesta]
      A2[Conciliación]
      A3[CashFlow]
      A4[Cobranza]
      A5[Reporting]
    end
    ENG["Motor de conciliación<br/>reglas ponderadas + subset-sum"]
    JOBS["Workers / Jobs"]
  end

  subgraph DATA["Supabase"]
    PG[("Postgres<br/>multi-tenant + RLS")]
    VEC[("pgvector<br/>memoria semántica")]
    ST[("Storage<br/>documentos / reportes")]
    AUTH["Auth (JWT)"]
  end

  LLM["OpenRouter<br/>Gemma 4 · 12b routing / 31b razonamiento<br/>fallback visión: GPT-4o"]
  SUNAT["API SUNAT · SIRE<br/>(propuestas RVIE / RCE)"]
  BANK["Estado de cuenta<br/>subida manual (PDF/Excel)"]

  G --> UI
  T --> UI
  UI -->|HTTPS / SSE| API
  API --> AUTH
  API --> SUP
  SUP --> SUB
  SUB --> LLM
  SUB --> ENG
  A1 -->|OAuth2| SUNAT
  A1 --> BANK
  ENG --> PG
  API --> PG
  SUB --> VEC
  A5 --> ST
  JOBS -->|Cloud Scheduler| SUNAT
  JOBS --> PG
```

---

## Arquitectura agéntica

El agente es un **supervisor** (LangGraph) que clasifica la intención del usuario y delega en subagentes especializados. Cada subagente expone *tools* (funciones deterministas) y comparte la memoria de conversación.

```mermaid
flowchart TD
  IN["Mensaje del usuario (chat)"] --> SUP{"Supervisor<br/>clasifica intención"}
  SUP -->|"sincronizar / subir doc"| A1[Ingesta]
  SUP -->|"conciliar / revisar match"| A2[Conciliación]
  SUP -->|"¿cómo va mi caja?"| A3[CashFlow]
  SUP -->|"¿quién me debe? recordar"| A4[Cobranza]
  SUP -->|"dame un reporte / dashboard"| A5[Reporting]
  A1 --> TOOLS
  A2 --> TOOLS
  A3 --> TOOLS
  A4 --> TOOLS
  A5 --> TOOLS
  subgraph TOOLS["Herramientas (deterministas)"]
    direction LR
    T1[sire_sync]
    T2[ocr_extract]
    T3[reconcile]
    T4[cashflow_query]
    T5[collection_query]
    T6[nl_to_spec]
    T7[export_report]
  end
  TOOLS --> DB[("Supabase")]
  SUP --> MEM[("Memoria + pgvector")]
  SUP --> OUT["Respuesta en streaming (SSE)<br/>texto + tarjetas + acciones"]
```

**Subagentes y sus tools**

| Subagente | Responsabilidad | Tools principales |
|-----------|-----------------|-------------------|
| **Ingesta** | Traer datos de SUNAT (SIRE), parsear estado de cuenta y fotos. | `sire_sync`, `bank_parse`, `ocr_extract` |
| **Conciliación** | Cruzar comprobantes vs movimientos, gestionar estados. | `reconcile`, `match_detail`, `confirm_match` |
| **CashFlow** | Proyectado vs real, alertas de umbral. | `cashflow_query`, `cashflow_alert` |
| **Cobranza** | Cuentas por cobrar, aging, recordatorios. | `collection_query`, `aging_report`, `send_reminder` |
| **Reporting** | Generar Excel/PDF y dashboards embebidos. | `export_report`, `build_dashboard` |

### El contrato SSE y el ciclo de una petición

La API es **híbrida**: `/api/chat` es el punto de entrada en lenguaje natural (SSE, con el supervisor); `/api/{domain}/...` son endpoints REST para acciones directas de la UI (botones, pantallas) sin latencia de LLM.

Contrato: `POST /api/chat` con `{message, conversation_id}`. El backend emite eventos `token | tool_call | card | done`.

```mermaid
sequenceDiagram
    autonumber
    participant UI as Chat (Next.js)
    participant API as FastAPI · /api/chat
    participant SUP as Supervisor (LangGraph)
    participant SA as Subagente
    participant TL as Tool (determinista)
    participant DB as Supabase (RLS)

    UI->>API: POST /api/chat {message, conversation_id}
    API->>SUP: resuelve tenant (JWT) + clasifica intención
    SUP->>SA: delega en el subagente
    SA-->>API: event: token (respuesta en streaming)
    SA->>TL: invoca tool parametrizada
    TL->>DB: consulta scoped al tenant
    DB-->>TL: filas del tenant
    TL-->>SA: resultado estructurado
    SA-->>API: event: tool_call
    SA-->>API: event: card (tarjeta / acción)
    API-->>UI: SSE: token · tool_call · card · done
```

**Autodescubrimiento de tools:** no hay registro manual. Cualquier `tools.py` bajo `app/` con una clase que herede de `BaseTool` es descubierto y registrado por el supervisor al arrancar.

### NL → QuerySpec: el generador de consultas controlado

El agente traduce preguntas a datos, pero **nunca escribe SQL libre**. En su lugar emite un **`QuerySpec` declarativo** (tabla, filtros, `group_by`, agregación, orden, límite). El mismo spec se ejecuta **server-side** contra Postgres y **client-side** contra IndexedDB (modo offline), garantizando el mismo resultado en ambos planos.

```mermaid
flowchart LR
  Q["Pregunta en lenguaje natural"] --> LLM["LLM (Gemma 4)"]
  LLM -->|"emite (nunca SQL)"| SPEC["QuerySpec declarativo<br/>table · filters · group_by<br/>aggregate · order_by · limit"]
  SPEC --> VAL{"Validación<br/>allowlist de tablas/columnas<br/>ops predefinidas · filtros parametrizados"}
  VAL -->|"servidor"| SQL["SQL parametrizado<br/>Postgres + RLS por tenant"]
  VAL -->|"cliente / offline"| IDB["IndexedDB<br/>una BD por tenant"]
  SQL --> R["Resultado del tenant<br/>(el usuario nunca ve SQL)"]
  IDB --> R
```

Por qué es seguro: **allowlist** de tablas y columnas, solo **operaciones predefinidas** (`sum/count/avg/min/max`), **filtros parametrizados** (nunca concatenación de strings) y **RLS** que impone el aislamiento por tenant. El LLM escribe una estructura, no una query.

**Otros patrones clave adaptados a Cloud Run:**

- **Memoria por conversación:** historial en Postgres (`chat_messages`) + memoria semántica en pgvector para recordar preferencias del cliente.
- **Concurrencia:** lock distribuido por `conversation_id` (Redis o `pg_advisory_lock`) para evitar que dos mensajes corrompan la memoria — Cloud Run corre múltiples instancias.
- **Resiliencia multi-LLM:** OpenRouter enruta al modelo configurado; se puede correr *racing* (primario + fallback con delay) para latencia/robustez.

---

## Gemma 4: un modelo, dos planos

> Decisión de referencia: [ADR-0007](Documents/adr/0007-router-modelos-feature-flags.md) — *Router de modelos y feature-flags*.

Crece adopta la familia **Gemma 4** como su LLM único, ejecutándose en **dos planos** que comparten el mismo modelo lógico pero no la misma infraestructura:

| Plano | Dónde corre | Cómo llega el modelo | Modelos concretos |
|-------|-------------|----------------------|-------------------|
| **Servidor ("grande")** | FastAPI en Cloud Run → OpenRouter | API REST OpenAI-compatible (`app/core/llm.py`) | `google/gemma-4-12b-it` (routing), `google/gemma-4-31b-it` (razonamiento y visión) |
| **On-device** | Navegador del usuario, sobre **WebGPU** | pesos descargados una vez y cacheados en el dispositivo | Gemma 4 **E2B** (móvil), Gemma 4 **E4B** (desktop) |

**Sobre el invariante "todo LLM pasa por OpenRouter".** Ese invariante gobierna el **plano de servidor**: toda llamada a un proveedor cloud pasa por OpenRouter. La inferencia on-device no es un proveedor —corre en el dispositivo del usuario, sin red y sin API key—, así que `@mediapipe/tasks-genai` y `@huggingface/transformers` no son "provider SDKs" y no violan la regla.

**Lo que *no* es Gemma 4:** los *embeddings* de la memoria semántica (`text-embedding-3-small` de OpenAI, 1536d, llamado directo) y el *fallback* de visión del OCR (`openai/gpt-4o`, vía OpenRouter).

### Vista general de los dos planos

Un componente del producto pide inferencia; `model-router.ts` decide **dónde** corre según las flags del tenant, la capacidad del dispositivo y el estado de red.

```mermaid
flowchart TB
  subgraph COMP["Componentes de producto · apps/web"]
    C1["supervisor"]
    C2["cashflow"]
    C3["conciliación (lecturas)"]
    C4["ingesta"]
    C5["ocr"]
  end

  ROUTER{"model-router.ts<br/>resolvePlacement / routeAndRun"}
  C1 --> ROUTER
  C2 --> ROUTER
  C3 --> ROUTER
  C4 -->|"server-only"| SRV
  C5 -->|"server-only · visión"| SRV

  ROUTER -->|"placement = ondevice"| OD
  ROUTER -->|"placement = server"| SRV

  subgraph OD["On-device · navegador · WebGPU — sin red"]
    E2B["Gemma 4 E2B · móvil<br/>LiteRT-LM<br/>@mediapipe/tasks-genai"]
    E4B["Gemma 4 E4B · desktop<br/>Transformers.js<br/>ONNX q4f16"]
    CACHE[("Cache API<br/>pesos cacheados en el dispositivo")]
    E2B --- CACHE
    E4B --- CACHE
  end

  subgraph SRV["Servidor · FastAPI → OpenRouter"]
    M1["google/gemma-4-12b-it<br/>supervisor"]
    M2["google/gemma-4-31b-it<br/>razonamiento / visión"]
    M4["openai/gpt-4o<br/>fallback OCR"]
  end

  E2B -.->|"error on-device + hay red"| SRV
  E4B -.->|"error on-device + hay red"| SRV
```

### Qué componente corre dónde

La granularidad es **por componente**, y las opciones de cada uno están acotadas a lo físicamente posible. Catálogo en `apps/web/src/lib/feature-flags.ts` y su espejo en `apps/api/app/core/feature_flags.py`.

| Componente | Opciones de flag | ¿On-device? | Por qué |
|---|---|---|---|
| `supervisor` | `auto` \| `grande` | Sí | Clasificar intención es texto puro |
| `cashflow` | `auto` \| `grande` | Sí | Análisis de **solo lectura**: el mejor candidato offline |
| `conciliacion` | `auto` \| `grande` | Sí, solo lecturas | `confirm_match` (→ `CONCILIADO`) **siempre** servidor + aprobación humana |
| `ingesta` | `grande` (bloqueado) | No | Requiere red hacia SIRE y hacia los bancos |
| `ocr` | `gemma` \| `openai` | No | Es **visión**; los dos tiers on-device son solo texto |

**Persistencia de flags:** `tenant_settings.feature_flags` (JSONB, con RLS). Lectura por cualquier usuario del tenant; **escritura solo `admin`/`gerente`**. Se edita en *Configuración → MODELOS DE IA*.

### El árbol de decisión

`resolvePlacement()` es una **función pura, sin I/O** (testeable en aislamiento): recibe el componente, las flags del tenant, la capacidad del dispositivo y el estado de red, y devuelve una decisión de ruteo. La regla es *"la realidad manda; la flag decide solo cuando hay elección"*.

```mermaid
flowchart TD
  START["Petición de un componente"] --> META{"tipo de componente"}

  META -->|"server-only · ocr"| SO{"¿navigator.onLine?"}
  SO -->|"no"| Q["placement = server<br/>unavailable = true<br/>banner: se encolará"]
  SO -->|"sí"| SRV1["placement = server"]

  META -->|"placement"| ON{"¿navigator.onLine?"}

  ON -->|"no"| OFF{"¿capaz on-device<br/>y hay tier ejecutable?"}
  OFF -->|"sí"| LOCAL["placement = ondevice<br/>offlineLocal = true<br/>ignora la flag: grande necesita red"]
  OFF -->|"no"| NA["unavailable = true<br/>sin conexión y sin modelo local"]

  ON -->|"sí"| FLAG{"flag del tenant"}
  FLAG -->|"grande"| SRV2["placement = server"]
  FLAG -->|"auto"| CAPQ{"¿tier ejecutable?<br/>hardware viable Y pesos configurados"}
  CAPQ -->|"sí"| OD["placement = ondevice<br/>tier = E2B o E4B"]
  CAPQ -->|"no"| SRV3["fallback a servidor"]
```

Las tres reglas, en orden de precedencia:

1. **Componentes server-only y escrituras → siempre servidor.** Sin red no se degradan a local: quedan `unavailable` y se encolan. Aquí vive la garantía de confianza del producto: `confirm_match` (la transición a `CONCILIADO`) nunca puede resolverse en el dispositivo.
2. **Offline + componente de solo lectura capaz + dispositivo capaz → on-device sobre cache**, *aunque la flag diga `grande`*. No es una violación de la flag: "grande" necesita red, y no la hay.
3. **Online → decide la flag.** En `auto`, la **capacidad del dispositivo** elige el tier, con fallback a servidor.

### Selección de tier: móvil vs. desktop

El administrador **nunca elige E2B vs. E4B** — un mismo tenant tiene ambos tipos de dispositivo, así que la decisión es del navegador en tiempo de ejecución. `detectCapability()` sondea WebGPU y devuelve `supportedTiers` ordenado de mejor a peor.

```mermaid
flowchart TD
  A["detectCapability"] --> B{"¿navigator.gpu presente?"}
  B -->|"no"| Z["supportedTiers = vacío<br/>WebGPU no disponible"]
  B -->|"sí"| C["gpu.requestAdapter"]
  C -->|"null"| Z2["supportedTiers = vacío<br/>sin adaptador WebGPU"]
  C -->|"adapter"| D["lee maxStorageBufferBindingSize<br/>y feature shader-f16"]

  D --> E{"¿user-agent móvil?"}

  E -->|"desktop"| F{"¿maxBuf ≥ 1 GB?"}
  F -->|"sí"| G["supportedTiers = E4B, E2B"]
  F -->|"no"| H

  E -->|"móvil"| H{"¿maxBuf ≥ 512 MB?"}
  H -->|"sí"| I["supportedTiers = E2B"]
  H -->|"no"| J["supportedTiers = vacío"]

  G --> K["pickRunnableTier:<br/>primer tier que además<br/>tenga pesos configurados"]
  I --> K
  K --> L{"¿alguno?"}
  L -->|"sí"| M["ejecuta on-device en ese tier"]
  L -->|"no"| N["cae a servidor (grande)"]
```

- **Los umbrales son heurísticos** (`E2B ≥ 512 MB`, `E4B ≥ 1 GB` sobre `maxStorageBufferBindingSize`).
- **Desktop prefiere E4B pero puede caer a E2B**; móvil solo contempla E2B. Por eso `supportedTiers` es una lista ordenada.
- `pickRunnableTier` exige **las dos condiciones a la vez**: hardware viable *y* pesos configurados. Si no hay ningún tier configurado, `auto` cae a servidor — **on-device no configurado no rompe nada**.

### Los dos motores on-device

Ambos viven en `apps/web/src/lib/ondevice/` detrás de una interfaz común `OnDeviceEngine` (`tier`, `modelId`, `isReady`, `load`, `generate`, `dispose`), con **un singleton por tier** (cargar pesos es caro; el motor se reutiliza entre peticiones).

| | **E2B — LiteRT-LM** | **E4B — Transformers.js** |
|---|---|---|
| Paquete | `@mediapipe/tasks-genai` | `@huggingface/transformers` |
| Formato de pesos | bundle `.task` / `.litertlm` | ONNX, `q4f16` por defecto |
| Origen de los pesos | `NEXT_PUBLIC_ONDEVICE_E2B_MODEL_URL` | `NEXT_PUBLIC_ONDEVICE_E4B_MODEL_ID` (repo HF) |
| Runtime | WASM + delegado GPU | onnxruntime-web sobre WebGPU |
| Cache de pesos | propia (`model-cache.ts`, Cache API) | interna (`env.useBrowserCache`) |
| Streaming | callback `(partial, done)` | `TextStreamer` con `skip_prompt` |
| Cancelación | `llm.cancelProcessing()` | `InterruptableStoppingCriteria` |
| Umbral de hardware | `maxStorageBufferBindingSize ≥ 512 MB` | `≥ 1 GB` **y** no móvil |

**Invariantes compartidos:**

- **Carga perezosa e idempotente:** las llamadas concurrentes comparten un único `loadPromise`, que se resetea a `null` si falla para permitir reintento.
- **Una generación a la vez:** ambos runtimes decodifican de a uno, así que `generate()` se encola detrás de una cadena `busy`.
- **Los `import` de los runtimes son dinámicos y guardados por `typeof window`**, y ambos paquetes están en `serverExternalPackages`: el WASM/ONNX nunca entra en el bundle de servidor ni se evalúa durante SSR.
- **Plantilla de prompt:** Gemma no tiene rol `system`. `formatGemmaPrompt()` pliega el system prompt dentro del primer turno de usuario con marcadores `<start_of_turn>` / `<end_of_turn>`.

#### Secuencia de carga y generación

```mermaid
sequenceDiagram
    autonumber
    participant UI as Componente React
    participant RT as model-router.ts
    participant REG as ondevice/index.ts
    participant ENG as Motor (E2B / E4B)
    participant MC as Cache de pesos
    participant GPU as WebGPU

    UI->>RT: routeAndRun(component, flags, messages, runOnServer)
    RT->>RT: detectCapability + isOnline
    RT->>RT: resolvePlacement → decisión

    alt placement = ondevice
        RT->>REG: generateOnDevice(tier, messages)
        REG->>REG: getEngine(tier) — singleton por tier
        REG->>ENG: load()
        ENG->>MC: abre stream de pesos
        alt pesos ya en cache
            MC-->>ENG: hit — cero red
        else primera vez
            MC->>MC: fetch + tee (una rama al cache, otra al consumidor)
            MC-->>ENG: reader con progreso de descarga
        end
        ENG->>GPU: inicializa sesión de inferencia
        ENG->>ENG: formatGemmaPrompt(messages)
        ENG-->>REG: tokens en streaming
        REG-->>RT: texto generado
        RT-->>UI: resultado (fellBackToServer = false)
    else placement = server
        RT->>UI: runOnServer(messages) → POST /api/chat (SSE)
    end
```

### Cache de pesos y modo offline

El cache es **lo que hace posible el offline**: la primera carga descarga los pesos y los guarda; las siguientes —incluso sin red— los leen del dispositivo.

- `openModelStream()` **descarga por streaming, no por buffering**: un E2B cuantizado ronda 1–2 GB y materializarlo como un único `Uint8Array` reventaría la memoria en móviles. En *cache miss* hace `response.body.tee()` (una rama alimenta `cache.put`, la otra al consumidor) y cuenta bytes para reportar progreso real.
- Un `cache.put` fallido (cuota excedida) **no es fatal**: la carga continúa, simplemente no habrá offline la próxima vez.
- La UI operativa es `OnDeviceModelManager` (*Configuración → MODELOS DE IA*): muestra capacidad detectada, uso/cuota de almacenamiento, y permite **descargar** o **borrar** los pesos por tier.
- El **service worker (Serwist)** trata los pesos de modelo como `NetworkOnly` para **no cachearlos dos veces**; en cambio el fileset WASM de MediaPipe va `CacheFirst` para arrancar el motor sin red.

### Fallback y grados de degradación

`routeAndRun()` es **el único lugar donde vive la regla de fallback**, para que cada consumidor no la reimplemente.

| Situación | Resultado |
|---|---|
| On-device falla (sin pesos, OOM de GPU, error de carga) **y hay red** | Responde el servidor; se marca `fellBackToServer = true` |
| On-device falla **sin red** | El error se propaga: no hay a dónde caer |
| Flag `auto` pero ningún tier con pesos configurados | Servidor, distinguiendo "sin pesos" de "sin capacidad" |
| Componente server-only sin red | `unavailable = true`; la acción se encola |
| OCR: falla el modelo primario | Reintento automático con el otro modelo (`gemma` ↔ `openai`, ambos por OpenRouter) |

---

## Integración SUNAT (SIRE)

**Alcance MVP:** solo lectura. Crece **no emite** comprobantes (no requiere certificado digital ni homologación). Consume las *propuestas* RVIE/RCE y los servicios de validación.

### Autenticación (OAuth2)

```mermaid
sequenceDiagram
    autonumber
    participant BE as Backend (Ingesta)
    participant SEG as api-seguridad.sunat.gob.pe
    participant SIRE as api-sire.sunat.gob.pe

    BE->>SEG: POST /oauth2/token<br/>(client_id, client_secret,<br/>username=RUC+UsuarioSOL, password=ClaveSOL,<br/>scope=api-sire)
    SEG-->>BE: access_token (Bearer)
    BE->>BE: cachea token hasta expiración
    BE->>SIRE: GET /rvie/{periodo}/propuesta (Bearer)
    SIRE-->>BE: lista de CPE (ventas)
    BE->>SIRE: GET /rce/{periodo}/propuesta
    SIRE-->>BE: lista de CPE (compras + proveedor)
```

### Endpoints usados (lectura)

| Método | Endpoint | Uso en Crece |
|--------|----------|--------------|
| `GET` | `…/sire/rvie/{periodo}/propuesta` | Trae **ventas** del período → comprobantes emitidos |
| `GET` | `…/sire/rce/{periodo}/propuesta` | Trae **compras** del período (proveedor, montos, IGV) |
| `GET` | `…/sire/rvie/{periodo}/constancia` | Verifica cierre del registro (opcional) |
| `GET` | `api-cpe…/cpe/consulta` | Valida comprobante: `estadoCp` (1=aceptado, 2=anulado, 3=contingencia) |
| `GET` | `api.sunat…/contribuyente/{ruc}` | Estado del proveedor (ACTIVO/BAJA · HABIDO/NO HABIDO) |

> **Las credenciales SOL se almacenan cifradas por tenant** (Cloud KMS / Supabase Vault). El token se cachea en backend; nunca llega al frontend.

### Dos feeds, una conciliación

SUNAT **no tiene datos bancarios**. La conciliación cruza dos fuentes independientes: el lado SUNAT es **automático** (API SIRE) y el lado banco entra por **subida manual** de PDF/Excel (un agregador tipo Belvo/Prometeo queda como roadmap).

```mermaid
flowchart LR
  SUNAT["API SIRE<br/>(qué facturaste / te facturaron)"] --> REC["Motor de conciliación"]
  BANK["Estado de cuenta del banco<br/>(qué dinero se movió)"] --> REC
  REC --> EST["Estados:<br/>Conciliado / Sugerido / Pendiente / Vencido"]
```

---

## Motor de conciliación

### Lógica de matching ponderado

```mermaid
flowchart TD
  C["Comprobante SIRE"] --> M["Generar candidatos<br/>comprobante ↔ movimiento(s)"]
  B["Movimiento(s) bancario(s)"] --> M
  M --> R["Score ponderado por reglas"]
  R --> R1["Monto ±tolerancia (ITF/comisión) · 0.35"]
  R --> R2["Contraparte RUC/nombre en glosa · 0.25"]
  R --> R3["Referencia (nº doc en detalle) · 0.20"]
  R --> R4["Fecha en ventana de crédito · 0.15"]
  R --> R5["Moneda / cuenta · 0.05"]
  R1 & R2 & R3 & R4 & R5 --> SC{"Score total<br/>(solo indicador de confianza)"}
  SC -->|"alta · ≥ 0.85"| SG["Sugerido (con % de match)"]
  SC -->|"media · 0.6 – 0.85"| SG
  SC -->|"baja · menor a 0.6"| D{"¿Detracción?"}
  D -->|"Sí: subset-sum<br/>neto + depósito BN ≤ 3 mov."| M
  D -->|"No"| PE["Pendiente (sin match)"]
  SG --> H{"Revisión humana<br/>(SIEMPRE obligatoria)"}
  H -->|"Confirma"| OK["Conciliado"]
  H -->|"Rechaza"| PE
```

- **Validación 100% humana (regla de oro):** el score es **solo un indicador de confianza (%)**. Crece **nunca** marca un comprobante como *Conciliado* por su cuenta. **Todo** match — incluso uno del 98% — entra como *Sugerido* y pasa por la **Bandeja de aprobaciones**.
- **Tolerancia** de ±S/ 0.50 absorbe redondeos / ITF.
- **Subset-sum (≤ 3 movimientos)** cubre el caso peruano de **detracciones**: una factura = pago neto al banco comercial + depósito de detracción al Banco de la Nación.
- Los **pesos son parametrizables por tenant**.

### Estados del comprobante

```mermaid
stateDiagram-v2
    [*] --> NoValidado: Importado de SIRE (falta físico)
    NoValidado --> Sustentado: Sube foto/PDF + match con SUNAT
    NoValidado --> Anomalia: estadoCp=anulado / proveedor NO HABIDO
    Sustentado --> Pendiente: A la espera de cobro/pago
    Pendiente --> Sugerido: Crece propone match + score (%)
    Sugerido --> Conciliado: Humano confirma (obligatorio)
    Sugerido --> Pendiente: Humano rechaza
    Pendiente --> Vencido: fecha de vencimiento pasada
    Vencido --> Sugerido: Pago tardío detectado (espera confirmación)
    Anomalia --> [*]
    Conciliado --> [*]
```

> **Invariante:** la transición a `CONCILIADO` exige confirmación humana explícita. No se inventan estados ni se saltan transiciones.

---

## Modelo de datos

Base **Supabase (Postgres + pgvector)**. Cada tabla de dominio lleva `tenant_id uuid NOT NULL` + RLS. Los comprobantes se modelan sobre el TXT SIRE.

```mermaid
erDiagram
    COMPANIES ||--o{ TENANTS : posee
    TENANTS ||--o{ PROFILES : tiene
    TENANTS ||--o{ SUNAT_CREDENTIALS : configura
    TENANTS ||--o{ CONTACTABLES : registra
    TENANTS ||--o{ COMPROBANTES : registra
    TENANTS ||--o{ BANK_MOVEMENTS : carga
    CONTACTABLES ||--o{ COMPROBANTES : asociado
    COMPROBANTES ||--o{ RECONCILIATIONS : participa
    BANK_MOVEMENTS ||--o{ RECONCILIATION_LINES : participa
    RECONCILIATIONS ||--o{ RECONCILIATION_LINES : agrupa
    TENANTS ||--o{ CASH_FLOW_ENTRIES : proyecta
    TENANTS ||--o{ CASH_FLOW_ALERTS : genera
    TENANTS ||--o{ DOCUMENTS : almacena
    TENANTS ||--o{ EXPORT_JOBS : solicita
    TENANTS ||--o{ CHAT_MESSAGES : conversa
    CONTACTABLES ||--o{ MEMORY_EMBEDDINGS : memoria
    COMPROBANTES ||--o{ DOCUMENTS : sustenta
```

**Tablas núcleo (resumen):**

| Tabla | Rol | Campos destacados |
|-------|-----|-------------------|
| `companies` / `tenants` | Multi-empresa; una company agrupa tenants (RUC). | `ruc`, `razon_social`, `uit_vigente` (parametrizable) |
| `profiles` | Perfiles ligados a Supabase Auth. | `role` (BASIC/ADMIN/SUPER_ADMIN) |
| `sunat_credentials` | Credenciales SOL **cifradas** por tenant. | `*_enc`, `last_synced_at` |
| `contactables` | Clientes y proveedores. | `estado_sunat`, `condicion_sunat`, `pago_score` (semáforo) |
| `comprobantes` | Modelado sobre el TXT SIRE. | `origen` (VENTA/COMPRA), `estado_tesorito`, `detraccion_pct`, `total` |
| `bank_movements` | Movimientos bancarios (subida manual). | `glosa`, `direccion` (ABONO/CARGO), `area` |
| `reconciliations` / `reconciliation_lines` | Conciliación 1 comprobante ↔ N movimientos. | `score`, `estado`, `aprobado_por`, `rol` (PAGO_NETO/DETRACCION) |
| `cash_flow_entries` / `cash_flow_alerts` | Flujo de caja proyectado vs real + alertas. | `entry_type` (PROJECTED/ACTUAL), `alert_type` |
| `chat_messages` | Historial del agente por conversación. | `conversation_id`, `tool_calls` |
| `memory_embeddings` | Memoria semántica (RAG) con pgvector. | `embedding vector(1536)`, índice `ivfflat` |

> El nombre de columna `estado_tesorito` y los prefijos de almacenamiento `krece-` se conservan intencionalmente (historia del proyecto); no se renombran.

---

## Seguridad y multi-tenancy

El aislamiento se garantiza con **Row Level Security (RLS) de Supabase**: cada fila lleva `tenant_id` y las políticas filtran por el tenant del usuario autenticado (claim en el JWT de Supabase Auth).

```sql
alter table comprobantes enable row level security;

create policy tenant_isolation_select on comprobantes
  for select using (
    tenant_id = (select tenant_id from profiles where id = auth.uid())
  );
```

**Flujo de autenticación:** el frontend autentica directo contra Supabase Auth (`@supabase/supabase-js`); el JWT viaja a FastAPI en cada request; el middleware valida el JWT, resuelve `user.id → profiles.tenant_id` e inyecta el contexto de tenant.

Controles adicionales:

- **Credenciales SOL cifradas** con Supabase Vault / Cloud KMS; nunca salen del backend ni se loguean.
- **Storage privado** con *signed URLs* de TTL corto para documentos y reportes sensibles.
- **NL → QuerySpec restringido:** el agente solo invoca tools con specs validados contra allowlist; no ejecuta SQL arbitrario (ver [arquitectura agéntica](#arquitectura-agéntica)).
- **Roles** (`BASIC`/`ADMIN`/`SUPER_ADMIN`) verificados en backend además de RLS.
- **Sin acceso cross-tenant:** toda query se scopea al tenant actual; ninguna pantalla admin bypasea RLS sin chequeo explícito de `SUPER_ADMIN`.

---

## Jobs programados

```mermaid
flowchart LR
  SCHED["Cloud Scheduler"] --> Q["Cloud Tasks / Pub-Sub"]
  Q --> W["Worker (Cloud Run)"]
  W --> J1["sync_sire: jala RVIE/RCE del período"]
  W --> J2["cashflow_alert: evalúa umbrales y avisa in-app"]
  W --> J3["aging_refresh: recalcula antigüedad de cartera"]
  W --> J4["export_worker: genera Excel/PDF y sube a Storage"]
  J1 --> DB[("Supabase")]
  J2 --> DB
  J3 --> DB
  J4 --> DB
```

| Job | Disparo | Función |
|-----|---------|---------|
| `sync_sire` | Diario + on-demand | Trae propuestas RVIE/RCE, valida `estadoCp`, actualiza estados |
| `cashflow_alert` | Diario 08:00 | Detecta saldo proyectado negativo / variación alta → notificación in-app |
| `aging_refresh` | Diario | Recalcula tramos 0–30/31–60/61–90/+90 y semáforo de pago |
| `export_worker` | On-demand | Genera el reporte solicitado y devuelve signed URL |

---

## Puesta en marcha

### Requisitos

- **Node.js 20+** y **pnpm** (vía Corepack: `corepack enable && corepack pnpm --version`).
- **Python 3.11+** para `apps/api`.
- **Supabase CLI** para la base de datos local.
- Un navegador con **WebGPU** (Chrome/Edge) para probar la inferencia on-device.

### Frontend (`apps/web`)

```bash
corepack pnpm install                 # desde la raíz del monorepo
cp apps/web/.env.local.example apps/web/.env.local   # y completa las variables
cd apps/web
corepack pnpm dev                     # desarrollo
corepack pnpm build                   # build de producción
```

Variables clave de `apps/web/.env.local`:

| Variable | Para qué |
|----------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Cliente Supabase (Auth + datos) |
| `NEXT_PUBLIC_API_URL` | Base del backend FastAPI |
| `NEXT_PUBLIC_ONDEVICE_E4B_MODEL_ID` | Repo HF del ONNX E4B (desktop). Vacío ⇒ nunca se elige E4B |
| `NEXT_PUBLIC_ONDEVICE_E2B_MODEL_URL` | URL del `.task` E2B (móvil). Vacío ⇒ nunca se elige E2B |
| `NEXT_PUBLIC_MEDIAPIPE_WASM_BASE` | Fileset WASM local (`pnpm copy:wasm` lo copia en `pre{dev,build}`) |

> Si ambas variables on-device quedan vacías, el router simplemente cae a servidor y la app funciona igual — **on-device es opt-in**.

### Backend (`apps/api`)

El backend expone la API REST + SSE y el agente LangGraph. Requiere, entre otras, `OPENROUTER_API_KEY` (todo LLM de servidor) y `OPENAI_API_KEY` (embeddings). Se despliega en Cloud Run; ver [`Documents/Dev/deploy-cloud-run.md`](Documents/Dev/deploy-cloud-run.md).

### Base de datos

Migraciones **append-only** con Supabase CLI (`supabase migration new "..."`). Las tablas compartidas (`companies`, `tenants`, `profiles`) las gobierna la plataforma; las de dominio, su subagente.

---

## Roadmap

```mermaid
flowchart LR
  subgraph MVP["MVP · Hackathon"]
    M1[SIRE API en vivo · solo lectura]
    M2[Conciliación ventas + compras]
    M3[Captura por foto + clasificación IA]
    M4[Cash flow proyectado vs real]
    M5[Aging + reportes Excel/PDF]
    M6[Chat agente + dashboards]
  end
  subgraph F2["Fase 2"]
    P1[Motor predictivo · comportamiento de pago]
    P2[Simulación What-If]
    P3[Agregador bancario · Belvo/Prometeo]
    P4[Enrutamiento por área + notificaciones]
  end
  subgraph F3["Fase 3"]
    E1[Emisión vía OSE]
    E2[Multi-empresa para consultoras]
    E3[App móvil de captura]
  end
  MVP --> F2 --> F3
```

| Fase | Incluye | Por qué después |
|------|---------|-----------------|
| **MVP** | SIRE, captura, conciliación, caja, aging, reportes, chat | Demuestra el ciclo completo sin dependencias externas riesgosas |
| **Fase 2** | Predictivo + What-If + agregador bancario | Requieren histórico y/o integraciones de terceros |
| **Fase 3** | Emisión vía OSE, multiempresa, móvil | Mayor alcance regulatorio y técnico |

---

## Documentación

| Documento | Contenido |
|-----------|-----------|
| [`Documents/architecture/Crece_Arquitectura_MVP.md`](Documents/architecture/Crece_Arquitectura_MVP.md) | Especificación de diseño completa del MVP (fuente de este README) |
| [`CLAUDE.md`](CLAUDE.md) | Invariantes de arquitectura, convenciones y anti-patrones |
| [`CONTEXT.md`](CONTEXT.md) | Glosario de dominio (SIRE, RVIE/RCE, detracción, aging, …) |
| [`Documents/decisions/decision-map-fundacion.md`](Documents/decisions/decision-map-fundacion.md) | Decisiones de fundación del proyecto |
| [`Documents/adr/0007-router-modelos-feature-flags.md`](Documents/adr/0007-router-modelos-feature-flags.md) | ADR del router de modelos y feature-flags (plano Gemma 4) |

---

*Diagramas en Mermaid — renderizan en GitHub, VS Code o cualquier visor con soporte Mermaid.*
