import { useEffect, useState } from "react";
import {
  Award,
  Clock,
  ExternalLink,
  History,
  LayoutGrid,
  List,
  Scale,
  Search,
  X,
} from "lucide-react";
import { api } from "../services/api";
import type { ProgramOffering, ProgramSnapshot } from "../types/academic";

interface ExplorerPageProps {
  selectedIds: string[];
  onToggleCompare: (id: string) => void;
  onGoToCompare: () => void;
}

const ROLE_BADGES: Record<string, { label: string; style: string }> = {
  own: {
    label: "UNIMINUTO",
    style: "bg-[#FFD300] text-[#212844] font-bold",
  },
  national_competitor: {
    label: "Competidor Nacional",
    style: "bg-[#004A93]/10 text-[#004A93] font-semibold",
  },
  international_reference: {
    label: "Referente Internacional",
    style: "bg-[#212844]/10 text-[#212844] font-semibold",
  },
};

const MODALITY_LABELS: Record<string, string> = {
  online: "Virtual",
  onsite: "Presencial",
  hybrid: "Híbrida",
  executive: "Executive",
};

const QUALITY_STYLES: Record<string, string> = {
  verified: "bg-emerald-100 text-emerald-800",
  needs_review: "bg-amber-100 text-amber-800",
  incomplete: "bg-slate-200 text-slate-700",
};

export function ExplorerPage({
  selectedIds,
  onToggleCompare,
  onGoToCompare,
}: ExplorerPageProps) {
  const [offerings, setOfferings] = useState<ProgramOffering[]>([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [modality, setModality] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeDetail, setActiveDetail] = useState<ProgramOffering | null>(null);
  const [snapshots, setSnapshots] = useState<ProgramSnapshot[]>([]);
  const [loadingSnapshots, setLoadingSnapshots] = useState(false);

  const loadOfferings = () => {
    setLoading(true);
    setError(null);
    api
      .listOfferings({
        search: search || undefined,
        benchmark_role: role || undefined,
        modality: modality || undefined,
      })
      .then(setOfferings)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOfferings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, modality]);

  const openDetail = (item: ProgramOffering) => {
    setActiveDetail(item);
    setLoadingSnapshots(true);
    api
      .getOfferingSnapshots(item.id)
      .then(setSnapshots)
      .catch(() => setSnapshots([]))
      .finally(() => setLoadingSnapshots(false));
  };

  return (
    <div className="space-y-5">
      {/* Barra de filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadOfferings()}
              placeholder="Buscar por universidad o programa MBA..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm focus:border-[#004A93] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#004A93] focus:outline-none"
          >
            <option value="">Todos los roles</option>
            <option value="own">UNIMINUTO</option>
            <option value="national_competitor">Competidor Nacional</option>
            <option value="international_reference">Referente Internacional</option>
          </select>

          <select
            value={modality}
            onChange={(e) => setModality(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#004A93] focus:outline-none"
          >
            <option value="">Todas las modalidades</option>
            <option value="online">Virtual</option>
            <option value="onsite">Presencial</option>
            <option value="hybrid">Híbrida</option>
            <option value="executive">Executive</option>
          </select>

          <button
            type="button"
            onClick={loadOfferings}
            className="rounded-xl bg-[#004A93] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#00397A]"
          >
            Buscar
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`rounded-lg p-1.5 ${
                viewMode === "cards" ? "bg-white text-[#004A93] shadow-xs" : "text-slate-500"
              }`}
              title="Vista Tarjetas"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`rounded-lg p-1.5 ${
                viewMode === "table" ? "bg-white text-[#004A93] shadow-xs" : "text-slate-500"
              }`}
              title="Vista Tabla"
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={onGoToCompare}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FFD300] px-4 py-2 text-sm font-bold text-[#212844] shadow-xs hover:bg-[#E0A800]"
            >
              <Scale className="h-4 w-4" />
              Comparar ({selectedIds.length})
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Error cargando ofertas: {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-2xl bg-white p-5 shadow-xs" />
          ))}
        </div>
      ) : offerings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No hay ofertas registradas con estos filtros.
        </div>
      ) : viewMode === "cards" ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {offerings.map((item) => {
            const roleBadge = ROLE_BADGES[item.institution.benchmark_role] ?? {
              label: item.institution.benchmark_role,
              style: "bg-slate-100 text-slate-700",
            };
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
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] ${roleBadge.style}`}>
                      {roleBadge.label}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-[#00397A]">
                      {item.institution.country_code}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-bold leading-snug text-[#212844]">
                    {item.program_name}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">
                    {item.institution.canonical_name}
                    {item.institution.city ? ` · ${item.institution.city}` : ""}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                    <div>
                      <span className="text-slate-400">Modalidad</span>
                      <p className="font-semibold text-[#212844]">
                        {item.modality ? (MODALITY_LABELS[item.modality] ?? item.modality) : "N/R"}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Duración</span>
                      <p className="flex items-center gap-1 font-semibold text-[#212844]">
                        <Clock className="h-3 w-3 text-[#004A93]" />
                        {item.duration_months ? `${item.duration_months} meses` : "No reportado"}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Matrícula</span>
                      <p className="font-semibold text-[#212844]">
                        {item.tuition_amount !== null && item.tuition_currency
                          ? `${Number(item.tuition_amount).toLocaleString()} ${item.tuition_currency}`
                          : "No reportado"}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Calidad</span>
                      <p>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            QUALITY_STYLES[item.quality_status] ?? "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {item.quality_status}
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
                    Comparar
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openDetail(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#212844] hover:bg-slate-50"
                    >
                      <History className="h-3.5 w-3.5 text-[#004A93]" />
                      Ficha e historial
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
                <th className="px-4 py-3">Comparar</th>
                <th className="px-4 py-3">Institución / Rol</th>
                <th className="px-4 py-3">Programa</th>
                <th className="px-4 py-3">Modalidad / Duración</th>
                <th className="px-4 py-3">Matrícula</th>
                <th className="px-4 py-3">Trazabilidad</th>
                <th className="px-4 py-3">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {offerings.map((item) => (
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
                      {ROLE_BADGES[item.institution.benchmark_role]?.label}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-[#212844]">{item.program_name}</td>
                  <td className="px-4 py-3 text-slate-700">
                    {item.modality ? (MODALITY_LABELS[item.modality] ?? item.modality) : "N/R"} ·{" "}
                    {item.duration_months ? `${item.duration_months} m` : "N/R"}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {item.tuition_amount !== null && item.tuition_currency
                      ? `${Number(item.tuition_amount).toLocaleString()} ${item.tuition_currency}`
                      : "No reportado"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{item.source_code}</div>
                    <div>{new Date(item.last_consulted_at).toLocaleDateString()}</div>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => openDetail(item)}
                      className="text-xs font-semibold text-[#004A93] hover:underline"
                    >
                      Ver ficha
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Drawer lateral de detalle + snapshots históricos */}
      {activeDetail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#212844]/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 bg-[#004A93] px-6 py-5 text-white">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#FFD300]">
                  {activeDetail.institution.canonical_name} ({activeDetail.institution.country_code})
                </span>
                <h2 className="mt-1 text-lg font-bold">{activeDetail.program_name}</h2>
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
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4">
                <div>
                  <span className="text-xs text-slate-500">Título / Disciplina</span>
                  <p className="font-semibold text-[#212844]">
                    {activeDetail.degree_type} ({activeDetail.discipline_code})
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Idioma</span>
                  <p className="font-semibold text-[#212844]">
                    {activeDetail.language ?? "No reportado"}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Créditos</span>
                  <p className="font-semibold text-[#212844]">
                    {activeDetail.credits ?? "No reportado"}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Fuente Oficial</span>
                  <a
                    href={activeDetail.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#004A93] hover:underline"
                  >
                    {activeDetail.source_code} <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              {activeDetail.specializations.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                    Especializaciones / Enfoques
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {activeDetail.specializations.map((spec) => (
                      <span
                        key={spec}
                        className="rounded-lg bg-[#004A93]/10 px-2.5 py-1 text-xs font-medium text-[#004A93]"
                      >
                        {spec}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {Object.keys(activeDetail.discipline_attributes).length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                    Atributos Específicos (MBA / EMBA)
                  </h3>
                  <pre className="overflow-x-auto rounded-xl bg-slate-900 p-3 text-xs text-slate-100">
                    {JSON.stringify(activeDetail.discipline_attributes, null, 2)}
                  </pre>
                </div>
              )}

              <div>
                <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <History className="h-4 w-4 text-[#004A93]" />
                  Historial de Snapshots ({snapshots.length})
                </h3>
                {loadingSnapshots ? (
                  <p className="text-xs text-slate-400">Cargando historial...</p>
                ) : snapshots.length === 0 ? (
                  <p className="text-xs text-slate-400">Sin snapshots registrados.</p>
                ) : (
                  <div className="space-y-3">
                    {snapshots.map((snap) => (
                      <div
                        key={snap.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between font-semibold text-[#212844]">
                          <span>{snap.source_code}</span>
                          <span>{new Date(snap.consulted_at).toLocaleString()}</span>
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-slate-500">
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
      )}
    </div>
  );
}
