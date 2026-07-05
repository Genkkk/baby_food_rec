from datetime import date

import pytest

from app.domain.age import age_months


def test_full_month_completed():
    assert age_months(date(2026, 1, 15), today=date(2026, 2, 15)) == 1


def test_not_yet_full_month():
    assert age_months(date(2026, 1, 15), today=date(2026, 2, 14)) == 0


def test_across_years():
    assert age_months(date(2025, 11, 20), today=date(2026, 7, 5)) == 7


def test_future_birth_date_raises():
    with pytest.raises(ValueError):
        age_months(date(2026, 12, 1), today=date(2026, 7, 5))
