# ADR-0007: Router de Modelos Gemma 4 + Feature-Flags por Tenant

**Status:** Accepted
**Date:** 2026-07-25
**Decision makers:** Joseph Robles (Product/Dev Lead)

## Context

Crece adopta la familia **Gemma 4** como su único LLM, con dos planos de
ejecución:

- **Servidor ("grande")** — vía OpenRouter (`google/gemma-4-*-it`).
- **On-device** — Gemma **E2B** (móvil) / **E4B** (desktop) en el navegador
  mediante WebGPU, para habilitar un chat que también funcione como PWA offline
  leyendo de un cache en IndexedDB.

Se necesita: (1) un mecanismo que decida, por componente y por request, dónde
corre el trabajo; (2) un control de producto para que cada tenant configure esa
preferencia por componente; y (3) mover el OCR a Gemma 4 grande.

Restricciones físicas que condicionan el diseño:

- La visión (OCR) y la ingesta (SIRE/bancos) **no pueden correr on-device**
  (los tiers de navegador son solo texto / requieren red).
- El split **E2B vs E4B es una propiedad del dispositivo**, no del tenant: un
  mismo tenant tiene usuarios en móvil y en desktop.
- Embeddings e imágenes siguen en **OpenAI** (invariante existente).
- "LLM calls only through OpenRouter" (invariante de `CLAUDE.md`).
- **CONCILIADO nunca automático** — la confirmación es siempre servidor + humano.

## Decision

Refinado por grilling (2026-07-25), 7 decisiones:

1. **Propiedad.** Feature-flags **por-tenant**, en `tenant_settings.feature_flags`
   (JSONB) con RLS. Leídas por el backend vía service-role.
2. **Granularidad.** **Por-componente**, opciones acotadas a lo físicamente
   posible; los server-only muestran on-device bloqueado con tooltip.
3. **Opciones.** Binaria `{auto | grande}`. "auto" delega al router por
   capacidad, que elige E2B/E4B con fallback grande. El admin no elige el tier.
4. **Precedencia.** *La realidad manda; la flag decide solo cuando hay elección.*
   Server-only/escrituras → siempre servidor (offline = encolado). Offline +
   read-only capaz → on-device sobre cache con banner, aunque la flag diga
   grande. Online → la flag decide.
5. **OCR.** Server-only con selector `{gemma (default) | openai}` +
   **fallback automático** al otro modelo si la llamada primaria falla. Ambos
   por OpenRouter. Default `google/gemma-4-31b-it`.
6. **Defaults.** `grande` en todo; on-device opt-in. El offline de lectura se
   preserva por la regla de precedencia, no por el default.
7. **Gobernanza.** Editan `admin` y `gerente`; sin auditoría/traza en esta
   iteración.

### Modelos de servidor (OpenRouter)

| Rol | Modelo |
|---|---|
| Supervisor (routing) | `google/gemma-4-12b-it` |
| Subagentes (razonamiento) | `google/gemma-4-31b-it` |
| OCR (visión) | `google/gemma-4-31b-it` |
| OCR fallback | `openai/gpt-4o` |

### Esquema `feature_flags`

```json
{
  "supervisor":   "auto | grande",
  "conciliacion": "auto | grande",
  "cashflow":     "auto | grande",
  "ingesta":      "grande",
  "ocr":          "gemma | openai"
}
```

## Consequences

**Positivas**
- Ahorro de costo y latencia cuando on-device está activo; experiencia offline
  de solo lectura para consultas (cashflow/conciliación) sin romper la calidad
  online por defecto.
- El OCR gana una red de seguridad ante la incertidumbre de soporte de
  `image_url` de Gemma 4 en OpenRouter.
- La lógica de decisión es una función pura y testeable, separada del motor.

**Negativas / riesgos**
- **Los pesos no se distribuyen con la app.** Ambos tiers quedan inactivos
  hasta que se publiquen los modelos y se apunten las env vars. Es intencional
  (un bundle de ~1 GB no puede ir en el repo) pero significa que "on-device"
  no funciona out-of-the-box: sin configurar, "auto" cae a servidor.
- **El fileset WASM de MediaPipe (79 MB)** se copia de `node_modules` a
  `public/mediapipe-wasm` en `pre{dev,build}` (`scripts/copy-mediapipe-wasm.mjs`,
  gitignoreado) y se sirve desde `/mediapipe-wasm`. El service worker lo cachea
  **en runtime, bajo demanda** (ver más abajo) — nunca en el precache.
- **Cross-origin isolation (COOP/COEP) es opt-in.** Si un runtime requiere
  `SharedArrayBuffer`, hay que activar
  `NEXT_PUBLIC_ENABLE_CROSS_ORIGIN_ISOLATION`, lo que rompe recursos
  cross-origin sin cabecera CORP (verificar Supabase Storage antes).
- **La cancelación no cubre el prefill.** `cancelProcessing()` de MediaPipe
  interrumpe el decoding, no la inicialización ni el prefill.
- El data-plane offline (IndexedDB) ya existe — ver sección propia abajo. Su
  límite real no es técnico sino de alcance: la copia local es **parcial y de
  solo lectura**.
- **Sin validar en hardware real.** Los umbrales de memoria que deciden E2B vs
  E4B (`maxStorageBufferBindingSize` ≥ 512 MB / 1 GB) son heurísticos y no se
  han calibrado contra dispositivos concretos.
- Verificar en runtime que `google/gemma-4-31b-it` acepta `image_url` en
  OpenRouter; si no, el fallback OpenAI cubre pero conviene medir calidad de
  visión sobre comprobantes peruanos.
- Sin traza de placement (Q7): depurar "¿por qué corrió local?" es manual por
  ahora.

## Implementation

- `apps/api/app/core/config.py` — IDs de modelos Gemma 4 + OCR + fallback.
- `supabase/migrations/00016_tenant_settings.sql` — tabla + RLS + backfill.
- `apps/api/app/core/feature_flags.py` — catálogo, defaults, lectura por tenant,
  `resolve_ocr_models`.
- `apps/api/app/ingest/ocr.py` — OCR con selección por flag + fallback.
- `apps/web/src/lib/feature-flags.ts` — schema, defaults, read/write Supabase.
- `apps/web/src/lib/model-router.ts` — capacidad WebGPU, precedencia,
  `routeAndRun()` (regla de fallback centralizada).
- `apps/web/src/lib/ondevice/` — motores de inferencia:
  - `types.ts` — interfaz `OnDeviceEngine` + plantilla de chat Gemma.
  - `model-cache.ts` — Cache API con descarga por streaming (habilita offline).
  - `litert-e2b.ts` — E2B vía `@mediapipe/tasks-genai` (LiteRT-LM).
  - `transformers-e4b.ts` — E4B vía `@huggingface/transformers` (ONNX/WebGPU).
  - `index.ts` — registry de singletons por tier.
- `apps/web/src/components/ondevice-model-manager.tsx` — descarga/purga del
  modelo local con progreso (el paso operativo que habilita el offline).
- `apps/web/src/app/(main)/(sistema)/configuracion/page.tsx` — UI "MODELOS DE IA".
- `apps/web/next.config.ts` — `serverExternalPackages` para mantener WASM/ONNX
  fuera del bundle de servidor; COOP/COEP opt-in.
- `apps/web/.env.local.example` — env vars de pesos y runtime.

### Nota: por qué E4B usa `pipeline("text-generation")`

El model card de `onnx-community/gemma-4-E4B-it-ONNX` documenta
`AutoProcessor` + `Gemma4ForConditionalGeneration`. **No seguimos ese camino a
propósito.** Los repos ONNX son multimodales (`embed_tokens`,
`decoder_model_merged`, `vision_encoder`, `audio_encoder`), y Transformers.js
activa `textOnly` en `resolveTypeConfig` solo cuando la clase resuelta termina
en `ForCausalLM` y el checkpoint declara `ForConditionalGeneration`. Con
`pipeline("text-generation")` se cumple esa condición y se descargan **solo las
dos sesiones de texto**; cargando la clase del model card se descargarían
además los encoders de visión y audio, inútiles aquí (el OCR es de servidor).
`Gemma4ForCausalLM` es una subclase vacía de `Gemma4ForConditionalGeneration`,
así que no se pierde capacidad. Documentado en el encabezado de
`transformers-e4b.ts` para que no se "corrija" al camino del model card.

### Pesos de referencia (verificados 2026-07-25, públicos y sin gating)

| Tier | Origen | Tamaño |
|---|---|---|
| E2B `.task` | `litert-community/gemma-4-E2B-it-litert-lm` → `gemma-4-E2B-it-web.task` | 2 GB |
| E4B `.task` | `litert-community/gemma-4-E4B-it-litert-lm` → `gemma-4-E4B-it-web.task` | 2.96 GB |
| E4B ONNX | `onnx-community/gemma-4-E4B-it-ONNX` | por sesión |

La etiqueta de HF dice Apache-2.0, pero los pesos de Gemma suelen regirse por
los *Gemma Terms of Use*: **revisar antes de uso comercial**. Dado el tamaño,
la recomendación operativa es tratar el on-device como **desktop-first** y
dejar móvil en servidor (basta con no definir `..._E2B_MODEL_URL`).

### PWA / Service worker (Serwist)

`src/app/sw.ts` → `public/sw.js` (gitignoreado), vía `@serwist/next`.
Desactivado en `next dev` salvo `NEXT_PUBLIC_ENABLE_SW=true`, para no servir
chunks obsoletos durante el desarrollo. `reloadOnOnline: false`: recargar al
recuperar red destruiría lo que el usuario esté escribiendo.

**Las reglas de Crece van ANTES de `defaultCache`** (gana la primera que
coincide), porque `defaultCache` trae catch-alls (`others`, `cross-origin`) que
de otro modo capturarían tráfico que no debe cachearse ahí:

| Regla | Estrategia | Motivo |
|---|---|---|
| Pesos de modelos (`.task`/`.litertlm`/`.onnx`, hosts HF, URL configurada) | `NetworkOnly` | `model-cache.ts` ya los cachea; duplicar GB reventaría la cuota |
| Supabase (auth + PostgREST) | `NetworkOnly` | **Seguridad**: tokens y filas de un tenant en un cache compartido podrían servirse a otro perfil del mismo dispositivo |
| Backend FastAPI y `/api/*` | `NetworkOnly` | Mismo motivo |
| `.wasm` same-origin (MediaPipe 79 MB + ONNX Runtime 24 MB) | `CacheFirst` | Habilita arrancar el motor sin red; versionados por build |

**Precache:** `globPublicPatterns` es una **allowlist** (`*.png`, `icons/**`…),
no `**/*`. Con el default, los 79 MB de `public/mediapipe-wasm/` entraban al
precache y *todo* visitante los descargaba al instalar el SW, aunque nunca
usara on-device. La allowlist falla en cerrado: un asset pesado nuevo en
`public/` no se precachea solo. Precache resultante: **16 MB** (shell de la
app, sin comprimir), 0 entradas `.wasm`.

Fallback offline en `/~offline`; manifest en `src/app/manifest.ts`.

**Pendiente:** los iconos PWA. El manifest referencia `/icons/icon-192.png`,
`icon-512.png` y `icon-maskable-512.png`, que **aún no existen** — el favicon
actual es de 56x47. Sin ellos la app funciona offline pero **no es
instalable**: los navegadores exigen 192 y 512. Es un entregable de diseño.

### Data-plane offline (IndexedDB)

`apps/web/src/lib/offline/` — espejo acotado y de **solo lectura** de los datos
del tenant, consultable con **el mismo `QuerySpec`** que usa el servidor. Es lo
que le da al asistente offline algo *de dónde* responder, dado que el service
worker deliberadamente no cachea Supabase.

| Archivo | Rol |
|---|---|
| `schema.ts` | Espejo del allowlist de `query_builder.py` + config de sync |
| `db.ts` | IndexedDB, **una base por tenant** |
| `query-executor.ts` | `QuerySpec` → filas, misma semántica que el servidor |
| `sync.ts` | Descarga desde Supabase con tope por tabla |

**Aislamiento por tenant.** Una base de datos *por tenant*
(`krece-offline-v1-<tenantId>`), no una compartida con filtro `tenant_id`. En
una PYME el dispositivo compartido es la norma; un filtro olvidado filtraría el
libro de una empresa al siguiente usuario. Bases separadas hacen ese fallo
imposible y convierten el logout en un `deleteDB`. Las filas igual llevan
`tenant_id` y el ejecutor lo revalida (defensa en profundidad). `signOut()`
borra todas las bases offline antes de limpiar el estado.

**Tablas replicadas:** `comprobantes`, `bank_movements`, `reconciliations`,
`contactables`. Quedan fuera `export_jobs` (inútil sin red) y
`reconciliation_lines` — esta última **no tiene columna `tenant_id`** (el acceso
va por su padre `reconciliations`), así que no puede acotarse por tenant en el
cliente. *Nota:* eso implica que el query builder del servidor, que aplica
`.eq("tenant_id", ...)` incondicionalmente, tampoco puede consultarla — **bug
preexistente del servidor**, no introducido aquí.

**Truncamiento: un total mal es peor que no responder.** Cada tabla tiene tope
(5000 filas; 2000 en contactables). Si se alcanza, la tabla queda marcada
`truncated` y el ejecutor **rechaza agregados** sobre ella
(`OfflineDataIncompleteError`), porque una suma sobre un libro parcial
**subreporta dinero en silencio** — inaceptable en un producto contable.
Listados y filtros sí se permiten, marcados como parciales. Se puede forzar con
`allowTruncatedAggregates`, solo si la UI lo etiqueta como aproximado.

**Sync:** reemplazo completo por tabla, secuencial. No incremental: sin un feed
de borrados del servidor, un merge dejaría filas ya eliminadas arriba viviendo
en local y sesgando totales. Usa la sesión del usuario, así que **RLS** es quien
acota — el cliente nunca ve la service-role key.

**Pruebas — `pnpm test:offline`** (`scripts/test-offline-parity.mjs`): extrae
por AST el `_group_and_aggregate` real de `query_builder.py` (sin importar el
módulo ni sus dependencias) y compara contra el ejecutor local corriendo sobre
`fake-indexeddb`. Cubre nulls, ceros, negativos y claves ausentes, más el
rechazo de agregados truncados, el aislamiento entre tenants y el allowlist.
**10/10 en verde, paridad exacta.** Si alguien edita el query builder del
servidor y la semántica diverge, esta prueba lo detecta.

*Divergencia conocida:* si una columna numérica llegara como string, el Python
lanza `TypeError` y el JS coacciona con `Number()`. PostgREST devuelve `numeric`
como número, así que no ocurre en la práctica; queda anotado.

### Asistente conectado al router

`OfflineAwareChatTransport` (`apps/web/src/lib/offline-transport.ts`) envuelve
—no reemplaza— al `DefaultChatTransport`. Online, el comportamiento es idéntico
al anterior: SSE contra `/api/chat`, supervisor completo, 15 herramientas,
memoria y trazas. Sin red, `offline-chat.ts` corre el turno local:

> pregunta → **QuerySpec** (modelo on-device) → IndexedDB → respuesta redactada

El modelo nunca escribe SQL: emite el mismo spec declarativo que valida el
servidor. Si no puede interpretarlo, si la pregunta cae fuera del alcance local,
o si el agregado se rechaza por copia parcial, **lo dice** en vez de inventar.
La UI muestra un distintivo "modo local".

**Desviación deliberada de la decisión Q4.** Q4 dice que estando online la flag
decide el placement, así que `auto` correría on-device. Eso asumía que ambos
placements son equivalentes — **no lo son**: la ruta local es un modo reducido
(una consulta declarativa sobre una copia parcial, sin SIRE, sin OCR, sin
escrituras). Honrar `auto` online degradaría el asistente en silencio, así que
la ruta local se usa **solo cuando no hay red**. La flag sigue gobernando los
componentes donde ambos placements sí son equivalentes.

### Estado

Typecheck y build de producción limpios (TS 5.9.3, Next 15.5.19, 0 warnings).
Migración `00016_tenant_settings.sql` aplicada. La ejecución on-device no se ha
probado en un navegador con pesos reales — ver riesgos arriba.
