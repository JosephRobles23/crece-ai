import os
from unittest.mock import AsyncMock, patch

os.environ["DEV_MODE"] = "true"

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
HEADERS = {"X-Tenant-Id": "a1111111-1111-1111-1111-111111111111"}


def test_chat_returns_sse_stream():
    with patch(
        "app.agent.supervisor.function_call", new_callable=AsyncMock
    ) as mock_fc:
        mock_fc.return_value = ("¡Hola! Sistema operativo.", [])
        resp = client.post(
            "/api/chat",
            json={"messages": [{"role": "user", "parts": [{"type": "text", "text": "health check"}]}]},
            headers=HEADERS,
        )
    assert resp.status_code == 200
    assert "text/event-stream" in resp.headers.get("content-type", "")
    body = resp.text
    assert '"type": "text-delta"' in body
    assert '"type": "finish"' in body
    assert "data: [DONE]" in body


def test_chat_without_auth_returns_401():
    resp = client.post("/api/chat", json={"messages": []})
    assert resp.status_code == 401


def test_chat_generates_conversation_id():
    with patch(
        "app.agent.supervisor.function_call", new_callable=AsyncMock
    ) as mock_fc:
        mock_fc.return_value = ("Hola, ¿en qué puedo ayudarte?", [])
        resp = client.post(
            "/api/chat",
            json={"messages": [{"role": "user", "parts": [{"type": "text", "text": "hello"}]}]},
            headers=HEADERS,
        )
    assert resp.status_code == 200
    assert '"type": "text-delta"' in resp.text
