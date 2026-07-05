import sys

from app.db.session import SessionLocal
from app.seed.loader import load_ingredients, load_recipes


def main() -> int:
    action = sys.argv[1] if len(sys.argv) > 1 else "load"
    if action not in {"load"}:
        print(f"unknown action: {action}; usage: python -m app.seed [load]")
        return 2

    session = SessionLocal()
    try:
        n_ing = load_ingredients(session)
        n_rec, rejected = load_recipes(session)
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()

    print(f"ingredients={n_ing} recipes={n_rec}/{n_rec + len(rejected)} loaded")
    for r in rejected:
        print(f"  rejected: {r}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
