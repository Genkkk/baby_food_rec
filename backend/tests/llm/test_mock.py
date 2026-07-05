import pytest

from app.llm.mock import MockLLMService
from app.llm.service import LLMError


def test_returns_scripted_strings_in_order():
    m = MockLLMService(["a", "b"])
    assert m.call([{"role": "user", "content": "q1"}]) == "a"
    assert m.call([{"role": "user", "content": "q2"}]) == "b"
    assert [c[0]["content"] for c in m.calls] == ["q1", "q2"]


def test_raises_scripted_exception():
    m = MockLLMService([LLMError("boom"), "ok"])
    with pytest.raises(LLMError):
        m.call([{"role": "user", "content": "q"}])
    assert m.call([{"role": "user", "content": "q"}]) == "ok"


def test_runs_out_of_responses_raises():
    m = MockLLMService(["only"])
    m.call([{"role": "user", "content": "q"}])
    with pytest.raises(LLMError):
        m.call([{"role": "user", "content": "q"}])
