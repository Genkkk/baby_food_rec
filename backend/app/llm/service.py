from typing import Protocol


class LLMError(RuntimeError):
    """LLM call failed (network/timeout/API error)."""


class LLMService(Protocol):
    def call(self, messages: list[dict]) -> str:
        """Return the model's output text. Raise LLMError on failure."""
        ...
