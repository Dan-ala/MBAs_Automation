from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base
from app.ingestion.csv_importer import CSV_TEMPLATE_HEADER, import_offerings_from_csv
from app.ingestion.deqar_connector import sync_deqar_programmes
from app.ingestion.findmba_connector import parse_findmba_school_html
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


def test_findmba_parser_extracts_spotlight_and_currency() -> None:
    html = """
    <html>
      <head>
        <meta name="description" content="Leading German tech-focused business school." />
        <script type="application/ld+json">
          {"@type": "School", "name": "ESMT Berlin", "url": "https://esmt.berlin", "address": {"addressLocality": "Berlin"}}
        </script>
      </head>
      <body>
        <h2>Program Spotlight: Full-Time MBA</h2>
        <div>Tuition</div><div><i class="fa fa-eur"></i>51,000</div>
        <div>Duration</div><div>15</div><div>months</div>
        <div>Class Size</div><div>37</div>
        <div>Intake</div><div>January</div>
        <div>Language</div><div>English</div>
        <div>Average GMAT</div><div>640</div>
        <div>Avg. Work Exp.</div><div>7.0 yrs</div>
        <div>Avg. Salary</div><div><i class="fa fa-eur"></i>83,902</div>
        <div>International</div><div>Students</div><div>91%</div>
        <div>Women</div><div>54%</div>
        <span>AACSB</span><span>AMBA</span><span>EQUIS</span>
      </body>
    </html>
    """
    parsed = parse_findmba_school_html(html, "https://find-mba.com/schools/europe/germany/esmt", "DE")
    assert parsed is not None
    assert parsed["canonical_name"] == "ESMT Berlin"
    assert str(parsed["tuition_amount"]) == "51000"
    assert parsed["tuition_currency"] == "EUR"
    assert str(parsed["duration_months"]) == "15"
    assert parsed["discipline_attributes"]["average_gmat"] == 640
    assert parsed["discipline_attributes"]["avg_salary_currency"] == "EUR"
    assert parsed["discipline_attributes"]["women_pct"] == 54
    assert parsed["accreditations"] == ["AACSB", "AMBA", "EQUIS"]
