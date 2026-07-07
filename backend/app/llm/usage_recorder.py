from app.llm.service import LLMResult, LLMService, LLMUsage


class MeteredLLM:
    """Wraps an LLMService, accumulates per-request usage for credit metering.

    Delegates call() unchanged (returns the inner LLMResult) and sums any
    non-None usage so the router can record a single credit deduction per request.
    """

    def __init__(self, inner: LLMService):
        self._inner = inner
        self._prompt = 0
        self._completion = 0
        self._total = 0
        self._had_usage = False

    def call(self, messages) -> LLMResult:
        result = self._inner.call(messages)
        if result.usage is not None:
            self._prompt += result.usage.prompt_tokens
            self._completion += result.usage.completion_tokens
            self._total += result.usage.total_tokens
            self._had_usage = True
        return result

    def total_usage(self) -> LLMUsage | None:
        if not self._had_usage:
            return None
        return LLMUsage(self._prompt, self._completion, self._total)
