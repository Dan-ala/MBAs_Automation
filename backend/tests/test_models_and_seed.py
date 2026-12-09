from app.core.database import Base
from app.models import (
    Discipline,
    IngestionRun,
    Institution,
    Program,
    ProgramOffering,
    ProgramSnapshot,
    Source,
)
from app.seeds.initial_data import BASE_DISCIPLINES, BASE_SOURCES


def test_metadata_contains_expected_tables() -> None:
    expected = {
        "disciplines",
        "institutions",
        "programs",
        "program_offerings",
        "sources",
        "ingestion_runs",
        "program_snapshots",
    }
    assert expected.issubset(set(Base.metadata.tables.keys()))


def test_seed_definitions_include_mba_and_compliance_flags() -> None:
    discipline_codes = {d["code"] for d in BASE_DISCIPLINES}
    assert {"business_management", "mba", "emba"}.issubset(discipline_codes)

    sources_by_code = {s["code"]: s for s in BASE_SOURCES}
    assert "uniminuto_official" in sources_by_code
    assert "mastersportal_ref" in sources_by_code
    assert sources_by_code["mastersportal_ref"]["is_enabled_for_automation"] is False
    assert sources_by_code["mastersportal_ref"]["tos_reviewed"] is False
