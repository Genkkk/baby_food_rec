"""membership + orders + daily_quota_usage

Revision ID: 7c2a1f9b4d10
Revises: 53e7da5a75c1
Create Date: 2026-07-18 10:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "7c2a1f9b4d10"
down_revision: Union[str, None] = "53e7da5a75c1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # users 加会员列(str-stored tier,不用 PG enum 类型)
    op.add_column("users", sa.Column("tier", sa.String(length=8), nullable=False, server_default="free"))
    op.add_column("users", sa.Column("membership_expires_at", sa.DateTime(timezone=True), nullable=True))

    op.create_table(
        "orders",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("order_no", sa.String(length=32), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("plan_id", sa.String(length=16), nullable=False),
        sa.Column("amount_fen", sa.BigInteger(), nullable=False),
        sa.Column("period_days", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="pending"),
        sa.Column("provider", sa.String(length=16), nullable=False, server_default="mock"),
        sa.Column("provider_order_id", sa.String(length=64), nullable=True),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("order_no", name="uq_orders_order_no"),
    )
    op.create_index(op.f("ix_orders_user_id"), "orders", ["user_id"], unique=False)
    op.create_index("ix_orders_user_id_created_at", "orders", ["user_id", "created_at"], unique=False)

    op.create_table(
        "daily_quota_usage",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("usage_date", sa.Date(), nullable=False),
        sa.Column("call_count", sa.Integer(), nullable=False, server_default="0"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "usage_date", name="pk_daily_quota_usage"),
    )

    # 一次性回填:把当天已有 credit_ledger 调用数灌入计数表,避免部署当天计数清零
    op.execute("""
        INSERT INTO daily_quota_usage (user_id, usage_date, call_count)
        SELECT user_id, CURRENT_DATE, COUNT(*)
        FROM credit_ledger
        WHERE date(created_at) = CURRENT_DATE
        GROUP BY user_id
        ON CONFLICT (user_id, usage_date) DO NOTHING
    """)


def downgrade() -> None:
    op.drop_table("daily_quota_usage")
    op.drop_index("ix_orders_user_id_created_at", table_name="orders")
    op.drop_index(op.f("ix_orders_user_id"), table_name="orders")
    op.drop_table("orders")
    op.drop_column("users", "membership_expires_at")
    op.drop_column("users", "tier")
