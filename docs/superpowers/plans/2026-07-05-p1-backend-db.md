# P1: Backend Skeleton + DB Schema Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up a running FastAPI backend with PostgreSQL, all 9 domain tables modeled in SQLAlchemy 2.0, Alembic migrations, and local docker-compose — the foundation every later phase builds on.

**Architecture:** Monolithic FastAPI app under `backend/`. SQLAlchemy 2.0 typed ORM (`Mapped`), models grouped by domain. SQLite in-memory for fast model unit tests; Postgres (docker) for Alembic migration verification. Config via `pydantic-settings`.

**Tech Stack:** Python ≥3.11, FastAPI, SQLAlchemy 2.0, Alembic, psycopg[binary] 3, Pydantic v2, pydantic-settings, pytest, httpx (TestClient).

## Global Constraints

- Python ≥3.11, use SQLAlchemy 2.0 typed `Mapped` style (not legacy `Column`).
- DB is PostgreSQL; dev via `docker compose up -d db` (Postgres 16). Models must round-trip on SQLite for unit tests, but Alembic migration must apply cleanly on Postgres.
- 表名 snake_case; 模型文件按域分组 (`account`/`profile`/`food`/`plan`).
- 禁忌红线不进 DB(留给 P2 规则引擎)。鉴权(短信+JWT)不在 P1 范围(P4)。
- 非医疗声明等合规内容不在 P1 范围(P6)。
- 每个 task 末尾 commit,Conventional Commits(`feat:`/`test:`/`chore:`/`docs:`)。
- 所有命令默认在 `backend/` 目录下执行(除 `docker compose` 在仓库根)。

---

## File Structure

```
baby_food_rec/
├── docker-compose.yml                 # Postgres 16 for dev/test (root)
├── backend/
│   ├── pyproject.toml                 # deps + pytest config
│   ├── .gitignore
│   ├── .env.example
│   ├── alembic.ini
│   ├── alembic/
│   │   ├── env.py                     # reads settings.database_url, target_metadata=Base.metadata
│   │   ├── script.py.mako
│   │   └── versions/                  # generated migrations
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                    # FastAPI app + /health
│   │   ├── config.py                  # Settings (pydantic-settings)
│   │   ├── db/
│   │   │   ├── __init__.py
│   │   │   ├── base.py                # DeclarativeBase
│   │   │   └── session.py             # engine, SessionLocal, get_session()
│   │   ├── domain/
│   │   │   ├── __init__.py
│   │   │   └── age.py                 # age_months() pure helper
│   │   └── models/
│   │       ├── __init__.py            # re-exports all models (built up incrementally)
│   │       ├── enums.py               # all enums
│   │       ├── account.py             # User, Baby
│   │       ├── food.py                # Ingredient, Recipe, RecipeIngredient
│   │       ├── profile.py             # BabyAllergen, BabyPreference, BabyTriedIngredient
│   │       └── plan.py                # DailyPlan, MealFeedback
│   └── tests/
│       ├── __init__.py
│       ├── conftest.py                # db_session fixture (SQLite in-memory)
│       ├── test_smoke.py
│       ├── test_health.py
│       ├── test_migration.py
│       ├── domain/
│       │   ├── __init__.py
│       │   └── test_age.py
│       └── models/
│           ├── __init__.py
│           ├── test_account.py
│           ├── test_food.py
│           ├── test_profile.py
│           └── test_plan.py
```

**Responsibilities:**
- `app/config.py` — single source of settings (DB url, app name).
- `app/db/base.py` — `Base` (DeclarativeBase), shared by all models.
- `app/db/session.py` — production engine + `get_session()` FastAPI dependency.
- `app/models/enums.py` — all domain enums (single file, no import cycles).
- `app/models/<domain>.py` — ORM models grouped by domain.
- `app/models/__init__.py` — imports all models so `Base.metadata` is fully populated; updated each model task.
- `app/domain/age.py` — pure functions, no DB, no FastAPI.
- `tests/conftest.py` — `db_session` fixture using SQLite in-memory; test modules import `app.models` to populate metadata.

---

## Task 1: Project scaffold + tooling

**Files:**
- Create: `backend/pyproject.toml`
- Create: `backend/.gitignore`
- Create: `backend/.env.example`
- Create: `backend/app/__init__.py`
- Create: `backend/tests/__init__.py`
- Create: `backend/tests/test_smoke.py`

**Interfaces:**
- Produces: an installable Python package `app` under `backend/`; `pytest` runnable.

- [ ] **Step 1: Create `backend/pyproject.toml`**

```toml
[project]
name = "baby-food-rec-backend"
version = "0.1.0"
description = "AI baby food recommendation backend"
requires-python = ">=3.11"
dependencies = [
    "fastapi>=0.110",
    "uvicorn[standard]>=0.27",
    "sqlalchemy>=2.0",
    "alembic>=1.13",
    "psycopg[binary]>=3.1",
    "pydantic>=2.6",
    "pydantic-settings>=2.2",
]

[project.optional-dependencies]
dev = [
    "pytest>=8.0",
    "httpx>=0.27",
]

[build-system]
requires = ["setuptools>=68"]
build-backend = "setuptools.build_meta"

[tool.setuptools.packages.find]
where = ["."]
include = ["app*"]

[tool.pytest.ini_options]
testpaths = ["tests"]
python_files = ["test_*.py"]
addopts = "-q"
```

- [ ] **Step 2: Create `backend/.gitignore`**

```
__pycache__/
*.pyc
.venv/
.env
*.egg-info/
.pytest_cache/
```

- [ ] **Step 3: Create `backend/.env.example`**

```
DATABASE_URL=postgresql+psycopg://babyfood:babyfood@localhost:5432/babyfood
APP_NAME=Baby Food Rec
```

- [ ] **Step 4: Create package markers and smoke test**

`backend/app/__init__.py` (empty):
```python
```

`backend/tests/__init__.py` (empty):
```python
```

`backend/tests/test_smoke.py`:
```python
def test_pytest_runs():
    assert 1 + 1 == 2
```

- [ ] **Step 5: Install the package with dev extras**

Run (from `backend/`):
```bash
pip install -e ".[dev]"
```
Expected: installs fastapi, sqlalchemy, alembic, psycopg, pydantic, pytest, httpx; ends with `Successfully installed baby-food-rec-backend-0.1.0 ...`.

- [ ] **Step 6: Run the smoke test**

Run (from `backend/`):
```bash
pytest tests/test_smoke.py -v
```
Expected: `1 passed`.

- [ ] **Step 7: Commit**

```bash
git add backend/
git commit -m "chore: scaffold backend project with tooling"
```

---

## Task 2: FastAPI app + config + health endpoint

**Files:**
- Create: `backend/app/config.py`
- Create: `backend/app/main.py`
- Create: `backend/tests/test_health.py`

**Interfaces:**
- Produces: `app.main:app` (FastAPI), `app.config.settings` (`Settings` with `.database_url: str` and `.app_name: str`). Later tasks consume `settings.database_url`.

- [ ] **Step 1: Write the failing test**

`backend/tests/test_health.py`:
```python
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_returns_ok():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
```

- [ ] **Step 2: Run test to verify it fails**

Run (from `backend/`):
```bash
pytest tests/test_health.py -v
```
Expected: FAIL — `ModuleNotFoundError: No module named 'app.main'`.

- [ ] **Step 3: Create config**

`backend/app/config.py`:
```python
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = (
        "postgresql+psycopg://babyfood:babyfood@localhost:5432/babyfood"
    )
    app_name: str = "Baby Food Rec"


settings = Settings()
```

- [ ] **Step 4: Create FastAPI app with /health**

`backend/app/main.py`:
```python
from fastapi import FastAPI

from app.config import settings

app = FastAPI(title=settings.app_name)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
```

- [ ] **Step 5: Run test to verify it passes**

Run (from `backend/`):
```bash
pytest tests/test_health.py -v
```
Expected: `1 passed`.

- [ ] **Step 6: Commit**

```bash
git add backend/app/config.py backend/app/main.py backend/tests/test_health.py
git commit -m "feat: add FastAPI app, config, and health endpoint"
```

---

## Task 3: docker-compose Postgres + DB base + session + test fixture

**Files:**
- Create: `docker-compose.yml` (repo root)
- Create: `backend/app/db/__init__.py`
- Create: `backend/app/db/base.py`
- Create: `backend/app/db/session.py`
- Create: `backend/tests/conftest.py`
- Create: `backend/tests/test_session.py`

**Interfaces:**
- Produces: `app.db.base.Base` (DeclarativeBase), `app.db.session.engine`, `app.db.session.SessionLocal`, `app.db.session.get_session()` (FastAPI dependency yielding a `Session`).
- Produces: `db_session` pytest fixture (SQLite in-memory `Session`).

- [ ] **Step 1: Create `docker-compose.yml` (repo root)**

```yaml
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: babyfood
      POSTGRES_PASSWORD: babyfood
      POSTGRES_DB: babyfood
    ports:
      - "5432:5432"
    volumes:
      - babyfood_pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U babyfood"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  babyfood_pgdata:
```

- [ ] **Step 2: Start Postgres and verify it is healthy**

Run (from repo root):
```bash
docker compose up -d db
docker compose ps
```
Expected: the `db` service shows status `Up (healthy)`.

- [ ] **Step 3: Create db package and Base**

`backend/app/db/__init__.py` (empty):
```python
```

`backend/app/db/base.py`:
```python
from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass
```

- [ ] **Step 4: Create session module**

`backend/app/db/session.py`:
```python
from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(
    bind=engine, autocommit=False, autoflush=False, class_=Session
)


def get_session() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

- [ ] **Step 5: Create the `db_session` test fixture**

`backend/tests/conftest.py`:
```python
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.db.base import Base


@pytest.fixture()
def db_session():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    TestSession = sessionmaker(bind=engine, class_=Session)
    session = TestSession()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(engine)
        engine.dispose()
```

- [ ] **Step 6: Write the failing test**

`backend/tests/test_session.py`:
```python
from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class _Temp(Base):
    __tablename__ = "_temp"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(32))


def test_session_round_trips(db_session):
    obj = _Temp(name="hello")
    db_session.add(obj)
    db_session.commit()

    fetched = db_session.query(_Temp).first()
    assert fetched is not None
    assert fetched.name == "hello"
```

- [ ] **Step 7: Run test to verify it passes**

Run (from `backend/`):
```bash
pytest tests/test_session.py -v
```
Expected: `1 passed`.

- [ ] **Step 8: Commit**

```bash
git add docker-compose.yml backend/app/db backend/tests/conftest.py backend/tests/test_session.py
git commit -m "feat: add Postgres compose, DB base/session, and test fixture"
```

---

## Task 4: Enums + account models (User, Baby) + age_months helper

**Files:**
- Create: `backend/app/models/__init__.py`
- Create: `backend/app/models/enums.py`
- Create: `backend/app/models/account.py`
- Create: `backend/app/domain/__init__.py`
- Create: `backend/app/domain/age.py`
- Create: `backend/tests/models/__init__.py`
- Create: `backend/tests/models/test_account.py`
- Create: `backend/tests/domain/__init__.py`
- Create: `backend/tests/domain/test_age.py`

**Interfaces:**
- Produces: `User` (cols: `id`, `phone` unique, `nickname`, `created_at`; rel `babies`), `Baby` (cols: `id`, `user_id` FK→users, `name`, `birth_date`, `gender`; rel `user`).
- Produces: `app.domain.age.age_months(birth_date: date, today: date | None = None) -> int`.
- Produces: `app.models.enums` with all enums (consumed by Tasks 5–7).
- Produces: `app.models` package importing `User`, `Baby` (extended in later tasks).

- [ ] **Step 1: Write the failing age helper tests**

`backend/tests/domain/__init__.py` (empty):
```python
```

`backend/tests/domain/test_age.py`:
```python
from datetime import date

import pytest

from app.domain.age import age_months


def test_full_month_completed():
    assert age_months(date(2026, 1, 15), today=date(2026, 2, 15)) == 1


def test_not_yet_full_month():
    assert age_months(date(2026, 1, 15), today=date(2026, 2, 14)) == 0


def test_across_years():
    assert age_months(date(2025, 11, 20), today=date(2026, 7, 5)) == 7


def test_future_birth_date_raises():
    with pytest.raises(ValueError):
        age_months(date(2026, 12, 1), today=date(2026, 7, 5))
```

- [ ] **Step 2: Run age tests to verify they fail**

Run (from `backend/`):
```bash
pytest tests/domain/test_age.py -v
```
Expected: FAIL — `ModuleNotFoundError: No module named 'app.domain.age'`.

- [ ] **Step 3: Implement the age helper**

`backend/app/domain/__init__.py` (empty):
```python
```

`backend/app/domain/age.py`:
```python
from datetime import date


def age_months(birth_date: date, today: date | None = None) -> int:
    """整月龄(completed months)。"""
    today = today or date.today()
    if birth_date > today:
        raise ValueError("birth_date cannot be in the future")
    months = (today.year - birth_date.year) * 12 + (
        today.month - birth_date.month
    )
    if today.day < birth_date.day:
        months -= 1
    return max(months, 0)
```

- [ ] **Step 4: Run age tests to verify they pass**

Run (from `backend/`):
```bash
pytest tests/domain/test_age.py -v
```
Expected: `4 passed`.

- [ ] **Step 5: Create enums**

`backend/app/models/__init__.py`:
```python
from app.models.account import Baby, User

__all__ = ["User", "Baby"]
```

`backend/app/models/enums.py`:
```python
import enum


class AllergenType(str, enum.Enum):
    confirmed = "confirmed"   # 已明确过敏
    avoidance = "avoidance"   # 忌口(预防性)


class PreferenceSentiment(str, enum.Enum):
    like = "like"
    dislike = "dislike"


class TriedStatus(str, enum.Enum):
    observing_3d = "observing_3d"  # 观察期
    cleared = "cleared"            # 已适应
    had_reaction = "had_reaction"  # 有反应


class Texture(str, enum.Enum):
    puree = "puree"    # 泥
    mash = "mash"      # 糊
    coarse = "coarse"  # 粗颗粒
    chunk = "chunk"    # 小块


class MealType(str, enum.Enum):
    breakfast = "breakfast"
    lunch = "lunch"
    dinner = "dinner"
    snack = "snack"


class ChokingHazardLevel(str, enum.Enum):
    none = "none"
    needs_processing = "needs_processing"  # 需磨碎/切碎
    forbidden = "forbidden"


class FeedbackStatus(str, enum.Enum):
    ate = "ate"
    partially = "partially"
    refused = "refused"


class FeedbackRating(str, enum.Enum):
    love = "love"
    ok = "ok"
    dislike = "dislike"


class PreferenceTargetType(str, enum.Enum):
    recipe = "recipe"
    ingredient = "ingredient"
```

> Note: `enums.py` is created now even though only some enums are used in Task 4; Tasks 5–7 consume the rest. Defining them together avoids churn and import cycles.

- [ ] **Step 6: Create account models**

`backend/app/models/account.py`:
```python
from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    phone: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    nickname: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    babies: Mapped[list["Baby"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class Baby(Base):
    __tablename__ = "babies"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(64))
    birth_date: Mapped[date] = mapped_column(Date)
    gender: Mapped[str | None] = mapped_column(String(16))

    user: Mapped["User"] = relationship(back_populates="babies")
```

- [ ] **Step 7: Write the failing account model test**

`backend/tests/models/__init__.py` (empty):
```python
```

`backend/tests/models/test_account.py`:
```python
from datetime import date

import app.models  # noqa: F401  populate Base.metadata
from app.models.account import Baby, User


def test_create_user_and_baby(db_session):
    user = User(phone="13800000000", nickname="妈妈")
    db_session.add(user)
    db_session.flush()

    baby = Baby(user_id=user.id, name="小宝", birth_date=date(2025, 11, 5))
    db_session.add(baby)
    db_session.commit()

    fetched_user = db_session.get(User, user.id)
    assert fetched_user is not None
    assert fetched_user.phone == "13800000000"
    assert len(fetched_user.babies) == 1
    assert fetched_user.babies[0].name == "小宝"


def test_phone_is_unique(db_session):
    from sqlalchemy.exc import IntegrityError

    db_session.add(User(phone="13900000000"))
    db_session.commit()

    db_session.add(User(phone="13900000000"))
    try:
        db_session.commit()
        raise AssertionError("expected IntegrityError for duplicate phone")
    except IntegrityError:
        db_session.rollback()
```

- [ ] **Step 8: Run account model test to verify it passes**

Run (from `backend/`):
```bash
pytest tests/models/test_account.py -v
```
Expected: `2 passed`.

- [ ] **Step 9: Commit**

```bash
git add backend/app/models backend/app/domain backend/tests/models backend/tests/domain
git commit -m "feat: add enums, account models, and age_months helper"
```

---

## Task 5: Food models (Ingredient, Recipe, RecipeIngredient)

**Files:**
- Create: `backend/app/models/food.py`
- Modify: `backend/app/models/__init__.py`
- Create: `backend/tests/models/test_food.py`

**Interfaces:**
- Produces: `Ingredient` (cols: `id`, `name` unique, `category`, `min_age_months`, `allergen_group`, `choking_hazard_level`, `nutrition` JSON, `safety_notes`).
- Produces: `Recipe` (cols: `id`, `name`, `min_age`, `max_age`, `texture`, `meal_type`, `steps` JSON, `portions_by_age` JSON, `nutrition` JSON, `prep_min`, `cook_min`, `source_note`, `tags` JSON; rel `ingredients`).
- Produces: `RecipeIngredient` (composite PK `recipe_id`/`ingredient_id`, cols `amount`, `unit`; rel `recipe`).

- [ ] **Step 1: Create food models**

`backend/app/models/food.py`:
```python
from sqlalchemy import Enum, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import ChokingHazardLevel, MealType, Texture


class Ingredient(Base):
    __tablename__ = "ingredients"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    category: Mapped[str] = mapped_column(String(32), index=True)
    min_age_months: Mapped[int] = mapped_column(Integer)
    allergen_group: Mapped[str | None] = mapped_column(String(32), index=True)
    choking_hazard_level: Mapped[ChokingHazardLevel] = mapped_column(
        Enum(ChokingHazardLevel), default=ChokingHazardLevel.none
    )
    nutrition: Mapped[dict] = mapped_column(JSON, default=dict)
    safety_notes: Mapped[str | None] = mapped_column(String(512))


class Recipe(Base):
    __tablename__ = "recipes"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(128), index=True)
    min_age: Mapped[int] = mapped_column(Integer, index=True)
    max_age: Mapped[int] = mapped_column(Integer, index=True)
    texture: Mapped[Texture] = mapped_column(Enum(Texture), index=True)
    meal_type: Mapped[MealType] = mapped_column(Enum(MealType), index=True)
    steps: Mapped[list] = mapped_column(JSON, default=list)
    portions_by_age: Mapped[dict] = mapped_column(JSON, default=dict)
    nutrition: Mapped[dict] = mapped_column(JSON, default=dict)
    prep_min: Mapped[int] = mapped_column(Integer, default=0)
    cook_min: Mapped[int] = mapped_column(Integer, default=0)
    source_note: Mapped[str | None] = mapped_column(String(256))
    tags: Mapped[list] = mapped_column(JSON, default=list)

    ingredients: Mapped[list["RecipeIngredient"]] = relationship(
        back_populates="recipe", cascade="all, delete-orphan"
    )


class RecipeIngredient(Base):
    __tablename__ = "recipe_ingredients"

    recipe_id: Mapped[int] = mapped_column(
        ForeignKey("recipes.id", ondelete="CASCADE"), primary_key=True
    )
    ingredient_id: Mapped[int] = mapped_column(
        ForeignKey("ingredients.id", ondelete="CASCADE"), primary_key=True
    )
    amount: Mapped[str] = mapped_column(String(64))
    unit: Mapped[str] = mapped_column(String(32))

    recipe: Mapped["Recipe"] = relationship(back_populates="ingredients")
```

- [ ] **Step 2: Register food models in `__init__.py`**

Replace entire contents of `backend/app/models/__init__.py`:
```python
from app.models.account import Baby, User
from app.models.food import Ingredient, Recipe, RecipeIngredient

__all__ = [
    "User",
    "Baby",
    "Ingredient",
    "Recipe",
    "RecipeIngredient",
]
```

- [ ] **Step 3: Write the failing food model test**

`backend/tests/models/test_food.py`:
```python
import app.models  # noqa: F401
from app.models.food import Ingredient, Recipe, RecipeIngredient


def test_create_recipe_with_ingredients(db_session):
    rice = Ingredient(
        name="米粉", category="谷类", min_age_months=6,
        nutrition={"iron_mg": 5.0},
    )
    beef = Ingredient(
        name="牛肉", category="肉类", min_age_months=6,
        allergen_group=None, nutrition={"iron_mg": 3.0, "protein_g": 20.0},
    )
    db_session.add_all([rice, beef])
    db_session.flush()

    recipe = Recipe(
        name="牛肉米粉糊", min_age=6, max_age=9,
        texture="puree", meal_type="lunch",
        steps=["蒸熟牛肉", "打成泥", "拌入米粉"],
        portions_by_age={"6": "30g", "8": "60g"},
        nutrition={"iron_mg": 4.0},
        tags=["补铁"],
    )
    recipe.ingredients = [
        RecipeIngredient(ingredient_id=rice.id, amount="20", unit="g"),
        RecipeIngredient(ingredient_id=beef.id, amount="30", unit="g"),
    ]
    db_session.add(recipe)
    db_session.commit()

    fetched = db_session.get(Recipe, recipe.id)
    assert fetched is not None
    assert fetched.texture.value == "puree"
    assert len(fetched.ingredients) == 2
    assert fetched.steps == ["蒸熟牛肉", "打成泥", "拌入米粉"]


def test_ingredient_name_is_unique(db_session):
    from sqlalchemy.exc import IntegrityError

    db_session.add(Ingredient(name="南瓜", category="蔬菜", min_age_months=6))
    db_session.commit()
    db_session.add(Ingredient(name="南瓜", category="蔬菜", min_age_months=6))
    try:
        db_session.commit()
        raise AssertionError("expected IntegrityError for duplicate ingredient")
    except IntegrityError:
        db_session.rollback()
```

- [ ] **Step 4: Run food model test to verify it passes**

Run (from `backend/`):
```bash
pytest tests/models/test_food.py -v
```
Expected: `2 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/models/food.py backend/app/models/__init__.py backend/tests/models/test_food.py
git commit -m "feat: add ingredient, recipe, and recipe_ingredient models"
```

---

## Task 6: Profile models (BabyAllergen, BabyPreference, BabyTriedIngredient)

**Files:**
- Create: `backend/app/models/profile.py`
- Modify: `backend/app/models/__init__.py`
- Create: `backend/tests/models/test_profile.py`

**Interfaces:**
- Produces: `BabyAllergen` (composite PK `baby_id`/`ingredient_or_group`, cols `type`, `severity`, `note`).
- Produces: `BabyPreference` (cols `id`, `baby_id`, `target`, `target_type`, `sentiment`, `score`, `updated_at`).
- Produces: `BabyTriedIngredient` (composite PK `baby_id`/`ingredient_id`, cols `first_tried_date`, `status`).

- [ ] **Step 1: Create profile models**

`backend/app/models/profile.py`:
```python
from datetime import date, datetime

from sqlalchemy import (
    Date,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.enums import (
    AllergenType,
    PreferenceSentiment,
    PreferenceTargetType,
    TriedStatus,
)


class BabyAllergen(Base):
    __tablename__ = "baby_allergens"

    baby_id: Mapped[int] = mapped_column(
        ForeignKey("babies.id", ondelete="CASCADE"), primary_key=True
    )
    ingredient_or_group: Mapped[str] = mapped_column(String(64), primary_key=True)
    type: Mapped[AllergenType] = mapped_column(
        Enum(AllergenType), default=AllergenType.avoidance, index=True
    )
    severity: Mapped[str | None] = mapped_column(String(32))
    note: Mapped[str | None] = mapped_column(String(256))


class BabyPreference(Base):
    __tablename__ = "baby_preferences"

    id: Mapped[int] = mapped_column(primary_key=True)
    baby_id: Mapped[int] = mapped_column(
        ForeignKey("babies.id", ondelete="CASCADE"), index=True
    )
    target: Mapped[str] = mapped_column(String(128))
    target_type: Mapped[PreferenceTargetType] = mapped_column(
        Enum(PreferenceTargetType)
    )
    sentiment: Mapped[PreferenceSentiment] = mapped_column(
        Enum(PreferenceSentiment), index=True
    )
    score: Mapped[float] = mapped_column(Float, default=0.0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class BabyTriedIngredient(Base):
    __tablename__ = "baby_tried_ingredients"

    baby_id: Mapped[int] = mapped_column(
        ForeignKey("babies.id", ondelete="CASCADE"), primary_key=True
    )
    ingredient_id: Mapped[int] = mapped_column(
        ForeignKey("ingredients.id", ondelete="CASCADE"), primary_key=True
    )
    first_tried_date: Mapped[date] = mapped_column(Date)
    status: Mapped[TriedStatus] = mapped_column(
        Enum(TriedStatus), default=TriedStatus.observing_3d, index=True
    )
```

- [ ] **Step 2: Register profile models in `__init__.py`**

Replace entire contents of `backend/app/models/__init__.py`:
```python
from app.models.account import Baby, User
from app.models.food import Ingredient, Recipe, RecipeIngredient
from app.models.profile import (
    BabyAllergen,
    BabyPreference,
    BabyTriedIngredient,
)

__all__ = [
    "User",
    "Baby",
    "Ingredient",
    "Recipe",
    "RecipeIngredient",
    "BabyAllergen",
    "BabyPreference",
    "BabyTriedIngredient",
]
```

- [ ] **Step 3: Write the failing profile model test**

`backend/tests/models/test_profile.py`:
```python
from datetime import date

import app.models  # noqa: F401
from app.models.account import Baby, User
from app.models.food import Ingredient
from app.models.profile import (
    BabyAllergen,
    BabyPreference,
    BabyTriedIngredient,
)


def _baby(db_session) -> int:
    user = User(phone="13700000000")
    db_session.add(user)
    db_session.flush()
    baby = Baby(user_id=user.id, name="宝", birth_date=date(2025, 12, 1))
    db_session.add(baby)
    db_session.flush()
    return baby.id


def test_allergen_persists(db_session):
    baby_id = _baby(db_session)
    db_session.add(
        BabyAllergen(
            baby_id=baby_id, ingredient_or_group="鸡蛋",
            type="confirmed", severity="皮疹", note="首次少量起红疹",
        )
    )
    db_session.commit()
    row = db_session.get(BabyAllergen, (baby_id, "鸡蛋"))
    assert row is not None
    assert row.type.value == "confirmed"


def test_preference_persists(db_session):
    baby_id = _baby(db_session)
    db_session.add(
        BabyPreference(
            baby_id=baby_id, target="牛肉", target_type="ingredient",
            sentiment="like", score=2.0,
        )
    )
    db_session.commit()
    pref = db_session.query(BabyPreference).filter_by(baby_id=baby_id).one()
    assert pref.sentiment.value == "like"
    assert pref.score == 2.0


def test_tried_ingredient_persists(db_session):
    baby_id = _baby(db_session)
    ing = Ingredient(name="西兰花", category="蔬菜", min_age_months=6)
    db_session.add(ing)
    db_session.flush()
    db_session.add(
        BabyTriedIngredient(
            baby_id=baby_id, ingredient_id=ing.id,
            first_tried_date=date(2026, 7, 1), status="observing_3d",
        )
    )
    db_session.commit()
    tried = db_session.get(BabyTriedIngredient, (baby_id, ing.id))
    assert tried is not None
    assert tried.status.value == "observing_3d"
```

- [ ] **Step 4: Run profile model test to verify it passes**

Run (from `backend/`):
```bash
pytest tests/models/test_profile.py -v
```
Expected: `3 passed`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/models/profile.py backend/app/models/__init__.py backend/tests/models/test_profile.py
git commit -m "feat: add baby allergen, preference, and tried-ingredient models"
```

---

## Task 7: Plan models (DailyPlan, MealFeedback)

**Files:**
- Create: `backend/app/models/plan.py`
- Modify: `backend/app/models/__init__.py`
- Create: `backend/tests/models/test_plan.py`

**Interfaces:**
- Produces: `DailyPlan` (cols `id`, `baby_id` FK, `date`, `meals` JSON, `llm_explanation`, `created_at`).
- Produces: `MealFeedback` (cols `id`, `baby_id` FK, `recipe_id` FK, `daily_plan_id` FK nullable, `date`, `status`, `rating`, `note`).
- Completes `app.models` (all 10 tables).

- [ ] **Step 1: Create plan models**

`backend/app/models/plan.py`:
```python
from datetime import date, datetime

from sqlalchemy import (
    Date,
    DateTime,
    Enum,
    ForeignKey,
    JSON,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.enums import FeedbackRating, FeedbackStatus


class DailyPlan(Base):
    __tablename__ = "daily_plans"

    id: Mapped[int] = mapped_column(primary_key=True)
    baby_id: Mapped[int] = mapped_column(
        ForeignKey("babies.id", ondelete="CASCADE"), index=True
    )
    date: Mapped[date] = mapped_column(Date, index=True)
    meals: Mapped[dict] = mapped_column(JSON, default=dict)
    llm_explanation: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class MealFeedback(Base):
    __tablename__ = "meal_feedback"

    id: Mapped[int] = mapped_column(primary_key=True)
    baby_id: Mapped[int] = mapped_column(
        ForeignKey("babies.id", ondelete="CASCADE"), index=True
    )
    recipe_id: Mapped[int] = mapped_column(
        ForeignKey("recipes.id", ondelete="CASCADE"), index=True
    )
    daily_plan_id: Mapped[int | None] = mapped_column(
        ForeignKey("daily_plans.id", ondelete="SET NULL")
    )
    date: Mapped[date] = mapped_column(Date, index=True)
    status: Mapped[FeedbackStatus] = mapped_column(
        Enum(FeedbackStatus), index=True
    )
    rating: Mapped[FeedbackRating | None] = mapped_column(Enum(FeedbackRating))
    note: Mapped[str | None] = mapped_column(String(512))
```

- [ ] **Step 2: Register plan models in `__init__.py`**

Replace entire contents of `backend/app/models/__init__.py`:
```python
from app.models.account import Baby, User
from app.models.food import Ingredient, Recipe, RecipeIngredient
from app.models.plan import DailyPlan, MealFeedback
from app.models.profile import (
    BabyAllergen,
    BabyPreference,
    BabyTriedIngredient,
)

__all__ = [
    "User",
    "Baby",
    "Ingredient",
    "Recipe",
    "RecipeIngredient",
    "BabyAllergen",
    "BabyPreference",
    "BabyTriedIngredient",
    "DailyPlan",
    "MealFeedback",
]
```

- [ ] **Step 3: Write the failing plan model test**

`backend/tests/models/test_plan.py`:
```python
from datetime import date

import app.models  # noqa: F401
from app.models.account import Baby, User
from app.models.food import Ingredient, Recipe
from app.models.plan import DailyPlan, MealFeedback


def _baby_and_recipe(db_session):
    user = User(phone="13600000000")
    db_session.add(user)
    db_session.flush()
    baby = Baby(user_id=user.id, name="宝", birth_date=date(2025, 10, 1))
    db_session.add(baby)
    db_session.flush()
    ing = Ingredient(name="苹果", category="水果", min_age_months=6)
    db_session.add(ing)
    db_session.flush()
    recipe = Recipe(
        name="苹果泥", min_age=6, max_age=12, texture="puree", meal_type="snack",
    )
    db_session.add(recipe)
    db_session.flush()
    return baby.id, recipe.id


def test_daily_plan_persists(db_session):
    baby_id, _ = _baby_and_recipe(db_session)
    plan = DailyPlan(
        baby_id=baby_id, date=date(2026, 7, 5),
        meals={"lunch": {"recipe_id": 1}, "snack": {"recipe_id": 2}},
        llm_explanation="午餐补铁,加餐水果",
    )
    db_session.add(plan)
    db_session.commit()
    fetched = db_session.get(DailyPlan, plan.id)
    assert fetched is not None
    assert fetched.meals["lunch"]["recipe_id"] == 1
    assert fetched.llm_explanation == "午餐补铁,加餐水果"


def test_meal_feedback_persists(db_session):
    baby_id, recipe_id = _baby_and_recipe(db_session)
    fb = MealFeedback(
        baby_id=baby_id, recipe_id=recipe_id, date=date(2026, 7, 5),
        status="ate", rating="love", note="吃光了",
    )
    db_session.add(fb)
    db_session.commit()
    fetched = db_session.query(MealFeedback).filter_by(baby_id=baby_id).one()
    assert fetched.status.value == "ate"
    assert fetched.rating.value == "love"
    assert fetched.daily_plan_id is None
```

- [ ] **Step 4: Run plan model test to verify it passes**

Run (from `backend/`):
```bash
pytest tests/models/test_plan.py -v
```
Expected: `2 passed`.

- [ ] **Step 5: Run the full test suite**

Run (from `backend/`):
```bash
pytest -v
```
Expected: all tests pass (smoke, health, session, age, account, food, profile, plan).

- [ ] **Step 6: Commit**

```bash
git add backend/app/models/plan.py backend/app/models/__init__.py backend/tests/models/test_plan.py
git commit -m "feat: add daily plan and meal feedback models"
```

---

## Task 8: Alembic initial migration

**Files:**
- Create: `backend/alembic.ini`
- Create: `backend/alembic/env.py`
- Create: `backend/alembic/script.py.mako`
- Create: `backend/alembic/versions/` (empty dir)
- Create: `backend/tests/test_migration.py`
- Generated: `backend/alembic/versions/<rev>_initial_schema.py` (by `alembic revision`)

**Interfaces:**
- Produces: a committed, reproducible Alembic migration that creates all 10 tables on Postgres; `alembic upgrade head` is the canonical way to provision the DB from here on.

- [ ] **Step 1: Create `alembic.ini`**

`backend/alembic.ini`:
```ini
[alembic]
script_location = alembic
sqlalchemy.url =

[loggers]
keys = root,sqlalchemy,alembic

[handlers]
keys = console

[formatters]
keys = generic

[logger_root]
level = WARN
handlers = console
qualname =

[logger_sqlalchemy]
level = WARN
handlers =
qualname = sqlalchemy.engine

[logger_alembic]
level = INFO
handlers =
qualname = alembic

[handler_console]
class = StreamHandler
args = (sys.stderr,)
level = NOTSET
formatter = generic

[formatter_generic]
format = %(levelname)-5.5s [%(name)s] %(message)s
datefmt = %H:%M:%S
```

- [ ] **Step 2: Create `alembic/env.py`**

`backend/alembic/env.py`:
```python
from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from app.config import settings
from app.db.base import Base
import app.models  # noqa: F401  populate Base.metadata

config = context.config
config.set_main_option("sqlalchemy.url", settings.database_url)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    context.configure(
        url=config.get_main_option("sqlalchemy.url"),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
```

- [ ] **Step 3: Create `alembic/script.py.mako`**

`backend/alembic/script.py.mako`:
```mako
"""${message}

Revision ID: ${up_revision}
Revises: ${down_revision | comma,n}
Create Date: ${create_date}

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
${imports if imports else ""}

# revision identifiers, used by Alembic.
revision: str = ${repr(up_revision)}
down_revision: Union[str, None] = ${repr(down_revision)}
branch_labels: Union[str, Sequence[str], None] = ${repr(branch_labels)}
depends_on: Union[str, Sequence[str], None] = ${repr(depends_on)}


def upgrade() -> None:
    ${upgrades if upgrades else "pass"}


def downgrade() -> None:
    ${downgrades if downgrades else "pass"}
```

- [ ] **Step 4: Create the empty versions directory**

Run (from `backend/`):
```bash
mkdir -p alembic/versions
```

- [ ] **Step 5: Ensure Postgres is up and clean**

Run (from repo root):
```bash
docker compose up -d db
```
If a `babyfood` database from earlier experiments might have partial state, reset it:
```bash
docker compose down -v
docker compose up -d db
```
Expected: `db` is `Up (healthy)`.

- [ ] **Step 6: Autogenerate the initial migration**

Run (from `backend/`):
```bash
alembic revision --autogenerate -m "initial schema"
```
Expected: creates `alembic/versions/<hash>_initial_schema.py`; stdout ends with a summary listing 10 tables to create (`users`, `babies`, `baby_allergens`, `baby_preferences`, `baby_tried_ingredients`, `ingredients`, `recipes`, `recipe_ingredients`, `daily_plans`, `meal_feedback`).

> If the autogenerate output mentions any "downgrade" or unexpected drops, do NOT proceed — re-check that all models are imported in `app/models/__init__.py`.

- [ ] **Step 7: Apply the migration**

Run (from `backend/`):
```bash
alembic upgrade head
```
Expected: `Running upgrade -> <hash>, initial schema` with no errors.

- [ ] **Step 8: Write the migration verification test**

`backend/tests/test_migration.py`:
```python
import pytest
from sqlalchemy import create_engine, inspect
from sqlalchemy.exc import OperationalError

from app.config import settings

EXPECTED_TABLES = {
    "users",
    "babies",
    "baby_allergens",
    "baby_preferences",
    "baby_tried_ingredients",
    "ingredients",
    "recipes",
    "recipe_ingredients",
    "daily_plans",
    "meal_feedback",
}


def test_all_tables_present_after_migration():
    engine = create_engine(settings.database_url)
    try:
        inspector = inspect(engine)
    except OperationalError:
        pytest.skip(
            "Postgres unavailable; run `docker compose up -d db` "
            "and `alembic upgrade head`"
        )
    tables = set(inspector.get_table_names())
    missing = EXPECTED_TABLES - tables
    assert not missing, f"missing tables after migration: {sorted(missing)}"
```

- [ ] **Step 9: Run the migration test**

Run (from `backend/`):
```bash
pytest tests/test_migration.py -v
```
Expected: `1 passed` (Postgres is up and migrated).

- [ ] **Step 10: Run the full suite one more time**

Run (from `backend/`):
```bash
pytest -v
```
Expected: all tests pass.

- [ ] **Step 11: Commit**

```bash
git add backend/alembic.ini backend/alembic backend/tests/test_migration.py
git commit -m "feat: add alembic initial schema migration"
```

---

## Definition of Done (P1)

- `docker compose up -d db` brings up a healthy Postgres.
- `cd backend && pip install -e ".[dev]"` installs cleanly.
- `cd backend && pytest -v` is all green (smoke, health, session, age, 4 model suites, migration).
- `cd backend && alembic upgrade head` creates all 10 tables on Postgres.
- `cd backend && uvicorn app.main:app` serves `GET /health` → `{"status": "ok"}`.
- All 10 tables match the spec's data model (§5) — two-class allergens, tried-ingredient observation status, JSON columns for steps/nutrition/meals.

## What P1 explicitly does NOT include (later phases)

- Recipe/ingredient seed data + red-line rules → **P2**
- Recommendation pipeline + LLM service → **P3**
- Auth (SMS+JWT) + profile/feedback endpoints → **P4**
- Frontend + finalizing the API contract → **P5**
- Compliance content + deployment → **P6**
