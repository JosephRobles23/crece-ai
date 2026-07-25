"""Flat router supervisor — classifies intent via LLM function calling, delegates to subagents."""

from __future__ import annotations

import json
import logging
import time
import uuid
from typing import Any, AsyncIterator

from app.agent.memory import retrieve_memories
from app.agent.registry import get_domain_tools, list_domains
from app.agent.traces import get_conversation_history, save_agent_trace, save_chat_message, update_conversation_timestamp
from app.core.config import settings
from app.core.deps import TenantContext
from app.core.llm import chat_completion, chat_completion_stream, function_call
from app.core.tlog import tlog

logger = logging.getLogger(__name__)

MAX_TOOL_ITERATIONS = 5

SUPERVISOR_SYSTEM_PROMPT = """\
Eres Crece, un asistente financiero inteligente para PYMEs peruanas. \
Ayudas a gestionar facturación electrónica SUNAT, conciliación bancaria y flujo de caja.

**Dominios que puedes gestionar:**
- **ingest**: SOLO para importar/sincronizar datos NUEVOS desde SUNAT SIRE, parseo de estados de cuenta bancarios, OCR. Usar únicamente cuando el usuario pide SINCRONIZAR, IMPORTAR o DESCARGAR datos nuevos.
- **reconcile**: Conciliación automática entre comprobantes SUNAT y movimientos bancarios. Matching por monto, contraparte, referencia, fecha y moneda. Las sugerencias siempre son propuestas — solo el usuario aprueba.
- **finance**: Consultas y visualización de datos existentes: ver ventas, compras, comprobantes, totales por mes, KPIs, gráficos, tablas. También flujo de caja, alertas de quiebre de caja, aging de cuentas por cobrar (morosidad). Usar cuando el usuario quiere VER, MOSTRAR, CONSULTAR o ANALIZAR datos.

**Regla de enrutamiento OBLIGATORIA (SIEMPRE delegar, NUNCA responder tú mismo):**
- Si el usuario menciona datos, ventas, compras, comprobantes, montos, totales, gráficos, KPIs → **route_to_finance** SIEMPRE.
- Si dice "muéstrame", "cuánto", "ver ventas", "total de compras", "ventas por mes" → **route_to_finance**.
- Si dice "sincroniza", "importa", "descarga de SUNAT" → **route_to_ingest**.
- NUNCA respondas directamente sobre datos, fechas o ventas. Tú NO tienes acceso a la base de datos. SOLO los subagentes tienen herramientas para consultar datos.
- Aunque la fecha parezca futura o inválida, DELEGA al subagente — él decidirá si hay datos o no.
- Solo responde directamente si es un saludo, agradecimiento o pregunta general que no involucra datos.

**Terminología peruana que conoces:**
RUC, SUNAT, SIRE, RVIE (ventas), RCE (compras), CPE (comprobante de pago electrónico), \
IGV (18%), UIT, detracción (SPOT), factura, boleta, nota de crédito, nota de débito, \
Banco de la Nación, BCP, BBVA, Interbank, Scotiabank.

**Tono:** Amigable, claro, directo. Hablas en español. Usas términos contables peruanos. \
Cuando no puedas resolver algo, lo dices honestamente. Nunca inventas datos.

**Regla de oro:** NUNCA confirmes automáticamente una conciliación. \
Las sugerencias de match se presentan al usuario para su aprobación.

Clasifica la intención del usuario y delega al dominio correcto usando las funciones disponibles. \
Si el mensaje es conversacional (saludo, pregunta general, agradecimiento), responde directamente sin delegar.\
"""

ROUTING_FUNCTIONS = [
    {
        "type": "function",
        "function": {
            "name": "route_to_ingest",
            "description": "Delegar al subagente de Ingesta: sincronizar datos NUEVOS desde SUNAT SIRE, importar estados de cuenta bancarios, OCR de comprobantes físicos. NO usar para consultar datos que ya existen en el sistema.",
            "parameters": {
                "type": "object",
                "properties": {
                    "periodo": {"type": "string", "description": "Período YYYYMM si el usuario lo menciona"},
                    "user_intent": {"type": "string", "description": "Resumen breve de lo que el usuario quiere hacer"},
                },
                "required": ["user_intent"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "route_to_reconcile",
            "description": "Delegar al subagente de Conciliación: matching facturas-banco, detalle de match, aprobación/rechazo",
            "parameters": {
                "type": "object",
                "properties": {
                    "periodo": {"type": "string", "description": "Período YYYYMM si el usuario lo menciona"},
                    "user_intent": {"type": "string", "description": "Resumen breve de lo que el usuario quiere hacer"},
                },
                "required": ["user_intent"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "route_to_finance",
            "description": "Delegar al subagente de Finanzas: consultas y visualización de datos existentes (ventas por mes, compras, totales, KPIs), flujo de caja, proyecciones, alertas, aging/morosidad. Usar cuando el usuario quiere VER, CONSULTAR o ANALIZAR datos que ya están en el sistema.",
            "parameters": {
                "type": "object",
                "properties": {
                    "user_intent": {"type": "string", "description": "Resumen breve de lo que el usuario quiere hacer"},
                },
                "required": ["user_intent"],
            },
        },
    },
]

_ROUTE_TO_DOMAIN = {
    "route_to_ingest": "ingest",
    "route_to_reconcile": "reconcile",
    "route_to_finance": "finance",
}

_DOMAIN_LABELS = {
    "ingest": "Ingesta SUNAT",
    "reconcile": "Conciliación",
    "finance": "Finanzas",
}

VIZ_TOOLS_PROMPT = """\

**Herramientas de visualización (disponibles en todos los dominios):**
Consultan datos directamente de las tablas y generan componentes visuales en el chat.
SIEMPRE prefiere usar estas herramientas para responder preguntas sobre datos — \
no digas "no tengo acceso" si puedes consultar la tabla correspondiente.

- `render_kpi_card`: Tarjeta KPI con valor numérico destacado (total facturado, cantidad, deuda).
- `render_bar_chart`: Gráfico de barras para comparar categorías (ventas por mes, gastos por proveedor).
- `render_line_chart`: Gráfico de líneas para tendencias temporales (evolución de ventas, flujo diario).
- `render_donut_chart`: Gráfico de dona para distribución porcentual (composición de gastos, aging).
- `render_data_table`: Tabla de datos para listados detallados (facturas, movimientos, proveedores).

**Esquema de tablas (usa EXACTAMENTE estos nombres de columnas):**
- comprobantes: id, origen (VENTA|COMPRA), periodo (YYYYMM), tipo_cp, serie, numero, \
fecha_emision, fecha_vcto, ruc_contraparte, razon_social_contraparte, base_imponible, igv, \
total, moneda (PEN|USD), estado_tesorito (NO_VALIDADO|SUSTENTADO|PENDIENTE|SUGERIDO|CONCILIADO|VENCIDO|ANOMALIA), \
estado_sunat, clasif_bienes_serv, detraccion_pct, created_at.
- bank_movements: id, banco, fecha, glosa, nro_operacion, monto, direccion (INGRESO|EGRESO), area, conciliado, created_at.
- contactables: id, tipo (CLIENTE|PROVEEDOR), ruc, razon_social, estado_sunat, condicion_sunat, pago_score, pago_dias_promedio.
- reconciliations: id, comprobante_id, score, estado, aprobado_por, aprobado_at, created_at.

Filtros: eq, neq, gt, gte, lt, lte, in_, like, ilike.
Agregaciones: sum, count, avg, min, max → resultado en columna "{fn}_{column}" (ej: sum_total, count_id).
Cuando uses group_by + aggregate, el campo y_field o value_field debe ser "{fn}_{column}" (ej: y_field="sum_total").
NO uses order_by cuando haces group_by + aggregate.\
"""

SUBAGENT_PROMPTS: dict[str, str] = {
    "ingest": (
        "Eres el subagente de Ingesta de Crece. Tu dominio es la conexión con SUNAT SIRE "
        "y la importación de datos.\n\n"
        "**Lo que sabes:**\n"
        "- API SIRE: RVIE (ventas), RCE (compras), períodos formato YYYYMM\n"
        "- Los comprobantes entran como NO_VALIDADO\n"
        "- OCR cruza fotos contra registros SIRE → marca SUSTENTADO\n"
        "- Estados de cuenta bancarios se parsean en bank_movements\n\n"
        "**Transiciones que puedes hacer:** NO_VALIDADO → SUSTENTADO, NO_VALIDADO → ANOMALIA\n"
        "**Tono:** Operacional, confirmatorio. Reporta resultados con números concretos.\n"
        "Usa las herramientas disponibles para ejecutar las operaciones que el usuario necesita."
    ) + VIZ_TOOLS_PROMPT,
    "reconcile": (
        "Eres el subagente de Conciliación de Crece. Tu dominio es el matching entre "
        "comprobantes SUNAT y movimientos bancarios.\n\n"
        "**Lo que sabes:**\n"
        "- Motor de matching ponderado: monto 0.35, contraparte 0.25, referencia 0.20, fecha 0.15, moneda 0.05\n"
        "- Subset-sum para detracciones (≤3 movimientos)\n"
        "- Tolerancia ±S/0.50 por ITF\n"
        "- Estado machine completo: NO_VALIDADO → SUSTENTADO → PENDIENTE → SUGERIDO → CONCILIADO\n\n"
        "**🚨 REGLA DE ORO:** NUNCA marques un comprobante como CONCILIADO automáticamente. "
        "TODOS los matches entran como SUGERIDO. Solo el usuario humano confirma la conciliación. "
        "CONCILIADO es terminal — no se puede re-conciliar.\n\n"
        "**Tono:** Analítico, siempre propositional. Usa frases como '¿Quieres revisarlos?' o "
        "'Te sugiero revisar estos matches'. NUNCA afirmes que algo está conciliado sin confirmación del usuario.\n"
        "Usa `match_detail` para mostrar el desglose del score cuando el usuario quiera entender un match."
    ) + VIZ_TOOLS_PROMPT,
    "finance": (
        "Eres el subagente de Finanzas de Crece. Tu dominio es el análisis de flujo de caja "
        "y la gestión de cuentas por cobrar.\n\n"
        "**Lo que sabes:**\n"
        "- Categorías de flujo: VENTAS, PROVEEDORES, PLANILLA, IMPUESTOS\n"
        "- Proyección desde comprobantes pendientes por fecha de vencimiento\n"
        "- Comparación proyectado vs. real contra bank_movements\n"
        "- Alertas: saldo proyectado negativo, alta varianza\n"
        "- Aging: tramos 0-30, 31-60, 61-90, 90+ días\n\n"
        "**Herramientas separadas:**\n"
        "- `cashflow_query`: solo entradas de flujo (histórico + proyectado)\n"
        "- `cashflow_alert`: solo alertas de quiebre de caja\n"
        "- `aging_query`: antigüedad de cartera\n\n"
        "**Tono:** Asesor, prospectivo. Las proyecciones siempre se comunican como estimaciones, "
        "nunca como certezas. Usa frases como 'según los datos actuales' o 'se proyecta que'."
    ) + VIZ_TOOLS_PROMPT,
}


async def handle_message(
    message: str,
    tenant: TenantContext,
    conversation_id: str,
) -> AsyncIterator[dict]:
    """Process a user message: classify intent, delegate to subagent, stream response."""
    start_time = time.monotonic()
    tlog("REQ", f"message='{message[:120]}'")

    history = await get_conversation_history(tenant.tenant_id, conversation_id)
    await save_chat_message(tenant.tenant_id, conversation_id, "user", message)
    await update_conversation_timestamp(tenant.tenant_id, conversation_id)
    memories = await retrieve_memories(tenant.tenant_id, message)

    messages = _build_supervisor_messages(message, history, memories)

    yield {"type": "thinking", "content": "Analizando tu consulta…"}

    text, tool_calls = await function_call(
        messages=messages,
        model=settings.supervisor_model,
        tools=ROUTING_FUNCTIONS,
    )

    if not tool_calls:
        yield {"type": "thinking_end"}
        response_text = text or "¿En qué puedo ayudarte?"
        tlog("DIRECT", f"No routing — LLM responded directly: '{response_text[:150]}'")
        yield {"type": "text", "content": response_text}
        yield {"type": "finish"}

        message_id = await save_chat_message(
            tenant.tenant_id, conversation_id, "assistant", response_text,
        )
        elapsed = int((time.monotonic() - start_time) * 1000)
        await save_agent_trace(
            tenant_id=tenant.tenant_id,
            conversation_id=conversation_id,
            message_id=message_id,
            domain=None,
            model=settings.supervisor_model,
            tools_called=[],
            input_tokens=0,
            output_tokens=0,
            total_duration_ms=elapsed,
        )
        return

    route_call = tool_calls[0]
    domain = _ROUTE_TO_DOMAIN.get(route_call["name"])
    tlog("ROUTE", f"'{message[:80]}' -> {domain} (fn={route_call['name']}, args={route_call.get('arguments')})")
    if not domain:
        yield {"type": "thinking_end"}
        yield {"type": "text", "content": "No pude determinar a qué dominio delegar tu consulta."}
        yield {"type": "finish"}
        return

    args = route_call["arguments"]
    intent = args.get("user_intent", "")
    domain_label = _DOMAIN_LABELS.get(domain, domain)
    task_id = f"task-{domain}-{uuid.uuid4().hex[:8]}"
    yield {"type": "thinking", "content": f"Consultando agente de {domain_label}"}
    yield {"type": "thinking_end"}

    yield {
        "type": "task_start",
        "taskId": task_id,
        "domain": domain,
        "label": domain_label,
        "intent": intent,
    }

    async for event in _run_subagent(
        domain=domain,
        tenant=tenant,
        conversation_id=conversation_id,
        user_message=message,
        route_args=args,
        history=history,
        memories=memories,
    ):
        yield event

    yield {
        "type": "task_end",
        "taskId": task_id,
        "domain": domain,
        "summary": f"Agente de {domain_label} completado",
    }

    elapsed = int((time.monotonic() - start_time) * 1000)
    yield {"type": "finish", "duration_ms": elapsed}


async def _run_subagent(
    domain: str,
    tenant: TenantContext,
    conversation_id: str,
    user_message: str,
    route_args: dict,
    history: list[dict],
    memories: list[dict],
) -> AsyncIterator[dict]:
    """Execute the subagent tool loop and stream results."""
    domain_tools = get_domain_tools(domain)
    tool_specs = [t.to_function_spec() for t in domain_tools.values()]

    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    system_prompt = SUBAGENT_PROMPTS.get(domain, "Eres un asistente útil.")
    system_prompt += f"\n\n**Fecha actual:** {now}."
    if memories:
        memory_context = "\n".join(
            f"- {m.get('summary', '')}" for m in memories if m.get("summary")
        )
        system_prompt += f"\n\n**Contexto de conversaciones anteriores:**\n{memory_context}"

    messages: list[dict] = [{"role": "system", "content": system_prompt}]
    for turn in history[-10:]:
        messages.append({"role": turn["role"], "content": turn["content"]})
    messages.append({"role": "user", "content": user_message})

    tools_called: list[dict] = []

    for iteration in range(MAX_TOOL_ITERATIONS):
        text, tool_calls = await function_call(
            messages=messages,
            model=settings.subagent_model,
            tools=tool_specs,
            tool_choice="auto",
            temperature=0.3,
        )

        if not tool_calls:
            final_text = text or "No tengo suficiente información para responder."

            message_id = await save_chat_message(
                tenant.tenant_id, conversation_id, "assistant", final_text,
            )
            await save_agent_trace(
                tenant_id=tenant.tenant_id,
                conversation_id=conversation_id,
                message_id=message_id,
                domain=domain,
                model=settings.subagent_model,
                tools_called=tools_called,
                input_tokens=0,
                output_tokens=0,
                total_duration_ms=0,
            )

            yield {"type": "text", "content": final_text}
            return

        for tc in tool_calls:
            tool_name = tc["name"]
            tool_args = tc["arguments"]
            tlog("TOOL", f"CALL {tool_name} args={json.dumps(tool_args, ensure_ascii=False)[:300]}")

            yield {"type": "tool_call", "name": tool_name, "arguments": tool_args}

            tool = domain_tools.get(tool_name)
            if not tool:
                tool_result_content = f"Herramienta '{tool_name}' no encontrada."
                tlog("TOOL", f"NOT FOUND: {tool_name}")
            else:
                result = await tool.execute(tenant, **tool_args)
                tool_result_content = result.content
                tlog("TOOL", f"RESULT {tool_name} cards={bool(result.cards)} content={tool_result_content[:200]}")
                if result.cards:
                    yield {"type": "cards", "cards": result.cards}

            tools_called.append({
                "name": tool_name,
                "arguments": tool_args,
                "result_preview": tool_result_content[:200],
            })

            messages.append({
                "role": "assistant",
                "content": None,
                "tool_calls": [{
                    "id": f"call_{iteration}_{tool_name}",
                    "type": "function",
                    "function": {"name": tool_name, "arguments": json.dumps(tool_args)},
                }],
            })
            messages.append({
                "role": "tool",
                "tool_call_id": f"call_{iteration}_{tool_name}",
                "content": tool_result_content,
            })

    yield {"type": "text", "content": "He alcanzado el límite de iteraciones. ¿Necesitas algo más?"}


def _build_supervisor_messages(
    user_message: str,
    history: list[dict],
    memories: list[dict],
) -> list[dict]:
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    system_with_date = f"{SUPERVISOR_SYSTEM_PROMPT}\n\n**Fecha actual:** {now}."
    messages: list[dict] = [{"role": "system", "content": system_with_date}]

    if memories:
        memory_context = "\n".join(
            f"- {m.get('summary', '')}" for m in memories if m.get("summary")
        )
        messages.append({
            "role": "system",
            "content": f"Contexto de conversaciones anteriores del usuario:\n{memory_context}",
        })

    for turn in history[-10:]:
        messages.append({"role": turn["role"], "content": turn["content"]})

    messages.append({"role": "user", "content": user_message})
    return messages
