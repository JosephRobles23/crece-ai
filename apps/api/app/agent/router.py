"""Chat endpoint — UI Message Stream Protocol (SSE).

Emits Server-Sent Events that DefaultChatTransport from ai@7.x parses
via parseJsonEventStream + uiMessageChunkSchema.
"""

import json
import logging
import traceback
import uuid

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse

from app.agent.supervisor import handle_message
from app.agent.traces import (
    ensure_conversation,
    get_conversation_messages_for_ui,
    list_conversations,
    update_conversation_timestamp,
)
from app.core.deps import TenantContext, get_current_tenant
from app.core.tlog import tlog

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/chat", tags=["chat"])

_DOMAIN_SUGGESTIONS: dict[str | None, list[str]] = {
    "finance": [
        "Muéstrame el aging de cuentas por cobrar",
        "¿Cuáles son mis facturas vencidas?",
        "Compara ventas vs compras este mes",
    ],
    "reconcile": [
        "¿Cuántos comprobantes están pendientes?",
        "Muéstrame las sugerencias de conciliación",
        "¿Cuál es mi tasa de conciliación?",
    ],
    "ingest": [
        "¿Cuántos comprobantes sincronizaste?",
        "Muéstrame las ventas del último mes",
        "Sincroniza mis compras de SUNAT",
    ],
    None: [
        "¿Cómo va mi flujo de caja este mes?",
        "Ejecuta la conciliación de mis comprobantes",
        "¿Cuál es el aging de mis cuentas por cobrar?",
        "Sincroniza mis comprobantes de ventas de SUNAT",
    ],
}


def _sse(data) -> str:
    return f"data: {json.dumps(data)}\n\n"


async def _stream_ui_protocol(
    user_message: str,
    conversation_id: str,
    tenant: TenantContext,
):
    msg_id = f"msg-{uuid.uuid4().hex[:8]}"
    tool_call_counter = 0
    text_started = False
    reasoning_id = None
    last_domain = None

    try:
        async for event in handle_message(user_message, tenant, conversation_id):
            event_type = event.get("type")

            if event_type == "thinking":
                if not reasoning_id:
                    reasoning_id = f"reasoning-{uuid.uuid4().hex[:8]}"
                    yield _sse({"type": "reasoning-start", "id": reasoning_id})
                yield _sse({"type": "reasoning-delta", "id": reasoning_id, "delta": event["content"] + "\n\n"})
                continue

            if event_type == "thinking_end":
                if reasoning_id:
                    yield _sse({"type": "reasoning-end", "id": reasoning_id})
                    reasoning_id = None
                continue

            if reasoning_id:
                yield _sse({"type": "reasoning-end", "id": reasoning_id})
                reasoning_id = None

            if event_type == "text":
                if not text_started:
                    yield _sse({"type": "text-start", "id": msg_id})
                    text_started = True
                yield _sse({"type": "text-delta", "id": msg_id, "delta": event["content"]})

            elif event_type == "task_start":
                if text_started:
                    yield _sse({"type": "text-end", "id": msg_id})
                    text_started = False
                    msg_id = f"msg-{uuid.uuid4().hex[:8]}"
                yield _sse({
                    "type": "tool-input-start",
                    "toolCallId": event["taskId"],
                    "toolName": event["domain"],
                })
                yield _sse({
                    "type": "tool-input-available",
                    "toolCallId": event["taskId"],
                    "toolName": event["domain"],
                    "input": {"intent": event.get("intent", ""), "label": event.get("label", "")},
                })

            elif event_type == "task_end":
                last_domain = event.get("domain")
                yield _sse({
                    "type": "tool-output-available",
                    "toolCallId": event["taskId"],
                    "output": event.get("summary", "Completado"),
                })

            elif event_type == "tool_call":
                if text_started:
                    yield _sse({"type": "text-end", "id": msg_id})
                    text_started = False
                    msg_id = f"msg-{uuid.uuid4().hex[:8]}"

                tool_call_counter += 1
                tc_id = f"call_{tool_call_counter}_{event['name']}"
                args = event.get("arguments", {})

                yield _sse({
                    "type": "tool-input-start",
                    "toolCallId": tc_id,
                    "toolName": event["name"],
                })
                yield _sse({
                    "type": "tool-input-available",
                    "toolCallId": tc_id,
                    "toolName": event["name"],
                    "input": args,
                })

            elif event_type == "tool_result":
                tc_id = event.get("toolCallId", f"call_{tool_call_counter}_{event.get('name', 'unknown')}")
                yield _sse({
                    "type": "tool-output-available",
                    "toolCallId": tc_id,
                    "output": event.get("result", ""),
                })

            elif event_type == "cards":
                if text_started:
                    yield _sse({"type": "text-end", "id": msg_id})
                    text_started = False
                    msg_id = f"msg-{uuid.uuid4().hex[:8]}"
                for card in event["cards"]:
                    tool_call_counter += 1
                    tc_id = f"viz_{tool_call_counter}_{card.get('type', 'chart')}"
                    tlog("SSE", f"viz-tool {tc_id} rows={len(card.get('data', []))}")
                    yield _sse({
                        "type": "tool-input-start",
                        "toolCallId": tc_id,
                        "toolName": f"render_{card['type']}",
                    })
                    yield _sse({
                        "type": "tool-input-available",
                        "toolCallId": tc_id,
                        "toolName": f"render_{card['type']}",
                        "input": {"title": card.get("title", ""), "config": card.get("config", {})},
                    })
                    yield _sse({
                        "type": "tool-output-available",
                        "toolCallId": tc_id,
                        "output": card,
                    })

            elif event_type == "finish":
                pass

        if text_started:
            yield _sse({"type": "text-end", "id": msg_id})

        suggestions = _DOMAIN_SUGGESTIONS.get(last_domain, _DOMAIN_SUGGESTIONS[None])
        yield _sse({"type": "data-suggestions", "data": suggestions})

        yield _sse({"type": "finish", "finishReason": "stop"})

    except Exception as exc:
        tlog("SSE", f"STREAM ERROR: {exc}\n{traceback.format_exc()}")
        if text_started:
            yield _sse({"type": "text-end", "id": msg_id})
        yield _sse({"type": "error", "errorText": f"Error interno: {exc}"})
        yield _sse({"type": "finish", "finishReason": "error"})

    yield "data: [DONE]\n\n"


@router.get("/conversations")
async def get_conversations(tenant: TenantContext = Depends(get_current_tenant)):
    conversations = await list_conversations(tenant.tenant_id)
    return {"conversations": conversations}


@router.get("/conversations/{conversation_id}/messages")
async def get_messages(
    conversation_id: str,
    tenant: TenantContext = Depends(get_current_tenant),
):
    messages = await get_conversation_messages_for_ui(tenant.tenant_id, conversation_id)
    return {"messages": messages}


@router.post("")
async def chat(request: Request, tenant: TenantContext = Depends(get_current_tenant)):
    body = await request.json()
    messages = body.get("messages", [])

    raw_id = body.get("id") or ""
    try:
        conversation_id = str(uuid.UUID(raw_id))
    except (ValueError, AttributeError):
        conversation_id = str(uuid.uuid5(uuid.NAMESPACE_URL, raw_id or uuid.uuid4().hex))

    user_message = ""
    for msg in reversed(messages):
        if msg.get("role") == "user":
            parts = msg.get("parts", [])
            if parts:
                user_message = " ".join(
                    part.get("text", "") for part in parts if part.get("type") == "text"
                )
            if not user_message:
                content = msg.get("content", "")
                if isinstance(content, list):
                    user_message = " ".join(
                        part.get("text", "") for part in content if part.get("type") == "text"
                    )
                elif isinstance(content, str):
                    user_message = content
            break

    user_message = user_message.strip()

    await ensure_conversation(tenant.tenant_id, conversation_id, user_message)

    return StreamingResponse(
        _stream_ui_protocol(user_message, conversation_id, tenant),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        },
    )
