import math

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.config import settings
from app.llm.service import LLMUsage
from app.models.credit import CreditLedger


def today_call_count(session: Session, user_id: int) -> int:
    """The user's successful LLM calls today (= today's credit_ledger rows).

    Uses DB-side CURRENT_DATE (not a Python date) so it's robust to the
    frozen-date test fixture and consistent with created_at's server default.
    """
    return session.execute(
        select(func.count()).select_from(CreditLedger).where(
            CreditLedger.user_id == user_id,
            func.date(CreditLedger.created_at) == func.current_date(),
        )
    ).scalar_one()


def compute_credits(usage: LLMUsage, model: str) -> int:
    """Abstract credits for one call. Output weighted higher than input."""
    return math.ceil(
        usage.prompt_tokens * settings.credit_input_weight
        + usage.completion_tokens * settings.credit_output_weight
    )


def record_credit_deduction(
    session: Session,
    *,
    user_id: int,
    baby_id: int | None,
    scenario: str,
    model: str,
    usage: LLMUsage,
) -> CreditLedger:
    row = CreditLedger(
        user_id=user_id,
        baby_id=baby_id,
        scenario=scenario,
        model=model,
        prompt_tokens=usage.prompt_tokens,
        completion_tokens=usage.completion_tokens,
        total_tokens=usage.total_tokens,
        credits=compute_credits(usage, model),
    )
    session.add(row)
    return row


_QUOTA_LOCK_NAMESPACE = 987654  # advisory-lock namespace for per-user quota serialization


def acquire_quota_lock(session: Session, user_id: int) -> None:
    """Serialize same-user recommend requests so the quota pre-check → LLM →
    ledger write is atomic (closes the TOCTOU window where two concurrent
    requests both pass the count check). Postgres-only: a transaction-scoped
    advisory lock held until the route session commits. SQLite (tests) is a
    no-op (no concurrency to guard)."""
    if session.get_bind().dialect.name == "postgresql":
        session.execute(
            text("SELECT pg_advisory_xact_lock(:ns, :uid)"),
            {"ns": _QUOTA_LOCK_NAMESPACE, "uid": user_id},
        )
