from datetime import date


def age_months(birth_date: date, today: date | None = None) -> int:
    """整月龄(completed months)。"""
    today = today or date.today()
    if birth_date > today:
        raise ValueError("birth_date cannot be in the future")
    months = (today.year - birth_date.year) * 12 + (
        today.month - birth_date.month
    )
    if today.day < birth_date.day:
        months -= 1
    return max(months, 0)
