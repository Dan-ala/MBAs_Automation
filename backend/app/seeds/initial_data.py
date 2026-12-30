"""Idempotent seed data for disciplines and authorized/reference sources."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models import Discipline, Source

BASE_DISCIPLINES = [
    {
        "code": "business_management",
        "name": "Business & Management",
        "parent_code": None,
        "attribute_schema": {},
    },
    {
        "code": "mba",
        "name": "Master of Business Administration (MBA)",
        "parent_code": "business_management",
        "attribute_schema": {
            "min_experience_years": "number|null",
            "gmat_required": "boolean|null",
            "target_profile": "string|null",
            "capstone_or_project": "string|null",
            "university_emphasis": "string|null",
            "student_orientation": "string|null",
            "program_focus": "string|null",
            "country_focus": "string|null",
        },
    },
    {
        "code": "emba",
        "name": "Executive MBA (EMBA)",
        "parent_code": "business_management",
        "attribute_schema": {
            "min_experience_years": "number|null",
            "gmat_required": "boolean|null",
            "executive_format": "string|null",
            "target_profile": "string|null",
            "university_emphasis": "string|null",
            "student_orientation": "string|null",
            "program_focus": "string|null",
            "country_focus": "string|null",
        },
    },
]

BASE_SOURCES = [
    {
        "code": "uniminuto_official",
        "name": "UNIMINUTO Oferta Oficial",
        "base_url": "https://www.uniminuto.edu/",
        "source_type": "official",
        "tos_reviewed": True,
        "is_enabled_for_automation": True,
        "notes": "Fuente institucional propia para programas de referencia UNIMINUTO.",
    },
    {
        "code": "snies_co",
        "name": "SNIES - Ministerio de Educación Nacional (Colombia)",
        "base_url": "https://snies.mineducacion.gov.co/",
        "source_type": "official",
        "tos_reviewed": True,
        "is_enabled_for_automation": True,
        "notes": "Fuente pública oficial para benchmarking nacional en Colombia.",
    },
    {
        "code": "ror_api",
        "name": "Research Organization Registry (ROR)",
        "base_url": "https://api.ror.org/",
        "source_type": "open_api",
        "tos_reviewed": True,
        "is_enabled_for_automation": True,
        "notes": "API abierta CC0 para normalización e identificación global de universidades.",
    },
    {
        "code": "openalex_api",
        "name": "OpenAlex Institutions API",
        "base_url": "https://api.openalex.org/",
        "source_type": "open_api",
        "tos_reviewed": True,
        "is_enabled_for_automation": True,
        "notes": "API abierta para metadatos institucionales internacionales.",
    },
    {
        "code": "manual_curated",
        "name": "Carga Manual Curada",
        "base_url": "https://internal.uniminuto.edu/",
        "source_type": "curated_manual",
        "tos_reviewed": True,
        "is_enabled_for_automation": False,
        "notes": "Registros validados manualmente conservando URL original y fecha de consulta.",
    },
    {
        "code": "mastersportal_ref",
        "name": "Mastersportal (Referencia Estratégica)",
        "base_url": "https://www.mastersportal.com/",
        "source_type": "reference_portal",
        "tos_reviewed": False,
        "is_enabled_for_automation": False,
        "notes": "Referencia inicial sin API privada. No habilitar automatización sin revisión de ToS o convenio.",
    },
    {
        "code": "deqar_api",
        "name": "DEQAR (European Quality Assurance Register)",
        "base_url": "https://backend.deqar.eu/webapi/v2/",
        "source_type": "official",
        "tos_reviewed": True,
        "is_enabled_for_automation": True,
        "notes": "API oficial europea (requiere token institucional gratuito en DEQAR_API_TOKEN).",
    },
    {
        "code": "official_site_crawler",
        "name": "Crawler Seguro de Sitios Oficiales Universitarios",
        "base_url": "https://www.uniminuto.edu/",
        "source_type": "official_first_party",
        "tos_reviewed": True,
        "is_enabled_for_automation": True,
        "notes": "Consulta pasiva HTTPS con verificación de robots.txt, protección SSRF y sin ejecución JS.",
    },
    {
        "code": "findmba_ref",
        "name": "FIND MBA Directory (Referencia Internacional)",
        "base_url": "https://find-mba.com/",
        "source_type": "reference_portal",
        "tos_reviewed": True,
        "is_enabled_for_automation": False,
        "notes": "robots.txt Allow:/ (ai-train=no, use=reference). Ingesta controlada para variables Spotlight (matrícula, cohorte, GMAT, salario, acreditaciones).",
    },
]


def seed_initial_data(db: Session) -> dict[str, int]:
    """Insert base disciplines and sources if they do not exist."""
    created_disciplines = 0
    created_sources = 0

    code_to_id = {}
    for item in BASE_DISCIPLINES:
        existing = db.scalar(select(Discipline).where(Discipline.code == item["code"]))
        if existing:
            code_to_id[item["code"]] = existing.id
            continue

        parent_id = code_to_id.get(item["parent_code"]) if item["parent_code"] else None
        discipline = Discipline(
            code=item["code"],
            name=item["name"],
            parent_id=parent_id,
            attribute_schema=item["attribute_schema"],
        )
        db.add(discipline)
        db.flush()
        code_to_id[item["code"]] = discipline.id
        created_disciplines += 1

    for src in BASE_SOURCES:
        existing = db.scalar(select(Source).where(Source.code == src["code"]))
        if existing:
            continue
        db.add(Source(**src))
        created_sources += 1

    db.commit()
    return {"disciplines_created": created_disciplines, "sources_created": created_sources}


if __name__ == "__main__":
    with SessionLocal() as session:
        result = seed_initial_data(session)
        print(f"Seed completed: {result}")
