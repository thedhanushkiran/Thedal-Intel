"""Snapshot creation and conservative passive change detection."""
from datetime import UTC, datetime
import hashlib
import json
from uuid import uuid4


ERROR_STATES = {"unavailable", "provider_error", "rate_limited", "not_configured", "unknown"}


def snapshot_fingerprint(snapshot: dict) -> str:
    encoded = json.dumps(snapshot, sort_keys=True, separators=(",", ":"), default=str).encode()
    return hashlib.sha256(encoded).hexdigest()


def create_snapshot(profile: dict, *, previous_snapshot_id: str | None = None,
                    snapshot_id: str | None = None) -> dict:
    """Wrap a JSON-compatible profile in a timestamped, fingerprinted snapshot."""
    payload = json.loads(json.dumps(profile, sort_keys=True, default=str))
    return {
        "snapshot_id": snapshot_id or str(uuid4()),
        "previous_snapshot_id": previous_snapshot_id,
        "collected_at": datetime.now(UTC).isoformat(),
        "fingerprint": snapshot_fingerprint(payload),
        "payload": payload,
    }


def _section_unavailable(key: str, value) -> bool:
    if not isinstance(value, list) or not value:
        return False
    if key in {"threat_intelligence", "ip_intelligence"}:
        return all(isinstance(item, dict) and item.get("status") in ERROR_STATES
                   for item in value)
    if key == "website_intelligence":
        return all(isinstance(item, dict) and item.get("available") is False
                   for item in value)
    return False


def _indicator_diff(previous: dict, current: dict) -> dict:
    """Compare the principal indicator collections using stable, non-sensitive keys."""
    old_domain = previous.get("domain_intelligence") or {}
    new_domain = current.get("domain_intelligence") or {}
    collections = {
        "resolved_ips": (old_domain.get("resolved_ips", []) or [],
                         new_domain.get("resolved_ips", []) or [], lambda item: str(item)),
        "registrars": (
            [old_domain["registrar"]] if old_domain.get("registrar") else [],
            [new_domain["registrar"]] if new_domain.get("registrar") else [],
            lambda item: str(item),
        ),
        "websites": (previous.get("website_intelligence", []),
                     current.get("website_intelligence", []),
                     lambda item: item.get("requested_url")),
        "threat_indicators": (previous.get("threat_intelligence", []),
                              current.get("threat_intelligence", []),
                              lambda item: item.get("indicator")),
        "payment_indicators": (previous.get("payment_intelligence", []),
                               current.get("payment_intelligence", []),
                               lambda item: item.get("value")),
        "public_ips": (previous.get("ip_intelligence", []), current.get("ip_intelligence", []),
                       lambda item: item.get("ip_address")),
        "infrastructure": (previous.get("infrastructure_observations", []),
                           current.get("infrastructure_observations", []),
                           lambda item: f"{item.get('indicator')}:{item.get('value')}"),
    }
    result = {}
    for name, (old_items, new_items, key_fn) in collections.items():
        if name == "resolved_ips" and any(
            str(error).startswith("DNS ")
            for error in (new_domain.get("collection_errors") or [])
        ):
            continue
        if name == "registrars" and new_domain.get("registration_status") == "unknown":
            continue
        provider_key = {
            "websites": "website_intelligence",
            "threat_indicators": "threat_intelligence",
            "public_ips": "ip_intelligence",
        }.get(name)
        if provider_key and _section_unavailable(provider_key, current.get(provider_key)):
            continue
        old_items = old_items or []
        new_items = new_items or []
        old_map = {key_fn(item): item for item in old_items if key_fn(item) is not None}
        new_map = {key_fn(item): item for item in new_items if key_fn(item) is not None}
        added = sorted(set(new_map) - set(old_map))
        removed = sorted(set(old_map) - set(new_map))
        changed = sorted(key for key in set(old_map) & set(new_map)
                         if old_map[key] != new_map[key])
        if added or removed or changed:
            result[name] = {"added": added, "removed": removed, "changed": changed}
    return result


def compare_snapshots(previous: dict, current: dict) -> dict:
    """Compare JSON-compatible snapshots, avoiding false removals during provider outages."""
    prev = previous.get("payload", previous)
    curr = current.get("payload", current)
    keys = sorted(set(prev) | set(curr))
    added, removed, changed, unchanged = [], [], [], []
    ignored = []
    changes = {}
    for key in keys:
        old, new = prev.get(key), curr.get(key)
        if key in prev and key not in curr:
            removed.append(key)
            changes[key] = {"previous": old, "current": None}
        elif key not in prev and key in curr:
            added.append(key)
            changes[key] = {"previous": None, "current": new}
        elif old == new:
            unchanged.append(key)
        elif _section_unavailable(key, new):
            ignored.append(key)
        else:
            changed.append(key)
            changes[key] = {"previous": old, "current": new}
    return {
        "changed": bool(added or removed or changed),
        "added": added, "removed": removed, "changed_fields": changed,
        "unchanged": unchanged, "ignored_due_to_provider_errors": ignored,
        "changes": changes,
        "indicator_changes": _indicator_diff(prev, curr),
        "previous_fingerprint": snapshot_fingerprint(prev),
        "current_fingerprint": snapshot_fingerprint(curr),
        "previous_snapshot_id": previous.get("snapshot_id"),
        "current_snapshot_id": current.get("snapshot_id"),
        "generated_at": datetime.now(UTC).isoformat(),
    }
