from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import PlainTextResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.ingestion.csv_importer import CSV_TEMPLATE_HEADER, import_offerings_from_csv
from app.ingestion.deqar_connector import sync_deqar_programmes
from app.ingestion.findmba_connector import sync_findmba_country
from app.ingestion.official_allowlist import EU_US_MBA_ALLOWLIST
from app.ingestion.official_site_crawler import crawl_official_targets
from app.ingestion.ror_connector import enrich_institutions_with_ror
from app.models import IngestionRun, Source
from app.schemas.academic import CsvImportRequest, CsvImportResultOut, IngestionRunOut
from pydantic import BaseModel, Field

router = APIRouter(prefix="/ingestion", tags=["ingestion"])


def _run_to_out(run: IngestionRun, source_map: dict) -> IngestionRunOut:
    return IngestionRunOut(
        id=run.id,
        source_code=source_map.get(run.source_id, "unknown"),
        started_at=run.started_at,
        finished_at=run.finished_at,
        status=run.status,
        records_read=run.records_read,
        records_created=run.records_created,
        records_updated=run.records_updated,
        records_skipped_duplicate=run.records_skipped_duplicate,
        error_summary=run.error_summary,
    )


@router.get("/runs", response_model=list[IngestionRunOut])
def list_ingestion_runs(
    limit: int = Query(default=25, ge=1, le=100), db: Session = Depends(get_db)
) -> list[IngestionRunOut]:
    """List recent ingestion executions for auditability."""
    runs = list(
        db.scalars(select(IngestionRun).order_by(IngestionRun.started_at.desc()).limit(limit)).all()
    )
    sources = {s.id: s.code for s in db.scalars(select(Source)).all()}
    return [_run_to_out(run, sources) for run in runs]


@router.post("/ror/enrich", response_model=IngestionRunOut)
def trigger_ror_enrichment(
    limit: int = Query(default=20, ge=1, le=50), db: Session = Depends(get_db)
) -> IngestionRunOut:
    """Enrich institutions missing ror_id using the authorized ROR v2 API."""
    try:
        run = enrich_institutions_with_ror(db, limit=limit)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    sources = {s.id: s.code for s in db.scalars(select(Source)).all()}
    return _run_to_out(run, sources)


@router.post("/csv", response_model=CsvImportResultOut, status_code=status.HTTP_201_CREATED)
def import_csv_offerings(
    payload: CsvImportRequest, db: Session = Depends(get_db)
) -> CsvImportResultOut:
    """Validate and import curated program offerings from CSV content."""
    try:
        return import_offerings_from_csv(
            db, csv_content=payload.csv_content, default_source_code=payload.default_source_code
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/csv-template", response_class=PlainTextResponse)
def download_csv_template() -> PlainTextResponse:
    """Return a UTF-8 CSV template for bulk curated imports."""
    return PlainTextResponse(
        content=CSV_TEMPLATE_HEADER,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="gai_mba_template.csv"'},
    )


class CrawlTargetIn(BaseModel):
    institution_name: str = Field(min_length=2)
    country_code: str = Field(min_length=2, max_length=2)
    city: str | None = None
    benchmark_role: str = "international_reference"
    discipline_code: str = "mba"
    program_name: str = Field(min_length=2)
    degree_type: str = "MBA"
    modality: str | None = None
    language: str | None = None
    url: str = Field(min_length=8)


@router.post("/deqar/sync", response_model=IngestionRunOut)
def trigger_deqar_sync(
    query: str = Query(default="MBA"),
    limit: int = Query(default=20, ge=1, le=50),
    db: Session = Depends(get_db),
) -> IngestionRunOut:
    """Sync European accredited programmes from DEQAR Web API v2."""
    try:
        run = sync_deqar_programmes(db, query=query, limit=limit)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    sources = {s.id: s.code for s in db.scalars(select(Source)).all()}
    return _run_to_out(run, sources)


@router.post("/crawl/official", response_model=IngestionRunOut)
def trigger_official_crawl(
    targets: list[CrawlTargetIn], db: Session = Depends(get_db)
) -> IngestionRunOut:
    """Safely crawl an allowlist of official university URLs (HTTPS + robots.txt + SSRF guard)."""
    try:
        run = crawl_official_targets(db, [t.model_dump() for t in targets])
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    sources = {s.id: s.code for s in db.scalars(select(Source)).all()}
    return _run_to_out(run, sources)


@router.post("/crawl/pilot-allowlist", response_model=IngestionRunOut)
def trigger_pilot_allowlist_crawl(db: Session = Depends(get_db)) -> IngestionRunOut:
    """Crawl the initial verified EU & US MBA/EMBA official allowlist."""
    try:
        run = crawl_official_targets(db, EU_US_MBA_ALLOWLIST)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    sources = {s.id: s.code for s in db.scalars(select(Source)).all()}
    return _run_to_out(run, sources)


@router.post("/findmba/sync", response_model=IngestionRunOut)
def trigger_findmba_sync(
    country_code: str = Query(default="DE", min_length=2, max_length=2),
    db: Session = Depends(get_db),
) -> IngestionRunOut:
    """Politely sync verified FIND MBA directory profiles for Germany (DE) or France (FR)."""
    try:
        run = sync_findmba_country(db, country_code=country_code)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    sources = {s.id: s.code for s in db.scalars(select(Source)).all()}
    return _run_to_out(run, sources)
