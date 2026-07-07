from app.llm.openai_adapter import OpenAICompatAdapter
from app.llm.scripted import ScriptedLLM
from app.routers.recommend import get_llm_service


def test_returns_openai_adapter_when_key_set(monkeypatch):
    monkeypatch.setattr("app.config.settings.llm_api_key", "sk-test")
    monkeypatch.setattr("app.config.settings.llm_base_url", "https://api.deepseek.com")
    monkeypatch.setattr("app.config.settings.llm_model", "deepseek-chat")
    svc = get_llm_service()
    assert isinstance(svc, OpenAICompatAdapter)
    assert svc.api_key == "sk-test"
    assert svc.base_url == "https://api.deepseek.com"
    assert svc.model == "deepseek-chat"


def test_returns_scripted_when_key_unset(monkeypatch):
    monkeypatch.setattr("app.config.settings.llm_api_key", "")
    svc = get_llm_service()
    assert isinstance(svc, ScriptedLLM)
