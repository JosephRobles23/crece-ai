# Krece — Arquitectura y Diseño del MVP

> **Krece** es un SaaS multi-tenant para micro y pequeñas empresas peruanas (MYPE/PYME) que reemplaza al "contador-en-Excel" con automatización y un **agente de IA conversacional dentro de la plataforma** (sin WhatsApp). Lee los comprobantes de SUNAT vía la **API SIRE**, los concilia contra el estado de cuenta del banco, proyecta el flujo de caja y genera reportes — todo desde un chat en lenguaje natural.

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
7. [Integración SUNAT (API SIRE)](#7-integración-sunat-api-sire)
8. [Motor de conciliación](#8-motor-de-conciliación)
9. [Flujos del producto — diagrama de secuencias (5 fases)](#9-flujos-del-producto--diagrama-de-secuencias-5-fases)
10. [Modelo de datos (Supabase + pgvector)](#10-modelo-de-datos-supabase--pgvector)
11. [Seguridad y multi-tenancy](#11-seguridad-y-multi-tenancy)
12. [Jobs programados](#12-jobs-programados)
13. [Feature WOW: reportes y dashboards embebidos](#13-feature-wow-reportes-y-dashboards-embebidos)
14. [Roadmap por fases](#14-roadmap-por-fases)
15. [Checklist de credenciales SUNAT](#15-checklist-de-credenciales-sunat)
16. [Riesgos y mitigaciones](#16-riesgos-y-mitigaciones)

---

## 1. Resumen ejecutivo

Krece ataca el dolor más caro de la PYME peruana: **no saber si va a alcanzar la plata del mes** y **perder horas en tareas administrativas manuales** (registrar compras, conciliar banco vs SUNAT, armar reportes). 

El producto se apoya en tres pilares:

1. **Estándar SIRE como columna vertebral.** El modelo de datos se construye sobre el formato del SIRE de SUNAT (RVIE ventas / RCE compras). Esto vuelve trivial la incorporación de datos y alinea a Krece con el estándar al que todo el ecosistema peruano está migrando.
2. **Agente conversacional in-app.** Un orquestador de IA responde en lenguaje natural, ejecuta consultas por detrás, concilia, proyecta caja y genera reportes — sin que el usuario aprenda a navegar menús.
3. **"La IA propone, el humano aprueba".** Toda automatización (clasificación contable, conciliación) pasa por una confirmación humana con trazabilidad, porque en contabilidad la validación es obligatoria.

**Alcance del MVP:** solo lectura de SUNAT (API SIRE en vivo, sin emisión) + conciliación bidireccional (ventas y compras) + flujo de caja + reportes. La emisión de comprobantes, el agregador bancario automático y el motor predictivo/what-if quedan como fases posteriores (ver [Roadmap](#14-roadmap-por-fases)).

---

## 2. Principios de diseño

| Principio | Qué significa | Por qué |
|-----------|---------------|---------|
| **Web-first, sin WhatsApp** | El agente vive como panel de chat dentro del SaaS, con streaming por SSE. | Elimina toda la capa de webhook, buffer de consolidación y resolución por teléfono. Tenant resuelto por login. |
| **SIRE como estándar de datos** | Las entidades se modelan sobre los campos del TXT SIRE. | Onboarding trivial, exportación nativa al SIRE, diferenciador validado por contadores. |
| **Solo lectura (MVP)** | Krece lee, valida y concilia; no emite. | Sin certificado digital ni homologación: el 80% menos de fricción técnica. |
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
  S(["Krece<br/>App Web + Agente IA"])
  G --> S
  T --> S
  C --> S
```

| Rol | En Krece | Acceso |
|-----|-------------|--------|
| **Gerente / Dueño PYME** | Usuario principal: consulta caja, aprueba sugerencias, pide reportes. | `ADMIN` del tenant |
| **Trabajador de campo** | Captura comprobantes por foto desde el chat. | `BASIC` (captura) |
| **Contador / Admin** | Parametriza reglas (UIT, pesos de conciliación, áreas), revisa. | `ADMIN` |
| **Super Admin** | Operador de Krece; gestiona varias empresas (consultoras). | `SUPER_ADMIN` |

---

## 4. Arquitectura general

```mermaid
flowchart TB
  subgraph U["Usuarios"]
    G[Gerente / Dueño]
    T[Trabajador de campo]
  end

  subgraph FE["Frontend · Next.js + Turborepo · Vercel"]
    UI["Chat Krece + Dashboards<br/>widgets embebidos"]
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

  LLM["OpenRouter<br/>multi-modelo (GPT / Claude / Gemini / Antigravity)"]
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

| Capa | Galo (referencia) | **Krece** | Nota de adaptación |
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

## 7. Integración SUNAT (API SIRE)

**Alcance MVP:** solo lectura. Krece **no emite** comprobantes (no requiere certificado digital ni homologación). Consume las *propuestas* RVIE/RCE y los servicios de validación.

### 7.1 Autenticación (OAuth2)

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

### 7.2 Endpoints usados (lectura)

| Método | Endpoint | Uso en Krece |
|--------|----------|-----------------|
| `GET` | `…/sire/rvie/{periodo}/propuesta` | Trae **ventas** del período → comprobantes emitidos |
| `GET` | `…/sire/rce/{periodo}/propuesta` | Trae **compras** del período (proveedor, montos, IGV) |
| `GET` | `…/sire/rvie/{periodo}/constancia` | Verifica cierre del registro (opcional) |
| `GET` | `api-cpe…/cpe/consulta` | Valida comprobante: `estadoCp` (1=aceptado, 2=anulado, 3=contingencia) |
| `GET` | `api.sunat…/contribuyente/{ruc}` | Estado del proveedor (ACTIVO/BAJA · HABIDO/NO HABIDO) |

> **Las credenciales SOL se almacenan cifradas por tenant** (Cloud KMS / Supabase Vault). El token se cachea en backend; nunca llega al frontend.

### 7.3 Dos feeds, una conciliación

SUNAT **no tiene datos bancarios**. La conciliación cruza dos fuentes independientes:

```mermaid
flowchart LR
  SUNAT["API SIRE<br/>(qué facturaste / te facturaron)"] --> REC["Motor de conciliación"]
  BANK["Estado de cuenta del banco<br/>(qué dinero se movió)"] --> REC
  REC --> EST["Estados:<br/>Conciliado / Sugerido / Pendiente / Vencido"]
```

El lado SUNAT es **automático** (API SIRE). El lado banco entra por **subida manual** de PDF/Excel (un agregador tipo Belvo/Prometeo queda como roadmap). La clasificación contable que SUNAT **no** automatiza (cuenta contable, detracción, crédito fiscal) la resuelve la IA de Krece.

---

## 8. Motor de conciliación

### 8.1 Lógica de matching ponderado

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

- **Validación 100% humana (regla de oro):** el score es **solo un indicador de confianza (%)**. Krece **nunca** marca un comprobante como *Conciliado* por su cuenta. **Todo** match — incluso uno del 98% — entra como *Sugerido* y pasa por la **Bandeja de aprobaciones**, donde un humano confirma o rechaza. La conciliación siempre termina en una persona.
- **Tolerancia** de ±S/ 0.50 absorbe redondeos / ITF.
- **Subset-sum (≤ 3 movimientos)** cubre el caso peruano de **detracciones**: una factura = pago neto al banco comercial + depósito de detracción al Banco de la Nación.
- Los **pesos son parametrizables por tenant** (el "promedio ponderado de reglas").

### 8.2 Estados del comprobante

```mermaid
stateDiagram-v2
    [*] --> NoValidado: Importado de SIRE (falta físico)
    NoValidado --> Sustentado: Sube foto/PDF + match con SUNAT
    NoValidado --> Anomalia: estadoCp=anulado / proveedor NO HABIDO
    Sustentado --> Pendiente: A la espera de cobro/pago
    Pendiente --> Sugerido: Krece propone match + score (%)
    Sugerido --> Conciliado: Humano confirma (obligatorio)
    Sugerido --> Pendiente: Humano rechaza
    Pendiente --> Vencido: fecha de vencimiento pasada
    Vencido --> Sugerido: Pago tardío detectado (espera confirmación)
    Anomalia --> [*]
    Conciliado --> [*]
```

---

## 9. Flujos del producto — diagrama de secuencias (5 fases)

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

## 10. Modelo de datos (Supabase + pgvector)

### 10.1 Diagrama entidad-relación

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

### 10.2 Tablas núcleo (DDL resumido)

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
  estado_krece text default 'NO_VALIDADO', -- NO_VALIDADO|SUSTENTADO|PENDIENTE|SUGERIDO|CONCILIADO|VENCIDO|ANOMALIA
  created_at timestamptz default now()
);
create index on comprobantes (tenant_id, estado_krece);
create index on comprobantes (tenant_id, fecha_vcto) where estado_krece <> 'CONCILIADO';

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

## 11. Seguridad y multi-tenancy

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

## 12. Jobs programados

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

## 13. Feature WOW: reportes y dashboards embebidos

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

## 14. Roadmap por fases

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

## 15. Checklist de credenciales SUNAT

Para que la integración SIRE en vivo funcione el día de la demo:

- [ ] **RUC con Clave SOL** activo (idealmente un RUC de prueba con pocos comprobantes — el de un aliado contador).
- [ ] **Usuario SOL secundario** con permiso para SIRE.
- [ ] **Registrar el cliente API** en el portal SOL (`e-menu.sunat.gob.pe`) → obtener `client_id` y `client_secret`.
- [ ] **Scope** `https://api-sire.sunat.gob.pe` habilitado.
- [ ] Período con datos cargados en SIRE (RVIE/RCE del mes a demostrar).
- [ ] **Red de seguridad:** grabar una respuesta real de `…/propuesta` y servirla como *fallback* si SUNAT está caído durante la demo.

> Nota: las credenciales públicas de prueba (`20000000001 / MODDATOS`) sirven para **emisión beta**, no para traer una propuesta SIRE con movimientos reales.

---

## 16. Riesgos y mitigaciones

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

*Documento de arquitectura del MVP de Krece. Diagramas en Mermaid (render en GitHub, VS Code o cualquier visor con soporte Mermaid).*


