# Crece — Arquitectura y Diseño del MVP

> **Crece** es un SaaS multi-tenant para micro y pequeñas empresas peruanas (MYPE/PYME) que reemplaza al "contador-en-Excel" con automatización y un **agente de IA conversacional dentro de la plataforma** (sin WhatsApp). Lee los comprobantes de SUNAT vía la **API SIRE**, los concilia contra el estado de cuenta del banco, proyecta el flujo de caja y genera reportes — todo desde un chat en lenguaje natural.

**Versión:** MVP / Hackathon · **Fecha:** junio 2026
**Stack:** Python · FastAPI · Cloud Run · LangGraph · OpenRouter · Next.js · Vercel · **Supabase (Postgres + pgvector)**

---

## Tabla de contenidos

1. [Resumen ejecutivo](#1-resumen-ejecutivo)
2. [Principios de diseño](#2-principios-de-diseño)
3. [Actores y roles](#3-actores-y-roles)
4. [Arquitectura general](#4-arquitectura-general)
5. [Stack tecnológico](#5-stack-tecnológico)
6. [El agente: orquestador + subagentes](#6-el-agente-orquestador--subagentes)
7. [Gemma 4: router de modelos y ejecución on-device](#7-gemma-4-router-de-modelos-y-ejecución-on-device)
8. [Integración SUNAT (API SIRE)](#8-integración-sunat-api-sire)
9. [Motor de conciliación](#9-motor-de-conciliación)
10. [Flujos del producto — diagrama de secuencias (5 fases)](#10-flujos-del-producto--diagrama-de-secuencias-5-fases)
11. [Modelo de datos (Supabase + pgvector)](#11-modelo-de-datos-supabase--pgvector)
12. [Seguridad y multi-tenancy](#12-seguridad-y-multi-tenancy)
13. [Jobs programados](#13-jobs-programados)
14. [Feature WOW: reportes y dashboards embebidos](#14-feature-wow-reportes-y-dashboards-embebidos)
15. [Roadmap por fases](#15-roadmap-por-fases)
16. [Checklist de credenciales SUNAT](#16-checklist-de-credenciales-sunat)
17. [Riesgos y mitigaciones](#17-riesgos-y-mitigaciones)

---

## 1. Resumen ejecutivo

Crece ataca el dolor más caro de la PYME peruana: **no saber si va a alcanzar la plata del mes** y **perder horas en tareas administrativas manuales** (registrar compras, conciliar banco vs SUNAT, armar reportes). 

El producto se apoya en tres pilares:

1. **Estándar SIRE como columna vertebral.** El modelo de datos se construye sobre el formato del SIRE de SUNAT (RVIE ventas / RCE compras). Esto vuelve trivial la incorporación de datos y alinea a Crece con el estándar al que todo el ecosistema peruano está migrando.
2. **Agente conversacional in-app.** Un orquestador de IA responde en lenguaje natural, ejecuta consultas por detrás, concilia, proyecta caja y genera reportes — sin que el usuario aprenda a navegar menús.
3. **"La IA propone, el humano aprueba".** Toda automatización (clasificación contable, conciliación) pasa por una confirmación humana con trazabilidad, porque en contabilidad la validación es obligatoria.

**Alcance del MVP:** solo lectura de SUNAT (API SIRE en vivo, sin emisión) + conciliación bidireccional (ventas y compras) + flujo de caja + reportes. La emisión de comprobantes, el agregador bancario automático y el motor predictivo/what-if quedan como fases posteriores (ver [Roadmap](#15-roadmap-por-fases)).

---

## 2. Principios de diseño

| Principio | Qué significa | Por qué |
|-----------|---------------|---------|
| **Web-first, sin WhatsApp** | El agente vive como panel de chat dentro del SaaS, con streaming por SSE. | Elimina toda la capa de webhook, buffer de consolidación y resolución por teléfono. Tenant resuelto por login. |
| **SIRE como estándar de datos** | Las entidades se modelan sobre los campos del TXT SIRE. | Onboarding trivial, exportación nativa al SIRE, diferenciador validado por contadores. |
| **Solo lectura (MVP)** | Crece lee, valida y concilia; no emite. | Sin certificado digital ni homologación: el 80% menos de fricción técnica. |
| **IA propone, humano aprueba (siempre)** | El motor solo calcula un score; *toda* conciliación la confirma un humano, sin importar el %. Nada se concilia solo. | Confianza contable y auditabilidad. |
| **Modelos desacoplados** | Todo LLM pasa por OpenRouter. | Probar/cambiar proveedor sin reescribir código. |
| **Multi-tenant por diseño** | `tenant_id` en cada fila + RLS de Postgres. | Aislamiento total entre empresas. |
| **Supabase como base** | Postgres + Auth + Storage + RLS + pgvector. | Una sola plataforma para datos, auth y RAG. |

---

## 3. Actores y roles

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
|-----|-------------|--------|
| **Gerente / Dueño PYME** | Usuario principal: consulta caja, aprueba sugerencias, pide reportes. | `ADMIN` del tenant |
| **Trabajador de campo** | Captura comprobantes por foto desde el chat. | `BASIC` (captura) |
| **Contador / Admin** | Parametriza reglas (UIT, pesos de conciliación, áreas), revisa. | `ADMIN` |
| **Super Admin** | Operador de Crece; gestiona varias empresas (consultoras). | `SUPER_ADMIN` |

---

## 4. Arquitectura general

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

**Lectura del diagrama:** el frontend (Next en Vercel) habla con FastAPI (Cloud Run) por HTTPS y recibe la respuesta del agente en streaming (SSE). El **Supervisor LangGraph** enruta cada intención hacia un subagente; los subagentes usan modelos vía OpenRouter y el **motor de conciliación** como herramienta determinística. Toda la persistencia es **Supabase**: Postgres con RLS para datos, pgvector para memoria semántica, Storage para documentos y reportes, y Auth para el login multi-tenant. SUNAT entra por la API SIRE (OAuth2) y el banco por subida manual.

---

## 5. Stack tecnológico

Traducción de los patrones de la arquitectura de referencia (Galo, en Java) al stack elegido (Python/GCP):

| Capa | Galo (referencia) | **Crece** | Nota de adaptación |
|------|-------------------|--------------|--------------------|
| Backend | Java 21 / Spring Boot | **Python / FastAPI** | Async nativo para SSE y llamadas a SUNAT |
| Orquestación IA | LangChain4j | **LangGraph** | Supervisor + subagentes como grafo de estados |
| LLM | GPT-4o + fallbacks | **OpenRouter** (multi-modelo) | Desacople total de proveedor |
| Deploy backend | Docker / ECS | **Cloud Run + GitHub Actions** | Escala a cero, CI/CD |
| Frontend | React | **Next.js / Turborepo / Vercel** | Monorepo, dashboards embebidos |
| Base de datos | PostgreSQL + pgvector | **Supabase (Postgres + pgvector)** | + Auth + Storage + RLS gestionados |
| Cola / jobs | RabbitMQ | **Cloud Tasks / Pub/Sub + Cloud Scheduler** | Sync SIRE, alertas, exports |
| Almacenamiento | S3 / MinIO | **Supabase Storage** | URLs firmadas con TTL |
| Lock distribuido | ReentrantLock (in-process) | **Redis / advisory locks Postgres** | Cloud Run escala a N instancias |
| Mensajería usuario | WhatsApp Cloud API | **Chat in-app (SSE)** | Eliminado por diseño |

---

## 6. El agente: orquestador + subagentes

El agente es un **supervisor** (LangGraph) que clasifica la intención del usuario y delega en subagentes especializados. Cada subagente expone *tools* (funciones) y comparte la memoria de conversación.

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
    T6[nl_to_sql]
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

**Patrones clave adaptados a Cloud Run**

- **NL → SQL seguro:** el agente traduce preguntas a consultas, pero **no ejecuta SQL libre**: usa *tools* parametrizadas (whitelist de consultas) o un generador SQL restringido por vistas con RLS. Nunca expone el SQL al usuario.
- **Memoria por conversación:** historial en Postgres (`chat_messages`) + memoria semántica en pgvector para recordar preferencias del cliente.
- **Concurrencia:** lock distribuido por `conversation_id` (Redis o `pg_advisory_lock`) para evitar que dos mensajes corrompan la memoria — Cloud Run corre múltiples instancias.
- **Resiliencia multi-LLM:** OpenRouter enruta al modelo configurado; se puede correr *racing* (primario + fallback con delay) para latencia/robustez.

---

## 7. Gemma 4: router de modelos y ejecución on-device

> Decisión de referencia: [ADR-0007](../adr/0007-router-modelos-feature-flags.md) — *Router de modelos y feature-flags* (aceptada 2026-07-25).

Crece adopta la familia **Gemma 4** como su LLM único, ejecutándose en **dos planos** que comparten el mismo modelo lógico pero no la misma infraestructura:

| Plano | Dónde corre | Cómo llega el modelo | Modelos concretos |
|-------|-------------|----------------------|-------------------|
| **Servidor ("grande")** | FastAPI en Cloud Run → OpenRouter | API REST OpenAI-compatible (`app/core/llm.py`) | `google/gemma-4-12b-it` (routing), `google/gemma-4-31b-it` (razonamiento y visión) |
| **On-device** | Navegador del usuario, sobre **WebGPU** | pesos descargados una vez y cacheados en el dispositivo | Gemma 4 **E2B** (móvil), Gemma 4 **E4B** (desktop) |

**Sobre el invariante "LLM calls only through OpenRouter".** Ese invariante gobierna el **plano de servidor**: toda llamada a un proveedor cloud pasa por OpenRouter. La inferencia on-device no es un proveedor —corre en el dispositivo del usuario, sin red y sin API key—, así que `@mediapipe/tasks-genai` y `@huggingface/transformers` no son "provider SDKs" y no violan la regla.

**Lo que no es Gemma 4:** los *embeddings* de la memoria semántica (`text-embedding-3-small` de OpenAI, 1536d, llamado directo desde `app/agent/memory.py`) y el *fallback* de visión del OCR (`openai/gpt-4o`, vía OpenRouter).

---

### 7.1 Qué componente corre dónde

La granularidad es **por componente**, y las opciones de cada uno están acotadas a lo que es físicamente posible. Catálogo en `apps/web/src/lib/feature-flags.ts` (`COMPONENT_CATALOG`) y su espejo en `apps/api/app/core/feature_flags.py`.

| Componente (`ComponentKey`) | `kind` | Opciones de flag | ¿On-device? | Por qué |
|---|---|---|---|---|
| `supervisor` | `placement` | `auto` \| `grande` | Sí | Clasificar intención es texto puro |
| `cashflow` | `placement` | `auto` \| `grande` | Sí | Análisis de **solo lectura**: el mejor candidato offline |
| `conciliacion` | `placement` | `auto` \| `grande` | Sí, solo lecturas | `confirm_match` (→ `CONCILIADO`) **siempre** servidor + aprobación humana |
| `ingesta` | `server-only` | `grande` (bloqueado en la UI) | No | Requiere red hacia SIRE y hacia los bancos |
| `ocr` | `ocr` | `gemma` \| `openai` | No | Es **visión**; los dos tiers on-device son solo texto |

**Defaults (`DEFAULT_FLAGS`):** `grande` en todo, `ocr: "gemma"`. On-device es **opt-in** por componente; la experiencia offline no depende del default sino de la regla de precedencia (§7.3).

**Persistencia:** `tenant_settings.feature_flags` (JSONB, migración `00016_tenant_settings.sql`). Lectura por cualquier usuario del tenant; **escritura solo `admin` y `gerente`**, impuesta por RLS (`tenant_settings_insert` / `_update`, comparación `lower(role)`). Se edita en *Configuración → MODELOS DE IA*. El backend las lee con la service-role key para honrarlas en componentes de servidor.

---

### 7.2 Flujo completo

```mermaid
flowchart TB
  subgraph APP["Componentes de producto · apps/web"]
    direction LR
    C1["supervisor<br/>routing del chat"]
    C2["cashflow<br/>análisis solo lectura"]
    C3["conciliacion<br/>razonamiento"]
    C4["ingesta<br/>SIRE / bancos"]
    C5["ocr<br/>visión sobre comprobantes"]
  end

  FLAGS[("tenant_settings.feature_flags<br/>JSONB · Supabase + RLS")]
  CAP["detectCapability<br/>WebGPU · user-agent · límites de GPU"]
  NET["navigator.onLine"]

  ROUTER{"model-router.ts<br/>resolvePlacement / routeAndRun"}

  C1 --> ROUTER
  C2 --> ROUTER
  C3 --> ROUTER
  C4 -->|"server-only"| GATE
  C5 -->|"server-only · visión"| GATE

  FLAGS -->|"flags del tenant"| ROUTER
  CAP --> ROUTER
  NET --> ROUTER

  ROUTER -->|"placement = ondevice"| E2B
  ROUTER -->|"placement = ondevice"| E4B
  ROUTER -->|"placement = server"| GATE

  subgraph OD["Navegador · WebGPU — inferencia local, sin red"]
    direction LR
    E2B["Gemma 4 E2B · móvil<br/>LiteRT-LM<br/>@mediapipe/tasks-genai 0.10.29<br/>bundle .task / .litertlm"]
    E4B["Gemma 4 E4B · desktop<br/>Transformers.js<br/>@huggingface/transformers v4<br/>ONNX q4f16"]
    CACHE[("Cache API<br/>krece-ondevice-models-v1<br/>+ cache interno de Transformers.js")]
    E2B --- CACHE
    E4B --- CACHE
  end

  GATE["FastAPI · Cloud Run<br/>app/core/llm.py"]

  subgraph SRV["Plano servidor — toda llamada cloud pasa por aquí"]
    direction LR
    OR{{"OpenRouter<br/>/api/v1/chat/completions"}}
    M1["google/gemma-4-12b-it<br/>supervisor_model"]
    M2["google/gemma-4-31b-it<br/>subagent_model"]
    M3["google/gemma-4-31b-it<br/>ocr_model · visión"]
    M4["openai/gpt-4o<br/>ocr_fallback_model"]
    OR --> M1
    OR --> M2
    OR --> M3
    M3 -.->|"si la primaria falla"| M4
  end

  GATE --> OR
  E2B -.->|"error on-device + hay red"| GATE
  E4B -.->|"error on-device + hay red"| GATE
```

---

### 7.3 El árbol de decisión

`resolvePlacement()` es una **función pura, sin I/O** (por eso es testeable en aislamiento): recibe el componente, las flags del tenant, la capacidad del dispositivo y el estado de red, y devuelve un `RouteDecision`. La regla que implementa es *"la realidad manda; la flag decide solo cuando hay elección"*.

```mermaid
flowchart TD
  START["Petición de un componente"] --> META{"meta.kind"}

  META -->|"server-only · ocr"| SO{"¿navigator.onLine?"}
  SO -->|"no"| Q["placement = server<br/>unavailable = true<br/>banner: se encolará"]
  SO -->|"sí"| SRV1["placement = server<br/>GRANDE_LABEL"]

  META -->|"placement"| ON{"¿navigator.onLine?"}

  ON -->|"no"| OFF{"onDeviceCapable<br/>y hay runnableTier?"}
  OFF -->|"sí"| LOCAL["placement = ondevice<br/>offlineLocal = true<br/>banner: modo local sin conexión<br/>ignora la flag: grande necesita red"]
  OFF -->|"no"| NA["unavailable = true<br/>banner: sin conexión y sin modelo local"]

  ON -->|"sí"| FLAG{"flag del tenant"}
  FLAG -->|"grande"| SRV2["placement = server"]
  FLAG -->|"auto"| CAPQ{"¿runnableTier?<br/>hardware viable Y pesos configurados"}
  CAPQ -->|"sí"| OD["placement = ondevice<br/>tier = E2B o E4B"]
  CAPQ -->|"no"| SRV3["fallback a servidor<br/>sin pesos o sin capacidad"]
```

Las tres reglas, en orden de precedencia:

1. **Componentes server-only y escrituras → siempre servidor.** Sin red no se degradan a local: quedan `unavailable` y se encolan. Aquí vive la garantía de confianza del producto: `confirm_match` (la transición a `CONCILIADO`) nunca puede resolverse en el dispositivo.
2. **Offline + componente de solo lectura capaz + dispositivo capaz → on-device sobre cache**, *aunque la flag diga `grande`*. No es una violación de la flag: "grande" necesita red, y no la hay.
3. **Online → decide la flag.** En `auto`, la **capacidad del dispositivo** elige el tier, con fallback a servidor.

---

### 7.4 Selección de tier: móvil vs. desktop

El administrador **nunca elige E2B vs. E4B** — un mismo tenant tiene ambos tipos de dispositivo, así que la decisión es del navegador en tiempo de ejecución. `detectCapability()` sondea WebGPU y devuelve `supportedTiers` ordenado de mejor a peor.

```mermaid
flowchart TD
  A["detectCapability"] --> B{"navigator.gpu presente?"}
  B -->|"no"| Z["supportedTiers = vacío<br/>reason: WebGPU no disponible"]
  B -->|"sí"| C["gpu.requestAdapter"]
  C -->|"null"| Z2["supportedTiers = vacío<br/>reason: sin adaptador WebGPU"]
  C -->|"adapter"| D["lee adapter.limits.maxStorageBufferBindingSize<br/>y adapter.features.has shader-f16"]

  D --> E{"user-agent móvil?<br/>Android iPhone iPad iPod Mobile"}

  E -->|"desktop"| F{"maxBuf >= 1 GB?"}
  F -->|"sí"| G["supportedTiers = E4B, E2B"]
  F -->|"no"| H

  E -->|"móvil"| H{"maxBuf >= 512 MB?"}
  H -->|"sí"| I["supportedTiers = E2B"]
  H -->|"no"| J["supportedTiers = vacío"]

  G --> K["pickRunnableTier:<br/>primer tier que además<br/>tenga pesos configurados"]
  I --> K
  K --> L{"¿alguno?"}
  L -->|"sí"| M["ejecuta on-device en ese tier"]
  L -->|"no"| N["cae a servidor (grande)"]
```

Detalles que importan:

- **Los umbrales son heurísticos** (`E2B_MIN_STORAGE = 512 MB`, `E4B_MIN_STORAGE = 1 GB` sobre `maxStorageBufferBindingSize`) y aún **no están validados contra hardware real** — ver riesgos del ADR-0007.
- **Desktop prefiere E4B pero puede caer a E2B**; móvil solo contempla E2B. Por eso `supportedTiers` es una lista ordenada y no un valor único.
- `pickRunnableTier` exige **las dos condiciones a la vez**: hardware viable *y* pesos configurados (`isTierConfigured`, que solo comprueba que la env var correspondiente no esté vacía). Si no hay ningún tier configurado, `auto` cae a servidor y la app funciona igual — **on-device no configurado no rompe nada**.

---

### 7.5 Los dos motores on-device

Ambos viven en `apps/web/src/lib/ondevice/` detrás de una interfaz común `OnDeviceEngine` (`tier`, `modelId`, `isReady`, `load`, `generate`, `dispose`), con **un singleton por tier** en el registry de `ondevice/index.ts` (cargar pesos es caro; el motor se reutiliza entre peticiones).

| | **E2B — LiteRT-LM** | **E4B — Transformers.js** |
|---|---|---|
| Paquete | `@mediapipe/tasks-genai@0.10.29` | `@huggingface/transformers@^4.2.0` |
| Formato de pesos | bundle `.task` / `.litertlm` | ONNX, `q4f16` por defecto |
| Origen de los pesos | `NEXT_PUBLIC_ONDEVICE_E2B_MODEL_URL` | `NEXT_PUBLIC_ONDEVICE_E4B_MODEL_ID` (repo HF) |
| Runtime | WASM + delegado GPU | onnxruntime-web sobre WebGPU |
| Cache de pesos | propio: `model-cache.ts` (Cache API) | interno: `env.useBrowserCache = true` |
| Carga | `FilesetResolver.forGenAiTasks(wasmBase)` + `LlmInference.createFromOptions` | `pipeline("text-generation", id, { device: "webgpu", dtype })` |
| Streaming | callback `(partial, done)` de `generateResponse` | `TextStreamer` con `skip_prompt` |
| Cancelación | `llm.cancelProcessing()` | `InterruptableStoppingCriteria` |
| Parámetros | `maxTokens 2048`, `topK 40`, `temperature 0.4` | `max_new_tokens 1024`, `top_k 40`, `temperature 0.3` |
| Umbral de hardware | `maxStorageBufferBindingSize ≥ 512 MB` | `≥ 1 GB` **y** no móvil |
| Fileset WASM | `/mediapipe-wasm` (copiado en `pre{dev,build}`) o CDN jsDelivr | n/a |

**Invariantes compartidos por los dos motores:**

- **Carga perezosa e idempotente:** las llamadas concurrentes comparten un único `loadPromise`, que se resetea a `null` si falla para permitir reintento.
- **Una generación a la vez:** ambos runtimes decodifican de a uno, así que `generate()` se encola detrás de una cadena `busy`.
- **Los `import` de los runtimes son dinámicos y guardados por `typeof window`**, y ambos paquetes están en `serverExternalPackages` de `next.config.ts`: el WASM/ONNX nunca entra en el bundle de servidor ni se evalúa durante SSR.
- **Plantilla de prompt:** Gemma no tiene rol `system`. `formatGemmaPrompt()` (en `ondevice/types.ts`) pliega el system prompt dentro del primer turno de usuario usando marcadores `<start_of_turn>` / `<end_of_turn>`. E2B recibe ese string ya formateado; E4B pasa los mensajes al pipeline, que aplica su propio chat template.

**Por qué E4B usa `pipeline("text-generation")` y no `Gemma4ForConditionalGeneration`** (documentado en la cabecera de `transformers-e4b.ts` para que nadie lo "corrija"): los repos ONNX de Gemma 4 son multimodales y publican cuatro sesiones (`embed_tokens`, `decoder_model_merged`, `vision_encoder`, `audio_encoder`). Transformers.js activa su rama `textOnly` en `resolveTypeConfig` solo cuando la clase resuelta termina en `ForCausalLM` mientras el checkpoint declara `ForConditionalGeneration`. `pipeline("text-generation")` resuelve a `Gemma4ForCausalLM` y dispara esa rama, descargando **solo las dos sesiones de texto**. Cargar la clase del model card haría `modelName === nativeArch`, `textOnly` quedaría en `false` y se bajarían los encoders de visión y audio para nada — el camino on-device de Crece es de solo texto por diseño, porque el OCR es de servidor.

#### Secuencia de carga y generación

```mermaid
sequenceDiagram
    autonumber
    participant UI as Componente React
    participant RT as model-router.ts
    participant REG as ondevice/index.ts
    participant E2 as LiteRtE2BEngine
    participant MC as model-cache.ts
    participant MP as mediapipe/tasks-genai
    participant E4 as TransformersE4BEngine
    participant HF as huggingface/transformers
    participant GPU as WebGPU

    UI->>RT: routeAndRun(component, flags, messages, runOnServer)
    RT->>RT: detectCapability + isOnline
    RT->>RT: resolvePlacement → RouteDecision

    alt placement = ondevice
        RT->>REG: generateOnDevice(tier, messages)
        REG->>REG: getEngine(tier) — singleton por tier

        alt tier = E2B (móvil)
            REG->>E2: load()
            E2->>MP: import dinámico + FilesetResolver.forGenAiTasks(wasmBase)
            E2->>MC: openModelStream(E2B_MODEL_URL)
            alt pesos ya en cache
                MC-->>E2: hit.body.getReader() — cero red
            else primera vez
                MC->>MC: fetch + body.tee, una rama al cache y otra al consumidor
                MC-->>E2: reader con contador de bytes para el progreso
            end
            E2->>MP: LlmInference.createFromOptions(modelAssetBuffer = reader)
            MP->>GPU: inicializa sesión de inferencia
            E2->>E2: formatGemmaPrompt(messages)
            E2->>MP: generateResponse(prompt, callback parcial)
            MP-->>E2: tokens en streaming
        else tier = E4B (desktop)
            REG->>E4: load()
            E4->>HF: import dinámico, env.useBrowserCache = true
            E4->>HF: pipeline(text-generation, modelId, device webgpu, dtype q4f16)
            HF->>GPU: descarga embed_tokens + decoder_model_merged y crea sesión
            E4->>HF: generator(messages, TextStreamer, InterruptableStoppingCriteria)
            HF-->>E4: tokens en streaming
        end

        REG-->>RT: texto generado
        RT-->>UI: RoutedRunResult, fellBackToServer = false
    else placement = server
        RT->>UI: runOnServer(messages) → POST /api/chat (SSE)
    end
```

---

### 7.6 Cache de pesos y modo offline

El cache es **lo que hace posible el offline**: la primera carga descarga los pesos y los guarda; las siguientes —incluso sin red— los leen del dispositivo.

- `openModelStream()` (`model-cache.ts`) **descarga por streaming, no por buffering**: un E2B cuantizado ronda 1–2 GB y materializarlo como un único `Uint8Array` reventaría la memoria en móviles. En un *cache miss* hace `response.body.tee()` — una rama alimenta `cache.put`, la otra al consumidor— y envuelve el stream con un `TransformStream` que cuenta bytes para reportar progreso real contra el `content-length`.
- Un `cache.put` fallido (cuota excedida) **no es fatal**: la carga continúa, simplemente no habrá offline la próxima vez.
- La UI operativa es `OnDeviceModelManager` (`apps/web/src/components/ondevice-model-manager.tsx`), en *Configuración → MODELOS DE IA*: muestra capacidad detectada, uso/cuota de almacenamiento, y permite **descargar** (`preloadEngine`) o **borrar** (`evictModel`) los pesos por tier. Existe porque el router solo puede responder localmente si el modelo ya está en cache, y el cache solo se puede llenar estando online.
- El **service worker (Serwist)** trata los pesos de modelo como `NetworkOnly` — detectados por URL, host de Hugging Face o extensión (`.task`, `.litertlm`, `.onnx`, `.bin`, `.gguf`)— precisamente para **no cachearlos dos veces** y duplicar varios GB. En cambio `/mediapipe-wasm/` sí va `CacheFirst`: son los ~79 MB del fileset WASM que permiten arrancar el motor sin red.

---

### 7.7 Fallback y grados de degradación

`routeAndRun()` es **el único lugar donde vive la regla de fallback**, para que cada consumidor no la reimplemente.

| Situación | Resultado |
|---|---|
| On-device falla (sin pesos, OOM de GPU, error de carga) **y hay red** | Responde el servidor; se marca `fellBackToServer = true` con `fallbackReason` |
| On-device falla **sin red** | El error se propaga: no hay a dónde caer |
| Flag `auto` pero ningún tier con pesos configurados | Servidor, con `reason` distinguiendo "sin pesos" de "sin capacidad" |
| Componente server-only sin red | `unavailable = true`; la acción se encola |
| OCR: la llamada al modelo primario falla | Reintento automático con el otro modelo (`resolve_ocr_models` invierte primario/fallback según la flag) |

El fallback del OCR merece una nota: **ambos modelos van por OpenRouter**, y el no elegido es siempre el de respaldo. Existe porque no está verificado que OpenRouter exponga `image_url` para `google/gemma-4-31b-it`; `openai/gpt-4o` es la red de seguridad. En el backend, sin embargo, el `except` solo captura `LLMError` — un fallo de parseo o de red distinto no dispara el fallback.

---

### 7.8 Estado de implementación

**Completo en código,** con typecheck y build limpios: la capa de decisión (`model-router.ts`), los dos motores (`ondevice/`), el catálogo y la persistencia de flags (`feature-flags.ts`), la UI (`configuracion/page.tsx` + `ondevice-model-manager.tsx`) y el backend (`core/config.py`, `core/feature_flags.py`, `ingest/ocr.py` con fallback). La migración `00016_tenant_settings.sql` está aplicada.

**Pendiente de operación, no de código:**

- **Publicar los pesos y apuntar las env vars** (`NEXT_PUBLIC_ONDEVICE_E2B_MODEL_URL`, `NEXT_PUBLIC_ONDEVICE_E4B_MODEL_ID`). No se distribuyen con la app: ~1–3 GB no caben en el repo. Mientras estén vacías, `isTierConfigured` devuelve `false` y todo cae a servidor.
- **Self-hostear el fileset WASM de MediaPipe** si se quiere PWA offline de verdad: el default es el CDN de jsDelivr, inalcanzable sin red. El script `apps/web/scripts/copy-mediapipe-wasm.mjs` ya lo copia a `public/mediapipe-wasm/` en `predev` / `prebuild`.
- **Data-plane sobre IndexedDB** que sirva las consultas de solo lectura offline. Hoy el modo local puede *razonar* sin red, pero aún no hay una capa de datos cacheados sobre la que razonar.

**Pendiente de cableado:** la ruta `/asistente` habla hoy directamente con `POST /api/chat` vía `DefaultChatTransport`, sin consultar el router ni las flags — es decir, **el chat siempre corre en servidor**. `routeAndRun()` / `decideForComponent()` / `resolvePlacement()` están implementados y testeables pero **todavía sin consumidor**; el único importador de `model-router.ts` es `OnDeviceModelManager`, que solo usa `detectCapability`. Es el último enganche que falta entre el diseño y el runtime.

**Sin verificar:** `transformers-e4b.ts` no se ha probado contra pesos reales en un navegador; los umbrales de memoria E2B/E4B no se han validado en hardware; y falta confirmar en runtime que `google/gemma-4-31b-it` acepte `image_url` en OpenRouter.

**Sin traza:** esta iteración no registra el *placement* elegido (ADR-0007, Q7), así que depurar "¿por qué esto corrió local?" es manual.

---
## 8. Integración SUNAT (API SIRE)

**Alcance MVP:** solo lectura. Crece **no emite** comprobantes (no requiere certificado digital ni homologación). Consume las *propuestas* RVIE/RCE y los servicios de validación.

### 8.1 Autenticación (OAuth2)

```mermaid
sequenceDiagram
    participant BE as Backend (Ingesta)
    participant SEG as api-seguridad.sunat.gob.pe
    participant SIRE as api-sire.sunat.gob.pe

    BE->>SEG: POST /oauth2/token<br/>(client_id, client_secret,<br/>username=RUC+UsuarioSOL, password=ClaveSOL,<br/>scope=api-sire)
    SEG-->>BE: access_token (Bearer)
    BE->>BE: Cachea token hasta expiración
    BE->>SIRE: GET /rvie/{periodo}/propuesta<br/>Authorization: Bearer
    SIRE-->>BE: Lista de CPE (ventas)
    BE->>SIRE: GET /rce/{periodo}/propuesta
    SIRE-->>BE: Lista de CPE (compras + proveedor)
```

### 8.2 Endpoints usados (lectura)

| Método | Endpoint | Uso en Crece |
|--------|----------|-----------------|
| `GET` | `…/sire/rvie/{periodo}/propuesta` | Trae **ventas** del período → comprobantes emitidos |
| `GET` | `…/sire/rce/{periodo}/propuesta` | Trae **compras** del período (proveedor, montos, IGV) |
| `GET` | `…/sire/rvie/{periodo}/constancia` | Verifica cierre del registro (opcional) |
| `GET` | `api-cpe…/cpe/consulta` | Valida comprobante: `estadoCp` (1=aceptado, 2=anulado, 3=contingencia) |
| `GET` | `api.sunat…/contribuyente/{ruc}` | Estado del proveedor (ACTIVO/BAJA · HABIDO/NO HABIDO) |

> **Las credenciales SOL se almacenan cifradas por tenant** (Cloud KMS / Supabase Vault). El token se cachea en backend; nunca llega al frontend.

### 8.3 Dos feeds, una conciliación

SUNAT **no tiene datos bancarios**. La conciliación cruza dos fuentes independientes:

```mermaid
flowchart LR
  SUNAT["API SIRE<br/>(qué facturaste / te facturaron)"] --> REC["Motor de conciliación"]
  BANK["Estado de cuenta del banco<br/>(qué dinero se movió)"] --> REC
  REC --> EST["Estados:<br/>Conciliado / Sugerido / Pendiente / Vencido"]
```

El lado SUNAT es **automático** (API SIRE). El lado banco entra por **subida manual** de PDF/Excel (un agregador tipo Belvo/Prometeo queda como roadmap). La clasificación contable que SUNAT **no** automatiza (cuenta contable, detracción, crédito fiscal) la resuelve la IA de Crece.

---

## 9. Motor de conciliación

### 9.1 Lógica de matching ponderado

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

- **Validación 100% humana (regla de oro):** el score es **solo un indicador de confianza (%)**. Crece **nunca** marca un comprobante como *Conciliado* por su cuenta. **Todo** match — incluso uno del 98% — entra como *Sugerido* y pasa por la **Bandeja de aprobaciones**, donde un humano confirma o rechaza. La conciliación siempre termina en una persona.
- **Tolerancia** de ±S/ 0.50 absorbe redondeos / ITF.
- **Subset-sum (≤ 3 movimientos)** cubre el caso peruano de **detracciones**: una factura = pago neto al banco comercial + depósito de detracción al Banco de la Nación.
- Los **pesos son parametrizables por tenant** (el "promedio ponderado de reglas").

### 9.2 Estados del comprobante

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

---

## 10. Flujos del producto — diagrama de secuencias (5 fases)

Recreación del flujo extremo a extremo. Las Fases 1–3 son **MVP**; las Fases 4–5 (predictivo y what-if) son **visión post-MVP**.

```mermaid
sequenceDiagram
    actor G as Gerente / Dueño
    actor T as Trabajador (campo)
    participant W as App Web<br/>(Chat + Dashboard)
    participant B as Backend<br/>(FastAPI + IA)
    participant S as Supabase<br/>(BD + pgvector)
    participant X as API SUNAT<br/>(Propuestas SIRE)

    Note over G,X: Fase 1 · Onboarding y estructuración (estándar SIRE)
    G->>W: 1. Conecta Clave SOL o sube TXT
    W->>B: 2. Solicita sincronización inicial
    B->>X: 3. Extrae comprobantes emitidos/recibidos
    X-->>B: 4. Retorna comprobantes masivos
    B->>S: 5. Mapea a estándar SIRE y guarda como "No Validado" (falta físico)

    Note over G,X: Fase 2 · Operación diaria (cero Excel, todo en la app)
    T->>W: 6. Sube foto de boleta/factura en el chat
    W->>B: 7. Envía imagen al servidor
    B->>B: 8. IA multimodal (Visión+NLP): extrae montos, RUC y etiqueta
    B->>W: 9. Notifica al Gerente: "S/1500 en Máquina Soldadora (Activo Fijo). ¿Es correcto?"
    G->>W: 10. Clic en "Confirmar" dentro del chat
    B->>S: 11. Cruza foto con registro SUNAT y marca "Validada y Sustentada"

    Note over G,X: Fase 3 · Visibilidad y aging (antigüedad de cartera)
    G->>W: 12. Entra a "Morosidad" o pregunta al agente
    W->>B: 13. Consulta cuentas por cobrar (clientes)
    B->>S: 14. Extrae facturas y fechas de vencimiento
    S-->>B: 15. Retorna datos estructurados
    B->>W: 16. Renderiza semáforo de deuda (30/60/90 días)

    Note over G,X: Fase 4 · Motor predictivo (post-MVP)
    B->>B: 17. (CRON) Evalúa historial de pagos del cliente
    B->>B: 18. Ajusta fecha esperada ("vence el 20, paga el 25")
    B->>B: 19. Detecta quiebre de caja proyectado
    B->>W: 20. Notificación in-app: "Saldo negativo proyectado en 12 días"

    Note over G,X: Fase 5 · Resolución y simulación What-If (post-MVP)
    G->>W: 21. "¿Qué pasa si Pedro retrasa su pago 15 días?"
    W->>B: 22. Procesa texto con IA, identifica intención
    B->>B: 23. Simula escenario alterando el flujo de ingresos
    B->>W: 24. Responde: "Faltarán S/8,000 para planilla. ¿Descuento a Pedro o factoring?"
    G->>W: 25. Clic en "Ofrecer descuento por pronto pago"
    W->>B: 26. Confirma acción del usuario
    B->>S: 27. Registra gestión y programa envío de correo
    B->>W: 28. "Gestión iniciada. Te notificaré cuando el cliente responda."
```

---

## 11. Modelo de datos (Supabase + pgvector)

### 11.1 Diagrama entidad-relación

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

### 11.2 Tablas núcleo (DDL resumido)

```sql
-- Extensiones (Supabase)
create extension if not exists vector;

-- Multi-tenant
create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  currency char(3) default 'PEN',
  created_at timestamptz default now()
);

create table tenants (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id),
  ruc varchar(11) not null,
  razon_social text,
  uit_vigente numeric(10,2) default 5350,  -- parametrizable por año
  created_at timestamptz default now()
);

-- Perfiles ligados a Supabase Auth
create table profiles (
  id uuid primary key references auth.users(id),
  tenant_id uuid not null references tenants(id),
  role text not null default 'BASIC',  -- BASIC | ADMIN | SUPER_ADMIN
  full_name text
);

-- Credenciales SUNAT cifradas (Supabase Vault / KMS)
create table sunat_credentials (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  client_id_enc text, client_secret_enc text,
  usuario_sol_enc text, clave_sol_enc text,
  last_synced_at timestamptz,
  is_active boolean default true
);

-- Clientes y proveedores
create table contactables (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  tipo text not null,               -- CLIENTE | PROVEEDOR
  ruc varchar(11), razon_social text,
  estado_sunat text,                -- ACTIVO | BAJA | SUSPENSION
  condicion_sunat text,             -- HABIDO | NO_HABIDO
  pago_score text,                  -- PUNTUAL | TARDE | MOROSO (semáforo)
  pago_dias_promedio int
);

-- Comprobantes (modelado sobre el TXT SIRE)
create table comprobantes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  contactable_id uuid references contactables(id),
  origen text not null,             -- VENTA (RVIE) | COMPRA (RCE)
  periodo char(6),                  -- 202606
  car_sunat text,
  tipo_cp varchar(2),               -- 01 factura, 03 boleta
  serie varchar(5), numero varchar(20),
  fecha_emision date, fecha_vcto date,
  ruc_contraparte varchar(11), razon_social_contraparte text,
  base_imponible numeric(19,2), igv numeric(19,2), total numeric(19,2),
  moneda char(3) default 'PEN', tipo_cambio numeric(9,3),
  clasif_bienes_serv text,          -- clasificación contable (la IA la sugiere)
  detraccion_pct numeric(5,2),
  estado_sunat text,                -- estadoCp
  estado_tesorito text default 'NO_VALIDADO', -- NO_VALIDADO|SUSTENTADO|PENDIENTE|SUGERIDO|CONCILIADO|VENCIDO|ANOMALIA
  created_at timestamptz default now()
);
create index on comprobantes (tenant_id, estado_tesorito);
create index on comprobantes (tenant_id, fecha_vcto) where estado_tesorito <> 'CONCILIADO';

-- Movimientos bancarios (subida manual)
create table bank_movements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  banco text, fecha date, glosa text,
  nro_operacion text, monto numeric(19,2),
  direccion text,                   -- ABONO | CARGO
  area text,                        -- enrutamiento: TESORERIA|IMPUESTOS|COMPRAS|PLANILLA
  conciliado boolean default false
);

-- Conciliación (1 comprobante ↔ N movimientos)
create table reconciliations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  comprobante_id uuid references comprobantes(id),
  score numeric(4,3),
  estado text,                      -- SUGERIDO | CONCILIADO | RECHAZADO
  aprobado_por uuid references profiles(id),
  aprobado_at timestamptz,
  created_at timestamptz default now()
);
create table reconciliation_lines (
  id uuid primary key default gen_random_uuid(),
  reconciliation_id uuid references reconciliations(id),
  bank_movement_id uuid references bank_movements(id),
  rol text                          -- PAGO_NETO | DETRACCION
);

-- Flujo de caja (proyectado vs real)
create table cash_flow_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  entry_type text,                  -- PROJECTED | ACTUAL
  direction text,                   -- INFLOW | OUTFLOW
  categoria text,                   -- VENTAS|PROVEEDORES|PLANILLA|IMPUESTOS
  monto numeric(19,2), reference_date date,
  source text                       -- SIRE | BANK | MANUAL
);

create table cash_flow_alerts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  alert_type text,                  -- NEGATIVE_PROJECTED | VARIANCE_HIGH | ANOMALY
  severity text, message text,
  reference_date date, notified boolean default false
);

-- Documentos / reportes (Supabase Storage)
create table documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  comprobante_id uuid references comprobantes(id),
  storage_path text, kind text,     -- COMPROBANTE_FOTO | ESTADO_CUENTA | REPORTE
  ocr_json jsonb
);

create table export_jobs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  report_type text, format text,    -- XLSX | PDF
  status text default 'PENDING', file_path text,
  filter jsonb, created_at timestamptz default now()
);

-- Memoria del agente
create table chat_messages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  conversation_id uuid not null,
  role text, content text, tool_calls jsonb,
  created_at timestamptz default now()
);

-- Memoria semántica (RAG) con pgvector
create table memory_embeddings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  contactable_id uuid references contactables(id),
  content text,
  embedding vector(1536),           -- según modelo de embeddings vía OpenRouter
  created_at timestamptz default now()
);
create index on memory_embeddings using ivfflat (embedding vector_cosine_ops) with (lists = 100);
```

---

## 12. Seguridad y multi-tenancy

El aislamiento se garantiza con **Row Level Security (RLS) de Supabase**: cada fila lleva `tenant_id` y las políticas filtran por el tenant del usuario autenticado (claim en el JWT de Supabase Auth).

```sql
-- Habilitar RLS
alter table comprobantes enable row level security;

-- El tenant del usuario se obtiene de su profile
create policy tenant_isolation_select on comprobantes
  for select using (
    tenant_id = (select tenant_id from profiles where id = auth.uid())
  );

create policy tenant_isolation_write on comprobantes
  for all using (
    tenant_id = (select tenant_id from profiles where id = auth.uid())
  );
```

Controles adicionales:

- **Credenciales SOL cifradas** con Supabase Vault / Cloud KMS; nunca salen del backend ni se loguean.
- **Storage privado** con *signed URLs* de TTL corto (24 h) para documentos y reportes sensibles.
- **NL → SQL restringido:** el agente sólo invoca *tools* con consultas predefinidas o vistas con RLS; no ejecuta SQL arbitrario.
- **Roles** (`BASIC`/`ADMIN`/`SUPER_ADMIN`) verificados en backend además de RLS.

---

## 13. Jobs programados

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

## 14. Feature WOW: reportes y dashboards embebidos

Sin WhatsApp, el "WOW" es **nativo del SaaS**: el usuario pide algo en el chat y el subagente Reporting responde inline y/o abre un dashboard embebido.

```mermaid
sequenceDiagram
    actor G as Gerente
    participant W as App Web (Chat)
    participant B as Backend (Reporting)
    participant S as Supabase (Storage)
    G->>W: "Arma el reporte de morosidad de junio en Excel"
    W->>B: Intención = export_report
    B->>B: Genera XLSX / dashboard (modelo vía OpenRouter)
    B->>S: Sube archivo, obtiene signed URL (TTL 24h)
    B->>W: Tarjeta en el chat: descarga + "Abrir dashboard"
    G->>W: Clic "Abrir dashboard"
    W->>W: Renderiza widget embebido en ruta /reportes/{id}
```

El modelo generador del subagente Reporting es **intercambiable vía OpenRouter** (GPT, Claude, Gemini, o **Antigravity Agent** cuando se valide su disponibilidad). Así el factor WOW no queda atado a un solo proveedor.

---

## 15. Roadmap por fases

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
| **MVP** | Fases 1–3 del flujo: SIRE, captura, conciliación, caja, aging, reportes, chat | Demuestra el ciclo completo sin dependencias externas riesgosas |
| **Fase 2** | Predictivo (Fase 4) + What-If (Fase 5) + agregador bancario | Requieren histórico y/o integraciones de terceros |
| **Fase 3** | Emisión vía OSE, multiempresa, móvil | Mayor alcance regulatorio y técnico |

---

## 16. Checklist de credenciales SUNAT

Para que la integración SIRE en vivo funcione el día de la demo:

- [ ] **RUC con Clave SOL** activo (idealmente un RUC de prueba con pocos comprobantes — el de un aliado contador).
- [ ] **Usuario SOL secundario** con permiso para SIRE.
- [ ] **Registrar el cliente API** en el portal SOL (`e-menu.sunat.gob.pe`) → obtener `client_id` y `client_secret`.
- [ ] **Scope** `https://api-sire.sunat.gob.pe` habilitado.
- [ ] Período con datos cargados en SIRE (RVIE/RCE del mes a demostrar).
- [ ] **Red de seguridad:** grabar una respuesta real de `…/propuesta` y servirla como *fallback* si SUNAT está caído durante la demo.

> Nota: las credenciales públicas de prueba (`20000000001 / MODDATOS`) sirven para **emisión beta**, no para traer una propuesta SIRE con movimientos reales.

---

## 17. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| SUNAT no disponible en la demo | Alto | Cache + respuesta grabada como fallback; sync previo |
| Glosa bancaria sin referencia → match bajo | Medio | Estado **Sugerido** + aprobación humana; pesos ajustables |
| Detracciones rompen el match 1:1 | Medio | Subset-sum (neto + depósito BN) en el motor |
| Factura de tercero contra tu RUC | Medio | Validación `estadoCp` + estado **Anomalía** + alerta |
| Cloud Run multi-instancia corrompe memoria del chat | Medio | Lock distribuido por `conversation_id` |
| Costo de LLM | Bajo-Medio | OpenRouter + modelos económicos para tareas de análisis |
| Datos sensibles (Clave SOL) | Alto | Cifrado en Vault/KMS, nunca al frontend, RLS estricto |

---

*Documento de arquitectura del MVP de Crece. Diagramas en Mermaid (render en GitHub, VS Code o cualquier visor con soporte Mermaid).*


