import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  ExternalLink,
  FilterX,
  Globe2,
  GraduationCap,
  History,
  LayoutGrid,
  List,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { WorldBenchmarkMap } from "../components/WorldBenchmarkMap";
import { useI18n } from "../i18n/LanguageContext";
import { api } from "../services/api";
import type { ProgramOffering, ProgramSnapshot } from "../types/academic";

interface ExplorerPageProps {
  selectedIds: string[];
  onToggleCompare: (id: string) => void;
  onClearCompare?: () => void;
  onGoToCompare: () => void;
}

const ROLE_PILL_STYLES: Record<string, string> = {
  own: "bg-[#FFD300] text-[#212844] font-bold",
  national_competitor: "bg-[#004A93]/10 text-[#004A93] font-semibold",
  international_reference: "bg-[#212844]/10 text-[#212844] font-semibold",
};

const QUALITY_STYLES: Record<string, string> = {
  verified: "bg-emerald-100 text-emerald-800",
  needs_review: "bg-amber-100 text-amber-800",
  incomplete: "bg-slate-200 text-slate-700",
};

const COUNTRY_CODES = ["CO", "DE", "FR", "ES", "NL", "US", "MX"];

export function ExplorerPage({
  selectedIds,
  onToggleCompare,
  onClearCompare,
  onGoToCompare,
}: ExplorerPageProps) {
  const {
    tr,
    labelCountry,
    labelModality,
    labelQuality,
    labelRole,
    labelTuitionPeriod,
    labelProgramStatus,
    translateAxis,
    formatNumber,
    formatDate,
  } = useI18n();
  const [offerings, setOfferings] = useState<ProgramOffering[]>([]);
  const [allOfferingsCache, setAllOfferingsCache] = useState<ProgramOffering[]>([]);
  const [search, setSearch] = useState("");
  const [sniesCode, setSniesCode] = useState("");
  const [hasSnies, setHasSnies] = useState(false);
  const [role, setRole] = useState("");
  const [country, setCountry] = useState("");
  const [modality, setModality] = useState("");
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [viewMode, setViewMode] = useState<"cards" | "table" | "map">("cards");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeDetail, setActiveDetail] = useState<ProgramOffering | null>(null);
  const [snapshots, setSnapshots] = useState<ProgramSnapshot[]>([]);
  const [loadingSnapshots, setLoadingSnapshots] = useState(false);

  const loadOfferings = (overrides?: {
    search?: string;
    snies_code?: string;
    has_snies?: boolean;
    benchmark_role?: string;
    country_code?: string;
    modality?: string;
  }) => {
    setLoading(true);
    setError(null);
    const nextSearch = overrides?.search !== undefined ? overrides.search : search;
    const nextSnies = overrides?.snies_code !== undefined ? overrides.snies_code : sniesCode;
    const nextHasSnies = overrides?.has_snies !== undefined ? overrides.has_snies : hasSnies;
    const nextRole = overrides?.benchmark_role !== undefined ? overrides.benchmark_role : role;
    const nextCountry = overrides?.country_code !== undefined ? overrides.country_code : country;
    const nextModality = overrides?.modality !== undefined ? overrides.modality : modality;

    api
      .listOfferings({
        search: nextSearch || undefined,
        snies_code: nextSnies || undefined,
        has_snies: nextHasSnies || undefined,
        benchmark_role: nextRole || undefined,
        country_code: nextCountry || undefined,
        modality: nextModality || undefined,
      })
      .then((data) => {
        setOfferings(data);
        if (
          !nextSearch &&
          !nextSnies &&
          !nextHasSnies &&
          !nextRole &&
          !nextCountry &&
          !nextModality
        ) {
          setAllOfferingsCache(data);
        }
        setPage(1);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOfferings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, country, modality, hasSnies]);

  const activeFilterCount = [
    search.trim(),
    sniesCode.trim(),
    hasSnies,
    role,
    country,
    modality,
  ].filter(Boolean).length;
  const hasActiveFilters = activeFilterCount > 0;

  const resetAllFilters = () => {
    setSearch("");
    setSniesCode("");
    setHasSnies(false);
    setRole("");
    setCountry("");
    setModality("");
    loadOfferings({
      search: "",
      snies_code: "",
      has_snies: false,
      benchmark_role: "",
      country_code: "",
      modality: "",
    });
  };

  const totalPages = Math.max(1, Math.ceil(offerings.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedOfferings = offerings.slice(startIdx, startIdx + pageSize);

  const goToPage = (target: number) => {
    const next = Math.max(1, Math.min(totalPages, target));
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openDetail = (item: ProgramOffering) => {
    setActiveDetail(item);
    setLoadingSnapshots(true);
    api
      .getOfferingSnapshots(item.id)
      .then(setSnapshots)
      .catch(() => setSnapshots([]))
      .finally(() => setLoadingSnapshots(false));
  };

  const selectedDockItems = selectedIds.map(
    (id) =>
      offerings.find((o) => o.id === id) ??
      allOfferingsCache.find((o) => o.id === id) ??
      null
  );

  return (
    <div className="space-y-5">
      {/* Encabezado de marca CADIT + Pestañas rápidas por segmento */}
      <div className="space-y-4 rounded-2xl border border-[#D9DEE8] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 sm:gap-4">
            <img
              src="/assets/cadit-faceta-lupa.svg"
              alt="Explorador CADIT"
              className="h-11 w-11 shrink-0 sm:h-12 sm:w-12"
            />
            <div>
              <h2 className="text-sm font-bold text-[#212844]">
                {tr(
                  `Catálogo Trazable de Programas (${offerings.length} resultados)`,
                  `Traceable Program Catalog (${offerings.length} results)`
                )}
              </h2>
              <p className="text-xs text-[#4F5670]">
                {tr(
                  "Navega por segmento o país sin scroll infinito, selecciona para comparar o abre su ficha completa.",
                  "Browse by segment or country with clean pagination, select programs to compare, or inspect full details."
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] p-1">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold ${
                  viewMode === "cards" ? "bg-white text-[#004A93] shadow-xs" : "text-slate-500"
                }`}
                title={tr("Vista Tarjetas", "Card View")}
              >
                <LayoutGrid className="h-4 w-4" />
                <span className="hidden sm:inline">{tr("Tarjetas", "Cards")}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("map")}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold ${
                  viewMode === "map" ? "bg-white text-[#004A93] shadow-xs" : "text-slate-500"
                }`}
                title={tr("Vista Mapa Mundial", "World Map View")}
              >
                <Globe2 className="h-4 w-4" />
                <span>{tr("Mapa", "Map")}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold ${
                  viewMode === "table" ? "bg-white text-[#004A93] shadow-xs" : "text-slate-500"
                }`}
                title={tr("Vista Tabla", "Table View")}
              >
                <List className="h-4 w-4" />
                <span className="hidden sm:inline">{tr("Tabla", "Table")}</span>
              </button>
            </div>

            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={onGoToCompare}
                className="hidden items-center gap-2 rounded-xl bg-[#FFD300] px-3.5 py-2 text-xs font-bold text-[#212844] shadow-xs hover:bg-[#E0A800] sm:inline-flex"
              >
                <Scale className="h-4 w-4" />
                {tr("Comparar", "Compare")} ({selectedIds.length})
              </button>
            )}
          </div>
        </div>

        {/* Píldoras rápidas de segmento (muy cómodas en móvil y desktop) */}
        <div className="flex gap-2 overflow-x-auto border-t border-[#D9DEE8]/70 pt-3 pb-1">
          {[
            { key: "", label: tr("Todos", "All") },
            { key: "own", label: "UNIMINUTO" },
            { key: "national_competitor", label: tr("Nacionales (CO)", "National (CO)") },
            { key: "international_reference", label: tr("Internacionales", "International") },
          ].map((tab) => {
            const active = role === tab.key && !country;
            return (
              <button
                key={tab.key || "all"}
                type="button"
                onClick={() => {
                  setCountry("");
                  setRole(tab.key);
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? tab.key === "own"
                      ? "bg-[#FFD300] text-[#212844] shadow-2xs"
                      : "bg-[#004A93] text-white shadow-2xs"
                    : "border border-[#D9DEE8] bg-[#F7F9FC] text-[#4F5670] hover:border-[#004A93] hover:text-[#004A93]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}

          <span className="mx-1 hidden w-px self-stretch bg-[#D9DEE8] sm:inline-block" />

          {[
            { code: "DE", label: `${labelCountry("DE")} (DE)` },
            { code: "FR", label: `${labelCountry("FR")} (FR)` },
            { code: "CO", label: `${labelCountry("CO")} (CO)` },
          ].map((cTab) => {
            const active = country === cTab.code;
            return (
              <button
                key={cTab.code}
                type="button"
                onClick={() => {
                  setRole("");
                  setCountry(active ? "" : cTab.code);
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#212844] text-white shadow-2xs"
                    : "border border-[#D9DEE8] bg-white text-[#4F5670] hover:border-[#212844] hover:text-[#212844]"
                }`}
              >
                {cTab.label}
              </button>
            );
          })}
        </div>

        {/* Barra de filtros responsive (plegable en móvil) */}
        <div className="space-y-2.5 border-t border-[#D9DEE8]/70 pt-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    loadOfferings();
                  }
                }}
                placeholder={tr(
                  "Buscar por universidad, programa o SNIES...",
                  "Search by university, program, or SNIES..."
                )}
                className="w-full rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] py-2 pr-3 pl-9 text-sm focus:border-[#004A93] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => loadOfferings()}
                className="flex-1 rounded-xl bg-[#004A93] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#00397A] sm:flex-none"
              >
                {tr("Buscar", "Search")}
              </button>

              <button
                type="button"
                onClick={() => setShowMobileFilters((v) => !v)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:hidden ${
                  showMobileFilters || sniesCode || hasSnies || country || modality
                    ? "border-[#004A93] bg-[#004A93]/10 text-[#004A93]"
                    : "border-[#D9DEE8] bg-[#F7F9FC] text-[#4F5670]"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{tr("Filtros", "Filters")}</span>
                {[sniesCode.trim(), hasSnies, country, modality].filter(Boolean).length > 0 && (
                  <span className="rounded-full bg-[#004A93] px-1.5 text-[10px] font-bold text-white">
                    {[sniesCode.trim(), hasSnies, country, modality].filter(Boolean).length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={resetAllFilters}
                disabled={!hasActiveFilters}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  hasActiveFilters
                    ? "border-[#E11D48]/30 bg-[#FFF1F2] text-[#BE123C] hover:border-[#E11D48] hover:bg-[#FFE4E6]"
                    : "cursor-not-allowed border-[#D9DEE8] bg-[#F7F9FC] text-slate-400"
                }`}
                title={tr("Eliminar todos los filtros activos", "Clear all active filters")}
              >
                <FilterX className="h-3.5 w-3.5" />
                <span>{tr("Limpiar filtros", "Clear filters")}</span>
                {hasActiveFilters && (
                  <span className="rounded-full bg-[#BE123C] px-1.5 py-0.2 text-[10px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div
            className={`${
              showMobileFilters ? "grid" : "hidden"
            } grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center`}
          >
            <input
              type="text"
              value={sniesCode}
              onChange={(e) => setSniesCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  loadOfferings();
                }
              }}
              placeholder="SNIES CO (111486)"
              className="rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] px-3 py-1.5 font-mono-cadit text-xs focus:border-[#004A93] focus:bg-white focus:outline-none sm:w-40"
            />

            <button
              type="button"
              onClick={() => setHasSnies((v) => !v)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                hasSnies
                  ? "border-[#004A93] bg-[#004A93]/10 text-[#004A93]"
                  : "border-[#D9DEE8] bg-[#F7F9FC] text-[#4F5670] hover:border-[#004A93]"
              }`}
              title={tr(
                "Filtrar solo programas colombianos con código SNIES",
                "Filter only Colombian programs with SNIES code"
              )}
            >
              {tr("Solo SNIES CO", "CO SNIES only")}
            </button>

            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] px-3 py-1.5 text-xs font-medium text-[#212844] focus:border-[#004A93] focus:outline-none"
            >
              <option value="">{tr("Todos los países", "All countries")}</option>
              {COUNTRY_CODES.map((code) => (
                <option key={code} value={code}>
                  {labelCountry(code)} ({code})
                </option>
              ))}
            </select>

            <select
              value={modality}
              onChange={(e) => setModality(e.target.value)}
              className="rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] px-3 py-1.5 text-xs font-medium text-[#212844] focus:border-[#004A93] focus:outline-none"
            >
              <option value="">{tr("Todas las modalidades", "All modalities")}</option>
              <option value="online">{labelModality("online")}</option>
              <option value="onsite">{labelModality("onsite")}</option>
              <option value="hybrid">{labelModality("hybrid")}</option>
              <option value="executive">{labelModality("executive")}</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {tr("Error cargando ofertas:", "Error loading offerings:")} {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-2xl bg-white p-5 shadow-xs" />
          ))}
        </div>
      ) : offerings.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          <p>
            {tr(
              "No hay ofertas registradas con estos filtros.",
              "No program offerings match these filters."
            )}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#004A93]/30 bg-[#004A93]/5 px-4 py-2 text-xs font-bold text-[#004A93] transition hover:bg-[#004A93] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {tr("Limpiar todos los filtros", "Clear all filters")}
            </button>
          )}
        </div>
      ) : viewMode === "map" ? (
        <WorldBenchmarkMap
          offerings={offerings}
          selectedIds={selectedIds}
          onToggleCompare={onToggleCompare}
          onOpenDetail={openDetail}
          hasParentFilters={hasActiveFilters}
          onResetParentFilters={resetAllFilters}
        />
      ) : viewMode === "cards" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {paginatedOfferings.map((item) => {
            const roleStyle =
              ROLE_PILL_STYLES[item.institution.benchmark_role] ??
              "bg-slate-100 text-slate-700";
            const checked = selectedIds.includes(item.id);
            const isOwn = item.institution.benchmark_role === "own";

            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition hover:shadow-md ${
                  isOwn ? "border-[#FFD300] ring-1 ring-[#FFD300]/50" : "border-slate-200"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] ${roleStyle}`}>
                      {labelRole(item.institution.benchmark_role)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {item.is_active && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          {tr("Activo", "Active")}
                        </span>
                      )}
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-[#00397A]">
                        {item.institution.country_code}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-3 text-base font-bold leading-snug text-[#212844]">
                    {item.program_name}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">
                    {item.institution.canonical_name}
                    {item.institution.city ? ` · ${item.institution.city}` : ""}
                  </p>
                  {Boolean(item.discipline_attributes?.snies_program_code) && (
                    <span className="mt-2 inline-block rounded-md border border-[#CBDAF0] bg-[#F7F9FC] px-2 py-0.5 font-mono-cadit text-[11px] font-semibold text-[#004A93]">
                      SNIES {String(item.discipline_attributes.snies_program_code)}
                    </span>
                  )}

                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                    <div>
                      <span className="text-slate-400">{tr("Modalidad", "Modality")}</span>
                      <p className="font-semibold text-[#212844]">
                        {item.modality ? labelModality(item.modality) : "N/R"}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">{tr("Duración", "Duration")}</span>
                      <p className="flex items-center gap-1 font-semibold text-[#212844]">
                        <Clock className="h-3 w-3 text-[#004A93]" />
                        {item.duration_months
                          ? `${item.duration_months} ${tr("meses", "months")}`
                          : tr("No reportado", "Not reported")}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">{tr("Matrícula", "Tuition")}</span>
                      <p className="font-semibold text-[#212844]">
                        {item.tuition_amount !== null && item.tuition_currency
                          ? `${formatNumber(item.tuition_amount)} ${item.tuition_currency}`
                          : tr("No reportado", "Not reported")}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">{tr("Calidad", "Quality")}</span>
                      <p>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            QUALITY_STYLES[item.quality_status] ?? "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {labelQuality(item.quality_status)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {item.accreditations.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {item.accreditations.map((acc) => (
                        <span
                          key={acc}
                          className="inline-flex items-center gap-1 rounded-md bg-[#FFD300]/25 px-2 py-0.5 text-[11px] font-semibold text-[#212844]"
                        >
                          <Award className="h-3 w-3 text-[#E0A800]" />
                          {acc}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#004A93]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleCompare(item.id)}
                      className="h-4 w-4 accent-[#004A93]"
                    />
                    {tr("Comparar", "Compare")}
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openDetail(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#212844] hover:bg-slate-50"
                    >
                      <History className="h-3.5 w-3.5 text-[#004A93]" />
                      {tr("Ficha e historial", "Details & history")}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-[#004A93] text-left text-xs font-semibold uppercase tracking-wide text-white">
              <tr>
                <th className="px-4 py-3">{tr("Comparar", "Compare")}</th>
                <th className="px-4 py-3">{tr("Institución / Rol", "Institution / Role")}</th>
                <th className="px-4 py-3">{tr("Programa", "Program")}</th>
                <th className="px-4 py-3">{tr("Modalidad / Duración", "Modality / Duration")}</th>
                <th className="px-4 py-3">{tr("Matrícula", "Tuition")}</th>
                <th className="px-4 py-3">{tr("Trazabilidad", "Traceability")}</th>
                <th className="px-4 py-3">{tr("Detalle", "Details")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedOfferings.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => onToggleCompare(item.id)}
                      className="h-4 w-4 accent-[#004A93]"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#212844]">
                      {item.institution.canonical_name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {item.institution.country_code} ·{" "}
                      {labelRole(item.institution.benchmark_role)}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-[#212844]">{item.program_name}</td>
                  <td className="px-4 py-3 text-slate-700">
                    {item.modality ? labelModality(item.modality) : "N/R"} ·{" "}
                    {item.duration_months ? `${item.duration_months} m` : "N/R"}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {item.tuition_amount !== null && item.tuition_currency
                      ? `${formatNumber(item.tuition_amount)} ${item.tuition_currency}`
                      : tr("No reportado", "Not reported")}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{item.source_code}</div>
                    <div>{formatDate(item.last_consulted_at)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => openDetail(item)}
                      className="text-xs font-semibold text-[#004A93] hover:underline"
                    >
                      {tr("Ver ficha", "View details")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Barra de paginación (Desktop y Móvil, sin scroll infinito) */}
      {!loading && offerings.length > 0 && viewMode !== "map" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D9DEE8] bg-white px-4 py-3 text-xs shadow-xs">
          <div className="flex items-center gap-3 text-[#4F5670]">
            <span>
              {tr("Mostrando ", "Showing ")}
              <strong className="text-[#212844]">
                {startIdx + 1}–{Math.min(startIdx + pageSize, offerings.length)}
              </strong>{" "}
              {tr("de", "of")} <strong className="text-[#212844]">{offerings.length}</strong>{" "}
              {tr("programas", "programs")}
            </span>

            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-[#D9DEE8] bg-[#F7F9FC] px-2 py-1 text-xs font-semibold text-[#212844] focus:outline-none"
              aria-label={tr("Resultados por página", "Results per page")}
            >
              <option value={9}>9 / {tr("pág", "page")}</option>
              <option value={18}>18 / {tr("pág", "page")}</option>
              <option value={50}>{tr("Todos", "All")}</option>
            </select>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage === 1}
                onClick={() => goToPage(safePage - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE8] bg-[#F7F9FC] px-2.5 py-1.5 font-semibold text-[#212844] transition hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{tr("Anterior", "Prev")}</span>
              </button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => goToPage(p)}
                  className={`min-w-[30px] rounded-lg px-2.5 py-1.5 font-bold transition ${
                    p === safePage
                      ? "bg-[#004A93] text-white shadow-2xs"
                      : "border border-[#D9DEE8] bg-white text-[#4F5670] hover:border-[#004A93] hover:text-[#004A93]"
                  }`}
                >
                  {p}
                </button>
              ))}

              <button
                type="button"
                disabled={safePage === totalPages}
                onClick={() => goToPage(safePage + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE8] bg-[#F7F9FC] px-2.5 py-1.5 font-semibold text-[#212844] transition hover:bg-slate-100 disabled:opacity-40"
              >
                <span className="hidden sm:inline">{tr("Siguiente", "Next")}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Dock flotante de comparación (Compare Dock) */}
      {selectedIds.length > 0 && (
        <div className="fixed inset-x-3 bottom-[70px] z-30 mx-auto flex max-w-3xl items-center justify-between gap-2 rounded-2xl border border-[#FFD300]/50 bg-[#212844]/95 px-3.5 py-2.5 text-white shadow-2xl backdrop-blur-md lg:inset-x-auto lg:bottom-5 lg:left-1/2 lg:w-auto lg:-translate-x-1/2">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
            <span className="shrink-0 rounded-full bg-[#FFD300] px-2 py-0.5 text-[11px] font-bold text-[#212844]">
              {selectedIds.length}
            </span>
            <span className="shrink-0 text-xs font-semibold text-[#CBDAF0] sm:hidden">
              {tr("seleccionados", "selected")}
            </span>
            <div className="hidden items-center gap-1.5 sm:flex">
              {selectedDockItems.slice(0, 3).map((sel, idx) =>
                sel ? (
                  <span
                    key={sel.id}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white"
                  >
                    <span className="max-w-[130px] truncate">
                      {sel.institution.short_name || sel.institution.canonical_name}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleCompare(sel.id)}
                      className="rounded-full p-0.5 text-white/70 hover:bg-white/20 hover:text-white"
                      aria-label={tr("Quitar", "Remove")}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ) : (
                  <span
                    key={`sel-${idx}`}
                    className="rounded-full bg-white/10 px-2 py-1 text-[11px]"
                  >
                    MBA
                  </span>
                )
              )}
              {selectedIds.length > 3 && (
                <span className="text-[11px] text-[#CBDAF0]">+{selectedIds.length - 3}</span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {onClearCompare && (
              <button
                type="button"
                onClick={onClearCompare}
                className="rounded-lg px-2 py-1.5 text-[11px] font-semibold text-[#CBDAF0] hover:bg-white/10 hover:text-white"
              >
                {tr("Limpiar", "Clear")}
              </button>
            )}
            <button
              type="button"
              onClick={onGoToCompare}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFD300] px-3.5 py-1.5 text-xs font-bold text-[#212844] shadow-xs transition hover:bg-[#E0A800]"
            >
              <Scale className="h-3.5 w-3.5" />
              <span>{tr("Comparar ahora", "Compare now")}</span>
            </button>
          </div>
        </div>
      )}

      {/* Drawer lateral de detalle Spotlight CADIT + snapshots históricos */}
      {activeDetail && (() => {
        const attrs = activeDetail.discipline_attributes || {};
        const formatCurrency = (amount: number | null, currency: string | null) =>
          amount !== null && currency
            ? `${formatNumber(amount)} ${currency}`
            : null;
        const notRep = tr("No reportado", "Not reported");

        const spotlightMetrics: {
          label: string;
          value: string;
          sub?: string;
          icon: typeof Clock;
        }[] = [
          {
            label: tr("Matrícula", "Tuition"),
            value:
              formatCurrency(activeDetail.tuition_amount, activeDetail.tuition_currency) ??
              (attrs.credit_unit_value_cop
                ? `$${formatNumber(String(attrs.credit_unit_value_cop))} COP / ${tr("crédito", "credit")}`
                : notRep),
            sub:
              attrs.subsidized_tuition_cop
                ? `${tr("Con subsidio sede:", "Campus subsidy:")} $${formatNumber(String(attrs.subsidized_tuition_cop))} COP`
                : labelTuitionPeriod(activeDetail.tuition_period) ?? undefined,
            icon: DollarSign,
          },
          {
            label: tr("Duración", "Duration"),
            value: activeDetail.duration_months
              ? `${activeDetail.duration_months} ${tr("meses", "months")}`
              : notRep,
            sub: (attrs.format_type as string) || (attrs.format_note as string) || undefined,
            icon: Clock,
          },
          {
            label: tr("Créditos", "Credits"),
            value: activeDetail.credits
              ? `${activeDetail.credits} ${tr("créditos", "credits")}`
              : notRep,
            sub: `${activeDetail.degree_type} · ${activeDetail.discipline_code.toUpperCase()}`,
            icon: BookOpen,
          },
          {
            label: tr("Modalidad e Idioma", "Modality & Language"),
            value: activeDetail.modality ? labelModality(activeDetail.modality) : notRep,
            sub: activeDetail.language
              ? `${tr("Idioma:", "Language:")} ${activeDetail.language.toUpperCase()}`
              : undefined,
            icon: GraduationCap,
          },
        ];

        if (attrs.class_size !== undefined) {
          spotlightMetrics.push({
            label: tr("Tamaño de cohorte", "Class Size"),
            value: `${attrs.class_size} ${tr("estudiantes", "students")}`,
            icon: Users,
          });
        }
        if (attrs.intake) {
          spotlightMetrics.push({
            label: tr("Inicio / Intake", "Intake"),
            value: String(attrs.intake),
            icon: Calendar,
          });
        }
        if (attrs.average_gmat !== undefined) {
          spotlightMetrics.push({
            label: tr("GMAT Promedio", "Average GMAT"),
            value: String(attrs.average_gmat),
            icon: Award,
          });
        }
        if (attrs.avg_work_experience_years !== undefined || attrs.min_experience_years !== undefined) {
          spotlightMetrics.push({
            label: tr("Experiencia Laboral", "Work Experience"),
            value:
              attrs.avg_work_experience_years !== undefined
                ? `${attrs.avg_work_experience_years} ${tr("años prom.", "yrs avg.")}`
                : `${tr("Mín.", "Min.")} ${attrs.min_experience_years}`,
            icon: Briefcase,
          });
        }
        if (attrs.avg_salary_amount !== undefined) {
          spotlightMetrics.push({
            label: tr("Salario Prom. Egresados", "Avg. Post-MBA Salary"),
            value: `${formatNumber(String(attrs.avg_salary_amount))} ${attrs.avg_salary_currency || ""}`.trim(),
            icon: TrendingUp,
          });
        }
        if (attrs.international_students_pct !== undefined || attrs.women_pct !== undefined) {
          spotlightMetrics.push({
            label: tr("Perfil de Cohorte", "Cohort Diversity"),
            value: [
              attrs.international_students_pct !== undefined
                ? `${attrs.international_students_pct}% ${tr("Internacionales", "International")}`
                : null,
              attrs.women_pct !== undefined
                ? `${attrs.women_pct}% ${tr("Mujeres", "Women")}`
                : null,
            ]
              .filter(Boolean)
              .join(" · "),
            icon: Globe2,
          });
        }

        const knownKeys = new Set([
          "format_type",
          "format_note",
          "subsidized_tuition_cop",
          "credit_unit_value_cop",
          "class_size",
          "intake",
          "average_gmat",
          "avg_work_experience_years",
          "min_experience_years",
          "avg_salary_amount",
          "avg_salary_currency",
          "international_students_pct",
          "women_pct",
          "snies_program_code",
          "snies_resolution",
          "validity_years",
          "program_status",
          "other_formats",
          "tuition_year",
          "university_emphasis",
          "student_orientation",
          "program_focus",
          "country_focus",
          "campus_image_url",
          "logo_url",
        ]);
        const extraEntries = Object.entries(attrs).filter(([k]) => !knownKeys.has(k));

        return (
          <div className="fixed inset-0 z-50 flex justify-end bg-[#212844]/45 backdrop-blur-xs">
            <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
              <div className="flex items-start justify-between border-b border-[#D9DEE8] bg-gradient-to-r from-[#212844] via-[#00397A] to-[#004A93] px-6 py-5 text-white">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#FFD300]">
                      {activeDetail.institution.canonical_name} ({activeDetail.institution.country_code})
                    </span>
                    {activeDetail.is_active && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-300/40">
                        <CheckCircle2 className="h-3 w-3" />
                        {labelProgramStatus(attrs.program_status as string | undefined)}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold leading-snug">{activeDetail.program_name}</h2>
                  {activeDetail.institution.city && (
                    <p className="text-xs text-[#CBDAF0]">
                      {activeDetail.institution.city} · {labelRole(activeDetail.institution.benchmark_role)}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDetail(null)}
                  className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-6 overflow-y-auto p-6 text-sm">
                {/* Foto de campus si está disponible */}
                {Boolean(attrs.campus_image_url) && (
                  <div className="overflow-hidden rounded-2xl border border-[#D9DEE8] bg-[#F7F9FC]">
                    <img
                      src={String(attrs.campus_image_url)}
                      alt={activeDetail.institution.canonical_name}
                      className="h-44 w-full object-cover"
                      onError={(e) => {
                        (e.currentTarget.parentElement as HTMLElement).style.display = "none";
                      }}
                    />
                  </div>
                )}

                {/* Tarjeta de Fuente Oficial y SNIES */}
                <div className="rounded-2xl border border-[#D9DEE8] bg-[#F7F9FC] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-[#00397A]">
                          <ShieldCheck className="h-4 w-4 text-[#004A93]" />
                          {tr("Fuente Oficial y Vigencia", "Official Source & Validity")}
                        </span>
                        <span className="rounded-md bg-white px-2 py-0.5 font-mono-cadit text-[11px] font-semibold text-[#212844] ring-1 ring-[#D9DEE8]">
                          {activeDetail.source_code}
                        </span>
                      </div>
                      <p className="text-xs text-[#4F5670]">
                        {tr("Última consulta:", "Last consulted:")}{" "}
                        <span className="font-medium text-[#212844]">
                          {formatDate(activeDetail.last_consulted_at)}
                        </span>
                        {Boolean(attrs.snies_program_code) && (
                          <>
                            {" "}
                            · SNIES:{" "}
                            <span className="font-mono-cadit font-semibold text-[#212844]">
                              {String(attrs.snies_program_code)}
                            </span>
                          </>
                        )}
                        {Boolean(attrs.snies_resolution) && (
                          <> · Res. {String(attrs.snies_resolution)}</>
                        )}
                        {Boolean(attrs.validity_years) && (
                          <> ({String(attrs.validity_years)} {tr("años", "yrs")})</>
                        )}
                      </p>
                    </div>

                    <a
                      href={activeDetail.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#004A93] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#00397A]"
                    >
                      {tr("Abrir página oficial", "Open official page")}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  <div className="mt-3 rounded-lg border border-[#D9DEE8]/80 bg-white px-3 py-2 font-mono-cadit text-[11px] break-all text-[#4F5670]">
                    {activeDetail.source_url}
                  </div>
                </div>

                {/* Spotlight de Variables de Benchmarking */}
                <div>
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-[#4F5670]">
                    {tr("Variables Clave de Benchmarking", "Key Benchmarking Variables")}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {spotlightMetrics.map((metric) => {
                      const MIcon = metric.icon;
                      const isMissing = metric.value === notRep;
                      return (
                        <div
                          key={metric.label}
                          className="flex items-start gap-3 rounded-xl border border-[#D9DEE8] bg-white p-3.5 shadow-2xs"
                        >
                          <div className="rounded-lg bg-[#004A93]/10 p-2 text-[#004A93]">
                            <MIcon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#4F5670]">
                              {metric.label}
                            </span>
                            <p
                              className={`mt-0.5 text-sm font-bold ${
                                isMissing ? "italic text-slate-400" : "text-[#212844]"
                              }`}
                            >
                              {metric.value}
                            </p>
                            {metric.sub && (
                              <p className="mt-0.5 text-[11px] text-[#4F5670]">{metric.sub}</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Ejes Estratégicos Transversales */}
                {(Boolean(attrs.university_emphasis) ||
                  Boolean(attrs.student_orientation) ||
                  Boolean(attrs.program_focus) ||
                  Boolean(attrs.country_focus)) && (
                  <div className="rounded-2xl border border-[#CBDAF0] bg-[#F4F8FE] p-4">
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-[#00397A]">
                      {tr("Ejes Estratégicos de Benchmarking", "Strategic Benchmarking Axes")}
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {Boolean(attrs.university_emphasis) && (
                        <div className="rounded-xl bg-white p-3 ring-1 ring-[#D9DEE8]">
                          <div className="text-[10px] font-bold uppercase tracking-wide text-[#4F5670]">
                            {tr("Énfasis de la universidad", "University Emphasis")}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#212844]">
                            {translateAxis(String(attrs.university_emphasis))}
                          </p>
                        </div>
                      )}
                      {Boolean(attrs.student_orientation) && (
                        <div className="rounded-xl bg-white p-3 ring-1 ring-[#D9DEE8]">
                          <div className="text-[10px] font-bold uppercase tracking-wide text-[#4F5670]">
                            {tr("Orientación al estudiante", "Student Orientation")}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#212844]">
                            {translateAxis(String(attrs.student_orientation))}
                          </p>
                        </div>
                      )}
                      {Boolean(attrs.program_focus) && (
                        <div className="rounded-xl bg-white p-3 ring-1 ring-[#D9DEE8]">
                          <div className="text-[10px] font-bold uppercase tracking-wide text-[#4F5670]">
                            {tr("Enfoque de la carrera", "Program Focus")}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#212844]">
                            {translateAxis(String(attrs.program_focus))}
                          </p>
                        </div>
                      )}
                      {Boolean(attrs.country_focus) && (
                        <div className="rounded-xl bg-white p-3 ring-1 ring-[#D9DEE8]">
                          <div className="text-[10px] font-bold uppercase tracking-wide text-[#4F5670]">
                            {tr("Enfoque del país del posgrado", "Country Ecosystem Focus")}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#212844]">
                            {translateAxis(
                              String(attrs.country_focus),
                              activeDetail.institution.country_code
                            )}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Acreditaciones y Especializaciones */}
                {(activeDetail.accreditations.length > 0 ||
                  activeDetail.specializations.length > 0 ||
                  Array.isArray(attrs.other_formats)) && (
                  <div className="space-y-4 rounded-2xl border border-[#D9DEE8] bg-[#F7F9FC] p-4">
                    {activeDetail.accreditations.length > 0 && (
                      <div>
                        <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#4F5670]">
                          {tr("Acreditaciones", "Accreditations")}
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {activeDetail.accreditations.map((acc) => (
                            <span
                              key={acc}
                              className="inline-flex items-center gap-1 rounded-full bg-[#FFD300]/30 px-3 py-1 text-xs font-bold text-[#212844]"
                            >
                              <Award className="h-3.5 w-3.5 text-[#E0A800]" />
                              {acc}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {activeDetail.specializations.length > 0 && (
                      <div>
                        <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#4F5670]">
                          {tr("Especializaciones / Enfoques", "Specializations / Tracks")}
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {activeDetail.specializations.map((spec) => (
                            <span
                              key={spec}
                              className="rounded-lg border border-[#CBDAF0] bg-white px-2.5 py-1 text-xs font-medium text-[#004A93]"
                            >
                              {spec}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {Array.isArray(attrs.other_formats) && attrs.other_formats.length > 0 && (
                      <div>
                        <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#4F5670]">
                          {tr("Otros formatos MBA de la escuela", "Other MBA formats at this school")}
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {(attrs.other_formats as string[]).map((fmt) => (
                            <span
                              key={fmt}
                              className="rounded-lg bg-[#004A93] px-2.5 py-1 text-xs font-semibold text-white"
                            >
                              {fmt}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {extraEntries.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#4F5670]">
                      {tr("Atributos adicionales", "Additional Attributes")}
                    </h3>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {extraEntries.map(([key, val]) => (
                        <div
                          key={key}
                          className="rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-[#4F5670]">{key}: </span>
                          <span className="font-medium text-[#212844]">
                            {typeof val === "object" ? JSON.stringify(val) : String(val)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4F5670]">
                    <History className="h-4 w-4 text-[#004A93]" />
                    {tr("Historial de Snapshots", "Snapshot History")} ({snapshots.length})
                  </h3>
                  {loadingSnapshots ? (
                    <p className="text-xs text-slate-400">
                      {tr("Cargando historial...", "Loading history...")}
                    </p>
                  ) : snapshots.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      {tr("Sin snapshots registrados.", "No snapshots recorded.")}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {snapshots.map((snap) => (
                        <div
                          key={snap.id}
                          className="rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] p-3 text-xs"
                        >
                          <div className="flex items-center justify-between font-semibold text-[#212844]">
                            <span>{snap.source_code}</span>
                            <span>{formatDate(snap.consulted_at, true)}</span>
                          </div>
                          <div className="mt-1 font-mono-cadit text-[11px] text-[#4F5670]">
                            Hash: {snap.content_hash.slice(0, 16)}...
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
