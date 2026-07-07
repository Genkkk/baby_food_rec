import httpx
import pytest

from app.llm.openai_adapter import OpenAICompatAdapter
from app.llm.service import LLMError


def _adapter(handler):
    return OpenAICompatAdapter(
        base_url="https://example.com", api_key="k", model="m",
        transport=httpx.MockTransport(handler),
    )


def test_success_returns_content():
    def handler(req):
        assert req.url.path == "/chat/completions"
        assert req.headers["authorization"] == "Bearer k"
        return httpx.Response(200, json={"choices": [{"message": {"content": "hello"}}]})
    result = _adapter(handler).call([{"role": "user", "content": "hi"}])
    assert result.content == "hello"
    assert result.usage is None   # no usage in body -> None


def test_success_parses_usage():
    def handler(req):
        return httpx.Response(200, json={
            "choices": [{"message": {"content": "hello"}}],
            "usage": {"prompt_tokens": 10, "completion_tokens": 5, "total_tokens": 15},
        })
    result = _adapter(handler).call([{"role": "user", "content": "hi"}])
    assert result.content == "hello"
    assert result.usage is not None
    assert result.usage.prompt_tokens == 10
    assert result.usage.completion_tokens == 5
    assert result.usage.total_tokens == 15


def test_non_200_raises_llm_error():
    def handler(req):
        return httpx.Response(500, text="boom")
    with pytest.raises(LLMError):
        _adapter(handler).call([{"role": "user", "content": "x"}])


def test_network_error_raises_llm_error():
    def handler(req):
        raise httpx.TimeoutException("slow")
    with pytest.raises(LLMError):
        _adapter(handler).call([{"role": "user", "content": "x"}])


def test_bad_shape_raises_llm_error():
    def handler(req):
        return httpx.Response(200, json={"oops": "no choices"})
    with pytest.raises(LLMError):
        _adapter(handler).call([{"role": "user", "content": "x"}])
