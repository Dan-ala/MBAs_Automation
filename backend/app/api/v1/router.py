from fastapi import APIRouter

from app.api.v1 import dashboard, ingestion, programs, sources

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(programs.router)
api_router.include_router(dashboard.router)
api_router.include_router(sources.router)
api_router.include_router(ingestion.router)
