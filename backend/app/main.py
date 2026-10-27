from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.errors import register_error_handlers
from app.logging_config import setup_logging
from app.routers import auth, dashboard, health, owner, public

API_PREFIX = "/api/v1"

setup_logging(settings.ENVIRONMENT)

app = FastAPI(
    title="SlotEase API",
    version="0.1.0",
    docs_url=None if settings.ENVIRONMENT == "production" else "/docs",
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
)

register_error_handlers(app)

app.include_router(health.router)
app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(owner.router, prefix=API_PREFIX)
app.include_router(public.router, prefix=API_PREFIX)
app.include_router(dashboard.router, prefix=API_PREFIX)
