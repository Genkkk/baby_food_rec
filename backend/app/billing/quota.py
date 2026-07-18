from sqlalchemy import text
from sqlalchemy.orm import Session

# 单行 UPSERT:同用户并发在该行上自然串行(行锁),无需 pg advisory lock,
# 且 WHERE call_count < cap 保证恰好 cap 个放行(闭合 TOCTOU)。
# SQLite ≥3.35 与 Postgres 均支持 ON CONFLICT … DO UPDATE … WHERE … RETURNING。
_RESERVE_SQL = text("""
    INSERT INTO daily_quota_usage (user_id, usage_date, call_count)
    VALUES (:uid, CURRENT_DATE, 1)
    ON CONFLICT (user_id, usage_date) DO UPDATE
      SET call_count = daily_quota_usage.call_count + 1
    WHERE daily_quota_usage.call_count < :cap
    RETURNING call_count
""")

_REFUND_SQL = text("""
    UPDATE daily_quota_usage SET call_count = call_count - 1
    WHERE user_id = :uid AND usage_date = CURRENT_DATE AND call_count > 0
""")

_COUNT_SQL = text("""
    SELECT call_count FROM daily_quota_usage
    WHERE user_id = :uid AND usage_date = CURRENT_DATE
""")


def reserve_quota_slot(session: Session, user_id: int, cap: int) -> bool:
    """原子预留一次额度。成功 → True;已到顶(cap 用尽)→ False。
    cap 必须 ≥ 1(INSERT 首次路径返回 call_count=1,假定 ≤ cap)。"""
    result = session.execute(_RESERVE_SQL, {"uid": user_id, "cap": cap})
    return result.first() is not None


def refund_quota_slot(session: Session, user_id: int) -> None:
    """degrade(LLM 未真正调用)时 best-effort 减回,保留'不成功不扣'。"""
    session.execute(_REFUND_SQL, {"uid": user_id})


def today_usage_count(session: Session, user_id: int) -> int:
    """该用户当日已用额度(计数表读;O(1))。"""
    row = session.execute(_COUNT_SQL, {"uid": user_id}).first()
    return int(row[0]) if row else 0
