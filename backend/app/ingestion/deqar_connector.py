"""DEQAR Web API v2 connector for official European accredited programmes."""

from datetime import datetime, timezone
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import IngestionRun, Source
from app.schemas.academic import InstitutionInput, ProgramOfferingIngestRequest
from app.services.program_service import ingest_offering

DEQAR_REPORTS_URL = "https://backend.deqar.eu/webapi/v2/browse/reports/"


def sync_deqar_programmes(
    db: Session, query: str = "MBA", limit: int = 20
) -> IngestionRun:
    """Fetch accredited European programme reports from DEQAR API v2."""
    if not settings.deqar_api_token:
        raise ValueError(
            "DEQAR_API_TOKEN is not configured. Request a free institutional token from info@eqar.eu."
        )

    source = db.scalar(select(Source).where(Source.code == "deqar_api"))
    if not source or not source.is_enabled_for_automation:
        raise ValueError("Source 'deqar_api' is not enabled for automation.")

    run = IngestionRun(source_id=source.id, status="running")
    db.add(run)
    db.flush()

    try:
        with httpx.Client(
            timeout=15.0,
            headers={"Authorization": f"Bearer {settings.deqar_api_token}"},
        ) as client:
            resp = client.get(
                DEQAR_REPORTS_URL,
                params={"q": query, "limit": limit, "qf_ehea_level": "second cycle"},
            )
            resp.raise_for_status()
            data = resp.json()

        results: list[dict[str, Any]] = data.get("results") or []
        run.records_read = len(results)
        consulted_at = datetime.now(timezone.utc)

        for report in results:
            institutions = report.get("institutions") or []
            programmes = report.get("programmes") or []
            if not institutions or not programmes:
                run.records_skipped_duplicate += 1
                continue

            inst = institutions[0]
            countries = inst.get("countries") or []
            country_code = str(countries[0]).upper()[:2] if countries else "EU"
            inst_name = inst.get("name_primary") or inst.get("name_english") or "Unknown"
            report_url = f"https://data.deqar.eu/report/{report.get('id', '')}"

            for prog in programmes:
                prog_name = prog.get("name_primary") or prog.get("name_english")
                if not prog_name:
                    continue
                payload = ProgramOfferingIngestRequest(
                    institution=InstitutionInput(
                        canonical_name=inst_name,
                        country_code=country_code,
                        benchmark_role="international_reference",
                    ),
                    discipline_code="mba",
                    program_name=prog_name,
                    degree_type="EMBA" if "executive" in prog_name.lower() else "MBA",
                    accreditations=[report.get("agency_acronym")] if report.get("agency_acronym") else [],
                    discipline_attributes={"deqar_report_id": report.get("id")},
                    source_code="deqar_api",
                    source_url=report_url,
                    consulted_at=consulted_at,
                    raw_payload=report,
                )
                res = ingest_offering(db, payload, ingestion_run_id=run.id)
                if res.action == "created":
                    run.records_created += 1
                elif res.action == "updated":
                    run.records_updated += 1
                else:
                    run.records_skipped_duplicate += 1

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
