"""SUNAT OAuth2 client with per-tenant token cache.

Obtains a Bearer token from api-seguridad.sunat.gob.pe and caches it
in memory until it expires.  Credentials are read from the
sunat_credentials table (stored encrypted at rest).
"""

from __future__ import annotations

import asyncio
import logging
from datetime import UTC, datetime, timedelta
from typing import NamedTuple

import httpx

logger = logging.getLogger(__name__)

_SUNAT_TOKEN_URL = (
    "https://api-seguridad.sunat.gob.pe/v1/clientessol/{client_id}/oauth2/token/"
)
_SCOPE = "https://api-sire.sunat.gob.pe"

# In-memory cache: tenant_id -> _CachedToken
_token_cache: dict[str, _CachedToken] = {}


class _CachedToken(NamedTuple):
    access_token: str
    expires_at: datetime


class SunatAuthError(Exception):
    """Raised when SUNAT authentication fails."""


class SunatAuthClient:
    """Fetches and caches the SUNAT OAuth2 access token for one tenant."""

    def __init__(self, tenant_id: str) -> None:
        self._tenant_id = tenant_id

    async def get_token(self) -> str:
        """Return a valid Bearer token, refreshing if expired."""
        cached = _token_cache.get(self._tenant_id)
        now = datetime.now(tz=UTC)
        if cached and cached.expires_at > now + timedelta(seconds=30):
            return cached.access_token

        creds = await self._load_credentials()
        token, expires_in = await self._fetch_token(creds)

        _token_cache[self._tenant_id] = _CachedToken(
            access_token=token,
            expires_at=now + timedelta(seconds=expires_in - 60),
        )
        return token

    async def _load_credentials(self) -> dict[str, str]:
        """Read decrypted credentials from sunat_credentials table."""
        from app.core.config import settings as _s
        if _s.sunat_mock:
            return {
                "client_id": "mock-client-id",
                "client_secret": "mock-client-secret",
                "ruc": "20512345678",
                "usuario_sol": "MODDATOS",
                "clave_sol": "MODDATOS",
            }

        def _fetch_from_db() -> dict[str, str]:
            """Run synchronous Supabase queries in a thread (keeps asyncio event loop free)."""
            from supabase import create_client
            from app.core.config import settings as _cfg

            sb = create_client(_cfg.supabase_url, _cfg.supabase_service_role_key)

            resp = (
                sb.table("sunat_credentials")
                .select("client_id_enc, client_secret_enc, usuario_sol_enc, clave_sol_enc, tenants(ruc)")
                .eq("tenant_id", self._tenant_id)
                .eq("is_active", True)
                .single()
                .execute()
            )
            row = resp.data
            if not row:
                raise SunatAuthError(
                    f"No active SUNAT credentials for tenant {self._tenant_id}"
                )

            tenant_info = row.get("tenants") or {}
            ruc = tenant_info.get("ruc", "")

            if not ruc:
                t = sb.table("tenants").select("ruc").eq("id", self._tenant_id).single().execute()
                ruc = (t.data or {}).get("ruc", "")

            usuario_sol = row["usuario_sol_enc"]
            full_username = f"{ruc}{usuario_sol}" if ruc else usuario_sol
            logger.warning("SUNAT auth: username=%s (ruc=%s sol=%s)", full_username, ruc, usuario_sol)

            return {
                "client_id": row["client_id_enc"],
                "client_secret": row["client_secret_enc"],
                "usuario_sol": full_username,
                "clave_sol": row["clave_sol_enc"],
            }

        try:
            return await asyncio.wait_for(
                asyncio.to_thread(_fetch_from_db),
                timeout=10.0,
            )
        except asyncio.TimeoutError as exc:
            raise SunatAuthError("Timed out loading SUNAT credentials from database") from exc
        except SunatAuthError:
            raise
        except Exception as exc:
            raise SunatAuthError(f"Could not load SUNAT credentials: {exc}") from exc

    async def _fetch_token(self, creds: dict[str, str]) -> tuple[str, int]:
        """POST to SUNAT security endpoint and return (access_token, expires_in)."""
        from app.core.config import settings as _s
        if _s.sunat_mock:
            return ("mock-access-token", 3600)

        url = _SUNAT_TOKEN_URL.format(client_id=creds["client_id"])
        logger.info(
            "SUNAT auth attempt | url=%s | client_id=%s",
            url,
            creds["client_id"],
        )
        data = {
            "grant_type": "password",
            "scope": _SCOPE,
            "client_id": creds["client_id"],
            "client_secret": creds["client_secret"],
            "username": creds["usuario_sol"],
            "password": creds["clave_sol"],
        }

        async with httpx.AsyncClient(timeout=15) as client:
            try:
                resp = await client.post(url, data=data)
            except httpx.RequestError as exc:
                raise SunatAuthError(f"Network error reaching SUNAT: {exc}") from exc

        if resp.status_code != 200:
            try:
                body_text = resp.text[:500]
            except Exception:
                body_text = "<unreadable>"
            username_used = creds.get("usuario_sol", "?")
            logger.error(
                "SUNAT auth failed %s | url=%s | username=%s | body=%s",
                resp.status_code,
                url,
                username_used,
                body_text,
            )
            raise SunatAuthError(
                f"SUNAT returned {resp.status_code} (username={username_used}): {body_text}"
            )

        try:
            body = resp.json()
        except Exception as exc:
            raise SunatAuthError(f"SUNAT response not valid JSON: {resp.text[:200]}") from exc

        token = body.get("access_token")
        expires_in = int(body.get("expires_in", 3600))

        if not token:
            raise SunatAuthError("SUNAT response missing access_token")

        return token, expires_in
