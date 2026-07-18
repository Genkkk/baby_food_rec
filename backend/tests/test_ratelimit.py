"""In-process fixed-window rate limiter — TDD tests (Task 7).

Covers:
- Allows up to `max_calls` within the window.
- Cap+1 within the same window → HTTP 429.
- Different keys accumulate independently (per-user / per-IP intent).
- Window expiry releases the slot (monotonic clock + monkeypatch).
- Key derivation is safe on missing token (the recommend key fn must not
  raise when the Authorization header is absent — it falls back to IP/host).
"""
import time

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.ratelimit import rate_limit


def _app(max_calls, window, key=None):
    app = FastAPI()
    if key is None:
        key = lambda req: "k"  # noqa: E731 — single-bucket test default
    limiter = rate_limit(key=key, max_calls=max_calls, window_seconds=window)

    @app.get("/x")
    def hit(_=Depends(limiter)):
        return {"ok": True}
    return app


def test_allows_up_to_cap():
    client = TestClient(_app(2, 60))
    assert client.get("/x").status_code == 200
    assert client.get("/x").status_code == 200


def test_blocks_over_cap():
    client = TestClient(_app(1, 60))
    client.get("/x")
    assert client.get("/x").status_code == 429


def test_distinct_keys_independent():
    """Different keys accumulate in their own buckets (per-user/IP intent)."""
    client = TestClient(_app(1, 60, key=lambda req: req.headers.get("X-K", "a")))
    assert client.get("/x", headers={"X-K": "a"}).status_code == 200
    assert client.get("/x", headers={"X-K": "a"}).status_code == 429  # 'a' exhausted
    assert client.get("/x", headers={"X-K": "b"}).status_code == 200  # 'b' still fresh


def test_window_expiry_releases_slot(monkeypatch):
    """After `window_seconds` elapsed (monotonic clock), a new call is allowed."""
    t = [0.0]
    monkeypatch.setattr("app.ratelimit.time.monotonic", lambda: t[0])

    client = TestClient(_app(1, 60))
    assert client.get("/x").status_code == 200
    assert client.get("/x").status_code == 429  # still inside window
    t[0] += 61  # advance past window
    assert client.get("/x").status_code == 200  # new window opens


def test_recommend_key_safe_without_token():
    """The recommend key fn derives user_id from the JWT but must fall back to
    IP/host when the Authorization header is absent or the JWT is invalid.
    Verifies no KeyError / AttributeError leaks as a 500.

    Exercises the actual production key fn (_recommend_key) via a stub request
    rather than re-implementing its logic, so a regression in the real fn
    surfaces here.
    """
    from app.routers.recommend import _recommend_key

    class _Client:
        host = "127.0.0.1"

    class _Req:
        headers = {}  # no Authorization header
        client = _Client()

    # Missing Authorization header → falls back to client IP, prefixed "ip:".
    assert _recommend_key(_Req()) == "ip:127.0.0.1"

    class _ReqNoClient:
        headers = {}
        client = None

    # No client at all → still safe (uses the literal "?" sentinel).
    assert _recommend_key(_ReqNoClient()) == "ip:?"

    # Invalid (non-JWT) token string → decode_token returns None → IP fallback.
    class _ReqBadToken:
        headers = {"authorization": "Bearer not-a-jwt"}
        client = _Client()

    assert _recommend_key(_ReqBadToken()) == "ip:127.0.0.1"
