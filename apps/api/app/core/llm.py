"""Thin async LLM client for OpenRouter — the only LLM gateway in Crece."""

from __future__ import annotations

import json
import logging
from typing import Any, AsyncIterator

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

OPENROUTER_BASE = "https://openrouter.ai/api/v1"


class LLMError(Exception):
    def __init__(self, status_code: int, body: str):
        self.status_code = status_code
        self.body = body
        super().__init__(f"OpenRouter {status_code}: {body}")


_client: httpx.AsyncClient | None = None


def _get_client() -> httpx.AsyncClient:
    global _client
    if _client is None:
        _client = httpx.AsyncClient(
            base_url=OPENROUTER_BASE,
            timeout=httpx.Timeout(60.0, connect=10.0),
            headers={
                "Authorization": f"Bearer {settings.openrouter_api_key}",
                "HTTP-Referer": "https://krece.app",
                "X-Title": "Crece",
            },
        )
    return _client


async def chat_completion(
    messages: list[dict],
    model: str | None = None,
    tools: list[dict] | None = None,
    tool_choice: str | None = None,
    temperature: float = 0.3,
    max_tokens: int = 4096,
) -> dict:
    """Non-streaming chat completion via OpenRouter."""
    model = model or settings.subagent_model
    payload: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    if tools:
        payload["tools"] = tools
    if tool_choice:
        payload["tool_choice"] = tool_choice

    client = _get_client()
    resp = await client.post("/chat/completions", json=payload)
    if resp.status_code != 200:
        raise LLMError(resp.status_code, resp.text)

    data = resp.json()
    return data


async def chat_completion_stream(
    messages: list[dict],
    model: str | None = None,
    tools: list[dict] | None = None,
    tool_choice: str | None = None,
    temperature: float = 0.3,
    max_tokens: int = 4096,
) -> AsyncIterator[dict]:
    """Streaming chat completion -- yields parsed SSE chunks."""
    model = model or settings.subagent_model
    payload: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
        "stream": True,
    }
    if tools:
        payload["tools"] = tools
    if tool_choice:
        payload["tool_choice"] = tool_choice

    client = _get_client()
    async with client.stream("POST", "/chat/completions", json=payload) as resp:
        if resp.status_code != 200:
            body = await resp.aread()
            raise LLMError(resp.status_code, body.decode())

        buffer = ""
        async for chunk in resp.aiter_text():
            buffer += chunk
            while "\n" in buffer:
                line, buffer = buffer.split("\n", 1)
                line = line.strip()
                if not line or line.startswith(":"):
                    continue
                if line == "data: [DONE]":
                    return
                if line.startswith("data: "):
                    try:
                        yield json.loads(line[6:])
                    except json.JSONDecodeError:
                        continue


async def function_call(
    messages: list[dict],
    model: str | None = None,
    tools: list[dict] | None = None,
    tool_choice: str | None = "auto",
    temperature: float = 0.0,
) -> tuple[str | None, list[dict]]:
    """Convenience wrapper: returns (text_content, tool_calls)."""
    model = model or settings.supervisor_model
    data = await chat_completion(
        messages=messages,
        model=model,
        tools=tools,
        tool_choice=tool_choice,
        temperature=temperature,
    )

    choice = data["choices"][0]
    message = choice["message"]

    text = message.get("content")
    raw_tool_calls = message.get("tool_calls") or []

    tool_calls = []
    for tc in raw_tool_calls:
        func = tc["function"]
        args = func.get("arguments", "{}")
        if isinstance(args, str):
            args = json.loads(args)
        tool_calls.append({"name": func["name"], "arguments": args})

    return text, tool_calls
