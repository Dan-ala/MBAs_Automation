"""ROR (Research Organization Registry) v2 API connector for institution normalization."""

from datetime import datetime, timezone
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import IngestionRun, Institution, Source

ROR_SEARCH_URL = "https://api.ror.org/v2/organizations"


def _extract_ror_match(items: list[dict[str, Any]], country_code: str) -> dict[str, Any] | None:
    """Pick the best ROR match matching the expected ISO alpha-2 country code."""
    target_country = country_code.upper()
    for item in items:
        locations = item.get("locations") or []
        for loc in locations:
            geonames = loc.get("geonames_details") or {}
            if (geonames.get("country_code") or "").upper() == target_country:
                return item
    return None


def query_ror_organization(name: str, country_code: str, timeout: float = 10.0) -> dict[str, Any] | None:
    """Query ROR v2 public API (CC0) for a single institution."""
    with httpx.Client(timeout=timeout) as client:
        response = client.get(ROR_SEARCH_URL, params={"query": name})
        response.raise_for_status()
        data = response.json()
    items = data.get("items") or []
    match = _extract_ror_match(items, country_code)
    if not match:
        return None

    ror_id = match.get("id")
    links = match.get("links") or []
    website_url = next((lnk.get("value") for lnk in links if lnk.get("type") == "website"), None)
    city = None
    locations = match.get("locations") or []
    if locations:
        city = (locations[0].get("geonames_details") or {}).get("name")

    return {
        "ror_id": ror_id,
        "website_url": website_url,
        "city": city,
    }


def enrich_institutions_with_ror(db: Session, limit: int = 20) -> IngestionRun:
    """Enrich institutions missing ror_id using the authorized ROR API."""
    source = db.scalar(select(Source).where(Source.code == "ror_api"))
    if not source or not source.is_enabled_for_automation:
        raise ValueError("Source 'ror_api' is not enabled for automation.")

    run = IngestionRun(source_id=source.id, status="running")
    db.add(run)
    db.flush()

    try:
        institutions = list(
            db.scalars(
                select(Institution).where(Institution.ror_id.is_(None)).limit(limit)
            ).all()
        )
        run.records_read = len(institutions)

        for inst in institutions:
            match = query_ror_organization(inst.canonical_name, inst.country_code)
            if not match or not match.get("ror_id"):
                run.records_skipped_duplicate += 1
                continue

            existing_with_ror = db.scalar(
                select(Institution).where(Institution.ror_id == match["ror_id"])
            )
            if existing_with_ror and existing_with_ror.id != inst.id:
                run.records_skipped_duplicate += 1
                continue

            inst.ror_id = match["ror_id"]
            if not inst.website_url and match.get("website_url"):
                inst.website_url = match["website_url"]
            if not inst.city and match.get("city"):
                inst.city = match["city"]
            run.records_updated += 1

        run.status = "completed"
        run.finished_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(run)
        return run
    except Exception as exc:
        run.status = "failed"
        run.error_summary = str(exc)
        run.finished_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(run)
        raise
