# Deploy del backend API a Cloud Run

Runbook para desplegar `apps/api` (FastAPI) como servicio de Cloud Run en el proyecto GCP compartido.

| | |
|---|---|
| **Proyecto GCP** | `tesorito-500301` (nombre: Tesorito, número: 880034316764) |
| **Región** | `us-central1` |
| **Servicio** | `crece-api` |
| **Artifact Registry** | `us-central1-docker.pkg.dev/tesorito-500301/crece-api` |
| **Servicio hermano** | `tesorito-api` (mismo proyecto, misma instancia de Supabase) |

> El nombre del servicio **no puede** ser `Crece`: Cloud Run solo acepta minúsculas, dígitos y guiones, empezando por letra.

**Requisitos previos:** Docker corriendo, `gcloud` instalado, y permisos de `roles/run.admin` + `roles/artifactregistry.writer` en el proyecto.

> **Todos los comandos de esta guía van en una sola línea.** Pégalos completos, sin cortar.
>
> Todos llevan `--project` explícito. Es deliberado: el error más común de este runbook es que `gcloud` quede apuntando a otro proyecto y devuelva una cascada de `PERMISSION_DENIED` que parece falta de permisos. Ver *Troubleshooting*.

---

## 1. Login y proyecto

```bash
gcloud auth login
```

Sin navegador disponible: `gcloud auth login --no-launch-browser`

```bash
gcloud config set project tesorito-500301
```

```bash
gcloud config get-value project
```

Si ese último comando no imprime `tesorito-500301`, ve a *Troubleshooting* antes de continuar.

## 2. Variables de entorno

Se pierden al abrir una terminal nueva. Si retomas el runbook más tarde, vuelve a ejecutar esta línea.

```bash
export PROJECT=tesorito-500301 REGION=us-central1 SERVICE=crece-api REPO=crece-api IMAGE=us-central1-docker.pkg.dev/tesorito-500301/crece-api/crece-api
```

```bash
echo "$PROJECT | $REGION | $SERVICE | $IMAGE"
```

## 3. Habilitar APIs — no hace falta

`tesorito-api` ya corre en este proyecto, así que Cloud Run, Artifact Registry y Secret Manager están habilitados. **Salta este paso.**

Si aun así lo intentas y falla con `AUTH_PERMISSION_DENIED`, es porque te falta `roles/serviceusage.serviceUsageAdmin` — un rol que no necesitas cuando las APIs ya están encendidas.

## 4. Configuración de referencia (`tesorito-api`)

Para reconfirmarla en cualquier momento:

```bash
gcloud run services describe tesorito-api --project="$PROJECT" --region="$REGION" --format="yaml(spec.template.spec.containers[0].env, spec.template.spec.serviceAccountName)"
```

Estado verificado a 2026-07-25:

| Variable | Origen | Nota |
|---|---|---|
| `DEV_MODE` | valor literal `'true'` | Ver §5 — decisión importante |
| `CORS_ORIGINS` | valor literal `https://tesorito-web-one.vercel.app` | |
| `SUPABASE_URL` | secreto `SUPABASE_URL:latest` | |
| `SUPABASE_ANON_KEY` | secreto `SUPABASE_ANON_KEY:latest` | Declarada en `config.py` pero el backend no la usa |
| `SUPABASE_SERVICE_ROLE_KEY` | secreto `SUPABASE_SERVICE_ROLE_KEY:latest` | |
| `SUPABASE_JWT_SECRET` | secreto `SUPABASE_JWT_SECRET:latest` | |
| `OPENROUTER_API_KEY` | secreto `OPENROUTER_API_KEY:latest` | |
| **`OPENAI_API_KEY`** | **ausente** | Ver §6 |

**Service account de runtime:** `880034316764-compute@developer.gserviceaccount.com` — la SA por defecto de Compute Engine del proyecto. Ya tiene acceso a los secretos.

## 5. Decisión previa: `DEV_MODE`

`tesorito-api` corre con `DEV_MODE=true`, y **no es un descuido: es funcionalmente necesario con el frontend actual.**

Con `DEV_MODE=true`, `_get_current_tenant_dev()` en `app/core/auth.py` acepta un header `X-Tenant-Id` **sin verificar ninguna firma** y asigna rol `admin` por defecto. Cuatro páginas del frontend dependen de eso porque mandan `X-Tenant-Id` y **ningún** `Authorization`:

- `app/(main)/(documentos)/comprobantes/page.tsx`
- `app/(main)/(documentos)/aprobaciones/page.tsx`
- `app/(main)/(finanzas)/flujo-de-caja/page.tsx`
- `app/(main)/(analisis)/reportes/page.tsx`

Con `DEV_MODE=false` esas cuatro responden **401** y quedan inutilizables. (`asistente`, `captura` e `inicio` sí mandan el JWT y siguen funcionando.)

| | `DEV_MODE=true` | `DEV_MODE=false` |
|---|---|---|
| App completa funcionando | ✅ | ❌ 4 páginas en 401 |
| Aislamiento entre tenants | ❌ cualquiera con la URL lee y escribe datos de cualquier tenant mandando un header | ✅ |

> ⚠️ **El riesgo es real, no teórico.** Todo el backend usa la service-role key de Supabase, así que el RLS no protege: el aislamiento es puramente aplicativo (`.eq("tenant_id", ...)`). Con `DEV_MODE=true` y la URL del servicio, un tercero lee y modifica datos de cualquier tenant sin autenticarse.

**Para la demo:** usa `DEV_MODE=true` (paridad con `tesorito-api`) y trata la URL del servicio como dato sensible — no la publiques.

**Para producción real:** primero arregla esas cuatro páginas para que envíen `Authorization: Bearer ${session.access_token}` igual que hace `asistente/page.tsx`, y recién entonces despliega con `DEV_MODE=false`.

## 6. `OPENAI_API_KEY`

`tesorito-api` no la tiene. Solo se usa para los *embeddings* de la memoria semántica (`text-embedding-3-small`, 1536d) en `app/agent/memory.py`.

Sin ella, `retrieve_memories()` corta en seco y devuelve `[]` (línea 58): el chat funciona igual, solo pierde el contexto de conversaciones anteriores. No rompe nada.

Comprueba si el secreto existe en el proyecto:

```bash
gcloud secrets list --project="$PROJECT" --format="value(name)"
```

Si aparece `OPENAI_API_KEY`, inclúyelo en el deploy (§9). Si **no** aparece y lo referencias igual, **el deploy falla** — Cloud Run no puede montar un secreto inexistente.

## 7. Repositorio en Artifact Registry

Propio, para que las imágenes de los dos servicios nunca se pisen.

```bash
gcloud artifacts repositories create "$REPO" --project="$PROJECT" --repository-format=docker --location="$REGION" --description="Imagenes del backend Crece"
```

```bash
gcloud artifacts repositories list --project="$PROJECT" --location="$REGION"
```

## 8. Service account de runtime

Reutiliza la de `tesorito-api`: ya tiene los permisos de Secret Manager resueltos.

```bash
export SA=880034316764-compute@developer.gserviceaccount.com
```

Es la SA por defecto de Compute Engine, que suele traer rol `Editor` — más privilegios de los necesarios. Aceptable para la demo. Para producción conviene una dedicada con solo `roles/secretmanager.secretAccessor`:

```bash
export SA="crece-api-run@$PROJECT.iam.gserviceaccount.com"
```

```bash
gcloud iam service-accounts create crece-api-run --project="$PROJECT" --display-name="Crece API runtime"
```

```bash
for S in SUPABASE_URL SUPABASE_ANON_KEY SUPABASE_SERVICE_ROLE_KEY SUPABASE_JWT_SECRET OPENROUTER_API_KEY; do gcloud secrets add-iam-policy-binding "$S" --project="$PROJECT" --member="serviceAccount:$SA" --role="roles/secretmanager.secretAccessor"; done
```

## 9. Build y push

```bash
gcloud auth configure-docker "$REGION-docker.pkg.dev" --quiet
```

```bash
cd ~/Projects/Crece/apps/api
```

```bash
export SHA=$(git rev-parse --short HEAD)
```

```bash
docker build --platform linux/amd64 -t "$IMAGE:$SHA" -t "$IMAGE:latest" .
```

```bash
docker push "$IMAGE:$SHA"
```

```bash
docker push "$IMAGE:latest"
```

```bash
cd ~/Projects/Crece
```

`--platform linux/amd64` no es opcional en Mac con Apple Silicon: sin eso se construye arm64 y Cloud Run falla con *"container failed to start"* sin más detalle.

## 10. Crear el servicio

Reemplaza `https://TU-APP.vercel.app` por el dominio real del frontend de Crece antes de ejecutar.

**Versión demo** (`DEV_MODE=true`, paridad con `tesorito-api`, sin `OPENAI_API_KEY`):

```bash
gcloud run deploy "$SERVICE" --project="$PROJECT" --image="$IMAGE:$SHA" --region="$REGION" --platform=managed --service-account="$SA" --allow-unauthenticated --memory=1Gi --cpu=1 --timeout=600 --max-instances=1 --set-env-vars="DEV_MODE=true,SUNAT_MOCK=false,CORS_ORIGINS=https://TU-APP.vercel.app" --set-secrets="SUPABASE_URL=SUPABASE_URL:latest,SUPABASE_ANON_KEY=SUPABASE_ANON_KEY:latest,SUPABASE_SERVICE_ROLE_KEY=SUPABASE_SERVICE_ROLE_KEY:latest,SUPABASE_JWT_SECRET=SUPABASE_JWT_SECRET:latest,OPENROUTER_API_KEY=OPENROUTER_API_KEY:latest"
```

**Versión endurecida** (`DEV_MODE=false`; requiere haber arreglado antes las 4 páginas de §5, y que exista el secreto `OPENAI_API_KEY`):

```bash
gcloud run deploy "$SERVICE" --project="$PROJECT" --image="$IMAGE:$SHA" --region="$REGION" --platform=managed --service-account="$SA" --allow-unauthenticated --memory=1Gi --cpu=1 --timeout=600 --max-instances=1 --set-env-vars="DEV_MODE=false,SUNAT_MOCK=false,CORS_ORIGINS=https://TU-APP.vercel.app" --set-secrets="SUPABASE_URL=SUPABASE_URL:latest,SUPABASE_ANON_KEY=SUPABASE_ANON_KEY:latest,SUPABASE_SERVICE_ROLE_KEY=SUPABASE_SERVICE_ROLE_KEY:latest,SUPABASE_JWT_SECRET=SUPABASE_JWT_SECRET:latest,OPENROUTER_API_KEY=OPENROUTER_API_KEY:latest,OPENAI_API_KEY=OPENAI_API_KEY:latest"
```

### Por qué cada flag

| Flag | Motivo |
|---|---|
| `--allow-unauthenticated` | El navegador llama directo a esta API. La autenticación real la hace el JWT de Supabase en `app/core/auth.py`, no IAM. |
| `--max-instances=1` | Decisión documentada del MVP. `sunat_auth._token_cache` es un dict en memoria del proceso y no hay lock distribuido por `conversation_id`. |
| `--timeout=600` | El chat responde por SSE; el default de 300 s puede cortar respuestas largas. |
| `--memory=1Gi` | El OCR carga imágenes en base64 y los reportes usan openpyxl/pdfplumber. 512 Mi queda justo. |
| *(sin `--port`)* | El `Dockerfile` respeta el `$PORT` que inyecta Cloud Run. `PORT` es variable reservada: no la pongas en `--set-env-vars`. |

Los modelos (`SUPERVISOR_MODEL`, `SUBAGENT_MODEL`, `OCR_MODEL`, `OCR_FALLBACK_MODEL`) tienen default en `app/core/config.py`; pásalos solo para sobrescribirlos.

## 11. Verificar

```bash
export URL=$(gcloud run services describe "$SERVICE" --project="$PROJECT" --region="$REGION" --format="value(status.url)")
```

```bash
echo "$URL"
```

```bash
curl -s "$URL/health"
```

Debe devolver `{"status":"ok"}`.

```bash
gcloud run services describe "$SERVICE" --project="$PROJECT" --region="$REGION" --format="value(spec.template.spec.containers[0].env)" | tr ',' '\n' | grep -i dev_mode
```

```bash
gcloud run services logs read "$SERVICE" --project="$PROJECT" --region="$REGION" --limit=50
```

En los logs debe aparecer `CRECE API STARTED`.

**Si la revisión no arranca** suele ser un secreto mal referenciado. El startup llama a `recover_stuck_documents()` y falla con:

```
supabase._sync.client.SupabaseException: supabase_url is required
ERROR: Application startup failed. Exiting.
```

La causa es que en `_ensure_storage_bucket()` el `try/except` envuelve la llamada de red pero `sb = _sb()` queda fuera. Cloud Run mantiene la revisión anterior sirviendo, así que no tumba nada, pero el deploy no toma efecto.

## 12. Conectar el frontend

En Vercel: `NEXT_PUBLIC_API_URL` = valor de `$URL`, y redeploy.

Si el dominio no coincide con `CORS_ORIGINS`:

```bash
gcloud run services update "$SERVICE" --project="$PROJECT" --region="$REGION" --update-env-vars="CORS_ORIGINS=https://tu-dominio-real.vercel.app"
```

`--update-env-vars` toca solo esa clave. **Nunca uses `--set-env-vars` para un ajuste puntual**: reemplaza el conjunto entero y borra el resto.

## 13. Rollback

```bash
gcloud run revisions list --service="$SERVICE" --project="$PROJECT" --region="$REGION"
```

```bash
gcloud run services update-traffic "$SERVICE" --project="$PROJECT" --region="$REGION" --to-revisions=REVISION-ANTERIOR=100
```

---

## Troubleshooting

### `PERMISSION_DENIED` mencionando otro proyecto

Síntoma típico:

```
ERROR: (gcloud.services.enable) [tu-correo@gmail.com] does not have permission to access projects instance [otro-proyecto]
ERROR: (gcloud.run.services.describe) PERMISSION_DENIED: Permission 'run.services.get' denied on resource 'namespaces/otro-proyecto/services/tesorito-api'
```

No es falta de permisos: `gcloud` apunta a otro proyecto. Pista para distinguirlo: si `gcloud projects list` funciona y muestra `tesorito-500301`, tu cuenta tiene acceso de sobra — el problema es solo el proyecto activo.

```bash
gcloud config get-value project
```

```bash
env | grep -iE "CLOUDSDK|GOOGLE_CLOUD"
```

Si `CLOUDSDK_CORE_PROJECT` o `GOOGLE_CLOUD_PROJECT` están exportadas, **pisan** a `gcloud config set project` y ganan siempre:

```bash
unset CLOUDSDK_CORE_PROJECT GOOGLE_CLOUD_PROJECT
```

```bash
grep -rn "CLOUDSDK_CORE_PROJECT\|GOOGLE_CLOUD_PROJECT" ~/.bashrc ~/.profile ~/.bash_profile 2>/dev/null
```

La solución definitiva es la que usa esta guía: `--project="$PROJECT"` explícito en cada comando.

### Falta de permisos real

```bash
gcloud projects get-iam-policy tesorito-500301 --flatten="bindings[].members" --filter="bindings.members:TU-CORREO@gmail.com" --format="value(bindings.role)"
```

Si no devuelve nada, pide al dueño del proyecto `roles/editor`, o como mínimo `roles/run.admin`, `roles/artifactregistry.admin` y `roles/iam.serviceAccountUser`.

### Cuenta equivocada

```bash
gcloud auth list
```

```bash
gcloud config set account TU-CORREO@gmail.com
```

### `container failed to start`

Dos causas frecuentes: imagen `arm64` construida en Mac sin `--platform linux/amd64`, o secretos mal referenciados (ver §11).

### El deploy falla al montar un secreto

Verifica que exista con el nombre exacto:

```bash
gcloud secrets list --project="$PROJECT" --format="value(name)"
```

---

## Notas de seguridad

Además de `DEV_MODE` (§5), hay dos endpoints sin autenticación — aceptables en demo, no en producción real:

- `GET /api/debug/logs` — expone el log del servidor, que incluye mensajes de usuario, argumentos de tools y filas de BD.
- `GET /api/reports/download/{job_id}` — cualquiera con el `job_id` descarga el xlsx.

`--max-instances=1` es suficiente para demo, insuficiente para tráfico real.

---

## Convivencia con `tesorito-api`

Los dos servicios viven en el mismo proyecto GCP y apuntan a la **misma instancia de Supabase**.

En GCP no chocan: servicios, repos de Artifact Registry y revisiones son independientes; los secretos se leen de forma concurrente y no destructiva. Comparten la SA por defecto de Compute, lo cual tampoco genera conflicto.

Lo que sí se comparte es la base de datos y el Storage:

- **Usa un `tenant_id` distinto** para Crece. Cada query filtra por `tenant_id` y las rutas de Storage van prefijadas por `{tenant_id}/`, así que no se cruzan.
- **`recover_stuck_documents()`** no filtra por tenant ni por servicio: en cada arranque en frío reencola todo `capture_documents` en `PROCESSING`. Por eso hay una ventana de `STUCK_AFTER_MINUTES = 15` en `app/captura/router.py` — sin ella, un arranque de `crece-api` reprocesaría documentos que `tesorito-api` tiene en vuelo, duplicando llamadas al modelo de visión.
- **La migración `00016_tenant_settings.sql` es aditiva** y segura de aplicar sobre la instancia compartida.

> ⚠️ **`supabase/migrations/00010_seed_joseph_robles.sql` es destructiva**: empieza con seis `delete from` sobre el tenant `3e1d0c0f-e566-46cb-96c9-65af539618f8` antes de repoblar. Y `supabase db reset` arrasa con todo. Sobre la instancia compartida: usa `db push`, nunca `reset`.

---

## Deploy automático por CI

Con el servicio ya creado, `.github/workflows/ci.yml` se encarga: cada push a `main` construye la imagen y hace `gcloud run deploy --image`, que **preserva** las env vars y secretos configurados en el paso 10.

Por eso el job de deploy pasa **solo `--image`**: `--set-env-vars` y `--set-secrets` reemplazan el conjunto completo, así que una lista parcial en CI borraría silenciosamente el resto (por ejemplo `SUPABASE_JWT_SECRET`) y rompería la autenticación.

**Antes de confiar en el push automático**, verifica que los secrets de GitHub `GCP_WORKLOAD_IDENTITY_PROVIDER` y `GCP_SERVICE_ACCOUNT` apunten a `tesorito-500301` y que esa service account tenga `roles/run.admin`, `roles/artifactregistry.writer` y `roles/iam.serviceAccountUser`. Si se crearon para el proyecto anterior (`krece-500301`), hay que rehacerlos.

**Estado del lint:** `apps/api` tiene ~153 hallazgos de ruff bajo la selección `E/F/I/UP/B/SIM` de `pyproject.toml`. El paso `Lint Python` está marcado `continue-on-error: true` para desbloquear el deploy; los hallazgos siguen visibles en los logs del job. Quitar esa marca cuando se limpie el backlog.
