from fastapi import FastAPI

from app.api.complaints import router as complaints_router
from app.api.indicators import router as indicators_router
from app.api.intelligence import router as intelligence_router
from app.db import Base, engine

app = FastAPI(
    title="Thedal Intelligence",
    version="0.1.0",
    description="Defensive cyber-intelligence API for authorised complaint processing",
)

Base.metadata.create_all(bind=engine)
app.include_router(complaints_router, prefix="/api/v1")
app.include_router(indicators_router, prefix="/api/v1")
app.include_router(intelligence_router, prefix="/api/v1")


@app.get("/health")
def health():
    return {"status": "ok"}
