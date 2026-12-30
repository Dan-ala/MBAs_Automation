from datetime import datetime, timezone

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.main import app
from app.seeds.initial_data import seed_initial_data


def _create_test_client() -> TestClient:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)

    with TestingSessionLocal() as db:
        seed_initial_data(db)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    return TestClient(app)


def test_end_to_end_ingest_dedup_compare_and_dashboard() -> None:
    client = _create_test_client()

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    sources = client.get("/api/v1/sources")
    assert sources.status_code == 200
    assert any(s["code"] == "uniminuto_official" for s in sources.json())

    payload = {
        "institution": {
            "canonical_name": "Corporación Universitaria Minuto de Dios",
            "short_name": "UNIMINUTO",
            "country_code": "CO",
            "benchmark_role": "own",
        },
        "discipline_code": "mba",
        "program_name": "Maestría en Administración de Empresas (MBA)",
        "degree_type": "MBA",
        "modality": "online",
        "language": "es",
        "duration_months": 18,
        "tuition_amount": 18000000,
        "tuition_currency": "COP",
        "tuition_period": "total_program",
        "source_code": "uniminuto_official",
        "source_url": "https://www.uniminuto.edu/",
        "consulted_at": datetime(2026, 12, 9, 15, 0, tzinfo=timezone.utc).isoformat(),
        "discipline_attributes": {"snies_program_code": "111486"},
    }

    r1 = client.post("/api/v1/programs/offerings/ingest", json=payload)
    assert r1.status_code == 201
    assert r1.json()["action"] == "created"
    offering_id = r1.json()["offering_id"]

    # Verify SNIES search and dedicated snies_code / has_snies filters
    snies_search = client.get("/api/v1/programs/offerings?search=111486")
    assert snies_search.status_code == 200
    assert len(snies_search.json()) == 1

    snies_filter = client.get("/api/v1/programs/offerings?snies_code=111486&has_snies=true")
    assert snies_filter.status_code == 200
    assert len(snies_filter.json()) == 1

    snies_miss = client.get("/api/v1/programs/offerings?snies_code=999999")
    assert snies_miss.status_code == 200
    assert len(snies_miss.json()) == 0

    # Re-ingesting identical data must be unchanged (no duplicate snapshot)
    r2 = client.post("/api/v1/programs/offerings/ingest", json=payload)
    assert r2.status_code == 201
    assert r2.json()["action"] == "unchanged"

    snapshots = client.get(f"/api/v1/programs/offerings/{offering_id}/snapshots")
    assert snapshots.status_code == 200
    assert len(snapshots.json()) == 1

    summary = client.get("/api/v1/dashboard/summary")
    assert summary.status_code == 200
    assert summary.json()["total_offerings"] == 1
    assert summary.json()["own_offerings"] == 1

    # Verify inactive programs are excluded by default
    from app.models import Program
    db_gen = app.dependency_overrides[get_db]()
    db = next(db_gen)
    try:
        prog = db.query(Program).first()
        assert prog is not None
        prog.is_active = False
        db.commit()
    finally:
        db.close()

    active_list = client.get("/api/v1/programs/offerings")
    assert active_list.status_code == 200
    assert len(active_list.json()) == 0

    all_list = client.get("/api/v1/programs/offerings?active_only=false")
    assert all_list.status_code == 200
    assert len(all_list.json()) == 1

    app.dependency_overrides.clear()
