import logging

logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)

import os

from fastapi import Depends, FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

from app.core.tlog import _LOG_PATH, tlog

from app.agent.router import router as chat_router
from app.approvals.router import router as approvals_router
from app.core.deps import TenantContext, get_current_tenant
from app.finance.router import router as finance_router
from app.ingest.router import router as ingest_router
from app.reconcile.router import router as reconcile_router
from app.captura.router import router as captura_router
from app.reports.router import router as reports_router

app = FastAPI(
    title="Krece API",
    description="SaaS de gestión financiera para PYMEs peruanas",
    version="0.1.0",
)

_cors_origins = [
    "http://localhost:3000",
]
if os.getenv("CORS_ORIGINS"):
    _cors_origins.extend(os.getenv("CORS_ORIGINS").split(","))

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat_router)
app.include_router(ingest_router)
app.include_router(captura_router)
app.include_router(reconcile_router)
app.include_router(approvals_router)
app.include_router(finance_router)
app.include_router(reports_router)


@app.on_event("startup")
async def _on_startup():
    tlog("APP", f"KRECE API STARTED | log file: {_LOG_PATH}")
    from app.captura.router import recover_stuck_documents
    await recover_stuck_documents()


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/me")
async def me(tenant: TenantContext = Depends(get_current_tenant)):
    return {
        "user_id": tenant.user_id,
        "tenant_id": tenant.tenant_id,
        "role": tenant.role,
    }


@app.get("/api/debug/logs")
async def debug_logs(lines: int = Query(default=50, le=500)):
    if not _LOG_PATH.exists():
        return {"lines": [], "path": str(_LOG_PATH)}
    all_lines = _LOG_PATH.read_text(encoding="utf-8").splitlines()
    return {"lines": all_lines[-lines:], "path": str(_LOG_PATH)}
