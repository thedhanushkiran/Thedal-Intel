from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Complaint, ExtractedIndicator
from app.schemas import CorrelatedComplaintOut, IndicatorOut

router = APIRouter(prefix="/indicators", tags=["indicators"])


@router.get("/{indicator_id}/correlated", response_model=list[CorrelatedComplaintOut])
def correlated_complaints(indicator_id: int, db: Session = Depends(get_db)):
    indicator = db.get(ExtractedIndicator, indicator_id)
    if indicator is None:
        raise HTTPException(status_code=404, detail="Indicator not found")

    statement = (
        select(Complaint)
        .join(ExtractedIndicator, ExtractedIndicator.complaint_id == Complaint.id)
        .where(
            ExtractedIndicator.kind == indicator.kind,
            ExtractedIndicator.normalized_value == indicator.normalized_value,
            Complaint.id != indicator.complaint_id,
        )
        .order_by(Complaint.id)
    )
    return list(db.scalars(statement).unique())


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
