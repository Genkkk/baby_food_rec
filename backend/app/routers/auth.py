from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import create_access_token, get_current_user_id
from app.config import settings
from app.db.session import get_session
from app.models.account import User
from app.ratelimit import rate_limit
from app.schemas import SendCodeRequest, LoginRequest
from app.sms import MockVerificationService, VerificationService

router = APIRouter(prefix="/auth", tags=["auth"])

_mock_verification = MockVerificationService()


def get_verification_service() -> VerificationService:
    return _mock_verification


# SMS 发送限流:依赖项无法干净地从 body 读 phone,故按客户端 IP 计数
# (防脚本刷短信足够;按 phone 精确限流需把 phone 移到 path 或自定义
# body-reading 依赖,留作后续)。同一 IP 在 window 内超 max → 429。
_sms_rate_limit = rate_limit(
    key=lambda req: req.client.host if req.client else "unknown",
    max_calls=settings.sms_rate_max_per_window,
    window_seconds=settings.sms_rate_window_seconds,
)


@router.post("/sms/send")
def send_code(
    req: SendCodeRequest,
    verification: VerificationService = Depends(get_verification_service),
    _rl: None = Depends(_sms_rate_limit),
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
