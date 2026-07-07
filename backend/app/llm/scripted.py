from app.llm.service import LLMError, LLMResult, LLMUsage


class ScriptedLLM:
    """Deterministic LLMService for tests. Never networked.

    responses: one per call, in order. Each item is either:
      - a str  -> LLMResult(content=item, usage=None)
      - a dict -> LLMResult(content=item["content"], usage=item.get("usage"))
      - an Exception -> raised
    Records the messages of every call in self.calls.
    """

    def __init__(self, responses: list):
        self._responses = list(responses)
        self._i = 0
        self.calls: list[list[dict]] = []

    def call(self, messages) -> LLMResult:
        self.calls.append(messages)
        if self._i >= len(self._responses):
            raise LLMError("ScriptedLLM: no more scripted responses")
        item = self._responses[self._i]
        self._i += 1
        if isinstance(item, Exception):
            raise item
        if isinstance(item, dict):
            u = item.get("usage")
            usage = LLMUsage(**u) if isinstance(u, dict) else None
            return LLMResult(content=item["content"], usage=usage)
        return LLMResult(content=item, usage=None)
