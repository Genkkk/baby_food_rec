from datetime import date

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.models.plan import DailyPlan


def invalidate_today_plan(
    session: Session, baby_id: int, today: date | None = None
) -> None:
    """删除该宝宝今日的 DailyPlan,使下次 GET /today 按当前档案重新生成。

    必须与触发它的档案更新跑在同一事务(同一个 session),这样更新失败时
    删除也会一起回滚。``today`` 默认取 ``date.today()``;测试可显式传入。
    """
    today = today or date.today()
    session.execute(
        delete(DailyPlan).where(
            DailyPlan.baby_id == baby_id, DailyPlan.date == today
        )
    )
