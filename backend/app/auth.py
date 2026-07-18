from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.config import settings
from app.db.session import get_session
from app.models.account import User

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


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_security),
    session: Session = Depends(get_session),
) -> User:
    """解码 JWT 并加载完整 User 行(含 tier / membership_expires_at)。
    tier 不放 JWT(避免刚付费 token 陈旧仍显示免费态),每次查库。"""
    payload = decode_token(credentials.credentials)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = session.get(User, payload["user_id"])
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user
