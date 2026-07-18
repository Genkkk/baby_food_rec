# Backend: FastAPI + uvicorn, prod image
# NOTE: deps live in pyproject.toml [project].dependencies (no requirements.txt),
# and setuptools package-discovery needs app/ present, so we copy the project
# then `pip install .` in one layer. .dockerignore keeps the copy lean.
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY pyproject.toml alembic.ini ./
COPY alembic/ ./alembic/
COPY app/ ./app/
# pip reads PIP_INDEX_URL from env; empty default → official PyPI (portable).
# China-dev mirror is injected via docker-compose.override.yml (gitignored).
ARG PIP_INDEX_URL=""
ENV PIP_INDEX_URL=${PIP_INDEX_URL}
RUN pip install .

EXPOSE 8000

# Self-contained: run migrations on every boot (idempotent), then serve.
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]
