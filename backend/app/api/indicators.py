from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import ExtractedIndicator
from app.schemas import IndicatorOut

router = APIRouter(prefix="/indicators", tags=["indicators"])


@router.get("", response_model=list[IndicatorOut])
def list_indicators(
    complaint_id: int | None = Query(default=None),
    kind: str | None = Query(default=None, min_length=1, max_length=64),
    db: Session = Depends(get_db),
):
    statement = select(ExtractedIndicator).order_by(ExtractedIndicator.id.desc())
    if complaint_id is not None:
        statement = statement.where(ExtractedIndicator.complaint_id == complaint_id)
    if kind:
        statement = statement.where(ExtractedIndicator.kind == kind)
    return list(db.scalars(statement))
