import math

from sqlalchemy.orm import Session

from app.config import settings
from app.llm.service import LLMUsage
from app.models.credit import CreditLedger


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
