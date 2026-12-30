import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.academic import (
    IngestResultOut,
    ProgramOfferingIngestRequest,
    ProgramOfferingOut,
    ProgramSnapshotOut,
)
from app.services.program_service import (
    compare_offerings,
    ingest_offering,
    list_offering_snapshots,
    list_offerings,
)

router = APIRouter(prefix="/programs", tags=["programs"])


@router.get("/offerings", response_model=list[ProgramOfferingOut])
def get_offerings(
    discipline_code: str | None = Query(default=None),
    country_code: str | None = Query(default=None, min_length=2, max_length=2),
    benchmark_role: str | None = Query(default=None),
    modality: str | None = Query(default=None),
    search: str | None = Query(default=None),
    snies_code: str | None = Query(default=None),
    has_snies: bool = Query(default=False),
    active_only: bool = Query(default=True),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[ProgramOfferingOut]:
    """List program offerings with optional benchmarking filters."""
    return list_offerings(
        db,
        discipline_code=discipline_code,
        country_code=country_code,
        benchmark_role=benchmark_role,
        modality=modality,
        search=search,
        snies_code=snies_code,
        has_snies=has_snies,
        active_only=active_only,
        limit=limit,
        offset=offset,
    )


@router.post("/offerings/ingest", response_model=IngestResultOut, status_code=status.HTTP_201_CREATED)
def ingest_single_offering(
    payload: ProgramOfferingIngestRequest, db: Session = Depends(get_db)
) -> IngestResultOut:
    """Ingest or update a single offering with source traceability and historical snapshot."""
    try:
        return ingest_offering(db, payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/offerings/compare", response_model=list[ProgramOfferingOut])
def compare_selected_offerings(
    ids: list[uuid.UUID] = Query(..., description="Offering UUIDs to compare side by side"),
    db: Session = Depends(get_db),
) -> list[ProgramOfferingOut]:
    """Compare selected program offerings side by side."""
    return compare_offerings(db, ids)


@router.get("/offerings/{offering_id}/snapshots", response_model=list[ProgramSnapshotOut])
def get_offering_snapshots(
    offering_id: uuid.UUID, db: Session = Depends(get_db)
) -> list[ProgramSnapshotOut]:
    """Return historical snapshots for a specific offering."""
    return list_offering_snapshots(db, offering_id)
