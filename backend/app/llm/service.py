from dataclasses import dataclass
from typing import Protocol


class LLMError(RuntimeError):
    """LLM call failed (network/timeout/API error)."""


@dataclass
class LLMUsage:
    prompt_tokens: int
    completion_tokens: int
    total_tokens: int


@dataclass
class LLMResult:
    """One LLM call's output. `usage` is None when unavailable (e.g. scripted tests)."""
    content: str
    usage: "LLMUsage | None"


class LLMService(Protocol):
    def call(self, messages: list[dict]) -> LLMResult:
        """Return the model output + usage. Raise LLMError on failure."""
        ...
