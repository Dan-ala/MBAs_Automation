export type BenchmarkRole = "own" | "national_competitor" | "international_reference";
export type QualityStatus = "verified" | "needs_review" | "incomplete";
export type Modality = "onsite" | "online" | "hybrid" | "executive";
export type TuitionPeriod = "total_program" | "per_year" | "per_semester";

export interface Institution {
  id: string;
  canonical_name: string;
  short_name: string | null;
  country_code: string;
  city: string | null;
  benchmark_role: BenchmarkRole;
  ror_id: string | null;
  snies_code: string | null;
  website_url: string | null;
}

export interface ProgramOffering {
  id: string;
  program_id: string;
  program_name: string;
  degree_type: string;
  discipline_code: string;
  discipline_name: string;
  is_active: boolean;
  institution: Institution;
  modality: Modality | null;
  language: string | null;
  duration_months: number | null;
  credits: number | null;
  tuition_amount: number | null;
  tuition_currency: string | null;
  tuition_period: TuitionPeriod | null;
  accreditations: string[];
  specializations: string[];
  discipline_attributes: Record<string, unknown>;
  source_code: string;
  source_url: string;
  last_consulted_at: string;
  quality_status: QualityStatus;
}

export interface ProgramSnapshot {
  id: string;
  offering_id: string;
  source_code: string;
  source_url: string;
  consulted_at: string;
  content_hash: string;
  normalized_data: Record<string, unknown>;
}

export interface SourceItem {
  id: string;
  code: string;
  name: string;
  base_url: string;
  source_type: string;
  tos_reviewed: boolean;
  is_enabled_for_automation: boolean;
  notes: string | null;
}

export interface DashboardGroupCount {
  label: string;
  count: number;
}

export interface DashboardSummary {
  total_offerings: number;
  total_institutions: number;
  own_offerings: number;
  national_competitor_offerings: number;
  international_reference_offerings: number;
  by_country: DashboardGroupCount[];
  by_modality: DashboardGroupCount[];
  by_degree_type: DashboardGroupCount[];
  by_quality_status: DashboardGroupCount[];
}

export interface OfferingIngestPayload {
  institution: {
    canonical_name: string;
    short_name?: string | null;
    country_code: string;
    city?: string | null;
    benchmark_role: BenchmarkRole;
    snies_code?: string | null;
    website_url?: string | null;
  };
  discipline_code: string;
  program_name: string;
  degree_type: string;
  modality?: Modality | null;
  language?: string | null;
  duration_months?: number | null;
  credits?: number | null;
  tuition_amount?: number | null;
  tuition_currency?: string | null;
  tuition_period?: TuitionPeriod | null;
  accreditations: string[];
  specializations: string[];
  discipline_attributes: Record<string, unknown>;
  source_code: string;
  source_url: string;
  consulted_at: string;
}

export interface IngestionRunItem {
  id: string;
  source_code: string;
  started_at: string;
  finished_at: string | null;
  status: string;
  records_read: number;
  records_created: number;
  records_updated: number;
  records_skipped_duplicate: number;
  error_summary: string | null;
}

export interface CsvImportResult {
  run_id: string;
  status: string;
  records_read: number;
  records_created: number;
  records_updated: number;
  records_skipped_duplicate: number;
  errors: { row_number: number; error: string }[];
}
