# Deploy del backend API a Cloud Run

Runbook para desplegar `apps/api` (FastAPI) como servicio de Cloud Run en el proyecto GCP compartido.

| | |
|---|---|
| **Proyecto GCP** | `tesorito-500301` |
| **Región** | `us-central1` |
| **Servicio** | `crece-api` |
| **Artifact Registry** | `us-central1-docker.pkg.dev/tesorito-500301/crece-api` |
| **Servicio hermano** | `tesorito-api` (mismo proyecto, misma instancia de Supabase) |

> El nombre del servicio **no puede** ser `Crece`: Cloud Run solo acepta minúsculas, dígitos y guiones, empezando por letra.

**Requisitos previos:** Docker corriendo, `gcloud` instalado, y permisos de `roles/run.admin` + `roles/artifactregistry.writer` en el proyecto.

---

## 1. Login y variables

```bash
gcloud auth login
gcloud config set project tesorito-500301
gcloud config set run/region us-central1
```

Sin navegador disponible: `gcloud auth login --no-launch-browser`.

```bash
export PROJECT=tesorito-500301
export REGION=us-central1
export SERVICE=crece-api
export REPO=crece-api
export IMAGE="$REGION-docker.pkg.dev/$PROJECT/$REPO/$SERVICE"
```

## 2. Habilitar APIs

Idempotente; ya deberían estar activas por `tesorito-api`.

```bash
gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com
```

## 3. Copiar la configuración del servicio que ya funciona

Evita adivinar nombres de secretos: sácalos del servicio en producción.

```bash
gcloud run services describe tesorito-api --region="$REGION" \
  --format="yaml(spec.template.spec.containers[0].env, spec.template.spec.serviceAccountName)"
```

Guarda la salida. Da el mapeo exacto `VARIABLE → secreto:versión` y la service account de runtime.

## 4. Repositorio en Artifact Registry

Propio, para que las imágenes de los dos servicios nunca se pisen.

```bash
gcloud artifacts repositories create "$REPO" \
  --repository-format=docker --location="$REGION" \
  --description="Imágenes del backend Crece"
```

## 5. Service account de runtime

**Reutilizando la de `tesorito-api`** (más rápido; ya tiene acceso a los secretos):

```bash
export SA=$(gcloud run services describe tesorito-api --region="$REGION" \
  --format="value(spec.template.spec.serviceAccountName)")
echo "$SA"
```

**Creando una propia:**

```bash
export SA="crece-api-run@$PROJECT.iam.gserviceaccount.com"
gcloud iam service-accounts create crece-api-run --display-name="Crece API runtime"

for S in SUPABASE_URL SUPABASE_SERVICE_ROLE_KEY SUPABASE_JWT_SECRET OPENROUTER_API_KEY OPENAI_API_KEY; do
  gcloud secrets add-iam-policy-binding "$S" \
    --member="serviceAccount:$SA" --role="roles/secretmanager.secretAccessor"
done
```

## 6. Build y push

```bash
gcloud auth configure-docker "$REGION-docker.pkg.dev" --quiet

cd apps/api
export SHA=$(git rev-parse --short HEAD)
docker build --platform linux/amd64 -t "$IMAGE:$SHA" -t "$IMAGE:latest" .
docker push "$IMAGE:$SHA"
docker push "$IMAGE:latest"
cd ../..
```

`--platform linux/amd64` no es opcional en Mac con Apple Silicon: sin eso se construye arm64 y Cloud Run falla con *"container failed to start"* sin más detalle.

## 7. Crear el servicio

```bash
gcloud run deploy "$SERVICE" \
  --image="$IMAGE:$SHA" \
  --region="$REGION" --platform=managed \
  --service-account="$SA" \
  --allow-unauthenticated \
  --memory=1Gi --cpu=1 \
  --timeout=600 \
  --max-instances=1 \
  --set-env-vars="DEV_MODE=false,SUNAT_MOCK=false,CORS_ORIGINS=https://TU-APP.vercel.app" \
  --set-secrets="SUPABASE_URL=SUPABASE_URL:latest,SUPABASE_SERVICE_ROLE_KEY=SUPABASE_SERVICE_ROLE_KEY:latest,SUPABASE_JWT_SECRET=SUPABASE_JWT_SECRET:latest,OPENROUTER_API_KEY=OPENROUTER_API_KEY:latest,OPENAI_API_KEY=OPENAI_API_KEY:latest"
```

### Por qué cada flag

| Flag | Motivo |
|---|---|
| `--allow-unauthenticated` | El navegador llama directo a esta API. La autenticación real la hace el JWT de Supabase en `app/core/auth.py`, no IAM. |
| `--max-instances=1` | Decisión documentada del MVP. `sunat_auth._token_cache` es un dict en memoria del proceso y no hay lock distribuido por `conversation_id`. |
| `--timeout=600` | El chat responde por SSE; el default de 300 s puede cortar respuestas largas. |
| `--memory=1Gi` | El OCR carga imágenes en base64 y los reportes usan openpyxl/pdfplumber. 512 Mi queda justo. |
| `DEV_MODE=false` | Crítico. Ver §11. |
| *(sin `--port`)* | El `Dockerfile` respeta el `$PORT` que inyecta Cloud Run. `PORT` es variable reservada: no la pongas en `--set-env-vars`. |

Los modelos (`SUPERVISOR_MODEL`, `SUBAGENT_MODEL`, `OCR_MODEL`, `OCR_FALLBACK_MODEL`) tienen default en `app/core/config.py`; pásalos solo para sobrescribirlos.

## 8. Verificar

```bash
export URL=$(gcloud run services describe "$SERVICE" --region="$REGION" --format='value(status.url)')

curl -s "$URL/health"                                # → {"status":"ok"}
curl -s -o /dev/null -w '%{http_code}\n' "$URL/me"   # → 401 sin token (correcto)

gcloud run services describe "$SERVICE" --region="$REGION" \
  --format="value(spec.template.spec.containers[0].env)" | tr ',' '\n' | grep -i dev_mode

gcloud run services logs read "$SERVICE" --region="$REGION" --limit=50
```

En los logs debe aparecer `CRECE API STARTED`.

**Si la revisión no arranca** suele ser un secreto mal referenciado. El startup llama a `recover_stuck_documents()` y falla con:

```
supabase._sync.client.SupabaseException: supabase_url is required
ERROR: Application startup failed. Exiting.
```

La causa es que en `_ensure_storage_bucket()` el `try/except` envuelve la llamada de red pero `sb = _sb()` queda fuera. Cloud Run mantiene la revisión anterior sirviendo, así que no tumba nada, pero el deploy no toma efecto.

## 9. Conectar el frontend

En Vercel: `NEXT_PUBLIC_API_URL` = valor de `$URL`, y redeploy.

Si el dominio no coincide con `CORS_ORIGINS`:

```bash
gcloud run services update "$SERVICE" --region="$REGION" \
  --update-env-vars="CORS_ORIGINS=https://tu-dominio-real.vercel.app"
```

`--update-env-vars` toca solo esa clave. **Nunca uses `--set-env-vars` para un ajuste puntual**: reemplaza el conjunto entero y borra el resto.

## 10. Rollback

```bash
gcloud run revisions list --service="$SERVICE" --region="$REGION"
gcloud run services update-traffic "$SERVICE" --region="$REGION" \
  --to-revisions=REVISION-ANTERIOR=100
```

---

## 11. Notas de seguridad

**`DEV_MODE` debe ser `false`.** Con `true`, `_get_current_tenant_dev()` acepta un header `X-Tenant-Id` **sin verificar ninguna firma** y asigna rol `admin` por defecto. Como todo el backend usa la service-role key de Supabase, el RLS no protege: el aislamiento es puramente aplicativo. Cualquiera podría leer y escribir datos de cualquier tenant.

**Endpoints sin autenticación** (aceptables en demo, no en producción real):

- `GET /api/debug/logs` — expone el log del servidor, que incluye mensajes de usuario, argumentos de tools y filas de BD.
- `GET /api/reports/download/{job_id}` — cualquiera con el `job_id` descarga el xlsx.

**`--max-instances=1`** es suficiente para demo, insuficiente para tráfico real.

---

## 12. Convivencia con `tesorito-api`

Los dos servicios viven en el mismo proyecto GCP y apuntan a la **misma instancia de Supabase**.

En GCP no chocan: servicios, repos de Artifact Registry y revisiones son independientes; los secretos se leen de forma concurrente y no destructiva.

Lo que sí se comparte es la base de datos y el Storage:

- **Usa un `tenant_id` distinto** para Crece. Cada query filtra por `tenant_id` y las rutas de Storage van prefijadas por `{tenant_id}/`, así que no se cruzan.
- **`recover_stuck_documents()`** no filtra por tenant ni por servicio: en cada arranque en frío reencola todo `capture_documents` en `PROCESSING`. Por eso hay una ventana de `STUCK_AFTER_MINUTES = 15` en `app/captura/router.py` — sin ella, un arranque de `crece-api` reprocesaría documentos que `tesorito-api` tiene en vuelo, duplicando llamadas al modelo de visión.
- **La migración `00016_tenant_settings.sql` es aditiva** y segura de aplicar sobre la instancia compartida.

> ⚠️ **`supabase/migrations/00010_seed_joseph_robles.sql` es destructiva**: empieza con seis `delete from` sobre el tenant `3e1d0c0f-e566-46cb-96c9-65af539618f8` antes de repoblar. Y `supabase db reset` arrasa con todo. Sobre la instancia compartida: usa `db push`, nunca `reset`.

---

## 13. Deploy automático por CI

Con el servicio ya creado, `.github/workflows/ci.yml` se encarga: cada push a `main` construye la imagen y hace `gcloud run deploy --image`, que **preserva** las env vars y secretos configurados en el paso 7.

Por eso el job de deploy pasa **solo `--image`**: `--set-env-vars` y `--set-secrets` reemplazan el conjunto completo, así que una lista parcial en CI borraría silenciosamente el resto (por ejemplo `SUPABASE_JWT_SECRET`) y rompería la autenticación.

**Antes de confiar en el push automático**, verifica que los secrets de GitHub `GCP_WORKLOAD_IDENTITY_PROVIDER` y `GCP_SERVICE_ACCOUNT` apunten a `tesorito-500301` y que esa service account tenga `roles/run.admin`, `roles/artifactregistry.writer` y `roles/iam.serviceAccountUser`. Si se crearon para el proyecto anterior (`krece-500301`), hay que rehacerlos.

**Estado del lint:** `apps/api` tiene ~153 hallazgos de ruff bajo la selección `E/F/I/UP/B/SIM` de `pyproject.toml`. El paso `Lint Python` está marcado `continue-on-error: true` para desbloquear el deploy; los hallazgos siguen visibles en los logs del job. Quitar esa marca cuando se limpie el backlog.
