from datetime import datetime, timezone
from decimal import Decimal
import uuid

from app.schemas.academic import InstitutionInput, ProgramOfferingIngestRequest
from app.services.program_service import (
    build_program_canonical_key,
    compute_content_hash,
    compute_quality_status,
    serialize_normalized_offering,
)


def _sample_payload(**overrides) -> ProgramOfferingIngestRequest:
    base = {
        "institution": InstitutionInput(
            canonical_name="Corporación Universitaria Minuto de Dios",
            short_name="UNIMINUTO",
            country_code="co",
            benchmark_role="own",
        ),
        "discipline_code": "mba",
        "program_name": "Maestría en Administración de Empresas (MBA)",
        "degree_type": "MBA",
        "modality": "online",
        "language": "es",
        "duration_months": Decimal("18"),
        "tuition_amount": Decimal("18000000"),
        "tuition_currency": "cop",
        "tuition_period": "total_program",
        "source_code": "uniminuto_official",
        "source_url": "https://www.uniminuto.edu/",
        "consulted_at": datetime(2026, 12, 9, 15, 0, tzinfo=timezone.utc),
    }
    base.update(overrides)
    return ProgramOfferingIngestRequest(**base)


def test_canonical_key_is_case_and_whitespace_insensitive() -> None:
    inst_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    key1 = build_program_canonical_key(inst_id, "  Global   MBA ", "MBA")
    key2 = build_program_canonical_key(inst_id, "global mba", "mba")
    assert key1 == key2


def test_quality_status_reflects_missing_fields_without_inventing() -> None:
    complete = _sample_payload()
    assert compute_quality_status(complete) == "verified"

    partial = _sample_payload(tuition_amount=None, tuition_currency=None)
    assert compute_quality_status(partial) == "needs_review"

    sparse = _sample_payload(
        modality=None,
        language=None,
        duration_months=None,
        tuition_amount=None,
        tuition_currency=None,
    )
    assert compute_quality_status(sparse) == "incomplete"


def test_content_hash_is_deterministic_regardless_of_list_order() -> None:
    p1 = _sample_payload(accreditations=["AACSB", "AMBA"], specializations=["Finanzas", "Estrategia"])
    p2 = _sample_payload(accreditations=["AMBA", "AACSB"], specializations=["Estrategia", "Finanzas"])

    h1 = compute_content_hash(serialize_normalized_offering(p1))
    h2 = compute_content_hash(serialize_normalized_offering(p2))
    assert h1 == h2
    assert p1.institution.country_code == "CO"
    assert p1.tuition_currency == "COP"
