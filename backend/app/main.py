from fastapi import FastAPI

from app.config import settings
from app.routers import auth as auth_router

app = FastAPI(title=settings.app_name)
app.include_router(auth_router.router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
