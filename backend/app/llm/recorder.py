import hashlib
import json
from dataclasses import asdict
from pathlib import Path

from app.llm.service import LLMError, LLMResult, LLMUsage


class RecorderLLMService:
    def __init__(self, real, mode: str, fixture_dir):
        assert mode in ("off", "record", "replay")
        self.real = real
        self.mode = mode
        self.fixture_dir = Path(fixture_dir)

    def _key(self, messages):
        blob = json.dumps(messages, ensure_ascii=False, sort_keys=True).encode("utf-8")
        return hashlib.sha256(blob).hexdigest()[:16]

    def _path(self, key):
        return self.fixture_dir / f"{key}.json"

    def call(self, messages) -> LLMResult:
        key = self._key(messages)
        path = self._path(key)
        if self.mode == "replay":
            if not path.exists():
                raise LLMError(f"no replay fixture for {key}; record first")
            data = json.loads(path.read_text(encoding="utf-8"))
            usage = LLMUsage(**data["usage"]) if data.get("usage") else None
            return LLMResult(content=data["content"], usage=usage)
        result = self.real.call(messages)
        if self.mode == "record":
            self.fixture_dir.mkdir(parents=True, exist_ok=True)
            payload = {
                "prompt_hash": key,
                "content": result.content,
                "usage": asdict(result.usage) if result.usage is not None else None,
            }
            path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        return result
