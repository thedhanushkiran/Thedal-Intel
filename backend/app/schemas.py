from datetime import datetime

from pydantic import BaseModel, ConfigDict


class IndicatorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    complaint_id: int
    kind: str
    value: str
    normalized_value: str
    source_field: str
    source_row_number: int
    context: str | None
    extraction_method: str
    confidence: str
    created_at: datetime


class ComplaintOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reference_id: str | None
    source_filename: str
    source_row_number: int
    crime_additional_information: str | None
    suspect_details: str | None
    created_at: datetime


class UploadSummary(BaseModel):
    filename: str
    imported_rows: int
    rejected_rows: int
    extracted_indicators: int
    complaints: list[ComplaintOut]
