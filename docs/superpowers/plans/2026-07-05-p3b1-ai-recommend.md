# P3b-1: AI Daily Recommendation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a single-call RAG LLM layer that ranks each meal's P3a candidate pool + explains, with a rule guardrail and retry-once-then-degrade, producing a `DailyPlan` with `llm_explanation`.

**Architecture:** `app/llm/` = a provider-agnostic `LLMService` Protocol with three impls (Mock, Recorder, OpenAI-compatible adapter) so dev/tests need no API key. `app/recommend/{ai_prompt,guardrail,ai_pipeline}.py` = prompt build/parse, rule guardrail, and the `recommend_today_ai` orchestrator (reuses P3a `build_profile`/`filter_recipes`/`one_new_allergen_rule`/`sort_key`/`_recipes_of_meal`; does NOT modify P3a's `recommend_today`).

**Tech Stack:** Python ≥3.11 (conda `py311`), SQLAlchemy 2.0, httpx (already a dep), pytest. Reuses P1/P2/P3a.

## Global Constraints

- **CORE subsystem → every implementer AND reviewer subagent runs on `opus`** (user directive; this is the product's brain).
- Python ≥3.11 via conda `py311` absolute interpreter `/opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python` (system `python3` is 3.9 — wrong). Run `$PY -m pytest ...` from `backend/`. No new deps (httpx already installed).
- Reuse: P1 models (`DailyPlan`/`Recipe`/`RecipeIngredient`/`Ingredient`/`MealType`); P2 `filter_recipes`/`is_recipe_allowed`/`ResolvedRecipe`/`HIGH_ALLERGEN_GROUPS`; P3a `build_profile`/`BabyProfile`/`one_new_allergen_rule`/`sort_key`/`_recipes_of_meal`/`_MEAL_ORDER` (from `app.recommend.context`/`rules_observation`/`scoring`/`pipeline`). Do not redefine.
- LLM layer must be injectable: every consumer takes an `llm: LLMService` argument. No module-level real-LLM singleton inside library code. Only `OpenAICompatAdapter` talks HTTP; only tests use `MockLLMService`.
- No real network in tests (Mock for behavior; httpx `MockTransport` for the adapter).
- TDD per task; Conventional Commits; commands run from `backend/`.

---

## File Structure

```
backend/app/llm/
  __init__.py
  service.py         # LLMService Protocol + LLMError
  mock.py            # MockLLMService (scripted list[str|Exception], records calls)
  recorder.py        # RecorderLLMService (off/record/replay, sha256-of-messages key)
  openai_adapter.py  # OpenAICompatAdapter (httpx; base_url/key/model; LLMError on failure)
backend/app/recommend/
  ai_prompt.py       # build_prompt(profile, candidates_per_meal) -> list[dict]; parse_response(text) -> dict|None
  guardrail.py       # guardrail(per_meal_picks, candidates_per_meal, ctx, profile) -> dict
  ai_pipeline.py     # recommend_today_ai(session, baby_id, today, llm) -> DailyPlan
backend/tests/llm/
  __init__.py
  test_mock.py
  test_recorder.py
  test_openai_adapter.py
backend/tests/recommend/
  test_ai_prompt.py
  test_guardrail.py
  test_ai_pipeline.py
```

**Responsibilities:** `service.py` = protocol only; `mock.py`/`recorder.py`/`openai_adapter.py` = one impl each; `ai_prompt.py` = prompt assembly + JSON parse (no DB/LLM); `guardrail.py` = in-pool + rule re-check (no LLM); `ai_pipeline.py` = orchestration (DB + caching + retry). `app/config.py` gains `llm_base_url`/`llm_api_key`/`llm_model` (Task 3).

---

## Task 1: LLM Service Protocol + Mock

**Files:**
- Create: `backend/app/llm/__init__.py` (empty)
- Create: `backend/app/llm/service.py`
- Create: `backend/app/llm/mock.py`
- Create: `backend/tests/llm/__init__.py` (empty)
- Test: `backend/tests/llm/test_mock.py`

**Interfaces:**
- Produces: `LLMError(RuntimeError)`; `LLMService` Protocol with `call(messages: list[dict]) -> str` (raises `LLMError` on failure); `MockLLMService(responses)` where `responses` is a list whose items are `str` (returned) or `Exception` (raised), consumed one per call in order; `MockLLMService.calls` records the `messages` of each call.

- [ ] **Step 1: Write the failing test**

`backend/tests/llm/test_mock.py`:
```python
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/llm/test_mock.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.llm'`.

- [ ] **Step 3: Create the modules**

`backend/app/llm/__init__.py` (empty).

`backend/app/llm/service.py`:
```python
from typing import Protocol


class LLMError(RuntimeError):
    """LLM call failed (network/timeout/API error)."""


class LLMService(Protocol):
    def call(self, messages: list[dict]) -> str:
        """Return the model's output text. Raise LLMError on failure."""
        ...
```

`backend/app/llm/mock.py`:
```python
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/llm/test_mock.py -v`
Expected: `3 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/llm backend/tests/llm
git commit -m "feat: add LLMService protocol and Mock impl"
```

---

## Task 2: Recorder (record / replay / off)

**Files:**
- Create: `backend/app/llm/recorder.py`
- Test: `backend/tests/llm/test_recorder.py`

**Interfaces:**
- Consumes: Task 1 `LLMService`.
- Produces: `RecorderLLMService(real: LLMService, mode: str, fixture_dir)`. `mode` ∈ `"off"` (passthrough) / `"record"` (call `real`, write `{prompt_hash, response}` to `fixture_dir/<hash>.json`, return) / `"replay"` (return fixture response by hash; raise `LLMError` if missing). Hash = first 16 hex of `sha256(json.dumps(messages, ensure_ascii=False, sort_keys=True))`.

- [ ] **Step 1: Write the failing test**

`backend/tests/llm/test_recorder.py`:
```python
import pytest

from app.llm.mock import MockLLMService
from app.llm.recorder import RecorderLLMService
from app.llm.service import LLMError

MESSAGES = [{"role": "user", "content": "hi"}]


def test_off_passthrough(tmp_path):
    real = MockLLMService(["ok"])
    rec = RecorderLLMService(real, mode="off", fixture_dir=tmp_path)
    assert rec.call(MESSAGES) == "ok"
    assert not any(tmp_path.iterdir())   # nothing written


def test_record_writes_fixture(tmp_path):
    real = MockLLMService(["hello"])
    rec = RecorderLLMService(real, mode="record", fixture_dir=tmp_path)
    assert rec.call(MESSAGES) == "hello"
    files = list(tmp_path.glob("*.json"))
    assert len(files) == 1
    assert "hello" in files[0].read_text(encoding="utf-8")


def test_replay_reads_fixture_no_real_call(tmp_path):
    # seed a fixture via record first
    real_seed = MockLLMService(["seeded"])
    RecorderLLMService(real_seed, mode="record", fixture_dir=tmp_path).call(MESSAGES)

    # replay: real has NO responses; if it were called it would raise
    real_empty = MockLLMService([])
    rec = RecorderLLMService(real_empty, mode="replay", fixture_dir=tmp_path)
    assert rec.call(MESSAGES) == "seeded"


def test_replay_missing_raises(tmp_path):
    rec = RecorderLLMService(MockLLMService([]), mode="replay", fixture_dir=tmp_path)
    with pytest.raises(LLMError):
        rec.call(MESSAGES)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/llm/test_recorder.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.llm.recorder'`.

- [ ] **Step 3: Create `recorder.py`**

```python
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/llm/test_recorder.py -v`
Expected: `4 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/llm/recorder.py backend/tests/llm/test_recorder.py
git commit -m "feat: add Recorder LLM wrapper (off/record/replay)"
```

---

## Task 3: OpenAI-compatible adapter + config

**Files:**
- Create: `backend/app/llm/openai_adapter.py`
- Modify: `backend/app/config.py` (add `llm_base_url`/`llm_api_key`/`llm_model`)
- Test: `backend/tests/llm/test_openai_adapter.py`

**Interfaces:**
- Consumes: Task 1 `LLMError`; `httpx`; `app.config.settings`.
- Produces: `OpenAICompatAdapter(base_url, api_key, model, timeout=30.0, transport=None)`. `call(messages)` POSTs `{base_url}/chat/completions` with `Authorization: Bearer {api_key}` body `{model, messages}`; returns `choices[0].message.content`. Any `httpx.HTTPError`, non-200, or bad shape → `LLMError`. `transport` is injected only by tests (`httpx.MockTransport`); no retry here.
- Config: `Settings.llm_base_url` (default `https://api.deepseek.com`), `llm_api_key` (default `""`), `llm_model` (default `deepseek-chat`).

- [ ] **Step 1: Write the failing test**

`backend/tests/llm/test_openai_adapter.py`:
```python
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
    ad = _adapter(handler)
    assert ad.call([{"role": "user", "content": "hi"}]) == "hello"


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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/llm/test_openai_adapter.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.llm.openai_adapter'`.

- [ ] **Step 3: Add config fields**

In `backend/app/config.py`, add these three fields inside `class Settings` (after `app_name`):
```python
    llm_base_url: str = "https://api.deepseek.com"
    llm_api_key: str = ""
    llm_model: str = "deepseek-chat"
```

- [ ] **Step 4: Create `openai_adapter.py`**

```python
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
```

- [ ] **Step 5: Run test to verify it passes**

Run: `$PY -m pytest tests/llm/test_openai_adapter.py -v`
Expected: `4 passed`.

- [ ] **Step 6: Commit**

```bash
git add backend/app/llm/openai_adapter.py backend/app/config.py backend/tests/llm/test_openai_adapter.py
git commit -m "feat: add OpenAI-compatible LLM adapter + llm_* config"
```

---

## Task 4: Prompt build + response parse

**Files:**
- Create: `backend/app/recommend/ai_prompt.py`
- Test: `backend/tests/recommend/test_ai_prompt.py`

**Interfaces:**
- Consumes: P3a `BabyProfile`; P2 `ResolvedRecipe`/`HIGH_ALLERGEN_GROUPS`.
- Produces: `build_prompt(profile, candidates_per_meal: dict[str, list[ResolvedRecipe]]) -> list[dict]` (system + user messages, JSON output contract, only candidate-pool recipe_ids offered); `parse_response(text: str) -> dict | None` — extracts the first `{...}` JSON object (tolerating ```json fences / surrounding prose), validates `{"choices": dict, "summary": str}` where each choice is `{"recipe_id": int, "reason": str}` or `None`; returns the cleaned dict or `None` on any failure. Does NOT check recipe_id ∈ pool (that's guardrail).

- [ ] **Step 1: Write the failing test**

`backend/tests/recommend/test_ai_prompt.py`:
```python
from app.recommend.ai_prompt import build_prompt, parse_response


def test_build_prompt_has_system_user_and_offers_candidate():
    from tests.rules.conftest import make_ingredient, make_recipe
    from app.rules.context import ResolvedRecipe
    from tests.recommend.conftest import make_profile
    rr = ResolvedRecipe(make_recipe(name="米粉糊", _id=42), [make_ingredient(name="米粉")])
    p = make_profile(age_months=8)
    msgs = build_prompt(p, {"breakfast": [rr]})
    assert msgs[0]["role"] == "system"
    assert msgs[1]["role"] == "user"
    assert "米粉糊" in msgs[1]["content"]
    assert "42" in msgs[1]["content"]


def test_parse_valid_json():
    text = '{"choices": {"breakfast": {"recipe_id": 1, "reason": "补铁"}}, "summary": "今天补铁"}'
    out = parse_response(text)
    assert out == {"choices": {"breakfast": {"recipe_id": 1, "reason": "补铁"}}, "summary": "今天补铁"}


def test_parse_json_inside_fence_and_prose():
    text = '好的。\n```json\n{"choices": {}, "summary": "x"}\n```\n以上。'
    out = parse_response(text)
    assert out is not None and out["summary"] == "x"


def test_parse_missing_summary_returns_none():
    assert parse_response('{"choices": {}}') is None


def test_parse_bad_recipe_id_type_returns_none():
    assert parse_response('{"choices": {"breakfast": {"recipe_id": "x", "reason": "r"}}, "summary": "s"}') is None


def test_parse_no_json_returns_none():
    assert parse_response("no json here") is None
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/recommend/test_ai_prompt.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.recommend.ai_prompt'`.

- [ ] **Step 3: Create `ai_prompt.py`**

```python
import json
import re

from app.recommend.context import BabyProfile
from app.rules.context import ResolvedRecipe
from app.rules.redlines import HIGH_ALLERGEN_GROUPS

_SYSTEM = (
    "你是资深婴幼儿辅食营养师。根据宝宝画像,从每餐候选食谱池里选一道,并简短说明理由。"
    "硬性要求:只能从候选池的 recipe_id 里选,不得编造或跨餐;严格输出 JSON:"
    '{"choices":{"breakfast":{"recipe_id":int,"reason":"≤30字"},'
    '"lunch":{...},"dinner":{...},"snack":{...}},"summary":"一句话全天搭配思路"}。'
    "某餐候选池为空时,该餐 choices 留空(null)。"
)


def build_prompt(profile: BabyProfile, candidates_per_meal: dict) -> list[dict]:
    tried = profile.tried_ingredient_ids
    pools = {}
    for meal, rrs in candidates_per_meal.items():
        pools[meal] = [
            {
                "recipe_id": rr.recipe.id,
                "name": rr.recipe.name,
                "tags": list(rr.recipe.tags or []),
                "ingredients": [i.name for i in rr.ingredients],
                "含新高致敏": any(
                    i.allergen_group in HIGH_ALLERGEN_GROUPS and i.id not in tried
                    for i in rr.ingredients
                ),
            }
            for rr in rrs
        ]
    user = json.dumps(
        {
            "宝宝": {
                "月龄": profile.age_months,
                "过敏忌口": sorted(profile.confirmed_allergens | profile.avoidance),
                "已尝试食材id": sorted(tried),
                "观察中高致敏食材id": profile.observing_ingredient_id,
                "近7天吃过或拒绝的食谱id": sorted(profile.recent_recipe_ids),
                "喜好": sorted(profile.liked_targets),
                "厌恶": sorted(profile.disliked_targets),
            },
            "各餐候选池": pools,
        },
        ensure_ascii=False,
    )
    return [{"role": "system", "content": _SYSTEM}, {"role": "user", "content": user}]


def parse_response(text: str) -> dict | None:
    m = re.search(r"\{.*\}", text, re.DOTALL)
    if not m:
        return None
    try:
        data = json.loads(m.group(0))
    except ValueError:
        return None
    if not isinstance(data, dict):
        return None
    choices = data.get("choices")
    summary = data.get("summary")
    if not isinstance(choices, dict) or not isinstance(summary, str):
        return None
    cleaned = {}
    for meal, pick in choices.items():
        if pick is None:
            cleaned[meal] = None
            continue
        if not isinstance(pick, dict):
            return None
        rid = pick.get("recipe_id")
        reason = pick.get("reason")
        if not isinstance(rid, int) or not isinstance(reason, str):
            return None
        cleaned[meal] = {"recipe_id": rid, "reason": reason}
    return {"choices": cleaned, "summary": summary}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/recommend/test_ai_prompt.py -v`
Expected: `6 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/recommend/ai_prompt.py backend/tests/recommend/test_ai_prompt.py
git commit -m "feat: add AI prompt builder and JSON response parser"
```

---

## Task 5: Guardrail

**Files:**
- Create: `backend/app/recommend/guardrail.py`
- Test: `backend/tests/recommend/test_guardrail.py`

**Interfaces:**
- Consumes: P2 `is_recipe_allowed`/`BabyContext`/`ResolvedRecipe`; P3a `one_new_allergen_rule`/`BabyProfile`.
- Produces: `guardrail(per_meal_picks: dict, candidates_per_meal: dict[str, list[ResolvedRecipe]], ctx, profile) -> dict[str, {"recipe_id": int|None, "reason": str|None, "degraded": bool}]`. For each meal in `candidates_per_meal`: empty pool → `{recipe_id: None, reason: None, degraded: False}`; pick missing or `recipe_id` not in pool → degrade to pool's `sort_key` top-1 (`degraded: True`, `reason: None`); pick in pool but fails `is_recipe_allowed` or `one_new_allergen_rule` → degrade top-1; otherwise keep pick's recipe_id + reason (`degraded: False`).

- [ ] **Step 1: Write the failing test**

`backend/tests/recommend/test_guardrail.py`:
```python
from app.models.enums import ChokingHazardLevel, Texture
from app.rules.context import BabyContext, ResolvedRecipe
from app.recommend.guardrail import guardrail
from tests.rules.conftest import make_ingredient, make_recipe
from tests.recommend.conftest import make_profile


def _rr(ingredient_, recipe_id=1, name="r"):
    rec = make_recipe(name=name)
    rec.id = recipe_id
    return ResolvedRecipe(recipe=rec, ingredients=[ingredient_])


def _ctx(age=8):
    return BabyContext(age_months=age, confirmed_allergens=frozenset(), avoidance=frozenset())


def test_keep_in_pool_pick(profile, ingredient):
    rice = ingredient(name="米粉", min_age_months=6, _id=1)
    pool = {"breakfast": [_rr(rice, recipe_id=10, name="米粉糊")]}
    picks = {"breakfast": {"recipe_id": 10, "reason": "补铁"}}
    out = guardrail(picks, pool, _ctx(), profile())
    assert out["breakfast"] == {"recipe_id": 10, "reason": "补铁", "degraded": False}


def test_degrade_when_pick_out_of_pool(profile, ingredient):
    rice = ingredient(name="米粉", min_age_months=6, _id=1)
    pool = {"breakfast": [_rr(rice, recipe_id=10, name="米粉糊")]}
    picks = {"breakfast": {"recipe_id": 999, "reason": "x"}}   # not in pool
    out = guardrail(picks, pool, _ctx(), profile())
    assert out["breakfast"]["degraded"] is True
    assert out["breakfast"]["recipe_id"] == 10                 # fell back to top-1
    assert out["breakfast"]["reason"] is None


def test_degrade_when_pick_missing(profile, ingredient):
    rice = ingredient(name="米粉", min_age_months=6, _id=1)
    pool = {"breakfast": [_rr(rice, recipe_id=10, name="米粉糊")]}
    out = guardrail({}, pool, _ctx(), profile())               # no pick for breakfast
    assert out["breakfast"]["degraded"] is True
    assert out["breakfast"]["recipe_id"] == 10


def test_empty_pool_returns_none(profile):
    pool = {"breakfast": []}
    out = guardrail({}, pool, _ctx(), profile())
    assert out["breakfast"] == {"recipe_id": None, "reason": None, "degraded": False}


def test_degrade_when_pick_rule_violating(profile, ingredient):
    # pool contains a forbidden-choking ingredient recipe that slipped in un-filtered
    nut = ingredient(name="整粒花生", choking_hazard_level=ChokingHazardLevel.forbidden, _id=2)
    pool = {"breakfast": [_rr(nut, recipe_id=20, name="整粒")]}
    picks = {"breakfast": {"recipe_id": 20, "reason": "x"}}
    out = guardrail(picks, pool, _ctx(), profile())
    # is_recipe_allowed re-check fails (forbidden) -> degrade; top-1 is the same recipe,
    # so recipe_id stays 20 but degraded=True (defensive path is exercised)
    assert out["breakfast"]["degraded"] is True
```

> Note on the last test: in the real pipeline the candidate pool is pre-filtered, so an in-pool pick is always rule-allowed and the rule-re-check is a defensive backstop. This test deliberately passes an *un-filtered* pool to exercise that backstop.

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/recommend/test_guardrail.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.recommend.guardrail'`.

- [ ] **Step 3: Create `guardrail.py`**

```python
from app.recommend.context import BabyProfile
from app.recommend.rules_observation import one_new_allergen_rule
from app.rules.context import BabyContext, ResolvedRecipe
from app.rules.engine import is_recipe_allowed


def guardrail(per_meal_picks: dict, candidates_per_meal: dict, ctx: BabyContext, profile: BabyProfile) -> dict:
    out = {}
    for meal, rrs in candidates_per_meal.items():
        if not rrs:
            out[meal] = {"recipe_id": None, "reason": None, "degraded": False}
            continue
        top1 = rrs[0].recipe.id
        pick = per_meal_picks.get(meal)
        by_id = {rr.recipe.id: rr for rr in rrs}
        if pick is None or pick["recipe_id"] not in by_id:
            out[meal] = {"recipe_id": top1, "reason": None, "degraded": True}
            continue
        chosen = by_id[pick["recipe_id"]]
        allowed = is_recipe_allowed(chosen, ctx) and not one_new_allergen_rule(chosen, profile)
        if allowed:
            out[meal] = {"recipe_id": chosen.recipe.id, "reason": pick["reason"], "degraded": False}
        else:
            out[meal] = {"recipe_id": top1, "reason": None, "degraded": True}
    return out
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/recommend/test_guardrail.py -v`
Expected: `5 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/recommend/guardrail.py backend/tests/recommend/test_guardrail.py
git commit -m "feat: add rule guardrail for AI picks (in-pool + rule re-check)"
```

---

## Task 6: AI pipeline (orchestrator with retry + cache)

**Files:**
- Create: `backend/app/recommend/ai_pipeline.py`
- Test: `backend/tests/recommend/test_ai_pipeline.py` (integration)

**Interfaces:**
- Consumes: P1 `DailyPlan`; P3a `build_profile`/`sort_key`/`one_new_allergen_rule`/`_recipes_of_meal`/`_MEAL_ORDER`; P2 `filter_recipes`/`ResolvedRecipe`; Tasks 1/4/5 (`LLMService`/`LLMError`/`build_prompt`/`parse_response`/`guardrail`).
- Produces: `recommend_today_ai(session, baby_id, today, llm: LLMService) -> DailyPlan`. Cache: if existing `DailyPlan(baby_id, today)` has `llm_explanation is not None` → return it (no LLM call). Else: build profile + per-meal pre-filtered+sorted candidate pool; **one call + one retry** on `LLMError` or `parse_response is None`; `guardrail` the picks (out-of-pool/invalid → degrade to that meal's sort top-1); assemble meals + `summary`; upsert (overwrite a rule-only row, or insert); return.

- [ ] **Step 1: Write the failing test (integration with seed data + MockLLMService)**

`backend/tests/recommend/test_ai_pipeline.py`:
```python
import json
from datetime import date

from app.models.food import Recipe
from app.models.plan import DailyPlan
from app.llm.mock import MockLLMService
from app.llm.service import LLMError
from app.recommend.ai_pipeline import recommend_today_ai
from tests.recommend.conftest import make_baby


def _rid(db_session, name):
    return db_session.query(Recipe).filter_by(name=name).one().id


def _choices(db_session):
    return {
        "breakfast": {"recipe_id": _rid(db_session, "米粉糊"), "reason": "补铁"},
        "lunch": {"recipe_id": _rid(db_session, "西兰花牛肉泥"), "reason": "蔬菜蛋白"},
        "dinner": {"recipe_id": _rid(db_session, "胡萝卜南瓜泥"), "reason": "维A"},
        "snack": {"recipe_id": _rid(db_session, "苹果泥"), "reason": "水果"},
    }


def test_normal_uses_ai_picks_and_summary(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))   # 8m
    ch = _choices(db_session)
    mock = MockLLMService([json.dumps({"choices": ch, "summary": "今天补铁为主"})])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    assert plan.meals["breakfast"]["recipe_id"] == ch["breakfast"]["recipe_id"]
    assert plan.meals["lunch"]["recipe_id"] == ch["lunch"]["recipe_id"]
    assert plan.llm_explanation == "今天补铁为主"


def test_llm_fail_twice_degrades(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    mock = MockLLMService([LLMError("boom"), LLMError("boom2")])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    # degraded: each meal = a valid recipe (sort top-1), explanation None
    for meal, v in plan.meals.items():
        assert v is None or isinstance(v["recipe_id"], int)
    assert plan.llm_explanation is None


def test_retry_then_succeed(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    ch = _choices(db_session)
    mock = MockLLMService([
        LLMError("transient"),
        json.dumps({"choices": ch, "summary": "ok"}),
    ])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    assert plan.meals["breakfast"]["recipe_id"] == ch["breakfast"]["recipe_id"]
    assert plan.llm_explanation == "ok"
    assert len(mock.calls) == 2


def test_parse_fail_then_succeed(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    ch = _choices(db_session)
    mock = MockLLMService([
        "not json at all",
        json.dumps({"choices": ch, "summary": "ok"}),
    ])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    assert plan.llm_explanation == "ok"
    assert len(mock.calls) == 2


def test_guardrail_degrades_out_of_pool_pick(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    # breakfast pick is a DINNER recipe id -> not in breakfast pool -> degrade
    bad_id = _rid(db_session, "胡萝卜南瓜泥")  # dinner recipe
    choices = {
        "breakfast": {"recipe_id": bad_id, "reason": "x"},
        "lunch": {"recipe_id": _rid(db_session, "西兰花牛肉泥"), "reason": "y"},
        "dinner": {"recipe_id": _rid(db_session, "胡萝卜南瓜泥"), "reason": "z"},
        "snack": {"recipe_id": _rid(db_session, "苹果泥"), "reason": "w"},
    }
    mock = MockLLMService([json.dumps({"choices": choices, "summary": "s"})])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    # breakfast degraded: not the bad dinner id; must be a breakfast seed recipe
    bf = plan.meals["breakfast"]["recipe_id"]
    assert bf != bad_id
    assert db_session.get(Recipe, bf).meal_type == "breakfast"


def test_cache_hit_returns_existing_no_llm_call(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    db_session.add(DailyPlan(baby_id=baby.id, date=date(2026, 7, 5), meals={}, llm_explanation="cached"))
    db_session.flush()
    mock = MockLLMService(["should-not-be-used"])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    assert plan.llm_explanation == "cached"
    assert len(mock.calls) == 0


def test_cache_upgrades_rule_only_row(seed_data, db_session):
    baby = make_baby(db_session, birth_date=date(2025, 11, 5))
    db_session.add(DailyPlan(baby_id=baby.id, date=date(2026, 7, 5), meals={}, llm_explanation=None))
    db_session.flush()
    ch = _choices(db_session)
    mock = MockLLMService([json.dumps({"choices": ch, "summary": "upgraded"})])
    plan = recommend_today_ai(db_session, baby.id, date(2026, 7, 5), mock)
    assert plan.llm_explanation == "upgraded"
    assert db_session.query(DailyPlan).filter_by(baby_id=baby.id).count() == 1
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/recommend/test_ai_pipeline.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.recommend.ai_pipeline'`.

- [ ] **Step 3: Create `ai_pipeline.py`**

```python
from datetime import date
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.llm.service import LLMError, LLMService
from app.models.plan import DailyPlan
from app.recommend.ai_prompt import build_prompt, parse_response
from app.recommend.context import build_profile
from app.recommend.guardrail import guardrail
from app.recommend.pipeline import _MEAL_ORDER, _recipes_of_meal
from app.recommend.scoring import sort_key
from app.recommend.rules_observation import one_new_allergen_rule
from app.rules.context import ResolvedRecipe
from app.rules.engine import filter_recipes


def recommend_today_ai(session: Session, baby_id: int, today: date, llm: LLMService) -> DailyPlan:
    existing = session.execute(
        select(DailyPlan).where(DailyPlan.baby_id == baby_id, DailyPlan.date == today)
    ).scalar_one_or_none()
    if existing is not None and existing.llm_explanation is not None:
        return existing

    profile = build_profile(session, baby_id, today)
    ctx = profile.to_baby_context()

    candidates_per_meal = {}
    for meal_type in _MEAL_ORDER:
        rrs = [ResolvedRecipe(r, ings) for (r, ings) in _recipes_of_meal(session, meal_type)]
        allowed = filter_recipes(rrs, ctx)
        allowed = [rr for rr in allowed if not one_new_allergen_rule(rr, profile)]
        allowed.sort(key=lambda rr: sort_key(rr, profile))
        candidates_per_meal[meal_type.value] = allowed

    picks: Optional[dict] = None
    for _attempt in (1, 2):
        try:
            raw = llm.call(build_prompt(profile, candidates_per_meal))
            picks = parse_response(raw)
            if picks is not None:
                break
        except LLMError:
            continue

    per_meal_picks = picks["choices"] if picks else {}
    summary = picks["summary"] if picks else None
    resolved = guardrail(per_meal_picks, candidates_per_meal, ctx, profile)

    meals = {}
    for meal, res in resolved.items():
        meals[meal] = {"recipe_id": res["recipe_id"]} if res["recipe_id"] is not None else None

    if existing is not None:
        existing.meals = meals
        existing.llm_explanation = summary
        plan = existing
    else:
        plan = DailyPlan(baby_id=baby_id, date=today, meals=meals, llm_explanation=summary)
        session.add(plan)
    session.flush()
    return plan
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/recommend/test_ai_pipeline.py -v`
Expected: `7 passed`.

- [ ] **Step 5: Run the full suite**

Run: `$PY -m pytest -q`
Expected: all green (P1 + P2 + P3a + P3b-1).

- [ ] **Step 6: Commit**

```bash
git add backend/app/recommend/ai_pipeline.py backend/tests/recommend/test_ai_pipeline.py
git commit -m "feat: add recommend_today_ai with retry-once, guardrail, caching"
```

---

## Definition of Done (P3b-1)

- `app/llm/{service,mock,recorder,openai_adapter}.py` + `app/recommend/{ai_prompt,guardrail,ai_pipeline}.py` all implemented + tested.
- `recommend_today_ai(session, baby_id, today, llm)` with a `MockLLMService` produces a valid `DailyPlan` (each meal in the candidate pool + rule-allowed, with `llm_explanation`).
- Retry-once on call/parse failure; two failures → degrade to P3a sort top-1 per meal (no exception).
- Guardrail degrades out-of-pool / rule-violating picks.
- Cache: AI-computed row returned as-is; rule-only row upgraded.
- Full suite (P1 + P2 + P3a + P3b-1) green.
- Merged to `main` via SDD; **all subagents ran on opus**.

## What P3b-1 explicitly does NOT include (later phases)

- swap ("换一个") + by-ingredients ("按我有食材") agentic flows → **P3b-2**
- HTTP endpoints + auth (wiring `recommend_today_ai` to the API with a production `LLMService`) → **P4**
- Real-LLM replay-fixture seeding (needs an API key; do once before deploy) → fast-follow
- Frontend / compliance → **P5 / P6**
