from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Complaint, ExtractedIndicator
from app.schemas import ComplaintOut, IndicatorOut, UploadSummary
from app.services.extraction import extract_indicators
from app.services.ingestion import complaint_fields, raw_data, read_upload, source_row_number

router = APIRouter(prefix="/complaints", tags=["complaints"])


@router.post("/upload", response_model=UploadSummary)
async def upload_complaints(file: UploadFile, db: Session = Depends(get_db)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="A filename is required")

    content = await file.read(10 * 1024 * 1024 + 1)
    try:
        rows, rejected = read_upload(file.filename, content)
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="CSV must be UTF-8 encoded")
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    complaints: list[Complaint] = []
    indicator_count = 0

    try:
        for row in rows:
            row_number = source_row_number(row)
            reference, additional, suspect = complaint_fields(row)
            complaint = Complaint(
                reference_id=reference,
                source_filename=file.filename,
                source_row_number=row_number,
                crime_additional_information=additional,
                suspect_details=suspect,
                raw_data_json=raw_data(row),
            )
            db.add(complaint)
            db.flush()

            fields = {
                "crime_additional_information": additional,
                "suspect_details": suspect,
            }
            for source_field, text in fields.items():
                if not text:
                    continue
                for candidate in extract_indicators(text, source_field, row_number):
                    existing = db.scalar(select(ExtractedIndicator).where(
                        ExtractedIndicator.complaint_id == complaint.id,
                        ExtractedIndicator.kind == candidate.kind,
                        ExtractedIndicator.normalized_value == candidate.normalized_value,
                    ))
                    if existing:
                        continue
                    db.add(ExtractedIndicator(
                        complaint_id=complaint.id,
                        kind=candidate.kind,
                        value=candidate.value,
                        normalized_value=candidate.normalized_value,
                        source_field=candidate.source_field,
                        source_row_number=candidate.source_row_number,
                        context=candidate.context,
                        extraction_method="deterministic",
                        confidence=candidate.confidence,
                    ))
                    indicator_count += 1
            complaints.append(complaint)

        db.commit()
    except Exception:
        db.rollback()
        raise

    for complaint in complaints:
        db.refresh(complaint)

    return UploadSummary(
        filename=file.filename,
        imported_rows=len(complaints),
        rejected_rows=len(rejected),
        extracted_indicators=indicator_count,
        complaints=complaints,
    )


@router.get("", response_model=list[ComplaintOut])
def list_complaints(db: Session = Depends(get_db)):
    return list(db.scalars(select(Complaint).order_by(Complaint.id.desc())))


@router.get("/{complaint_id}", response_model=ComplaintOut)
def get_complaint(complaint_id: int, db: Session = Depends(get_db)):
    complaint = db.get(Complaint, complaint_id)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    return complaint


@router.get("/{complaint_id}/export", response_class=Response)
def export_complaint(complaint_id: int, db: Session = Depends(get_db)):
    complaint = db.get(Complaint, complaint_id)
    if complaint is None:
        raise HTTPException(status_code=404, detail="Complaint not found")

    indicators = list(db.scalars(
        select(ExtractedIndicator)
        .where(ExtractedIndicator.complaint_id == complaint.id)
        .order_by(ExtractedIndicator.kind, ExtractedIndicator.normalized_value)
    ))
    lines = [
        "Thedal Intelligence - Complaint Annexure",
        "=" * 48,
        "",
        "Complaint record",
        f"Database ID: {complaint.id}",
        f"Reference ID: {complaint.reference_id or '[not provided]'}",
        f"Source file: {complaint.source_filename}",
        f"Source row: {complaint.source_row_number}",
        f"Created at: {complaint.created_at.isoformat()}",
        f"Crime additional information: {complaint.crime_additional_information or '[not provided]'}",
        f"Suspect details: {complaint.suspect_details or '[not provided]'}",
        "",
        "Stored source row (JSON)",
        complaint.raw_data_json,
        "",
        f"Extracted indicators ({len(indicators)})",
    ]
    for indicator in indicators:
        lines.extend([
            "",
            f"Kind: {indicator.kind}",
            f"Value: {indicator.value}",
            f"Normalized value: {indicator.normalized_value}",
            f"Source field: {indicator.source_field}",
            f"Source row: {indicator.source_row_number}",
            f"Confidence: {indicator.confidence}",
            f"Context: {indicator.context or '[not available]'}",
        ])

    lines.extend([
        "",
        "Intelligence and risk findings",
        "No findings are attached: passive intelligence results are collected on request "
        "and are not persisted with complaint records.",
        "This export is not a legal finding; human verification is required before action.",
        "",
    ])
    return Response(
        content="\n".join(lines),
        media_type="text/plain",
        headers={
            "Content-Disposition": f'attachment; filename="complaint-{complaint.id}-annexure.txt"'
        },
    )
