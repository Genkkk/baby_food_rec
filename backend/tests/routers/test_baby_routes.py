from datetime import date

from app.auth import create_access_token


def _auth():
    """Return auth headers for the seeded user (id=1, phone=13800000000).

    The caller is responsible for seeding a User row with id=1 into ``db_session``
    before calling endpoints that depend on the user existing. baby endpoints
    only need the JWT's user_id, but the foreign key on Baby.user_id requires a
    real user row to be present.
    """
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def test_create_baby(client, db_session):
    # first create a user (login creates user; here insert directly)
    from app.models.account import User

    db_session.add(User(phone="13800000000", id=1))
    db_session.flush()
    h = _auth()
    resp = client.post(
        "/api/baby", json={"name": "小宝", "birth_date": "2025-11-05"}, headers=h
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["name"] == "小宝"
    assert "age_months" in data


def test_get_baby(client, db_session):
    from app.models.account import User, Baby

    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()
    h = _auth()
    resp = client.get("/api/baby", headers=h)
    assert resp.status_code == 200
    assert resp.json()["name"] == "宝"


def test_get_baby_not_found(client, db_session):
    from app.models.account import User

    db_session.add(User(phone="13800000000", id=1))
    db_session.flush()
    h = _auth()
    resp = client.get("/api/baby", headers=h)
    assert resp.status_code == 404


def test_no_token_rejected(client):
    resp = client.get("/api/baby")
    # HTTPBearer auto-rejects a missing Authorization header. In FastAPI
    # 0.139.0 this raises 401 (not 403 as the brief asserts); the intent of
    # the test is simply that the request is rejected unauthenticated.
    assert resp.status_code == 401


def test_put_allergens(client, db_session):
    from app.models.account import User, Baby

    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()
    h = _auth()
    resp = client.put(
        "/api/baby/allergens",
        json={"confirmed": ["蛋"], "avoidance": ["鱼"]},
        headers=h,
    )
    assert resp.status_code == 200
    assert resp.json()["confirmed"] == ["蛋"]
    # verify GET
    resp2 = client.get("/api/baby/allergens", headers=h)
    assert resp2.json()["confirmed"] == ["蛋"]


def test_put_allergens_dedupes_intra_list_dupes(client, db_session):
    """Regression: intra-list dupes used to hit IntegrityError on the composite
    PK (baby_id, ingredient_or_group) and return 500."""
    from app.models.account import User, Baby

    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()
    h = _auth()
    resp = client.put(
        "/api/baby/allergens",
        json={"confirmed": ["蛋", "蛋"], "avoidance": []},
        headers=h,
    )
    assert resp.status_code == 200
    # dedupe preserves order, single instance
    assert resp.json() == {"confirmed": ["蛋"], "avoidance": []}
    # verify GET sees a single row
    resp2 = client.get("/api/baby/allergens", headers=h)
    assert resp2.json() == {"confirmed": ["蛋"], "avoidance": []}


def test_put_preferences(client, db_session):
    from app.models.account import User, Baby

    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()
    h = _auth()
    resp = client.put(
        "/api/baby/preferences",
        json={"liked": ["牛肉"], "disliked": ["胡萝卜"]},
        headers=h,
    )
    assert resp.status_code == 200
    assert resp.json()["liked"] == ["牛肉"]


def test_put_preferences_dedupes_intra_list_dupes(client, db_session):
    """Regression: same intra-list-dupe class as allergens, guarded on the
    composite PK (baby_id, target)."""
    from app.models.account import User, Baby

    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()
    h = _auth()
    resp = client.put(
        "/api/baby/preferences",
        json={"liked": ["牛肉", "牛肉", "鱼"], "disliked": ["胡萝卜"]},
        headers=h,
    )
    assert resp.status_code == 200
    assert resp.json() == {"liked": ["牛肉", "鱼"], "disliked": ["胡萝卜"]}


def test_update_baby(client, db_session):
    from app.models.account import User, Baby

    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5)))
    db_session.flush()
    h = _auth()
    resp = client.put(
        "/api/baby", json={"name": "小宝"}, headers=h
    )
    assert resp.status_code == 200
    assert resp.json()["name"] == "小宝"


def test_get_tried_ingredients(client, db_session):
    from app.models.account import User, Baby
    from app.models.enums import TriedStatus
    from app.models.food import Ingredient
    from app.models.profile import BabyTriedIngredient

    db_session.add(User(phone="13800000000", id=1))
    baby = Baby(user_id=1, name="宝", birth_date=date(2025, 11, 5))
    db_session.add(baby)
    db_session.add(
        Ingredient(
            id=1, name="胡萝卜", category="vegetable", min_age_months=6
        )
    )
    db_session.flush()
    db_session.add(
        BabyTriedIngredient(
            baby_id=baby.id,
            ingredient_id=1,
            first_tried_date=date(2025, 12, 1),
            status=TriedStatus.observing_3d,
        )
    )
    db_session.flush()
    h = _auth()
    resp = client.get("/api/baby/tried-ingredients", headers=h)
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["ingredient_id"] == 1
    assert data[0]["status"] == "observing_3d"


# --- Profile-change plan invalidation (spec A / Task 1) --------------------
# A cached today-plan must be dropped when a recommendation-relevant profile
# field changes, so the next GET /today regenerates against the fresh profile.
# birth_date (real change) / allergens / preferences invalidate;
# name / gender edits do NOT.


def _seed_today_plan(db_session, baby_id, *, explanation="stale"):
    """Insert a today-dated DailyPlan row simulating a cached plan."""
    from sqlalchemy import select

    from app.models.plan import DailyPlan

    db_session.add(
        DailyPlan(
            baby_id=baby_id,
            date=date.today(),
            meals={"breakfast": None},
            llm_explanation=explanation,
        )
    )
    db_session.flush()
    return db_session.execute(
        select(DailyPlan).where(
            DailyPlan.baby_id == baby_id, DailyPlan.date == date.today()
        )
    ).scalar_one()


def _today_plan(db_session, baby_id):
    """Re-query the today plan row (forces a DB hit past the identity map)."""
    from sqlalchemy import select

    from app.models.plan import DailyPlan

    # synchronize_session="evaluate" already expunges deleted rows from the
    # identity map, but expire_all() guarantees the SELECT hits the DB even
    # if the route never touched the object (defensive against drift).
    db_session.expire_all()
    return db_session.execute(
        select(DailyPlan).where(
            DailyPlan.baby_id == baby_id, DailyPlan.date == date.today()
        )
    ).scalar_one_or_none()


def test_update_baby_birth_date_change_invalidates_today_plan(client, db_session):
    """PUT /api/baby with a REAL birth_date change deletes today's DailyPlan
    (root cause: cached plan is blind to age corrections like >24mo -> in-range)."""
    from app.models.account import User, Baby

    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2024, 1, 1)))
    db_session.flush()
    _seed_today_plan(db_session, 1, explanation="stale 30mo empty")
    h = _auth()
    resp = client.put(
        "/api/baby", json={"birth_date": "2025-11-01"}, headers=h
    )
    assert resp.status_code == 200
    assert resp.json()["birth_date"] == "2025-11-01"
    assert _today_plan(db_session, 1) is None


def test_update_baby_name_only_keeps_today_plan(client, db_session):
    """PUT /api/baby editing only name (birth_date unchanged) must NOT
    invalidate — name has no effect on recommendations and shouldn't disrupt
    the user's current day."""
    from app.models.account import User, Baby

    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 1)))
    db_session.flush()
    _seed_today_plan(db_session, 1, explanation="keep me")
    h = _auth()
    resp = client.put("/api/baby", json={"name": "小宝"}, headers=h)
    assert resp.status_code == 200
    assert resp.json()["name"] == "小宝"
    kept = _today_plan(db_session, 1)
    assert kept is not None
    assert kept.llm_explanation == "keep me"


def test_update_baby_gender_only_keeps_today_plan(client, db_session):
    """gender edit (no birth_date change) must NOT invalidate either."""
    from app.models.account import User, Baby

    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 1)))
    db_session.flush()
    _seed_today_plan(db_session, 1, explanation="keep me")
    h = _auth()
    resp = client.put("/api/baby", json={"gender": "女"}, headers=h)
    assert resp.status_code == 200
    assert _today_plan(db_session, 1) is not None


def test_put_allergens_invalidates_today_plan(client, db_session):
    """PUT /api/baby/allergens deletes today's DailyPlan so the next /today
    re-filters against the new allergen set (allergen safety)."""
    from app.models.account import User, Baby

    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 1)))
    db_session.flush()
    _seed_today_plan(db_session, 1)
    h = _auth()
    resp = client.put(
        "/api/baby/allergens",
        json={"confirmed": ["蛋"], "avoidance": ["鱼"]},
        headers=h,
    )
    assert resp.status_code == 200
    assert _today_plan(db_session, 1) is None


def test_put_preferences_invalidates_today_plan(client, db_session):
    """PUT /api/baby/preferences deletes today's DailyPlan (liked/disliked
    feed the recommendation sort_key)."""
    from app.models.account import User, Baby

    db_session.add(User(phone="13800000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 11, 1)))
    db_session.flush()
    _seed_today_plan(db_session, 1)
    h = _auth()
    resp = client.put(
        "/api/baby/preferences",
        json={"liked": ["牛肉"], "disliked": ["胡萝卜"]},
        headers=h,
    )
    assert resp.status_code == 200
    assert _today_plan(db_session, 1) is None
