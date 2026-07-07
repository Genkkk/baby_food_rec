"""One-shot script to record real DeepSeek responses as replay fixtures.

NOTE: the test-driven record/replay in tests/routers/conftest.py::replay_llm
is the PRIMARY recording path — it builds fixtures with byte-identical prompts
to what the test suite replays. This script is kept as a low-tech alternative
for ad-hoc recording against the dev Postgres baby; if you use it, the
resulting fixtures may NOT match test prompts (different baby, different
recipe pool) and replay tests will fail with "no fixture for <hash>".

Preferred recording command (test-driven, deterministic):
  cd backend && unset ALL_PROXY all_proxy
  LLM_RECORD=1 /opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python \\
      -m pytest tests/routers/test_recommend_routes.py -v

This script (ad-hoc, dev DB):

  Preconditions: LLM_API_KEY in backend/.env; seed data loaded
  (`python -m app.seed load`); a baby exists for some user (POST /api/baby).

  cd backend && unset ALL_PROXY all_proxy
  /opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python -m scripts.record_llm_fixtures
"""
from datetime import date

from sqlalchemy import select

from app.config import settings
from app.db.session import get_session
from app.llm.openai_adapter import OpenAICompatAdapter
from app.llm.recorder import RecorderLLMService
from app.models.account import Baby
from app.models.plan import DailyPlan
from app.recommend.ai_pipeline import recommend_swap_ai, recommend_today_ai

FIXTURE_DIR = "tests/fixtures/llm"


def main():
    real = OpenAICompatAdapter(settings.llm_base_url, settings.llm_api_key, settings.llm_model)
    rec = RecorderLLMService(real, mode="record", fixture_dir=FIXTURE_DIR)
    session = next(get_session())
    try:
        baby = session.execute(select(Baby)).scalars().first()
        if baby is None:
            raise SystemExit("no baby in DB — create one via POST /api/baby first")
        recommend_today_ai(session, baby.id, date.today(), rec)
        plan = session.execute(
            select(DailyPlan).where(DailyPlan.baby_id == baby.id)
        ).scalar_one()
        bf_id = plan.meals["breakfast"]["recipe_id"]
        recommend_swap_ai(session, baby.id, date.today(), "breakfast", rec, bf_id)
        session.commit()
    finally:
        session.close()
    print("recorded fixtures to", FIXTURE_DIR)


if __name__ == "__main__":
    main()
