from app.llm.service import LLMUsage
from app.llm.usage_recorder import MeteredLLM


class _Fake:
    def __init__(self, results):
        self._r = list(results)
        self.calls = []

    def call(self, messages):
        self.calls.append(messages)
        return self._r.pop(0)


def test_metered_accumulates_usage_across_calls():
    m = MeteredLLM(_Fake([
        type("R", (), {"content": "a", "usage": LLMUsage(10, 5, 15)})(),
        type("R", (), {"content": "b", "usage": LLMUsage(20, 10, 30)})(),
    ]))
    m.call([])
    m.call([])
    total = m.total_usage()
    assert total is not None
    assert (total.prompt_tokens, total.completion_tokens, total.total_tokens) == (30, 15, 45)


def test_metered_total_none_when_no_usage():
    class _NoUsage:
        def call(self, messages):
            return type("R", (), {"content": "x", "usage": None})()
    m = MeteredLLM(_NoUsage())
    m.call([])
    assert m.total_usage() is None
