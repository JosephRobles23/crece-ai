from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any

from app.core.deps import TenantContext


@dataclass
class ToolResult:
    content: str
    data: dict | None = None
    cards: list[dict] | None = None


class BaseTool(ABC):
    @property
    @abstractmethod
    def name(self) -> str:
        """Unique tool identifier."""

    @property
    @abstractmethod
    def description(self) -> str:
        """What this tool does — used by the supervisor for routing."""

    @property
    @abstractmethod
    def parameters_schema(self) -> dict:
        """JSON Schema of the tool's parameters — used to build the function calling spec for the LLM."""

    @abstractmethod
    async def execute(self, tenant: TenantContext, **kwargs: Any) -> ToolResult:
        """Run the tool with the given tenant context and arguments."""

    def to_function_spec(self) -> dict:
        """Convert to OpenAI-compatible function calling spec."""
        return {
            "type": "function",
            "function": {
                "name": self.name,
                "description": self.description,
                "parameters": self.parameters_schema,
            },
        }
