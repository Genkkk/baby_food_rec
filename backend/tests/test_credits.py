from datetime import date, datetime, timedelta

from app.credits import compute_credits, record_credit_deduction, today_call_count
from app.llm.service import LLMUsage
from app.models.account import Baby, User
from app.models.credit import CreditLedger


def test_compute_credits_weights_output():
    # prompt=100, completion=50, weights 1/3 -> 100*1 + 50*3 = 250
    assert compute_credits(LLMUsage(100, 50, 150), "deepseek-chat") == 250


def test_record_credit_deduction_writes_row(db_session):
    db_session.add(User(phone="13900000000", id=1))
    db_session.add(Baby(user_id=1, name="宝", birth_date=date(2025, 1, 1), id=1))
    db_session.flush()
    row = record_credit_deduction(
        db_session, user_id=1, baby_id=1, scenario="today",
        model="deepseek-chat", usage=LLMUsage(100, 50, 150),
    )
    db_session.flush()
    assert row.credits == 250
    assert row.total_tokens == 150
    assert row.scenario == "today"
    rows = db_session.query(CreditLedger).all()
    assert len(rows) == 1


def test_today_call_count_counts_only_today(db_session):
    db_session.add(User(id=1, phone="13900000000"))
    db_session.flush()
    # 2 rows today (created_at server-default = now), 1 row yesterday
    for _ in range(2):
        db_session.add(CreditLedger(
            user_id=1, scenario="today", model="deepseek-chat",
            prompt_tokens=10, completion_tokens=5, total_tokens=15, credits=25,
        ))
    db_session.add(CreditLedger(
        user_id=1, scenario="today", model="deepseek-chat",
        prompt_tokens=10, completion_tokens=5, total_tokens=15, credits=25,
        created_at=datetime.utcnow() - timedelta(days=1),
    ))
    db_session.flush()
    assert today_call_count(db_session, 1) == 2
