from datetime import datetime

from sqlalchemy import BigInteger, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    # unique=True backs lookups with a B-tree index in PG, so index=True is
    # redundant (would emit a second, separate ix_orders_order_no). Keep
    # `unique=True` only — that matches migration 7c2a1f9b4d10's uq_orders_order_no.
    order_no: Mapped[str] = mapped_column(String(32), unique=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    plan_id: Mapped[str] = mapped_column(String(16))           # monthly | yearly
    amount_fen: Mapped[int] = mapped_column(BigInteger)        # price in fen, snapshotted
    period_days: Mapped[int] = mapped_column(Integer)          # snapshotted from plan
    status: Mapped[str] = mapped_column(String(16), nullable=False, server_default="pending")
    provider: Mapped[str] = mapped_column(String(16), default="mock", server_default="mock")
    provider_order_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
