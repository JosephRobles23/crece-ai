import importlib
import pkgutil
from pathlib import Path

from app.agent.base_tool import BaseTool

_registry: dict[str, dict[str, BaseTool]] = {}

SHARED_PACKAGES = {"viz", "reports"}

DOMAIN_ALIASES: dict[str, list[str]] = {
    "ingest": ["captura"],
}


def discover_tools() -> dict[str, dict[str, BaseTool]]:
    """Scan app/*/tools.py for BaseTool subclasses, grouped by domain."""
    if _registry:
        return _registry

    app_dir = Path(__file__).parent.parent
    for module_info in pkgutil.iter_modules([str(app_dir)]):
        if not module_info.ispkg:
            continue
        tools_module_name = f"app.{module_info.name}.tools"
        try:
            module = importlib.import_module(tools_module_name)
        except ModuleNotFoundError:
            continue
        for attr_name in dir(module):
            attr = getattr(module, attr_name)
            if (
                isinstance(attr, type)
                and issubclass(attr, BaseTool)
                and attr is not BaseTool
            ):
                tool = attr()
                domain = module_info.name
                if domain not in _registry:
                    _registry[domain] = {}
                _registry[domain][tool.name] = tool

    return _registry


def get_domain_tools(domain: str) -> dict[str, BaseTool]:
    """Return tools for a domain plus all shared tools (viz, agent)."""
    registry = discover_tools()
    tools: dict[str, BaseTool] = {}
    for pkg in SHARED_PACKAGES:
        tools.update(registry.get(pkg, {}))
    tools.update(registry.get("agent", {}))
    tools.update(registry.get(domain, {}))
    for alias in DOMAIN_ALIASES.get(domain, []):
        tools.update(registry.get(alias, {}))
    return tools


def get_tool(name: str) -> BaseTool | None:
    for domain_tools in discover_tools().values():
        if name in domain_tools:
            return domain_tools[name]
    return None


def list_tools() -> list[dict]:
    return [
        {"name": t.name, "description": t.description, "domain": domain}
        for domain, tools in discover_tools().items()
        for t in tools.values()
    ]


def list_domains() -> list[str]:
    """Return non-shared domain names."""
    return [d for d in discover_tools() if d not in SHARED_PACKAGES and d != "agent"]
