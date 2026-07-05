# P4a: Auth + Baby Profile API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add phone+SMS-code auth (mock-first) with JWT, and auth-protected baby profile CRUD endpoints (allergens, preferences, tried-ingredients read).

**Architecture:** `app/sms.py` = VerificationService Protocol + MockVerificationService (in-memory code store). `app/auth.py` = PyJWT token create/decode + FastAPI `get_current_user_id` dependency. `app/routers/{auth,baby}.py` = endpoints. `app/schemas.py` = Pydantic models. Tests use TestClient with dependency-overridden SQLite session + MockVerificationService.

**Tech Stack:** Python ≥3.11, FastAPI, PyJWT (new dep), SQLAlchemy 2.0, pytest, httpx TestClient.

## Global Constraints

- **CORE subsystem → every implementer AND reviewer subagent runs on `opus`.**
- Python ≥3.11 via conda `py311` absolute interpreter. Run `$PY -m pytest ...` from `backend/`. New dep: PyJWT (install with `unset ALL_PROXY all_proxy HTTPS_PROXY HTTP_PROXY` first).
- Reuse P1 models (`User`/`Baby`/`BabyAllergen`/`BabyPreference`/`BabyTriedIngredient`) + enums (`AllergenType`/`PreferenceSentiment`/`TriedStatus`); P1 `get_session`; P1 `age_months`. Do not redefine.
- Verification service + session are injectable (FastAPI dependency overrides in tests).
- Auth endpoints (`/auth/*`) are public except `/auth/refresh` which requires Bearer. Baby endpoints (`/api/baby/*`) all require Bearer.
- TDD per task; Conventional Commits; commands run from `backend/`.

---

## File Structure

```
backend/app/
  sms.py              # VerificationService Protocol + MockVerificationService
  auth.py             # create_access_token, decode_token, get_current_user_id
  schemas.py          # Pydantic request/response models
  routers/
    __init__.py
    auth.py           # /auth/sms/send, /auth/sms/login, /auth/refresh
    baby.py           # /api/baby CRUD, allergens, preferences, tried-ingredients
  config.py           # MODIFY: add jwt_secret + jwt_expiry_days
  main.py             # MODIFY: include routers
  pyproject.toml      # MODIFY: add pyjwt>=2.8
backend/tests/
  test_sms.py
  test_auth.py
  routers/
    __init__.py
    conftest.py       # client fixture (dependency overrides)
    test_auth_routes.py
    test_baby_routes.py
```

---

## Task 1: PyJWT + config + VerificationService

**Files:**
- Create: `backend/app/sms.py`
- Modify: `backend/app/config.py` (add `jwt_secret`, `jwt_expiry_days`)
- Modify: `backend/pyproject.toml` (add `pyjwt>=2.8`)
- Test: `backend/tests/test_sms.py`

**Interfaces:**
- Produces: `VerificationService(Protocol)` with `send(phone) -> str` + `verify(phone, code) -> bool`; `MockVerificationService` in-memory impl. Config: `jwt_secret`, `jwt_expiry_days`.

- [ ] **Step 1: Install PyJWT + update pyproject**

```bash
unset ALL_PROXY all_proxy HTTPS_PROXY HTTP_PROXY
/opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python -m pip install "pyjwt>=2.8"
```
Add `"pyjwt>=2.8",` to `backend/pyproject.toml` dependencies list.

- [ ] **Step 2: Add config fields**

In `backend/app/config.py`, inside `class Settings`, add after `llm_model`:
```python
    jwt_secret: str = "dev-secret-change-in-prod"
    jwt_expiry_days: int = 7
```

- [ ] **Step 3: Write the failing test**

`backend/tests/test_sms.py`:
```python
from datetime import datetime, timedelta
from app.sms import MockVerificationService


def test_send_returns_6_digit_code():
    svc = MockVerificationService()
    code = svc.send("13800000000")
    assert len(code) == 6 and code.isdigit()


def test_verify_correct_code():
    svc = MockVerificationService()
    code = svc.send("13800000000")
    assert svc.verify("13800000000", code) is True


def test_verify_wrong_code():
    svc = MockVerificationService()
    svc.send("13800000000")
    assert svc.verify("13800000000", "000000") is False


def test_verify_unknown_phone():
    svc = MockVerificationService()
    assert svc.verify("13900000000", "123456") is False


def test_verify_one_time():
    svc = MockVerificationService()
    code = svc.send("13800000000")
    assert svc.verify("13800000000", code) is True
    assert svc.verify("13800000000", code) is False  # already consumed


def test_verify_expired():
    svc = MockVerificationService()
    code = svc.send("13800000000")
    # simulate expiry
    svc._codes["13800000000"] = (code, datetime.now() - timedelta(minutes=1))
    assert svc.verify("13800000000", code) is False
```

- [ ] **Step 4: Run test to verify it fails**

Run: `$PY -m pytest tests/test_sms.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.sms'`.

- [ ] **Step 5: Create `sms.py`**

```python
import random
from datetime import datetime, timedelta
from typing import Protocol


class VerificationService(Protocol):
    def send(self, phone: str) -> str: ...
    def verify(self, phone: str, code: str) -> bool: ...


class MockVerificationService:
    def __init__(self):
        self._codes: dict[str, tuple[str, datetime]] = {}

    def send(self, phone: str) -> str:
        code = f"{random.randint(0, 999999):06d}"
        self._codes[phone] = (code, datetime.now() + timedelta(minutes=5))
        return code

    def verify(self, phone: str, code: str) -> bool:
        entry = self._codes.get(phone)
        if not entry:
            return False
        stored, expiry = entry
        if datetime.now() > expiry or stored != code:
            return False
        del self._codes[phone]
        return True
```

- [ ] **Step 6: Run test to verify it passes**

Run: `$PY -m pytest tests/test_sms.py -v`
Expected: `6 passed`.

- [ ] **Step 7: Commit**

```bash
git add backend/app/sms.py backend/app/config.py backend/pyproject.toml backend/tests/test_sms.py
git commit -m "feat: add VerificationService + MockVerificationService + jwt config"
```

---

## Task 2: JWT handler + auth dependency

**Files:**
- Create: `backend/app/auth.py`
- Test: `backend/tests/test_auth.py`

**Interfaces:**
- Produces: `create_access_token(user_id: int, phone: str) -> str`; `decode_token(token: str) -> dict | None`; `get_current_user_id(credentials) -> int` (FastAPI dependency, raises HTTPException 401 on invalid).

- [ ] **Step 1: Write the failing test**

`backend/tests/test_auth.py`:
```python
from app.auth import create_access_token, decode_token


def test_create_and_decode_roundtrip():
    token = create_access_token(42, "13800000000")
    payload = decode_token(token)
    assert payload is not None
    assert payload["user_id"] == 42
    assert payload["phone"] == "13800000000"


def test_decode_invalid_token_returns_none():
    assert decode_token("invalid.token.here") is None


def test_decode_tampered_token_returns_none():
    token = create_access_token(42, "13800000000")
    assert decode_token(token + "x") is None
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/test_auth.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.auth'`.

- [ ] **Step 3: Create `auth.py`**

```python
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from app.config import settings

_security = HTTPBearer()


def create_access_token(user_id: int, phone: str) -> str:
    payload = {
        "user_id": user_id,
        "phone": phone,
        "exp": datetime.now(timezone.utc) + timedelta(days=settings.jwt_expiry_days),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def decode_token(token: str) -> dict | None:
    try:
        return jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None


def get_current_user_id(
    credentials: HTTPAuthorizationCredentials = Depends(_security),
) -> int:
    payload = decode_token(credentials.credentials)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return payload["user_id"]
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/test_auth.py -v`
Expected: `3 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/auth.py backend/tests/test_auth.py
git commit -m "feat: add JWT handler + get_current_user_id dependency"
```

---

## Task 3: Pydantic schemas

**Files:**
- Create: `backend/app/schemas.py`
- Test: `backend/tests/test_schemas.py` (light: construction + defaults)

**Interfaces:**
- Produces: `SendCodeRequest`, `LoginRequest`, `BabyCreate`, `BabyUpdate`, `AllergenUpdate`, `PreferenceUpdate` (request models). Response shapes returned as plain dicts from endpoints (no response_model for MVP simplicity).

- [ ] **Step 1: Write the failing test**

`backend/tests/test_schemas.py`:
```python
from datetime import date
from app.schemas import BabyCreate, BabyUpdate, AllergenUpdate, PreferenceUpdate


def test_baby_create():
    b = BabyCreate(name="小宝", birth_date=date(2025, 11, 5))
    assert b.name == "小宝"
    assert b.gender is None


def test_baby_update_partial():
    u = BabyUpdate(name="大宝")
    assert u.name == "大宝"
    assert u.birth_date is None


def test_allergen_update():
    a = AllergenUpdate(confirmed=["蛋"], avoidance=["鱼"])
    assert a.confirmed == ["蛋"]


def test_preference_update():
    p = PreferenceUpdate(liked=["牛肉"], disliked=["胡萝卜"])
    assert p.disliked == ["胡萝卜"]
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/test_schemas.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.schemas'`.

- [ ] **Step 3: Create `schemas.py`**

```python
from datetime import date
from pydantic import BaseModel


class SendCodeRequest(BaseModel):
    phone: str


class LoginRequest(BaseModel):
    phone: str
    code: str


class BabyCreate(BaseModel):
    name: str
    birth_date: date
    gender: str | None = None


class BabyUpdate(BaseModel):
    name: str | None = None
    birth_date: date | None = None
    gender: str | None = None


class AllergenUpdate(BaseModel):
    confirmed: list[str]
    avoidance: list[str]


class PreferenceUpdate(BaseModel):
    liked: list[str]
    disliked: list[str]
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/test_schemas.py -v`
Expected: `4 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/schemas.py backend/tests/test_schemas.py
git commit -m "feat: add Pydantic schemas for auth + baby endpoints"
```

---

## Task 4: Auth router + test client fixture

**Files:**
- Create: `backend/app/routers/__init__.py` (empty)
- Create: `backend/app/routers/auth.py`
- Modify: `backend/app/main.py` (include router)
- Create: `backend/tests/routers/__init__.py` (empty)
- Create: `backend/tests/routers/conftest.py` (client fixture)
- Test: `backend/tests/routers/test_auth_routes.py`

**Interfaces:**
- Produces: `router` (APIRouter prefix `/auth`); `get_verification_service()` dependency (returns singleton MockVerificationService). Endpoints: `POST /auth/sms/send`, `POST /auth/sms/login`, `POST /auth/refresh`.

- [ ] **Step 1: Write the failing test + conftest**

`backend/tests/routers/conftest.py`:
```python
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.db.session import get_session
from app.sms import MockVerificationService


@pytest.fixture
def mock_verification():
    return MockVerificationService()


@pytest.fixture
def client(db_session, mock_verification):
    from app.routers.auth import get_verification_service
    app.dependency_overrides[get_session] = lambda: db_session
    app.dependency_overrides[get_verification_service] = lambda: mock_verification
    yield TestClient(app)
    app.dependency_overrides.clear()
```

`backend/tests/routers/test_auth_routes.py`:
```python
from app.auth import create_access_token


def test_send_code(client, mock_verification):
    resp = client.post("/auth/sms/send", json={"phone": "13800000000"})
    assert resp.status_code == 200
    assert resp.json()["sent"] is True
    assert "code" in resp.json()  # mock returns code


def test_login_correct_code(client, mock_verification):
    mock_verification.send("13800000000")
    code = mock_verification._codes["13800000000"][0]
    resp = client.post("/auth/sms/login", json={"phone": "13800000000", "code": code})
    assert resp.status_code == 200
    data = resp.json()
    assert "token" in data
    assert data["user"]["phone"] == "13800000000"


def test_login_wrong_code(client):
    resp = client.post("/auth/sms/login", json={"phone": "13800000000", "code": "000000"})
    assert resp.status_code == 401


def test_refresh(client):
    token = create_access_token(1, "13800000000")
    resp = client.post("/auth/refresh", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert "token" in resp.json()


def test_refresh_no_token(client):
    resp = client.post("/auth/refresh")
    assert resp.status_code == 403  # HTTPBearer auto-rejects missing
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/routers/test_auth_routes.py -v`
Expected: FAIL — module not found or 404 (router not included).

- [ ] **Step 3: Create auth router + update main.py**

`backend/app/routers/auth.py`:
```python
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import create_access_token, get_current_user_id
from app.db.session import get_session
from app.models.account import User
from app.schemas import SendCodeRequest, LoginRequest
from app.sms import MockVerificationService, VerificationService

router = APIRouter(prefix="/auth", tags=["auth"])

_mock_verification = MockVerificationService()


def get_verification_service() -> VerificationService:
    return _mock_verification


@router.post("/sms/send")
def send_code(
    req: SendCodeRequest,
    verification: VerificationService = Depends(get_verification_service),
):
    code = verification.send(req.phone)
    return {"sent": True, "code": code}


@router.post("/sms/login")
def login(
    req: LoginRequest,
    session: Session = Depends(get_session),
    verification: VerificationService = Depends(get_verification_service),
):
    if not verification.verify(req.phone, req.code):
        raise HTTPException(status_code=401, detail="Invalid code")
    user = session.execute(
        select(User).where(User.phone == req.phone)
    ).scalar_one_or_none()
    if user is None:
        user = User(phone=req.phone)
        session.add(user)
        session.flush()
    token = create_access_token(user.id, user.phone)
    return {"token": token, "user": {"id": user.id, "phone": user.phone, "nickname": user.nickname}}


@router.post("/refresh")
def refresh(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    user = session.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    token = create_access_token(user.id, user.phone)
    return {"token": token}
```

In `backend/app/main.py`, add after the `/health` endpoint:
```python
from app.routers import auth as auth_router
app.include_router(auth_router.router)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/routers/test_auth_routes.py -v`
Expected: `5 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/routers backend/app/main.py backend/tests/routers
git commit -m "feat: add auth router (send/login/refresh) + test client fixture"
```

---

## Task 5: Baby profile router

**Files:**
- Create: `backend/app/routers/baby.py`
- Modify: `backend/app/main.py` (include baby router)
- Test: `backend/tests/routers/test_baby_routes.py`

**Interfaces:**
- Produces: `router` (APIRouter prefix `/api/baby`). Endpoints: `POST /api/baby`, `GET /api/baby`, `PUT /api/baby`, `GET/PUT /api/baby/allergens`, `GET/PUT /api/baby/preferences`, `GET /api/baby/tried-ingredients`. All require `Depends(get_current_user_id)`.

- [ ] **Step 1: Write the failing test**

`backend/tests/routers/test_baby_routes.py`:
```python
from datetime import date
from app.auth import create_access_token

TOKEN_HEADERS = {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def _auth(client):
    """Login + return auth headers (creates user in DB via login)."""
    from app.routers.conftest import mock_verification  # not needed; direct token
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def test_create_baby(client, db_session):
    # first create a user (login creates user; here insert directly)
    from app.models.account import User
    db_session.add(User(phone="13800000000", id=1))
    db_session.flush()
    h = _auth(client)
    resp = client.post("/api/baby", json={"name": "小宝", "birth_date": "2025-11-05"}, headers=h)
    assert resp.status_code == 200
    data = resp.json()
    assert data["name"] == "小宝"
    assert "age_months" in data


def test_get_baby(client, db_session):
    from app.models.account import User, Baby
    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()
    h = _auth(client)
    resp = client.get("/api/baby", headers=h)
    assert resp.status_code == 200
    assert resp.json()["name"] == "宝"


def test_get_baby_not_found(client, db_session):
    from app.models.account import User
    db_session.add(User(phone="13800000000", id=1))
    db_session.flush()
    h = _auth(client)
    resp = client.get("/api/baby", headers=h)
    assert resp.status_code == 404


def test_no_token_rejected(client):
    resp = client.get("/api/baby")
    assert resp.status_code == 403


def test_put_allergens(client, db_session):
    from app.models.account import User, Baby
    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()
    h = _auth(client)
    resp = client.put("/api/baby/allergens", json={"confirmed": ["蛋"], "avoidance": ["鱼"]}, headers=h)
    assert resp.status_code == 200
    assert resp.json()["confirmed"] == ["蛋"]
    # verify GET
    resp2 = client.get("/api/baby/allergens", headers=h)
    assert resp2.json()["confirmed"] == ["蛋"]


def test_put_preferences(client, db_session):
    from app.models.account import User, Baby
    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()
    h = _auth(client)
    resp = client.put("/api/baby/preferences", json={"liked": ["牛肉"], "disliked": ["胡萝卜"]}, headers=h)
    assert resp.status_code == 200
    assert resp.json()["liked"] == ["牛肉"]
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$PY -m pytest tests/routers/test_baby_routes.py -v`
Expected: FAIL — 404 (router not included).

- [ ] **Step 3: Create baby router + update main.py**

`backend/app/routers/baby.py`:
```python
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, delete
from sqlalchemy.orm import Session

from app.auth import get_current_user_id
from app.db.session import get_session
from app.domain.age import age_months
from app.models.account import Baby, User
from app.models.enums import AllergenType, PreferenceSentiment
from app.models.profile import BabyAllergen, BabyPreference, BabyTriedIngredient
from app.schemas import BabyCreate, BabyUpdate, AllergenUpdate, PreferenceUpdate

router = APIRouter(prefix="/api/baby", tags=["baby"])


def _get_or_404_baby(session: Session, user_id: int) -> Baby:
    baby = session.execute(
        select(Baby).where(Baby.user_id == user_id)
    ).scalar_one_or_none()
    if baby is None:
        raise HTTPException(status_code=404, detail="No baby found")
    return baby


def _baby_dict(baby: Baby) -> dict:
    return {
        "id": baby.id,
        "name": baby.name,
        "birth_date": baby.birth_date.isoformat(),
        "age_months": age_months(baby.birth_date),
        "gender": baby.gender,
    }


@router.post("")
def create_baby(
    req: BabyCreate,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = Baby(user_id=user_id, name=req.name, birth_date=req.birth_date, gender=req.gender)
    session.add(baby)
    session.flush()
    return _baby_dict(baby)


@router.get("")
def get_baby(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    return _baby_dict(_get_or_404_baby(session, user_id))


@router.put("")
def update_baby(
    req: BabyUpdate,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = _get_or_404_baby(session, user_id)
    if req.name is not None:
        baby.name = req.name
    if req.birth_date is not None:
        baby.birth_date = req.birth_date
    if req.gender is not None:
        baby.gender = req.gender
    session.flush()
    return _baby_dict(baby)


@router.get("/allergens")
def get_allergens(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = _get_or_404_baby(session, user_id)
    rows = session.execute(
        select(BabyAllergen).where(BabyAllergen.baby_id == baby.id)
    ).scalars().all()
    confirmed = [r.ingredient_or_group for r in rows if r.type == AllergenType.confirmed]
    avoidance = [r.ingredient_or_group for r in rows if r.type == AllergenType.avoidance]
    return {"confirmed": confirmed, "avoidance": avoidance}


@router.put("/allergens")
def put_allergens(
    req: AllergenUpdate,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = _get_or_404_baby(session, user_id)
    session.execute(delete(BabyAllergen).where(BabyAllergen.baby_id == baby.id))
    for group in req.confirmed:
        session.add(BabyAllergen(baby_id=baby.id, ingredient_or_group=group, type=AllergenType.confirmed))
    for group in req.avoidance:
        session.add(BabyAllergen(baby_id=baby.id, ingredient_or_group=group, type=AllergenType.avoidance))
    session.flush()
    return {"confirmed": req.confirmed, "avoidance": req.avoidance}


@router.get("/preferences")
def get_preferences(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = _get_or_404_baby(session, user_id)
    rows = session.execute(
        select(BabyPreference).where(BabyPreference.baby_id == baby.id)
    ).scalars().all()
    liked = [r.target for r in rows if r.sentiment == PreferenceSentiment.like]
    disliked = [r.target for r in rows if r.sentiment == PreferenceSentiment.dislike]
    return {"liked": liked, "disliked": disliked}


@router.put("/preferences")
def put_preferences(
    req: PreferenceUpdate,
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = _get_or_404_baby(session, user_id)
    session.execute(delete(BabyPreference).where(BabyPreference.baby_id == baby.id))
    for t in req.liked:
        session.add(BabyPreference(baby_id=baby.id, target=t, target_type="ingredient", sentiment=PreferenceSentiment.like))
    for t in req.disliked:
        session.add(BabyPreference(baby_id=baby.id, target=t, target_type="ingredient", sentiment=PreferenceSentiment.dislike))
    session.flush()
    return {"liked": req.liked, "disliked": req.disliked}


@router.get("/tried-ingredients")
def get_tried_ingredients(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    baby = _get_or_404_baby(session, user_id)
    rows = session.execute(
        select(BabyTriedIngredient).where(BabyTriedIngredient.baby_id == baby.id)
    ).scalars().all()
    return [
        {"ingredient_id": r.ingredient_id, "first_tried_date": r.first_tried_date.isoformat(), "status": r.status.value}
        for r in rows
    ]
```

In `backend/app/main.py`, add:
```python
from app.routers import baby as baby_router
app.include_router(baby_router.router)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `$PY -m pytest tests/routers/test_baby_routes.py -v`
Expected: `6 passed`.

- [ ] **Step 5: Run the full suite**

Run: `$PY -m pytest -q`
Expected: all green (P1 + P2 + P3 + P4a).

- [ ] **Step 6: Commit**

```bash
git add backend/app/routers/baby.py backend/app/main.py backend/tests/routers/test_baby_routes.py
git commit -m "feat: add baby profile CRUD endpoints (allergens, preferences, tried)"
```

---

## Definition of Done (P4a)

- `sms.py` + `auth.py` + `schemas.py` + `routers/{auth,baby}.py` all implemented + tested.
- End-to-end: send code → login → JWT → create baby → update allergens → get profile, all via HTTP.
- No-token → 403; invalid token → 401.
- Full suite (P1+P2+P3+P4a) green.
- Merged to `main` via SDD; **all subagents opus**.

## What P4a explicitly does NOT include (P4b)

- POST /api/feedback → **P4b**
- GET/POST /api/recommend/* → **P4b**
- Cloud SMS adapter → deploy-time
