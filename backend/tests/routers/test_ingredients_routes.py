from app.auth import create_access_token


def _auth():
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def test_list_ingredients_returns_lightweight_fields(client, seed_data):
    resp = client.get("/api/ingredients", headers=_auth())
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) > 0
    assert set(data[0].keys()) == {"id", "name", "category", "allergen_group"}
    cats = [d["category"] for d in data]
    assert cats == sorted(cats)  # ordered by category


def test_list_ingredients_requires_token(client, seed_data):
    resp = client.get("/api/ingredients")
    assert resp.status_code == 401
