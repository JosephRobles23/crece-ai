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
    assert "health_check" in tools
    assert "tenant_info" in tools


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


@pytest.mark.asyncio
async def test_supervisor_routes_health():
    result = await handle_message("health check please", TENANT)
    assert "operativo" in result.content.lower() or "health" in result.content.lower()


@pytest.mark.asyncio
async def test_supervisor_routes_tenant():
    result = await handle_message("tenant info", TENANT)
    assert "test-tenant" in result.content


@pytest.mark.asyncio
async def test_supervisor_default_response():
    result = await handle_message("something random xyz", TENANT)
    assert "herramientas" in result.content.lower() or "disponibles" in result.content.lower()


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




