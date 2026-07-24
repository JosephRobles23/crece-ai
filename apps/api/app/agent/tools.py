from typing import Any

from app.agent.base_tool import BaseTool, ToolResult
from app.core.deps import TenantContext


class HealthCheckTool(BaseTool):
    @property
    def name(self) -> str:
        return "health_check"

    @property
    def description(self) -> str:
        return "Check system health status"

    @property
    def parameters_schema(self) -> dict:
        return {"type": "object", "properties": {}, "required": []}

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        return ToolResult(content="Sistema operativo. Todo funcionando correctamente.")


class TenantInfoTool(BaseTool):
    @property
    def name(self) -> str:
        return "tenant_info"

    @property
    def description(self) -> str:
        return "Get current tenant information"

    @property
    def parameters_schema(self) -> dict:
        return {"type": "object", "properties": {}, "required": []}

    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        return ToolResult(
            content=f"Tenant: {tenant.tenant_id}, Rol: {tenant.role}",
            data={"user_id": tenant.user_id, "tenant_id": tenant.tenant_id, "role": tenant.role},
        )
