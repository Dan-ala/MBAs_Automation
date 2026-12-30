from datetime import datetime
from decimal import Decimal
from typing import Any, Literal
import uuid

from pydantic import BaseModel, Field, field_validator

BenchmarkRole = Literal["own", "national_competitor", "international_reference"]
QualityStatus = Literal["verified", "needs_review", "incomplete"]
Modality = Literal["onsite", "online", "hybrid", "executive"]
TuitionPeriod = Literal["total_program", "per_year", "per_semester"]


class InstitutionInput(BaseModel):
    canonical_name: str = Field(min_length=2, max_length=300)
    short_name: str | None = Field(default=None, max_length=80)
    country_code: str = Field(min_length=2, max_length=2)
    city: str | None = Field(default=None, max_length=120)
    institution_type: str | None = Field(default=None, max_length=40)
    benchmark_role: BenchmarkRole = "international_reference"
    ror_id: str | None = Field(default=None, max_length=100)
    snies_code: str | None = Field(default=None, max_length=50)
    website_url: str | None = None

    @field_validator("country_code")
    @classmethod
    def normalize_country_code(cls, value: str) -> str:
        return value.strip().upper()


class ProgramOfferingIngestRequest(BaseModel):
    """Curated or automated offering payload with mandatory source traceability."""

    institution: InstitutionInput
    discipline_code: str = Field(min_length=2, max_length=64)
    program_name: str = Field(min_length=2, max_length=300)
    degree_type: str = Field(default="MBA", min_length=2, max_length=40)

    modality: Modality | None = None
    language: str | None = Field(default=None, max_length=20)
    duration_months: Decimal | None = Field(default=None, gt=0)
    credits: Decimal | None = Field(default=None, gt=0)
    tuition_amount: Decimal | None = Field(default=None, ge=0)
    tuition_currency: str | None = Field(default=None, min_length=3, max_length=3)
    tuition_period: TuitionPeriod | None = None
    accreditations: list[str] = Field(default_factory=list)
    specializations: list[str] = Field(default_factory=list)
    discipline_attributes: dict[str, Any] = Field(default_factory=dict)

    source_code: str = Field(min_length=2, max_length=64)
    source_url: str = Field(min_length=5)
    consulted_at: datetime
    raw_payload: dict[str, Any] | None = None

    @field_validator("tuition_currency")
    @classmethod
    def normalize_currency(cls, value: str | None) -> str | None:
        return value.strip().upper() if value else None


class InstitutionOut(BaseModel):
    id: uuid.UUID
    canonical_name: str
    short_name: str | None
    country_code: str
    city: str | None
    benchmark_role: str
    ror_id: str | None
    snies_code: str | None
    website_url: str | None

    model_config = {"from_attributes": True}


class ProgramOfferingOut(BaseModel):
    id: uuid.UUID
    program_id: uuid.UUID
    program_name: str
    degree_type: str
    discipline_code: str
    discipline_name: str
    is_active: bool = True
    institution: InstitutionOut
    modality: str | None
    language: str | None
    duration_months: Decimal | None
    credits: Decimal | None
    tuition_amount: Decimal | None
    tuition_currency: str | None
    tuition_period: str | None
    accreditations: list[str]
    specializations: list[str]
    discipline_attributes: dict[str, Any]
    source_code: str
    source_url: str
    last_consulted_at: datetime
    quality_status: str


class ProgramSnapshotOut(BaseModel):
    id: uuid.UUID
    offering_id: uuid.UUID
    source_code: str
    source_url: str
    consulted_at: datetime
    content_hash: str
    normalized_data: dict[str, Any]


class IngestResultOut(BaseModel):
    offering_id: uuid.UUID
    snapshot_id: uuid.UUID
    action: Literal["created", "updated", "unchanged"]
    quality_status: QualityStatus


class SourceOut(BaseModel):
    id: uuid.UUID
    code: str
    name: str
    base_url: str
    source_type: str
    tos_reviewed: bool
    is_enabled_for_automation: bool
    notes: str | None

    model_config = {"from_attributes": True}


class DashboardGroupCount(BaseModel):
    label: str
    count: int


class DashboardSummaryOut(BaseModel):
    total_offerings: int
    total_institutions: int
    own_offerings: int
    national_competitor_offerings: int
    international_reference_offerings: int
    by_country: list[DashboardGroupCount]
    by_modality: list[DashboardGroupCount]
    by_degree_type: list[DashboardGroupCount]
    by_quality_status: list[DashboardGroupCount]


class IngestionRunOut(BaseModel):
    id: uuid.UUID
    source_code: str
    started_at: datetime
    finished_at: datetime | None
    status: str
    records_read: int
    records_created: int
    records_updated: int
    records_skipped_duplicate: int
    error_summary: str | None


class CsvImportRequest(BaseModel):
    csv_content: str = Field(min_length=10)
    default_source_code: str = Field(default="manual_curated", min_length=2, max_length=64)


class CsvImportErrorOut(BaseModel):
    row_number: int
    error: str


class CsvImportResultOut(BaseModel):
    run_id: uuid.UUID
    status: str
    records_read: int
    records_created: int
    records_updated: int
    records_skipped_duplicate: int
    errors: list[CsvImportErrorOut]
