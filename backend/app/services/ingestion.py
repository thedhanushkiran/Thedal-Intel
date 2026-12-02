import csv
import io
import json
from collections.abc import Iterable

from openpyxl import load_workbook

from app.services.extraction import (
    ADDITIONAL_FIELD_ALIASES,
    SUSPECT_FIELD_ALIASES,
    find_field,
    find_reference,
    normalise_header,
)


MAX_FILE_BYTES = 10 * 1024 * 1024


def read_upload(filename: str, content: bytes) -> tuple[list[dict[str, object]], list[str]]:
    if len(content) > MAX_FILE_BYTES:
        raise ValueError("File exceeds the 10 MB upload limit")

    suffix = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    if suffix == "csv":
        return _read_csv(content)
    if suffix in ("xlsx", "xlsm"):
        return _read_xlsx(content)
    raise ValueError("Only CSV, XLSX, and XLSM files are supported")


def _read_csv(content: bytes) -> tuple[list[dict[str, object]], list[str]]:
    text = content.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise ValueError("CSV has no header row")
    rows: list[dict[str, object]] = []
    for source_row_number, row in enumerate(reader, start=2):
        record = dict(row)
        record["__source_row_number"] = source_row_number
        rows.append(record)
    return _validate_rows(rows)


def _read_xlsx(content: bytes) -> tuple[list[dict[str, object]], list[str]]:
    try:
        workbook = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    except Exception as exc:
        raise ValueError("Unable to read the XLSX/XLSM workbook") from exc

    sheet = workbook.active
    rows = sheet.iter_rows(values_only=True)
    try:
        headers = next(rows)
    except StopIteration:
        raise ValueError("Workbook has no header row")

    cleaned_headers = [str(header).strip() if header is not None else "" for header in headers]
    if not any(cleaned_headers):
        raise ValueError("Workbook has no header row")

    records: list[dict[str, object]] = []
    for source_row_number, values in enumerate(rows, start=2):
        record = {header: value for header, value in zip(cleaned_headers, values) if header}
        record["__source_row_number"] = source_row_number
        records.append(record)
    workbook.close()
    return _validate_rows(records)


def _validate_rows(rows: Iterable[dict[str, object]]) -> tuple[list[dict[str, object]], list[str]]:
    valid: list[dict[str, object]] = []
    rejected: list[str] = []
    for index, row in enumerate(rows, start=2):
        if not any(str(value).strip() for value in row.values() if value is not None):
            rejected.append(f"Row {index}: empty")
            continue

        additional = find_field(row, ADDITIONAL_FIELD_ALIASES)
        suspect = find_field(row, SUSPECT_FIELD_ALIASES)
        if additional is None and suspect is None:
            rejected.append(f"Row {index}: missing crime additional information and suspect details")
            continue

        valid.append(row)
    return valid, rejected


def complaint_fields(row: dict[str, object]) -> tuple[str | None, str | None, str | None]:
    reference = find_reference(row)
    additional = find_field(row, ADDITIONAL_FIELD_ALIASES)
    suspect = find_field(row, SUSPECT_FIELD_ALIASES)
    return reference, additional, suspect


def source_row_number(row: dict[str, object]) -> int:
    value = row.get("__source_row_number")
    return int(value) if isinstance(value, int) else 2


def raw_data(row: dict[str, object]) -> str:
    serializable = {str(key): value for key, value in row.items() if not str(key).startswith("__")}
    return json.dumps(serializable, ensure_ascii=False, default=str)
