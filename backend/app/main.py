from fastapi import FastAPI

from app.config import settings
from app.routers import auth as auth_router
from app.routers import baby as baby_router
from app.routers import feedback as feedback_router
from app.routers import recommend as recommend_router

app = FastAPI(title=settings.app_name)
app.include_router(auth_router.router)
app.include_router(baby_router.router)
app.include_router(feedback_router.router)
app.include_router(recommend_router.router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
