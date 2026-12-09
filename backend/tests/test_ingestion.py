from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base
from app.ingestion.csv_importer import CSV_TEMPLATE_HEADER, import_offerings_from_csv
from app.ingestion.deqar_connector import sync_deqar_programmes
from app.ingestion.official_site_crawler import (
    _extract_program_fields,
    validate_safe_public_https_url,
)
from app.ingestion.ror_connector import _extract_ror_match
from app.seeds.initial_data import seed_initial_data
import pytest


def test_ror_extract_matches_country_code() -> None:
    items = [
        {
            "id": "https://ror.org/0000001",
            "locations": [{"geonames_details": {"country_code": "US", "name": "Boston"}}],
        },
        {
            "id": "https://ror.org/0000002",
            "locations": [{"geonames_details": {"country_code": "CO", "name": "Bogotá"}}],
        },
    ]
    match = _extract_ror_match(items, "CO")
    assert match is not None
    assert match["id"] == "https://ror.org/0000002"


def test_csv_importer_creates_and_deduplicates_with_run_log() -> None:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)

    with TestingSession() as db:
        seed_initial_data(db)
        r1 = import_offerings_from_csv(db, CSV_TEMPLATE_HEADER)
        assert r1.status == "completed"
        assert r1.records_read == 1
        assert r1.records_created == 1
        assert len(r1.errors) == 0

        r2 = import_offerings_from_csv(db, CSV_TEMPLATE_HEADER)
        assert r2.records_skipped_duplicate == 1
        assert r2.records_created == 0


def test_crawler_blocks_non_https_and_loopback_ssrf() -> None:
    with pytest.raises(ValueError):
        validate_safe_public_https_url("http://example.com/mba")
    with pytest.raises(ValueError):
        validate_safe_public_https_url("https://127.0.0.1/admin")


def test_crawler_extracts_json_ld_without_inventing_missing_fields() -> None:
    html = """
    <html>
      <head>
        <title>Global Online MBA | Example University</title>
        <script type="application/ld+json">
          {"@type": "Course", "name": "Global Online MBA", "hasCourseInstance": {"courseMode": "online"}}
        </script>
      </head>
      <body></body>
    </html>
    """
    fields = _extract_program_fields(html, "Fallback MBA")
    assert fields["program_name"] == "Global Online MBA"
    assert fields["modality"] == "online"
    assert fields["json_ld_found"] is True


def test_deqar_sync_requires_token() -> None:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)
    with TestingSession() as db:
        seed_initial_data(db)
        with pytest.raises(ValueError, match="DEQAR_API_TOKEN"):
            sync_deqar_programmes(db)
