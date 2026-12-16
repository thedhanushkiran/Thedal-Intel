from fastapi import Depends, FastAPI
from starlette.middleware.sessions import SessionMiddleware

from app.api.auth import router as auth_router
from app.api.complaints import router as complaints_router
from app.api.indicators import router as indicators_router
from app.api.intelligence import router as intelligence_router
from app.core.config import settings
from app.db import Base, engine
from app.services.auth import get_current_user

app = FastAPI(
    title="Thedal Intelligence",
    version="0.1.0",
    description="Defensive cyber-intelligence API for authorised complaint processing",
)

app.add_middleware(
    SessionMiddleware,
    secret_key=settings.session_secret,
    max_age=settings.session_max_age,
    same_site="lax",
    https_only=settings.session_cookie_secure,
)

Base.metadata.create_all(bind=engine)
app.include_router(auth_router, prefix="/api/v1")
authenticated = [Depends(get_current_user)]
app.include_router(complaints_router, prefix="/api/v1", dependencies=authenticated)
app.include_router(indicators_router, prefix="/api/v1", dependencies=authenticated)
app.include_router(intelligence_router, prefix="/api/v1", dependencies=authenticated)


@app.get("/health")
def health():
    return {"status": "ok"}
