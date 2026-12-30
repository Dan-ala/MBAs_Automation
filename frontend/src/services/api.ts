import type {
  CsvImportResult,
  DashboardSummary,
  IngestionRunItem,
  OfferingIngestPayload,
  ProgramOffering,
  ProgramSnapshot,
  SourceItem,
} from "../types/academic";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...init?.headers },
    ...init,
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `HTTP ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export interface OfferingFilters {
  discipline_code?: string;
  country_code?: string;
  benchmark_role?: string;
  modality?: string;
  search?: string;
  snies_code?: string;
  has_snies?: boolean;
}

export const api = {
  getDashboardSummary: () => request<DashboardSummary>("/dashboard/summary"),

  listOfferings: (filters: OfferingFilters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== "" && value !== false) {
        params.set(key, String(value));
      }
    });
    const qs = params.toString();
    return request<ProgramOffering[]>(`/programs/offerings${qs ? `?${qs}` : ""}`);
  },

  compareOfferings: (ids: string[]) => {
    const params = new URLSearchParams();
    ids.forEach((id) => params.append("ids", id));
    return request<ProgramOffering[]>(`/programs/offerings/compare?${params.toString()}`);
  },

  getOfferingSnapshots: (offeringId: string) =>
    request<ProgramSnapshot[]>(`/programs/offerings/${offeringId}/snapshots`),

  ingestOffering: (payload: OfferingIngestPayload) =>
    request<{ offering_id: string; snapshot_id: string; action: string; quality_status: string }>(
      "/programs/offerings/ingest",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  listSources: () => request<SourceItem[]>("/sources"),

  listIngestionRuns: () => request<IngestionRunItem[]>("/ingestion/runs"),

  triggerRorEnrichment: () =>
    request<IngestionRunItem>("/ingestion/ror/enrich", { method: "POST" }),

  triggerDeqarSync: (query = "MBA", limit = 20) => {
    const params = new URLSearchParams({ query, limit: String(limit) });
    return request<IngestionRunItem>(`/ingestion/deqar/sync?${params.toString()}`, {
      method: "POST",
    });
  },

  triggerPilotAllowlistCrawl: () =>
    request<IngestionRunItem>("/ingestion/crawl/pilot-allowlist", { method: "POST" }),

  importCsv: (csv_content: string, default_source_code = "manual_curated") =>
    request<CsvImportResult>("/ingestion/csv", {
      method: "POST",
      body: JSON.stringify({ csv_content, default_source_code }),
    }),

  csvTemplateUrl: `${API_BASE_URL}/ingestion/csv-template`,
};
