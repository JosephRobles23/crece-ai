"""JWT validation and tenant context extraction for Supabase Auth."""

from __future__ import annotations

import base64
import json
from dataclasses import dataclass

import jwt as pyjwt
from jwt.exceptions import PyJWTError

from fastapi import HTTPException, Request, status

from app.core.config import settings


@dataclass
class TenantContext:
    """Authenticated user context injected into every protected endpoint."""

    user_id: str
    tenant_id: str
    role: str


# ---------------------------------------------------------------------------
# Supabase JWT validation
# ---------------------------------------------------------------------------

_ALGORITHM = "HS256"


def _get_jwt_secret() -> str:
    """Return the Supabase JWT secret used to verify tokens."""
    secret = settings.supabase_jwt_secret
    if not secret:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="SUPABASE_JWT_SECRET is not configured",
        )
    return secret


async def _resolve_tenant(user_id: str) -> TenantContext:
    """Look up the profiles table to find the tenant for *user_id*.

    In production this would query Supabase via the service-role client.
    For Sprint 0 we keep it simple: if a Supabase URL is configured we
    attempt the lookup; otherwise we return a placeholder.
    """
    if settings.supabase_url and settings.supabase_service_role_key:
        try:
            from supabase import create_client

            sb = create_client(settings.supabase_url, settings.supabase_service_role_key)
            response = (
                sb.table("profiles")
                .select("tenant_id, role")
                .eq("id", user_id)
                .single()
                .execute()
            )
            data = response.data
            if not data:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="User profile not found — no tenant assigned",
                )
            return TenantContext(
                user_id=user_id,
                tenant_id=data["tenant_id"],
                role=data.get("role", "viewer"),
            )
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to resolve tenant: {exc}",
            ) from exc

    # Fallback when Supabase is not configured — return a stub context.
    return TenantContext(user_id=user_id, tenant_id="unknown", role="viewer")


async def get_current_tenant(request: Request) -> TenantContext:
    """FastAPI dependency — validate JWT and return the tenant context.

    When ``DEV_MODE=true`` is set, an ``X-Tenant-Id`` header can be used
    instead of a real JWT token to simplify local development.
    """
    dev_mode = settings.dev_mode

    if dev_mode:
        return await _get_current_tenant_dev(request)

    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization header",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = auth_header.removeprefix("Bearer ").strip()
    secret = _get_jwt_secret()

    try:
        payload = pyjwt.decode(token, secret, algorithms=[_ALGORITHM], options={"verify_aud": False})
    except PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired token: {exc}",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    user_id: str | None = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token payload missing 'sub' claim",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return await _resolve_tenant(user_id)


# ---------------------------------------------------------------------------
# Dev-mode bypass
# ---------------------------------------------------------------------------


async def _get_current_tenant_dev(request: Request) -> TenantContext:
    """Dev-only dependency: accept ``X-Tenant-Id`` header or fall back to JWT."""
    tenant_id = request.headers.get("X-Tenant-Id")
    if tenant_id:
        user_id = request.headers.get("X-User-Id", "dev-user")
        role = request.headers.get("X-Role", "admin")
        return TenantContext(user_id=user_id, tenant_id=tenant_id, role=role)

    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.removeprefix("Bearer ").strip()
        try:
            parts = token.split(".")
            if len(parts) == 3:
                payload_b64 = parts[1] + "=" * (-len(parts[1]) % 4)
                payload = json.loads(base64.urlsafe_b64decode(payload_b64))
                user_id = payload.get("sub")
                if user_id:
                    return await _resolve_tenant(user_id)
        except Exception:
            pass

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="DEV_MODE: provide X-Tenant-Id header or a valid Bearer token",
    )
