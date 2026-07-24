"""Semantic memory — conversation summaries embedded via OpenAI text-embedding-3-small."""

from __future__ import annotations

import httpx

from supabase import create_client

from app.core.config import settings


EMBEDDING_MODEL = "text-embedding-3-small"
EMBEDDING_DIMENSIONS = 1536


async def generate_embedding(text: str) -> list[float]:
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(
            "https://api.openai.com/v1/embeddings",
            headers={"Authorization": f"Bearer {settings.openai_api_key}"},
            json={"model": EMBEDDING_MODEL, "input": text},
        )
        resp.raise_for_status()
        return resp.json()["data"][0]["embedding"]


async def summarize_conversation(messages: list[dict]) -> str:
    from app.core.llm import chat_completion

    turns = "\n".join(f"{m['role']}: {m['content']}" for m in messages)
    result = await chat_completion(
        messages=[
            {"role": "system", "content": "Resume esta conversación en 2-3 oraciones en español. Captura los temas clave, decisiones tomadas y cualquier dato importante mencionado."},
            {"role": "user", "content": turns},
        ],
        model=settings.supervisor_model,
        max_tokens=256,
    )
    return result["choices"][0]["message"]["content"]


async def store_memory(
    tenant_id: str, conversation_id: str, summary: str,
) -> None:
    embedding = await generate_embedding(summary)
    sb = create_client(settings.supabase_url, settings.supabase_service_role_key)
    sb.table("memory_embeddings").insert({
        "tenant_id": tenant_id,
        "conversation_id": conversation_id,
        "summary": summary,
        "embedding": embedding,
    }).execute()


async def retrieve_memories(
    tenant_id: str, query: str, top_k: int = 5,
) -> list[dict]:
    if not settings.openai_api_key:
        return []
    try:
        embedding = await generate_embedding(query)
        sb = create_client(settings.supabase_url, settings.supabase_service_role_key)
        result = sb.rpc("match_memories", {
            "p_tenant_id": tenant_id,
            "p_embedding": embedding,
            "p_limit": top_k,
        }).execute()
        return result.data or []
    except Exception:
        return []
