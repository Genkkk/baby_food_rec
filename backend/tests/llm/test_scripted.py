import pytest

from app.llm.scripted import ScriptedLLM
from app.llm.service import LLMError


def test_returns_scripted_strings_in_order():
    m = ScriptedLLM(["a", "b"])
    assert m.call([{"role": "user", "content": "q1"}]).content == "a"
    assert m.call([{"role": "user", "content": "q2"}]).content == "b"
    assert [c[0]["content"] for c in m.calls] == ["q1", "q2"]


def test_raises_scripted_exception():
    m = ScriptedLLM([LLMError("boom"), "ok"])
    with pytest.raises(LLMError):
        m.call([{"role": "user", "content": "q"}])
    assert m.call([{"role": "user", "content": "q"}]).content == "ok"


def test_runs_out_of_responses_raises():
    m = ScriptedLLM(["only"])
    m.call([{"role": "user", "content": "q"}])
    with pytest.raises(LLMError):
        m.call([{"role": "user", "content": "q"}])


def test_dict_item_carries_usage():
    m = ScriptedLLM([{"content": "x", "usage": {"prompt_tokens": 1,
                                                 "completion_tokens": 2,
                                                 "total_tokens": 3}}])
    result = m.call([{"role": "user", "content": "q"}])
    assert result.content == "x"
    assert result.usage is not None
    assert result.usage.prompt_tokens == 1
    assert result.usage.completion_tokens == 2
    assert result.usage.total_tokens == 3


def test_dict_item_without_usage_has_none():
    m = ScriptedLLM([{"content": "y"}])
    result = m.call([{"role": "user", "content": "q"}])
    assert result.content == "y"
    assert result.usage is None
