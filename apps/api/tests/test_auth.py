"""Tests for the /me endpoint and auth middleware."""

import os

from fastapi.testclient import TestClient
import jwt

from app.main import app

client = TestClient(app)

# Deterministic test tenant from seed.sql
TENANT_A_ID = "a1111111-1111-1111-1111-111111111111"
TEST_JWT_SECRET = "test-secret-for-unit-tests"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _make_token(payload: dict, secret: str = TEST_JWT_SECRET) -> str:
    return jwt.encode(payload, secret, algorithm="HS256")


# ---------------------------------------------------------------------------
# Tests — no token / invalid token → 401
# ---------------------------------------------------------------------------


class TestAuthRejectsUnauthenticated:
    """Requests without a valid token must be rejected."""

    def test_no_token_returns_401(self):
        from app.core.config import settings
        settings.dev_mode = False
        os.environ["SUPABASE_JWT_SECRET"] = TEST_JWT_SECRET
        response = client.get("/me")
        assert response.status_code == 401
        assert "Missing" in response.json()["detail"] or "invalid" in response.json()["detail"]

    def test_invalid_token_returns_401(self):
        from app.core.config import settings
        settings.dev_mode = False
        os.environ["SUPABASE_JWT_SECRET"] = TEST_JWT_SECRET
        response = client.get("/me", headers={"Authorization": "Bearer not-a-real-jwt"})
        assert response.status_code == 401

    def test_expired_token_returns_401(self):
        from app.core.config import settings
        settings.dev_mode = False
        os.environ["SUPABASE_JWT_SECRET"] = TEST_JWT_SECRET
        token = _make_token({"sub": "user-123", "exp": 1})  # expired in 1970
        response = client.get("/me", headers={"Authorization": f"Bearer {token}"})
        assert response.status_code == 401

    def test_token_missing_sub_returns_401(self):
        from app.core.config import settings
        settings.dev_mode = False
        os.environ["SUPABASE_JWT_SECRET"] = TEST_JWT_SECRET
        token = _make_token({"aud": "authenticated"})  # no "sub"
        response = client.get("/me", headers={"Authorization": f"Bearer {token}"})
        assert response.status_code == 401


# ---------------------------------------------------------------------------
# Tests — DEV_MODE with X-Tenant-Id header
# ---------------------------------------------------------------------------


class TestDevMode:
    """In DEV_MODE the X-Tenant-Id header bypasses JWT validation."""

    def test_dev_mode_with_tenant_header(self):
        from app.core.config import settings
        settings.dev_mode = True
        response = client.get(
            "/me",
            headers={
                "X-Tenant-Id": TENANT_A_ID,
                "X-User-Id": "dev-user-1",
                "X-Role": "admin",
            },
        )
        assert response.status_code == 200
        body = response.json()
        assert body["tenant_id"] == TENANT_A_ID
        assert body["user_id"] == "dev-user-1"
        assert body["role"] == "admin"

    def test_dev_mode_defaults(self):
        from app.core.config import settings
        settings.dev_mode = True
        response = client.get(
            "/me",
            headers={"X-Tenant-Id": TENANT_A_ID},
        )
        assert response.status_code == 200
        body = response.json()
        assert body["user_id"] == "dev-user"
        assert body["role"] == "admin"

    def test_dev_mode_missing_tenant_header_returns_401(self):
        from app.core.config import settings
        settings.dev_mode = True
        response = client.get("/me")
        assert response.status_code == 401
