"""Conservative correlation of caller-supplied infrastructure observations."""
from intelligence.schemas.full import InfrastructureObservation

MATCH_FIELDS = ("asn", "hosting_provider", "network_organisation", "registrar")


def correlate_infrastructure(current: dict[str, str],
                             previous: list[dict[str, str]] | None = None):
    """Compare one observation with prior records; provider/ASN matches remain weak."""
    matches: dict[tuple[str, str], tuple[str, set[str]]] = {}
    for index, record in enumerate(previous or []):
        source_id = str(record.get("record_id", f"record_{index + 1}"))
        for field in MATCH_FIELDS:
            left, right = current.get(field), record.get(field)
            if left and right and left.strip().casefold() == right.strip().casefold():
                key = (field, left.strip().casefold())
                if key not in matches:
                    matches[key] = (left.strip(), set())
                matches[key][1].add(source_id)
    return [
        InfrastructureObservation(
            indicator=field,
            value=value,
            confidence="low",
            evidence_sources=sorted(source_ids),
            limitation=(
                "A shared ASN, hosting provider, network organisation or registrar is a weak "
                "relationship signal, not attribution."
            ),
        )
        for (field, _), (value, source_ids) in sorted(matches.items())
    ]


def correlate_records(records: list[dict[str, str]]) -> list[InfrastructureObservation]:
    """Find exact shared infrastructure values across multiple complaint records."""
    observations: dict[tuple[str, str], list[str]] = {}
    for index, record in enumerate(records):
        source_id = str(record.get("record_id", f"record_{index + 1}"))
        for field in MATCH_FIELDS:
            value = record.get(field)
            if isinstance(value, str) and value.strip():
                key = (field, value.strip().casefold())
                observations.setdefault(key, []).append(source_id)
    output = []
    for (field, normalized), sources in sorted(observations.items()):
        if len(set(sources)) < 2:
            continue
        display = next(
            record[field].strip()
            for record in records
            if isinstance(record.get(field), str)
            and record[field].strip().casefold() == normalized
        )
        output.append(
            InfrastructureObservation(
                indicator=field,
                value=display,
                confidence="low",
                evidence_sources=sorted(set(sources)),
                limitation=(
                    "Shared infrastructure is common and does not establish common ownership, "
                    "identity or criminal attribution."
                ),
            )
        )
    return output
