import pytest

from app.llm.recorder import RecorderLLMService
from app.llm.scripted import ScriptedLLM
from app.llm.service import LLMError

MESSAGES = [{"role": "user", "content": "hi"}]


def test_off_passthrough(tmp_path):
    real = ScriptedLLM(["ok"])
    rec = RecorderLLMService(real, mode="off", fixture_dir=tmp_path)
    assert rec.call(MESSAGES).content == "ok"
    assert not any(tmp_path.iterdir())   # nothing written


def test_record_writes_fixture(tmp_path):
    real = ScriptedLLM(["hello"])
    rec = RecorderLLMService(real, mode="record", fixture_dir=tmp_path)
    assert rec.call(MESSAGES).content == "hello"
    files = list(tmp_path.glob("*.json"))
    assert len(files) == 1
    assert "hello" in files[0].read_text(encoding="utf-8")


def test_replay_reads_fixture_no_real_call(tmp_path):
    # seed a fixture via record first
    real_seed = ScriptedLLM(["seeded"])
    RecorderLLMService(real_seed, mode="record", fixture_dir=tmp_path).call(MESSAGES)

    # replay: real has NO responses; if it were called it would raise
    real_empty = ScriptedLLM([])
    rec = RecorderLLMService(real_empty, mode="replay", fixture_dir=tmp_path)
    assert rec.call(MESSAGES).content == "seeded"


def test_replay_missing_raises(tmp_path):
    rec = RecorderLLMService(ScriptedLLM([]), mode="replay", fixture_dir=tmp_path)
    with pytest.raises(LLMError):
        rec.call(MESSAGES)
