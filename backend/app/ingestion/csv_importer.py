"""Validated CSV bulk importer with IngestionRun audit logging."""

import csv
from datetime import datetime, timezone
from decimal import Decimal
import io
from typing import Any

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import IngestionRun, Source
from app.schemas.academic import (
    CsvImportErrorOut,
    CsvImportResultOut,
    InstitutionInput,
    ProgramOfferingIngestRequest,
)
from app.services.program_service import ingest_offering

CSV_TEMPLATE_HEADER = (
    "institution_name,country_code,city,benchmark_role,discipline_code,program_name,"
    "degree_type,modality,language,duration_months,credits,tuition_amount,tuition_currency,"
    "tuition_period,accreditations,specializations,source_code,source_url,consulted_at\n"
    "Universidad Ejemplo,CO,Bogotá,national_competitor,mba,MBA Ejemplo,MBA,online,es,18,40,,,"
    ",AACSB|AMBA,Estrategia|Finanzas,manual_curated,https://ejemplo.edu.co/mba,2026-12-09T15:00:00Z\n"
)


def _opt_str(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped if stripped else None


def _opt_decimal(value: str | None) -> Decimal | None:
    cleaned = _opt_str(value)
    return Decimal(cleaned) if cleaned is not None else None


def _split_pipe(value: str | None) -> list[str]:
    cleaned = _opt_str(value)
    if not cleaned:
        return []
    return [part.strip() for part in cleaned.split("|") if part.strip()]


def import_offerings_from_csv(
    db: Session, csv_content: str, default_source_code: str = "manual_curated"
) -> CsvImportResultOut:
    """Parse, validate, and ingest CSV rows while tracking an IngestionRun."""
    source = db.scalar(select(Source).where(Source.code == default_source_code))
    if not source:
        raise ValueError(f"Unknown source_code: {default_source_code}")

    run = IngestionRun(source_id=source.id, status="running")
    db.add(run)
    db.flush()

    reader = csv.DictReader(io.StringIO(csv_content.strip()))
    errors: list[CsvImportErrorOut] = []
    rows = list(reader)
    run.records_read = len(rows)

    for idx, row in enumerate(rows, start=2):
        try:
            consulted_raw = _opt_str(row.get("consulted_at"))
            consulted_at = (
                datetime.fromisoformat(consulted_raw.replace("Z", "+00:00"))
                if consulted_raw
                else datetime.now(timezone.utc)
            )
            payload = ProgramOfferingIngestRequest(
                institution=InstitutionInput(
                    canonical_name=row.get("institution_name", "").strip(),
                    country_code=row.get("country_code", "").strip(),
                    city=_opt_str(row.get("city")),
                    benchmark_role=_opt_str(row.get("benchmark_role")) or "international_reference",
                ),
                discipline_code=_opt_str(row.get("discipline_code")) or "mba",
                program_name=row.get("program_name", "").strip(),
                degree_type=_opt_str(row.get("degree_type")) or "MBA",
                modality=_opt_str(row.get("modality")),  # type: ignore[arg-type]
                language=_opt_str(row.get("language")),
                duration_months=_opt_decimal(row.get("duration_months")),
                credits=_opt_decimal(row.get("credits")),
                tuition_amount=_opt_decimal(row.get("tuition_amount")),
                tuition_currency=_opt_str(row.get("tuition_currency")),
                tuition_period=_opt_str(row.get("tuition_period")),  # type: ignore[arg-type]
                accreditations=_split_pipe(row.get("accreditations")),
                specializations=_split_pipe(row.get("specializations")),
                discipline_attributes={},
                source_code=_opt_str(row.get("source_code")) or default_source_code,
                source_url=row.get("source_url", "").strip(),
                consulted_at=consulted_at,
            )
            result = ingest_offering(db, payload, ingestion_run_id=run.id)
            if result.action == "created":
                run.records_created += 1
            elif result.action == "updated":
                run.records_updated += 1
            else:
                run.records_skipped_duplicate += 1
        except (ValidationError, ValueError, ArithmeticError) as exc:
            errors.append(CsvImportErrorOut(row_number=idx, error=str(exc)))

    run.status = "completed" if len(errors) < len(rows) or len(rows) == 0 else "failed"
    if errors:
        run.error_summary = f"{len(errors)} filas con error de validación."
    run.finished_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(run)

    return CsvImportResultOut(
        run_id=run.id,
        status=run.status,
        records_read=run.records_read,
        records_created=run.records_created,
        records_updated=run.records_updated,
        records_skipped_duplicate=run.records_skipped_duplicate,
        errors=errors,
    )
