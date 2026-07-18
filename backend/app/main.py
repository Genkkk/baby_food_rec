from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import auth as auth_router
from app.routers import baby as baby_router
from app.routers import credits as credits_router
from app.routers import feedback as feedback_router
from app.routers import ingredients as ingredients_router
from app.routers import membership as membership_router
from app.routers import recommend as recommend_router

app = FastAPI(title=settings.app_name)

# CORS: the Next.js frontend talks directly to the API (no BFF in MVP, per design §2).
# Allowed origins are configurable via CORS_ORIGINS (comma-separated); the dev default
# allows the Next.js dev server on http://localhost:3000.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(baby_router.router)
app.include_router(credits_router.router)
app.include_router(feedback_router.router)
app.include_router(ingredients_router.router)
app.include_router(membership_router.router)
app.include_router(recommend_router.router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
