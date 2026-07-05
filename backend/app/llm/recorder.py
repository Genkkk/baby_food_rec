import hashlib
import json
from pathlib import Path

from app.llm.service import LLMError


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

    def call(self, messages):
        key = self._key(messages)
        path = self._path(key)
        if self.mode == "replay":
            if not path.exists():
                raise LLMError(f"no replay fixture for {key}; record first")
            return json.loads(path.read_text(encoding="utf-8"))["response"]
        if self.mode == "record":
            resp = self.real.call(messages)
            self.fixture_dir.mkdir(parents=True, exist_ok=True)
            path.write_text(
                json.dumps({"prompt_hash": key, "response": resp}, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            return resp
        return self.real.call(messages)
