"""Initial academic intelligence schema v1.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-09
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "disciplines",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("code", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("parent_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("attribute_schema", sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["parent_id"], ["disciplines.id"], ondelete="SET NULL"),
        sa.UniqueConstraint("code"),
    )
    op.create_index("ix_disciplines_code", "disciplines", ["code"])

    op.create_table(
        "institutions",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("canonical_name", sa.String(length=300), nullable=False),
        sa.Column("short_name", sa.String(length=80), nullable=True),
        sa.Column("country_code", sa.CHAR(length=2), nullable=False),
        sa.Column("city", sa.String(length=120), nullable=True),
        sa.Column("institution_type", sa.String(length=40), nullable=True),
        sa.Column("benchmark_role", sa.String(length=40), nullable=False),
        sa.Column("ror_id", sa.String(length=100), nullable=True),
        sa.Column("snies_code", sa.String(length=50), nullable=True),
        sa.Column("website_url", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("canonical_name", "country_code", name="uq_institution_name_country"),
        sa.UniqueConstraint("ror_id"),
        sa.UniqueConstraint("snies_code"),
    )
    op.create_index("ix_institutions_canonical_name", "institutions", ["canonical_name"])
    op.create_index("ix_institutions_country_code", "institutions", ["country_code"])
    op.create_index("ix_institutions_benchmark_role", "institutions", ["benchmark_role"])

    op.create_table(
        "sources",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("code", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("base_url", sa.Text(), nullable=False),
        sa.Column("source_type", sa.String(length=40), nullable=False),
        sa.Column("tos_reviewed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_enabled_for_automation", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("code"),
    )
    op.create_index("ix_sources_code", "sources", ["code"])

    op.create_table(
        "programs",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("institution_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("discipline_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("canonical_name", sa.String(length=300), nullable=False),
        sa.Column("degree_type", sa.String(length=40), nullable=False),
        sa.Column("canonical_key", sa.String(length=400), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["discipline_id"], ["disciplines.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["institution_id"], ["institutions.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("canonical_key"),
    )
    op.create_index("ix_programs_institution_id", "programs", ["institution_id"])
    op.create_index("ix_programs_discipline_id", "programs", ["discipline_id"])
    op.create_index("ix_programs_degree_type", "programs", ["degree_type"])

    op.create_table(
        "ingestion_runs",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("source_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("status", sa.String(length=30), nullable=False),
        sa.Column("records_read", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("records_created", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("records_updated", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("records_skipped_duplicate", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("error_summary", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["source_id"], ["sources.id"], ondelete="RESTRICT"),
    )
    op.create_index("ix_ingestion_runs_source_id", "ingestion_runs", ["source_id"])

    op.create_table(
        "program_offerings",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("program_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("modality", sa.String(length=40), nullable=True),
        sa.Column("language", sa.String(length=20), nullable=True),
        sa.Column("duration_months", sa.Numeric(precision=5, scale=1), nullable=True),
        sa.Column("credits", sa.Numeric(precision=6, scale=1), nullable=True),
        sa.Column("tuition_amount", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("tuition_currency", sa.CHAR(length=3), nullable=True),
        sa.Column("tuition_period", sa.String(length=30), nullable=True),
        sa.Column("accreditations", sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql"), nullable=False),
        sa.Column("specializations", sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql"), nullable=False),
        sa.Column("discipline_attributes", sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql"), nullable=False),
        sa.Column("primary_source_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("source_url", sa.Text(), nullable=False),
        sa.Column("last_consulted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_snapshot_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("quality_status", sa.String(length=30), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["primary_source_id"], ["sources.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["program_id"], ["programs.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("program_id", "modality", "language", name="uq_offering_program_mod_lang"),
    )
    op.create_index("ix_program_offerings_program_id", "program_offerings", ["program_id"])
    op.create_index("ix_program_offerings_modality", "program_offerings", ["modality"])
    op.create_index("ix_program_offerings_language", "program_offerings", ["language"])

    op.create_table(
        "program_snapshots",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("offering_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("source_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("ingestion_run_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("source_url", sa.Text(), nullable=False),
        sa.Column("consulted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("content_hash", sa.CHAR(length=64), nullable=False),
        sa.Column("normalized_data", sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql"), nullable=False),
        sa.Column("raw_payload", sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql"), nullable=True),
        sa.ForeignKeyConstraint(["ingestion_run_id"], ["ingestion_runs.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["offering_id"], ["program_offerings.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["source_id"], ["sources.id"], ondelete="RESTRICT"),
    )
    op.create_index("ix_program_snapshots_offering_id", "program_snapshots", ["offering_id"])
    op.create_index("ix_program_snapshots_consulted_at", "program_snapshots", ["consulted_at"])
    op.create_index("ix_program_snapshots_content_hash", "program_snapshots", ["content_hash"])


def downgrade() -> None:
    op.drop_table("program_snapshots")
    op.drop_table("program_offerings")
    op.drop_table("ingestion_runs")
    op.drop_table("programs")
    op.drop_table("sources")
    op.drop_table("institutions")
    op.drop_table("disciplines")
