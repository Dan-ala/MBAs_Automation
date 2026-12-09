"""Idempotent pilot dataset for MBA & Executive MBA benchmarking (zero invented fields)."""

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.schemas.academic import InstitutionInput, ProgramOfferingIngestRequest
from app.services.program_service import ingest_offering

CONSULTED_AT = datetime(2026, 12, 9, 15, 25, tzinfo=timezone.utc)

PILOT_OFFERINGS: list[ProgramOfferingIngestRequest] = [
    ProgramOfferingIngestRequest(
        institution=InstitutionInput(
            canonical_name="Corporación Universitaria Minuto de Dios",
            short_name="UNIMINUTO",
            country_code="CO",
            city="Bogotá",
            institution_type="private",
            benchmark_role="own",
            website_url="https://www.uniminuto.edu/",
        ),
        discipline_code="mba",
        program_name="Maestría en Administración de Empresas (MBA)",
        degree_type="MBA",
        modality="online",
        language="es",
        duration_months=Decimal("24"),
        credits=Decimal("42"),
        tuition_amount=None,
        tuition_currency=None,
        tuition_period=None,
        accreditations=[],
        specializations=["Estrategia", "Gerencia", "Recursos Humanos"],
        discipline_attributes={"snies_program_code": "111486", "format_note": "4 semestres"},
        source_code="uniminuto_official",
        source_url="https://www.uniminuto.edu/programas/maestria-en-administracion-de-empresas-virtual",
        consulted_at=CONSULTED_AT,
    ),
    ProgramOfferingIngestRequest(
        institution=InstitutionInput(
            canonical_name="Corporación Universitaria Minuto de Dios",
            short_name="UNIMINUTO",
            country_code="CO",
            city="Bogotá",
            institution_type="private",
            benchmark_role="own",
            website_url="https://www.uniminuto.edu/",
        ),
        discipline_code="mba",
        program_name="Maestría en Administración",
        degree_type="MBA",
        modality="onsite",
        language="es",
        duration_months=Decimal("12"),
        credits=None,
        tuition_amount=None,
        tuition_currency=None,
        tuition_period=None,
        accreditations=[],
        specializations=["Innovación", "Gestión del Conocimiento", "Sostenibilidad"],
        discipline_attributes={"snies_program_code": "108462", "format_note": "3 cuatrimestres"},
        source_code="uniminuto_official",
        source_url="https://www.uniminuto.edu/programas/maestria-en-administracion",
        consulted_at=CONSULTED_AT,
    ),
    ProgramOfferingIngestRequest(
        institution=InstitutionInput(
            canonical_name="Universidad de los Andes",
            short_name="Uniandes",
            country_code="CO",
            city="Bogotá",
            institution_type="private",
            benchmark_role="national_competitor",
            website_url="https://www.uniandes.edu.co/",
        ),
        discipline_code="mba",
        program_name="Maestría en Administración (MBA)",
        degree_type="MBA",
        modality="online",
        language="es",
        duration_months=Decimal("24"),
        credits=Decimal("38"),
        tuition_amount=None,
        tuition_currency=None,
        tuition_period=None,
        accreditations=["AACSB", "AMBA", "EQUIS"],
        specializations=[],
        discipline_attributes={"snies_program_code": "110209"},
        source_code="manual_curated",
        source_url="https://administracion.uniandes.edu.co/",
        consulted_at=CONSULTED_AT,
    ),
    ProgramOfferingIngestRequest(
        institution=InstitutionInput(
            canonical_name="Universidad de los Andes",
            short_name="Uniandes",
            country_code="CO",
            city="Bogotá",
            institution_type="private",
            benchmark_role="national_competitor",
            website_url="https://www.uniandes.edu.co/",
        ),
        discipline_code="emba",
        program_name="Executive MBA (EMBA)",
        degree_type="EMBA",
        modality="executive",
        language="es",
        duration_months=Decimal("18"),
        credits=Decimal("38"),
        tuition_amount=None,
        tuition_currency=None,
        tuition_period=None,
        accreditations=["AACSB", "AMBA", "EQUIS"],
        specializations=[],
        discipline_attributes={"target_profile": "Altos ejecutivos y directivos"},
        source_code="manual_curated",
        source_url="https://administracion.uniandes.edu.co/",
        consulted_at=CONSULTED_AT,
    ),
    ProgramOfferingIngestRequest(
        institution=InstitutionInput(
            canonical_name="Universidad EAFIT",
            short_name="EAFIT",
            country_code="CO",
            city="Medellín",
            institution_type="private",
            benchmark_role="national_competitor",
            website_url="https://www.eafit.edu.co/",
        ),
        discipline_code="mba",
        program_name="Maestría en Administración (MBA)",
        degree_type="MBA",
        modality="onsite",
        language="es",
        duration_months=Decimal("18"),
        credits=None,
        tuition_amount=None,
        tuition_currency=None,
        tuition_period=None,
        accreditations=[],
        specializations=["Estrategia", "Analítica de Datos", "Liderazgo"],
        discipline_attributes={"format_note": "3 semestres"},
        source_code="manual_curated",
        source_url="https://www.eafit.edu.co/posgrados/maestria-administracion-medellin",
        consulted_at=CONSULTED_AT,
    ),
    ProgramOfferingIngestRequest(
        institution=InstitutionInput(
            canonical_name="EGADE Business School - Tecnológico de Monterrey",
            short_name="EGADE",
            country_code="MX",
            city="Monterrey",
            institution_type="business_school",
            benchmark_role="international_reference",
            website_url="https://egade.tec.mx/",
        ),
        discipline_code="mba",
        program_name="EGADE MBA Online",
        degree_type="MBA",
        modality="online",
        language="en",
        duration_months=Decimal("21"),
        credits=None,
        tuition_amount=None,
        tuition_currency=None,
        tuition_period=None,
        accreditations=[],
        specializations=[],
        discipline_attributes={},
        source_code="manual_curated",
        source_url="https://egade.tec.mx/",
        consulted_at=CONSULTED_AT,
    ),
    ProgramOfferingIngestRequest(
        institution=InstitutionInput(
            canonical_name="IE Business School",
            short_name="IE",
            country_code="ES",
            city="Madrid",
            institution_type="business_school",
            benchmark_role="international_reference",
            website_url="https://www.ie.edu/",
        ),
        discipline_code="mba",
        program_name="Global Online MBA",
        degree_type="MBA",
        modality="online",
        language="bilingual",
        duration_months=Decimal("18"),
        credits=None,
        tuition_amount=None,
        tuition_currency=None,
        tuition_period=None,
        accreditations=[],
        specializations=[],
        discipline_attributes={"duration_options_months": [16, 18, 24]},
        source_code="manual_curated",
        source_url="https://www.ie.edu/business-school/programs/mba/global-online-mba/",
        consulted_at=CONSULTED_AT,
    ),
]


def seed_pilot_mba_data(db: Session) -> dict[str, int]:
    """Ingest pilot MBA/EMBA offerings idempotently."""
    counts = {"created": 0, "updated": 0, "unchanged": 0}
    for payload in PILOT_OFFERINGS:
        result = ingest_offering(db, payload)
        counts[result.action] += 1
    return counts


if __name__ == "__main__":
    with SessionLocal() as session:
        summary = seed_pilot_mba_data(session)
        print(f"Pilot MBA seed completed: {summary}")
