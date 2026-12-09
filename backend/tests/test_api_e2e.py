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
    }

    r1 = client.post("/api/v1/programs/offerings/ingest", json=payload)
    assert r1.status_code == 201
    assert r1.json()["action"] == "created"
    offering_id = r1.json()["offering_id"]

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

    app.dependency_overrides.clear()
