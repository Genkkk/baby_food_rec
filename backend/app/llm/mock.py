from app.llm.service import LLMError


class MockLLMService:
    """Deterministic LLMService for dev/tests. Never networked.

    responses: list of str (returned) or Exception (raised), one per call, in order.
    """

    def __init__(self, responses: list):
        self._responses = list(responses)
        self._i = 0
        self.calls: list[list[dict]] = []

    def call(self, messages: list[dict]) -> str:
        self.calls.append(messages)
        if self._i >= len(self._responses):
            raise LLMError("MockLLMService: no more scripted responses")
        item = self._responses[self._i]
        self._i += 1
        if isinstance(item, Exception):
            raise item
        return item
