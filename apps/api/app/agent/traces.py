"""Chat message persistence, conversation management, and agent execution traces."""

from __future__ import annotations

from supabase import Client, create_client

from app.core.config import settings


def _sb() -> Client | None:
    """Return a Supabase client, or None if credentials aren't configured."""
    if not settings.supabase_url or not settings.supabase_service_role_key:
        return None
    return create_client(settings.supabase_url, settings.supabase_service_role_key)


async def ensure_conversation(
    tenant_id: str, conversation_id: str, title: str = "",
) -> dict:
    sb = _sb()
    if sb is None:
        return {"id": conversation_id, "title": title[:60] if title else ""}
    existing = (
        sb.table("conversations")
        .select("id, title")
        .eq("id", conversation_id)
        .eq("tenant_id", tenant_id)
        .execute()
    )
    if existing.data:
        return existing.data[0]

    result = sb.table("conversations").insert({
        "id": conversation_id,
        "tenant_id": tenant_id,
        "title": title[:60] if title else "",
    }).execute()
    return result.data[0]


async def update_conversation_timestamp(tenant_id: str, conversation_id: str) -> None:
    sb = _sb()
    if sb is None:
        return
    sb.table("conversations").update({
        "updated_at": "now()",
    }).eq("id", conversation_id).eq("tenant_id", tenant_id).execute()


async def set_conversation_title(
    tenant_id: str, conversation_id: str, title: str,
) -> None:
    sb = _sb()
    if sb is None:
        return
    sb.table("conversations").update({
        "title": title[:60],
    }).eq("id", conversation_id).eq("tenant_id", tenant_id).execute()


async def list_conversations(tenant_id: str, limit: int = 30) -> list[dict]:
    sb = _sb()
    if sb is None:
        return []
    result = (
        sb
        .table("conversations")
        .select("id, title, created_at, updated_at")
        .eq("tenant_id", tenant_id)
        .order("updated_at", desc=True)
        .limit(limit)
        .execute()
    )
    return result.data or []


async def save_chat_message(
    tenant_id: str, conversation_id: str, role: str, content: str,
) -> str:
    sb = _sb()
    if sb is None:
        return ""
    result = sb.table("chat_messages").insert({
        "tenant_id": tenant_id,
        "conversation_id": conversation_id,
        "role": role,
        "content": content,
    }).execute()
    return result.data[0]["id"]


async def save_agent_trace(
    tenant_id: str,
    conversation_id: str,
    message_id: str | None,
    domain: str | None,
    model: str,
    tools_called: list[dict],
    input_tokens: int,
    output_tokens: int,
    total_duration_ms: int,
    error: str | None = None,
) -> str:
    sb = _sb()
    if sb is None:
        return ""
    result = sb.table("agent_traces").insert({
        "tenant_id": tenant_id,
        "conversation_id": conversation_id,
        "message_id": message_id,
        "domain": domain,
        "model": model,
        "tools_called": tools_called,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "total_duration_ms": total_duration_ms,
        "error": error,
    }).execute()
    return result.data[0]["id"]


async def get_conversation_history(
    tenant_id: str, conversation_id: str, limit: int = 20,
) -> list[dict]:
    sb = _sb()
    if sb is None:
        return []
    result = (
        sb
        .table("chat_messages")
        .select("role, content")
        .eq("tenant_id", tenant_id)
        .eq("conversation_id", conversation_id)
        .order("created_at", desc=False)
        .limit(limit)
        .execute()
    )
    return result.data or []


async def get_conversation_messages_for_ui(
    tenant_id: str, conversation_id: str, limit: int = 50,
) -> list[dict]:
    sb = _sb()
    if sb is None:
        return []
    result = (
        sb
        .table("chat_messages")
        .select("id, role, content, created_at")
        .eq("tenant_id", tenant_id)
        .eq("conversation_id", conversation_id)
        .order("created_at", desc=False)
        .limit(limit)
        .execute()
    )
    messages = []
    for row in result.data or []:
        messages.append({
            "id": row["id"],
            "role": row["role"],
            "parts": [{"type": "text", "text": row["content"]}],
            "createdAt": row["created_at"],
        })
    return messages
