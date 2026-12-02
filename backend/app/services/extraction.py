import ipaddress
import re
from dataclasses import dataclass
from urllib.parse import urlparse


@dataclass(frozen=True)
class IndicatorCandidate:
    kind: str
    value: str
    normalized_value: str
    source_field: str
    source_row_number: int
    context: str | None
    confidence: str = "high"


EMAIL_RE = re.compile(r"(?<![\w.-])([a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)", re.I)
URL_RE = re.compile(r"(?i)\b(?:https?://|www\.)[^\s<>\"'`]+")
DOMAIN_RE = re.compile(r"(?<![\w.-])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]+)(?![\w.-])", re.I)
PHONE_RE = re.compile(r"(?<!\w)(?:\+?91[-.\s]?)?[6-9]\d{9}(?!\w)")
UPI_RE = re.compile(r"(?<![\w.-])[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{2,64}(?![\w.-])")
BTC_RE = re.compile(r"(?<![A-Za-z0-9])[13][a-km-zA-HJ-NP-Z1-9]{25,34}(?![A-Za-z0-9])")
ETH_RE = re.compile(r"(?<![A-Za-z0-9])0x[a-fA-F0-9]{40}(?![A-Za-z0-9])")

SOCIAL_PATTERNS = {
    "instagram": re.compile(r"(?i)(?:instagram\.com/(?:p/|[a-z0-9_.-]+)|(?:^|[^a-z0-9_.])@[a-z0-9_.-]{2,30}(?=$|[^a-z0-9_.]))"),
    "facebook": re.compile(r"(?i)facebook\.com/[a-zA-Z0-9._-]+"),
    "telegram": re.compile(r"(?i)(?:t\.me|telegram\.me)/[a-zA-Z0-9_+.-]+|(?:^|[^a-z0-9_])@[a-zA-Z0-9_]{5,32}(?=$|[^a-z0-9_])"),
    "whatsapp": re.compile(r"(?i)(?:wa\.me|whatsapp\.com)/[^\s<>]+|(?:whatsapp(?:[-\s]?number)?[:\s]+)(?:\+?\d[\d\s-]{7,15})"),
}

REFERENCE_FIELD_ALIASES = (
    "ncrp complaint", "complaint reference", "reference", "acknowledgement", "acknowledgment", "complaint id",
)
ADDITIONAL_FIELD_ALIASES = (
    "crime additional information", "additional information", "description", "narrative", "incident details",
)
SUSPECT_FIELD_ALIASES = (
    "suspect details", "suspect detail", "accused details", "accused detail", "fraudster details",
)


def normalise_header(value: object) -> str:
    return re.sub(r"[^a-z0-9]+", " ", str(value or "").lower()).strip()


def find_field(row: dict[str, object], aliases: tuple[str, ...]) -> str | None:
    for header, value in row.items():
        if normalise_header(header) in aliases:
            text = str(value).strip() if value is not None else ""
            return text or None
    return None


def find_reference(row: dict[str, object]) -> str | None:
    reference = find_field(row, REFERENCE_FIELD_ALIASES)
    if reference:
        return reference
    for header, value in row.items():
        if "complaint" in normalise_header(header) and "id" in normalise_header(header):
            text = str(value).strip() if value is not None else ""
            if text:
                return text
    return None


def _context(text: str, start: int, end: int, radius: int = 60) -> str:
    left = max(0, start - radius)
    right = min(len(text), end + radius)
    return text[left:right].replace("\n", " ").strip()


def _domain_from_url(value: str) -> str:
    parsed = urlparse(value if "://" in value else "http://" + value)
    return (parsed.hostname or "").lower().rstrip(".")


def extract_indicators(text: str, source_field: str, source_row_number: int) -> list[IndicatorCandidate]:
    if not text:
        return []

    candidates: list[IndicatorCandidate] = []

    def add(kind: str, value: str, normalized: str, start: int, end: int, confidence: str = "high") -> None:
        value = value.strip().rstrip(".,;:!?)]}")
        if not value:
            return
        candidates.append(IndicatorCandidate(
            kind=kind,
            value=value,
            normalized_value=normalized.strip().lower().rstrip("."),
            source_field=source_field,
            source_row_number=source_row_number,
            context=_context(text, start, end),
            confidence=confidence,
        ))

    for match in EMAIL_RE.finditer(text):
        add("email", match.group(1), match.group(1), match.start(1), match.end(1))

    for match in URL_RE.finditer(text):
        value = match.group(0).rstrip(".,;:!?)]}")
        add("url", value, value, match.start(), match.end())
        domain = _domain_from_url(value)
        if domain:
            add("domain", domain, domain, match.start(), match.end())

    for match in DOMAIN_RE.finditer(text):
        domain = match.group(0).lower().rstrip(".")
        if not domain.endswith((".png", ".jpg", ".jpeg", ".gif", ".css", ".js")):
            add("domain", domain, domain, match.start(), match.end())

    for match in PHONE_RE.finditer(text):
        digits = re.sub(r"[^0-9]", "", match.group(0))
        normalized = "91" + digits[-10:] if not digits.startswith("91") else digits
        add("phone", match.group(0), normalized, match.start(), match.end())

    for match in UPI_RE.finditer(text):
        value = match.group(0)
        handle_domain = value.rpartition("@")[2]
        if "." in handle_domain:
            continue
        add("upi", value, value, match.start(), match.end())

    for match in BTC_RE.finditer(text):
        add("cryptocurrency_address", match.group(0), match.group(0), match.start(), match.end(), "medium")

    for match in ETH_RE.finditer(text):
        add("cryptocurrency_address", match.group(0), match.group(0).lower(), match.start(), match.end(), "high")

    for kind, pattern in SOCIAL_PATTERNS.items():
        for match in pattern.finditer(text):
            value = match.group(0).strip()
            add(kind, value, value.lower(), match.start(), match.end(), "medium" if kind in ("instagram", "telegram") else "high")

    unique: dict[tuple[str, str], IndicatorCandidate] = {}
    for candidate in candidates:
        key = (candidate.kind, candidate.normalized_value)
        if key not in unique:
            unique[key] = candidate
    return list(unique.values())
