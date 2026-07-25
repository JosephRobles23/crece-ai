"""Per-tenant AI model feature flags.

These flags decide, per component, whether work prefers on-device inference
(Gemma E2B/E4B in the browser) or the server "grande" models. This module is
the *server* side: it reads the tenant's flags and resolves which server model
a server-side component (notably OCR) should use.

Design decisions (grilling 2026-07-25):
  - Q1: per-tenant product setting, stored in Supabase ``tenant_settings``.
  - Q2: per-component, options constrained to what is physically possible.
  - Q3: placement flags are binary {auto | grande}; the device picks E2B/E4B.
  - Q4: reality wins — server-only/writes always run server-side.
  - Q5: OCR is a server-model selector {gemma | openai} + automatic fallback.
  - Q6: default posture is "grande" everywhere; on-device is opt-in.

The frontend owns the placement decision (on-device vs. server) because only
the browser knows device capability and online/offline state. The backend only
needs the OCR selector and the "grande" model IDs, which come from settings.
"""

from __future__ import annotations

import logging

from app.core.config import settings

logger = logging.getLogger(__name__)

# Flaggable components and their allowed values. Kept in sync with the frontend
# catalog in ``apps/web/src/lib/feature-flags.ts`` and the migration comment in
# ``supabase/migrations/00016_tenant_settings.sql``.
PLACEMENT_COMPONENTS = ("supervisor", "conciliacion", "cashflow")  # {auto|grande}
SERVER_ONLY_COMPONENTS = ("ingesta",)  # locked to "grande"
OCR_COMPONENT = "ocr"  # {gemma|openai}

# Default posture (Q6): grande everywhere; OCR defaults to gemma (Q5 directive).
DEFAULT_FLAGS: dict[str, str] = {
    "supervisor": "grande",
    "conciliacion": "grande",
    "cashflow": "grande",
    "ingesta": "grande",
    "ocr": "gemma",
}


def get_tenant_flags(tenant_id: str) -> dict[str, str]:
    """Return the tenant's feature flags, merged over defaults.

    Reads via the service-role client (bypasses RLS — this runs server-side on
    behalf of an already-authenticated tenant). Falls back to defaults on any
    error or when Supabase is not configured, so a missing settings row never
    breaks ingestion.
    """
    flags = dict(DEFAULT_FLAGS)

    if not (settings.supabase_url and settings.supabase_service_role_key):
        return flags

    try:
        from supabase import create_client

        sb = create_client(settings.supabase_url, settings.supabase_service_role_key)
        response = (
            sb.table("tenant_settings")
            .select("feature_flags")
            .eq("tenant_id", tenant_id)
            .maybe_single()
            .execute()
        )
        data = getattr(response, "data", None)
        if data and isinstance(data.get("feature_flags"), dict):
            flags.update({k: v for k, v in data["feature_flags"].items() if isinstance(v, str)})
    except Exception as exc:  # pragma: no cover - defensive, never block OCR
        logger.warning("Could not load tenant_settings for %s: %s", tenant_id, exc)

    return flags


def resolve_ocr_models(flags: dict[str, str]) -> tuple[str, str]:
    """Return ``(primary_model, fallback_model)`` for the OCR vision call.

    The tenant flag selects the primary server model; the other one is always
    the automatic fallback used when the primary call fails (Q5).
    """
    choice = (flags.get(OCR_COMPONENT) or DEFAULT_FLAGS[OCR_COMPONENT]).lower()
    if choice == "openai":
        return settings.ocr_fallback_model, settings.ocr_model
    return settings.ocr_model, settings.ocr_fallback_model
