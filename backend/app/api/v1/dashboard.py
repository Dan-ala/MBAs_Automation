from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.academic import DashboardSummaryOut
from app.services.program_service import get_dashboard_summary

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummaryOut)
def dashboard_summary(db: Session = Depends(get_db)) -> DashboardSummaryOut:
    """Return aggregated metrics for the web benchmarking dashboard."""
    return get_dashboard_summary(db)
