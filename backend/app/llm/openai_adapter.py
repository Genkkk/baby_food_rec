import httpx

from app.llm.service import LLMError


class OpenAICompatAdapter:
    """OpenAI-compatible /chat/completions client. Works for GLM/Qwen/DeepSeek."""

    def __init__(self, base_url, api_key, model, timeout=30.0, transport=None):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.model = model
        self.timeout = timeout
        self._transport = transport

    def call(self, messages):
        url = f"{self.base_url}/chat/completions"
        headers = {"Authorization": f"Bearer {self.api_key}"}
        payload = {"model": self.model, "messages": messages}
        try:
            with httpx.Client(transport=self._transport, timeout=self.timeout) as client:
                resp = client.post(url, headers=headers, json=payload)
        except httpx.HTTPError as e:
            raise LLMError(f"network error: {e}") from e
        if resp.status_code != 200:
            raise LLMError(f"API status {resp.status_code}: {resp.text[:200]}")
        try:
            return resp.json()["choices"][0]["message"]["content"]
        except (KeyError, IndexError, ValueError) as e:
            raise LLMError(f"bad response shape: {e}") from e
