"""Shared FastAPI dependencies for all routers.

Usage in any router::

    from app.core.deps import get_current_tenant, TenantContext

    @router.get("/things")
    async def list_things(tenant: TenantContext = Depends(get_current_tenant)):
        ...
"""

from app.core.auth import TenantContext, get_current_tenant

__all__ = ["TenantContext", "get_current_tenant"]
