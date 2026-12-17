"""Import synthetic complaint wrappers around URLs from the live OpenPhish feed."""

import argparse
import csv
import getpass
from pathlib import Path
from urllib.parse import urlsplit

import requests


FEED_URL = "https://openphish.com/feed.txt"
CSV_HEADERS = (
    "NCRP Complaint",
    "Crime Additional Information",
    "Suspect Details",
)


def fetch_openphish_urls(limit: int) -> list[str]:
    response = requests.get(FEED_URL, timeout=(5, 20))
    response.raise_for_status()

    urls: list[str] = []
    seen: set[str] = set()
    for line in response.text.splitlines():
        url = line.strip()
        if not url or url in seen:
            continue
        parsed = urlsplit(url)
        if parsed.scheme not in {"http", "https"} or not parsed.hostname:
            continue
        seen.add(url)
        urls.append(url)
        if len(urls) >= limit:
            break

    if not urls:
        raise RuntimeError("The OpenPhish feed returned no valid URLs.")
    return urls


def build_complaint_rows(urls: list[str]) -> list[dict[str, str]]:
    rows = []
    for index, url in enumerate(urls, start=1):
        # This is synthetic wrapper text around a real URL taken from OpenPhish; it contains no victim narrative.
        rows.append({
            "NCRP Complaint": f"NCRP-DEMO-TN-{index:05d}",
            "Crime Additional Information": (
                f"[SYNTHETIC DEMO WRAPPER] OpenPhish feed listed this URL: {url}. "
                "NCRP-style category: Phishing / Internet Banking Related Fraud. "
                "Tamil Nadu jurisdiction: Unassigned. No victim narrative was supplied."
            ),
            "Suspect Details": "SYNTHETIC PLACEHOLDER - no identifying details supplied.",
        })
    return rows


def write_csv(path: Path, rows: list[dict[str, str]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as output:
        writer = csv.DictWriter(output, fieldnames=CSV_HEADERS)
        writer.writeheader()
        writer.writerows(rows)


def upload_csv(api_url: str, path: Path) -> dict[str, object]:
    email = input("Admin email: ").strip()
    password = getpass.getpass("Admin password: ")
    with requests.Session() as session:
        login = session.post(
            f"{api_url.rstrip('/')}/api/v1/auth/login",
            json={"email": email, "password": password},
            timeout=(5, 15),
        )
        login.raise_for_status()

        with path.open("rb") as csv_file:
            upload = session.post(
                f"{api_url.rstrip('/')}/api/v1/complaints/upload",
                files={"file": (path.name, csv_file, "text/csv")},
                timeout=(5, 60),
            )
        upload.raise_for_status()
    return upload.json()


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Fetch real OpenPhish URLs, write synthetic complaint wrappers, and upload them."
    )
    parser.add_argument("--limit", type=int, default=40, help="Number of feed URLs to import (1-50).")
    parser.add_argument("--api-url", default="http://127.0.0.1:8000", help="Backend base URL.")
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "data" / "openphish_seed.csv",
        help="CSV output path; relative to the current directory.",
    )
    args = parser.parse_args()
    if not 1 <= args.limit <= 50:
        parser.error("--limit must be between 1 and 50")

    urls = fetch_openphish_urls(args.limit)
    rows = build_complaint_rows(urls)
    write_csv(args.output, rows)
    print(f"Wrote {len(rows)} synthetic wrappers with live feed URLs to {args.output}.")

    result = upload_csv(args.api_url, args.output)
    print(
        f"Upload complete: {result['imported_rows']} complaints, "
        f"{result['extracted_indicators']} extracted indicators."
    )


if __name__ == "__main__":
    main()
