from datetime import datetime
from decimal import Decimal
import uuid

from sqlalchemy import (
    Boolean,
    CHAR,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

JSON_VARIANT = JSON().with_variant(JSONB(), "postgresql")


class Discipline(Base):
    """Academic discipline taxonomy supporting All Masters (MBA, EMBA, MSc, etc.)."""

    __tablename__ = "disciplines"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    parent_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("disciplines.id", ondelete="SET NULL"), nullable=True
    )
    attribute_schema: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    programs: Mapped[list["Program"]] = relationship(back_populates="discipline")


class Institution(Base):
    """Higher education institution or business school."""

    __tablename__ = "institutions"
    __table_args__ = (
        UniqueConstraint("canonical_name", "country_code", name="uq_institution_name_country"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    canonical_name: Mapped[str] = mapped_column(String(300), nullable=False, index=True)
    short_name: Mapped[str | None] = mapped_column(String(80), nullable=True)
    country_code: Mapped[str] = mapped_column(CHAR(2), nullable=False, index=True)
    city: Mapped[str | None] = mapped_column(String(120), nullable=True)
    institution_type: Mapped[str | None] = mapped_column(String(40), nullable=True)
    benchmark_role: Mapped[str] = mapped_column(
        String(40), nullable=False, default="international_reference", index=True
    )
    ror_id: Mapped[str | None] = mapped_column(String(100), unique=True, nullable=True)
    snies_code: Mapped[str | None] = mapped_column(String(50), unique=True, nullable=True)
    website_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    programs: Mapped[list["Program"]] = relationship(back_populates="institution")


class Program(Base):
    """Academic master's program definition."""

    __tablename__ = "programs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    institution_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("institutions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    discipline_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("disciplines.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    canonical_name: Mapped[str] = mapped_column(String(300), nullable=False)
    degree_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    canonical_key: Mapped[str] = mapped_column(String(400), unique=True, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    institution: Mapped["Institution"] = relationship(back_populates="programs")
    discipline: Mapped["Discipline"] = relationship(back_populates="programs")
    offerings: Mapped[list["ProgramOffering"]] = relationship(back_populates="program")


class Source(Base):
    """Authorized or reference data source with compliance metadata."""

    __tablename__ = "sources"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    base_url: Mapped[str] = mapped_column(Text, nullable=False)
    source_type: Mapped[str] = mapped_column(String(40), nullable=False)
    tos_reviewed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_enabled_for_automation: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class IngestionRun(Base):
    """Execution log for an ingestion batch."""

    __tablename__ = "ingestion_runs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("sources.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="running")
    records_read: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    records_created: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    records_updated: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    records_skipped_duplicate: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_summary: Mapped[str | None] = mapped_column(Text, nullable=True)


class ProgramOffering(Base):
    """Current validated offering of a program with source traceability."""

    __tablename__ = "program_offerings"
    __table_args__ = (
        UniqueConstraint("program_id", "modality", "language", name="uq_offering_program_mod_lang"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    program_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("programs.id", ondelete="CASCADE"), nullable=False, index=True
    )
    modality: Mapped[str | None] = mapped_column(String(40), nullable=True, index=True)
    language: Mapped[str | None] = mapped_column(String(20), nullable=True, index=True)
    duration_months: Mapped[Decimal | None] = mapped_column(Numeric(5, 1), nullable=True)
    credits: Mapped[Decimal | None] = mapped_column(Numeric(6, 1), nullable=True)
    tuition_amount: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    tuition_currency: Mapped[str | None] = mapped_column(CHAR(3), nullable=True)
    tuition_period: Mapped[str | None] = mapped_column(String(30), nullable=True)
    accreditations: Mapped[list] = mapped_column(JSON_VARIANT, nullable=False, default=list)
    specializations: Mapped[list] = mapped_column(JSON_VARIANT, nullable=False, default=list)
    discipline_attributes: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False, default=dict)

    primary_source_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("sources.id", ondelete="RESTRICT"), nullable=False
    )
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    last_consulted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    last_snapshot_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    quality_status: Mapped[str] = mapped_column(String(30), nullable=False, default="needs_review")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    program: Mapped["Program"] = relationship(back_populates="offerings")
    snapshots: Mapped[list["ProgramSnapshot"]] = relationship(back_populates="offering")


class ProgramSnapshot(Base):
    """Immutable historical snapshot of a program offering at a point in time."""

    __tablename__ = "program_snapshots"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    offering_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("program_offerings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("sources.id", ondelete="RESTRICT"), nullable=False
    )
    ingestion_run_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("ingestion_runs.id", ondelete="SET NULL"), nullable=True
    )
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    consulted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    content_hash: Mapped[str] = mapped_column(CHAR(64), nullable=False, index=True)
    normalized_data: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False)
    raw_payload: Mapped[dict | None] = mapped_column(JSON_VARIANT, nullable=True)

    offering: Mapped["ProgramOffering"] = relationship(back_populates="snapshots")
