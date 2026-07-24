import os

os.environ["DEV_MODE"] = "true"

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
HEADERS = {"X-Tenant-Id": "a1111111-1111-1111-1111-111111111111"}


def test_chat_returns_sse_stream():
    resp = client.post(
        "/api/chat",
        json={"message": "health check"},
        headers=HEADERS,
    )
    assert resp.status_code == 200
    assert "text/event-stream" in resp.headers.get("content-type", "")
    body = resp.text
    assert "event: token" in body or "event:token" in body
    assert "event: done" in body or "event:done" in body


def test_chat_without_auth_returns_401():
    resp = client.post("/api/chat", json={"message": "hello"})
    assert resp.status_code == 401


def test_chat_generates_conversation_id():
    resp = client.post(
        "/api/chat",
        json={"message": "hello"},
        headers=HEADERS,
    )
    assert resp.status_code == 200
    assert "conversation_id" in resp.text
