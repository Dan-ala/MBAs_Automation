import hashlib
import json
import re
from typing import Any
import uuid

from sqlalchemy import Text, cast, func, select
from sqlalchemy.orm import Session, joinedload

from app.models import (
    Discipline,
    Institution,
    Program,
    ProgramOffering,
    ProgramSnapshot,
    Source,
)
from app.schemas.academic import (
    DashboardGroupCount,
    DashboardSummaryOut,
    IngestResultOut,
    InstitutionInput,
    InstitutionOut,
    ProgramOfferingIngestRequest,
    ProgramOfferingOut,
    ProgramSnapshotOut,
    QualityStatus,
)


def normalize_text(value: str) -> str:
    """Normalize text for deterministic deduplication keys."""
    cleaned = re.sub(r"\s+", " ", value.strip().lower())
    return cleaned


def build_program_canonical_key(
    institution_id: uuid.UUID, program_name: str, degree_type: str
) -> str:
    """Build deterministic canonical key for program deduplication."""
    return f"{institution_id}:{normalize_text(degree_type)}:{normalize_text(program_name)}"


def compute_quality_status(payload: ProgramOfferingIngestRequest) -> QualityStatus:
    """Evaluate data completeness without inventing missing values."""
    core_fields = [
        payload.modality,
        payload.language,
        payload.duration_months,
        payload.tuition_amount,
        payload.tuition_currency,
    ]
    missing_count = sum(1 for field in core_fields if field is None)
    if missing_count == 0:
        return "verified"
    if missing_count <= 2:
        return "needs_review"
    return "incomplete"


def serialize_normalized_offering(payload: ProgramOfferingIngestRequest) -> dict[str, Any]:
    """Produce a deterministic JSON-serializable snapshot of offering fields."""
    return {
        "institution_name": payload.institution.canonical_name.strip(),
        "country_code": payload.institution.country_code,
        "discipline_code": payload.discipline_code,
        "program_name": payload.program_name.strip(),
        "degree_type": payload.degree_type.strip(),
        "modality": payload.modality,
        "language": payload.language,
        "duration_months": str(payload.duration_months) if payload.duration_months is not None else None,
        "credits": str(payload.credits) if payload.credits is not None else None,
        "tuition_amount": str(payload.tuition_amount) if payload.tuition_amount is not None else None,
        "tuition_currency": payload.tuition_currency,
        "tuition_period": payload.tuition_period,
        "accreditations": sorted(set(payload.accreditations)),
        "specializations": sorted(set(payload.specializations)),
        "discipline_attributes": payload.discipline_attributes,
    }


def compute_content_hash(normalized_data: dict[str, Any]) -> str:
    """Compute SHA-256 hash of normalized offering data."""
    canonical_json = json.dumps(normalized_data, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(canonical_json.encode("utf-8")).hexdigest()


def upsert_institution(db: Session, data: InstitutionInput) -> Institution:
    """Find existing institution by ROR, SNIES, or (name, country) or create a new one."""
    institution: Institution | None = None
    if data.ror_id:
        institution = db.scalar(select(Institution).where(Institution.ror_id == data.ror_id))
    if not institution and data.snies_code:
        institution = db.scalar(select(Institution).where(Institution.snies_code == data.snies_code))
    if not institution:
        institution = db.scalar(
            select(Institution).where(
                func.lower(Institution.canonical_name) == data.canonical_name.strip().lower(),
                Institution.country_code == data.country_code,
            )
        )

    if institution:
        institution.short_name = data.short_name or institution.short_name
        institution.city = data.city or institution.city
        institution.institution_type = data.institution_type or institution.institution_type
        institution.benchmark_role = data.benchmark_role
        institution.ror_id = data.ror_id or institution.ror_id
        institution.snies_code = data.snies_code or institution.snies_code
        institution.website_url = data.website_url or institution.website_url
        db.flush()
        return institution

    institution = Institution(
        canonical_name=data.canonical_name.strip(),
        short_name=data.short_name,
        country_code=data.country_code,
        city=data.city,
        institution_type=data.institution_type,
        benchmark_role=data.benchmark_role,
        ror_id=data.ror_id,
        snies_code=data.snies_code,
        website_url=data.website_url,
    )
    db.add(institution)
    db.flush()
    return institution


def ingest_offering(
    db: Session, payload: ProgramOfferingIngestRequest, ingestion_run_id: uuid.UUID | None = None
) -> IngestResultOut:
    """Upsert institution, program, and offering while preserving immutable historical snapshots."""
    discipline = db.scalar(select(Discipline).where(Discipline.code == payload.discipline_code))
    if not discipline:
        raise ValueError(f"Unknown discipline_code: {payload.discipline_code}")

    source = db.scalar(select(Source).where(Source.code == payload.source_code))
    if not source:
        raise ValueError(f"Unknown source_code: {payload.source_code}")

    institution = upsert_institution(db, payload.institution)
    canonical_key = build_program_canonical_key(
        institution.id, payload.program_name, payload.degree_type
    )

    program = db.scalar(select(Program).where(Program.canonical_key == canonical_key))
    if not program:
        program = Program(
            institution_id=institution.id,
            discipline_id=discipline.id,
            canonical_name=payload.program_name.strip(),
            degree_type=payload.degree_type.strip(),
            canonical_key=canonical_key,
        )
        db.add(program)
        db.flush()

    offering = db.scalar(
        select(ProgramOffering).where(
            ProgramOffering.program_id == program.id,
            ProgramOffering.modality == payload.modality,
            ProgramOffering.language == payload.language,
        )
    )

    normalized_data = serialize_normalized_offering(payload)
    content_hash = compute_content_hash(normalized_data)
    quality_status = compute_quality_status(payload)

    if not offering:
        offering = ProgramOffering(
            program_id=program.id,
            modality=payload.modality,
            language=payload.language,
            duration_months=payload.duration_months,
            credits=payload.credits,
            tuition_amount=payload.tuition_amount,
            tuition_currency=payload.tuition_currency,
            tuition_period=payload.tuition_period,
            accreditations=payload.accreditations,
            specializations=payload.specializations,
            discipline_attributes=payload.discipline_attributes,
            primary_source_id=source.id,
            source_url=payload.source_url,
            last_consulted_at=payload.consulted_at,
            quality_status=quality_status,
        )
        db.add(offering)
        db.flush()

        snapshot = ProgramSnapshot(
            offering_id=offering.id,
            source_id=source.id,
            ingestion_run_id=ingestion_run_id,
            source_url=payload.source_url,
            consulted_at=payload.consulted_at,
            content_hash=content_hash,
            normalized_data=normalized_data,
            raw_payload=payload.raw_payload,
        )
        db.add(snapshot)
        db.flush()
        offering.last_snapshot_id = snapshot.id
        db.commit()
        return IngestResultOut(
            offering_id=offering.id,
            snapshot_id=snapshot.id,
            action="created",
            quality_status=quality_status,
        )

    last_snapshot = (
        db.scalar(select(ProgramSnapshot).where(ProgramSnapshot.id == offering.last_snapshot_id))
        if offering.last_snapshot_id
        else None
    )

    if last_snapshot and last_snapshot.content_hash == content_hash:
        offering.last_consulted_at = payload.consulted_at
        offering.source_url = payload.source_url
        db.commit()
        return IngestResultOut(
            offering_id=offering.id,
            snapshot_id=last_snapshot.id,
            action="unchanged",
            quality_status=quality_status,
        )

    offering.duration_months = payload.duration_months
    offering.credits = payload.credits
    offering.tuition_amount = payload.tuition_amount
    offering.tuition_currency = payload.tuition_currency
    offering.tuition_period = payload.tuition_period
    offering.accreditations = payload.accreditations
    offering.specializations = payload.specializations
    offering.discipline_attributes = payload.discipline_attributes
    offering.primary_source_id = source.id
    offering.source_url = payload.source_url
    offering.last_consulted_at = payload.consulted_at
    offering.quality_status = quality_status

    snapshot = ProgramSnapshot(
        offering_id=offering.id,
        source_id=source.id,
        ingestion_run_id=ingestion_run_id,
        source_url=payload.source_url,
        consulted_at=payload.consulted_at,
        content_hash=content_hash,
        normalized_data=normalized_data,
        raw_payload=payload.raw_payload,
    )
    db.add(snapshot)
    db.flush()
    offering.last_snapshot_id = snapshot.id
    db.commit()
    return IngestResultOut(
        offering_id=offering.id,
        snapshot_id=snapshot.id,
        action="updated",
        quality_status=quality_status,
    )


def _to_offering_out(offering: ProgramOffering, source_code_map: dict[uuid.UUID, str]) -> ProgramOfferingOut:
    program = offering.program
    institution = program.institution
    discipline = program.discipline
    return ProgramOfferingOut(
        id=offering.id,
        program_id=program.id,
        program_name=program.canonical_name,
        degree_type=program.degree_type,
        discipline_code=discipline.code,
        discipline_name=discipline.name,
        is_active=program.is_active,
        institution=InstitutionOut.model_validate(institution),
        modality=offering.modality,
        language=offering.language,
        duration_months=offering.duration_months,
        credits=offering.credits,
        tuition_amount=offering.tuition_amount,
        tuition_currency=offering.tuition_currency,
        tuition_period=offering.tuition_period,
        accreditations=offering.accreditations,
        specializations=offering.specializations,
        discipline_attributes=offering.discipline_attributes,
        source_code=source_code_map.get(offering.primary_source_id, "unknown"),
        source_url=offering.source_url,
        last_consulted_at=offering.last_consulted_at,
        quality_status=offering.quality_status,
    )


def list_offerings(
    db: Session,
    *,
    discipline_code: str | None = None,
    country_code: str | None = None,
    benchmark_role: str | None = None,
    modality: str | None = None,
    search: str | None = None,
    snies_code: str | None = None,
    has_snies: bool = False,
    active_only: bool = True,
    limit: int = 100,
    offset: int = 0,
) -> list[ProgramOfferingOut]:
    """Query program offerings with optional benchmarking filters."""
    stmt = (
        select(ProgramOffering)
        .join(ProgramOffering.program)
        .join(Program.institution)
        .join(Program.discipline)
        .options(
            joinedload(ProgramOffering.program).joinedload(Program.institution),
            joinedload(ProgramOffering.program).joinedload(Program.discipline),
        )
        .order_by(Institution.benchmark_role, Institution.canonical_name, Program.canonical_name)
        .limit(limit)
        .offset(offset)
    )
    if active_only:
        stmt = stmt.where(Program.is_active.is_(True))
    if discipline_code:
        stmt = stmt.where(Discipline.code == discipline_code)
    if country_code:
        stmt = stmt.where(Institution.country_code == country_code.upper())
    if benchmark_role:
        stmt = stmt.where(Institution.benchmark_role == benchmark_role)
    if modality:
        stmt = stmt.where(ProgramOffering.modality == modality)
    if has_snies:
        stmt = stmt.where(
            Institution.snies_code.is_not(None)
            | cast(ProgramOffering.discipline_attributes, Text).ilike("%snies_program_code%")
        )
    if snies_code:
        snies_pattern = f"%{snies_code.strip()}%"
        stmt = stmt.where(
            Institution.snies_code.ilike(snies_pattern)
            | cast(ProgramOffering.discipline_attributes, Text).ilike(snies_pattern)
        )
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            Program.canonical_name.ilike(pattern)
            | Institution.canonical_name.ilike(pattern)
            | Institution.short_name.ilike(pattern)
            | Institution.snies_code.ilike(pattern)
            | cast(ProgramOffering.discipline_attributes, Text).ilike(pattern)
        )

    offerings = db.scalars(stmt).unique().all()
    if snies_code:
        needle = snies_code.strip().lower()
        offerings = [
            o
            for o in offerings
            if (o.program.institution.snies_code and needle in o.program.institution.snies_code.lower())
            or (
                o.discipline_attributes.get("snies_program_code")
                and needle in str(o.discipline_attributes.get("snies_program_code")).lower()
            )
        ]
    sources = {s.id: s.code for s in db.scalars(select(Source)).all()}
    return [_to_offering_out(item, sources) for item in offerings]


def compare_offerings(db: Session, offering_ids: list[uuid.UUID]) -> list[ProgramOfferingOut]:
    """Fetch selected offerings for side-by-side benchmarking."""
    if not offering_ids:
        return []
    stmt = (
        select(ProgramOffering)
        .where(ProgramOffering.id.in_(offering_ids))
        .options(
            joinedload(ProgramOffering.program).joinedload(Program.institution),
            joinedload(ProgramOffering.program).joinedload(Program.discipline),
        )
    )
    offerings = db.scalars(stmt).unique().all()
    sources = {s.id: s.code for s in db.scalars(select(Source)).all()}
    by_id = {item.id: _to_offering_out(item, sources) for item in offerings}
    return [by_id[oid] for oid in offering_ids if oid in by_id]


def list_offering_snapshots(db: Session, offering_id: uuid.UUID) -> list[ProgramSnapshotOut]:
    """Return historical snapshots of an offering ordered newest first."""
    stmt = (
        select(ProgramSnapshot)
        .where(ProgramSnapshot.offering_id == offering_id)
        .order_by(ProgramSnapshot.consulted_at.desc())
    )
    snapshots = db.scalars(stmt).all()
    sources = {s.id: s.code for s in db.scalars(select(Source)).all()}
    return [
        ProgramSnapshotOut(
            id=snap.id,
            offering_id=snap.offering_id,
            source_code=sources.get(snap.source_id, "unknown"),
            source_url=snap.source_url,
            consulted_at=snap.consulted_at,
            content_hash=snap.content_hash,
            normalized_data=snap.normalized_data,
        )
        for snap in snapshots
    ]


def get_dashboard_summary(db: Session) -> DashboardSummaryOut:
    """Compute aggregated metrics for active offerings on the web benchmarking dashboard."""
    total_offerings = (
        db.scalar(
            select(func.count(ProgramOffering.id))
            .join(Program, ProgramOffering.program_id == Program.id)
            .where(Program.is_active.is_(True))
        )
        or 0
    )
    total_institutions = (
        db.scalar(
            select(func.count(func.distinct(Institution.id)))
            .join(Program, Program.institution_id == Institution.id)
            .join(ProgramOffering, ProgramOffering.program_id == Program.id)
            .where(Program.is_active.is_(True))
        )
        or 0
    )

    role_rows = db.execute(
        select(Institution.benchmark_role, func.count(ProgramOffering.id))
        .join(Program, Program.institution_id == Institution.id)
        .join(ProgramOffering, ProgramOffering.program_id == Program.id)
        .where(Program.is_active.is_(True))
        .group_by(Institution.benchmark_role)
    ).all()
    role_counts = {role: count for role, count in role_rows}

    country_rows = db.execute(
        select(Institution.country_code, func.count(ProgramOffering.id))
        .join(Program, Program.institution_id == Institution.id)
        .join(ProgramOffering, ProgramOffering.program_id == Program.id)
        .where(Program.is_active.is_(True))
        .group_by(Institution.country_code)
        .order_by(func.count(ProgramOffering.id).desc())
    ).all()

    modality_rows = db.execute(
        select(func.coalesce(ProgramOffering.modality, "unknown"), func.count(ProgramOffering.id))
        .join(Program, ProgramOffering.program_id == Program.id)
        .where(Program.is_active.is_(True))
        .group_by(func.coalesce(ProgramOffering.modality, "unknown"))
        .order_by(func.count(ProgramOffering.id).desc())
    ).all()

    degree_rows = db.execute(
        select(Program.degree_type, func.count(ProgramOffering.id))
        .join(ProgramOffering, ProgramOffering.program_id == Program.id)
        .where(Program.is_active.is_(True))
        .group_by(Program.degree_type)
        .order_by(func.count(ProgramOffering.id).desc())
    ).all()

    quality_rows = db.execute(
        select(ProgramOffering.quality_status, func.count(ProgramOffering.id))
        .join(Program, ProgramOffering.program_id == Program.id)
        .where(Program.is_active.is_(True))
        .group_by(ProgramOffering.quality_status)
        .order_by(func.count(ProgramOffering.id).desc())
    ).all()

    return DashboardSummaryOut(
        total_offerings=total_offerings,
        total_institutions=total_institutions,
        own_offerings=role_counts.get("own", 0),
        national_competitor_offerings=role_counts.get("national_competitor", 0),
        international_reference_offerings=role_counts.get("international_reference", 0),
        by_country=[DashboardGroupCount(label=str(k), count=int(v)) for k, v in country_rows],
        by_modality=[DashboardGroupCount(label=str(k), count=int(v)) for k, v in modality_rows],
        by_degree_type=[DashboardGroupCount(label=str(k), count=int(v)) for k, v in degree_rows],
        by_quality_status=[DashboardGroupCount(label=str(k), count=int(v)) for k, v in quality_rows],
    )
