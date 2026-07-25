import pytest

from app.agent.base_tool import ToolResult
from app.agent.registry import _registry, discover_tools, get_tool, list_tools
from app.agent.supervisor import handle_message
from app.core.deps import TenantContext

TENANT = TenantContext(user_id="test-user", tenant_id="test-tenant", role="ADMIN")


@pytest.fixture(autouse=True)
def clear_registry():
    _registry.clear()
    yield
    _registry.clear()


def test_discover_finds_builtin_tools():
    tools = discover_tools()
    assert "health_check" in tools["agent"]
    assert "tenant_info" in tools["agent"]


def test_list_tools_returns_names_and_descriptions():
    result = list_tools()
    names = [t["name"] for t in result]
    assert "health_check" in names
    assert "tenant_info" in names


def test_get_tool_returns_tool():
    discover_tools()
    tool = get_tool("health_check")
    assert tool is not None
    assert tool.name == "health_check"


def test_get_tool_returns_none_for_unknown():
    discover_tools()
    assert get_tool("nonexistent") is None


@pytest.mark.asyncio
async def test_health_check_tool():
    discover_tools()
    tool = get_tool("health_check")
    result = await tool.execute(TENANT)
    assert isinstance(result, ToolResult)
    assert "operativo" in result.content.lower()


@pytest.mark.asyncio
async def test_tenant_info_tool():
    discover_tools()
    tool = get_tool("tenant_info")
    result = await tool.execute(TENANT)
    assert "test-tenant" in result.content
    assert result.data["tenant_id"] == "test-tenant"


async def _collect_text(message: str, conversation_id: str) -> str:
    chunks = []
    async for event in handle_message(message, TENANT, conversation_id):
        if event.get("type") == "text":
            chunks.append(event["content"])
    return "".join(chunks)


@pytest.mark.asyncio
async def test_supervisor_routes_health():
    from unittest.mock import AsyncMock, patch

    discover_tools()
    with patch(
        "app.agent.supervisor.function_call", new_callable=AsyncMock
    ) as mock_fc:
        mock_fc.side_effect = [
            (None, [{"name": "route_to_finance", "arguments": {"user_intent": "health check"}}]),
            (None, [{"name": "health_check", "arguments": {}}]),
            ("Sistema operativo. Todo funcionando correctamente.", []),
        ]
        text = await _collect_text("health check please", "conv-health")
    assert "operativo" in text.lower() or "health" in text.lower()


@pytest.mark.asyncio
async def test_supervisor_routes_tenant():
    from unittest.mock import AsyncMock, patch

    discover_tools()
    with patch(
        "app.agent.supervisor.function_call", new_callable=AsyncMock
    ) as mock_fc:
        mock_fc.side_effect = [
            (None, [{"name": "route_to_finance", "arguments": {"user_intent": "tenant info"}}]),
            (None, [{"name": "tenant_info", "arguments": {}}]),
            ("Tenant: test-tenant, Rol: ADMIN", []),
        ]
        text = await _collect_text("tenant info", "conv-tenant")
    assert "test-tenant" in text


@pytest.mark.asyncio
async def test_supervisor_default_response():
    from unittest.mock import AsyncMock, patch

    discover_tools()
    with patch(
        "app.agent.supervisor.function_call", new_callable=AsyncMock
    ) as mock_fc:
        mock_fc.return_value = (
            "Estas son las herramientas disponibles para ayudarte.",
            [],
        )
        text = await _collect_text("something random xyz", "conv-default")
    assert "herramientas" in text.lower() or "disponibles" in text.lower()


@pytest.mark.asyncio
async def test_cashflow_query_tool():
    from unittest.mock import patch
    discover_tools()
    tool = get_tool("cashflow_query")
    assert tool is not None
    assert tool.name == "cashflow_query"
    
    with patch("app.finance.router.fetch_bank_movements") as mock_bm, \
         patch("app.finance.router.fetch_comprobantes") as mock_comp, \
         patch("app.finance.router.fetch_partial_payments") as mock_parts:
        mock_bm.return_value = []
        mock_comp.return_value = []
        mock_parts.return_value = {}
        
        result = await tool.execute(TENANT)
        assert isinstance(result, ToolResult)
        assert "caja" in result.content.lower() or "flujo" in result.content.lower()


@pytest.mark.asyncio
async def test_aging_query_tool():
    from unittest.mock import patch
    discover_tools()
    tool = get_tool("aging_query")
    assert tool is not None
    assert tool.name == "aging_query"
    
    with patch("app.finance.router.fetch_bank_movements") as mock_bm, \
         patch("app.finance.router.fetch_comprobantes") as mock_comp, \
         patch("app.finance.router.fetch_partial_payments") as mock_parts:
        mock_bm.return_value = []
        mock_comp.return_value = []
        mock_parts.return_value = {}
        
        result = await tool.execute(TENANT)
        assert isinstance(result, ToolResult)
        assert "morosidad" in result.content.lower() or "aging" in result.content.lower()


@pytest.mark.asyncio
async def test_export_report_tool():
    import os
    from unittest.mock import patch
    discover_tools()
    tool = get_tool("export_report")
    assert tool is not None
    assert tool.name == "export_report"
    
    with patch("app.finance.router.fetch_bank_movements") as mock_bm, \
         patch("app.finance.router.fetch_comprobantes") as mock_comp, \
         patch("app.finance.router.fetch_partial_payments") as mock_parts, \
         patch.dict(os.environ, {"DEV_MODE": "true"}):
        mock_bm.return_value = []
        mock_comp.return_value = []
        mock_parts.return_value = {}
        
        result = await tool.execute(TENANT, report_type="aging")
        assert isinstance(result, ToolResult)
        assert "generado" in result.content.lower()
        assert "descargar" in result.content.lower()




