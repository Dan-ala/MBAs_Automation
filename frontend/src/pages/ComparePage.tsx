import { useEffect, useState } from "react";
import { Compass, ExternalLink, Trash2 } from "lucide-react";
import { api } from "../services/api";
import type { ProgramOffering } from "../types/academic";

interface ComparePageProps {
  selectedIds: string[];
  onClearSelection: () => void;
  onGoToExplorer: () => void;
}

export function ComparePage({
  selectedIds,
  onClearSelection,
  onGoToExplorer,
}: ComparePageProps) {
  const [items, setItems] = useState<ProgramOffering[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selectedIds.length === 0) {
      setItems([]);
      return;
    }
    setLoading(true);
    api
      .compareOfferings(selectedIds)
      .then(setItems)
      .finally(() => setLoading(false));
  }, [selectedIds]);

  if (selectedIds.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
        <p className="text-sm font-medium text-slate-600">
          Aún no has seleccionado programas para comparar.
        </p>
        <button
          type="button"
          onClick={onGoToExplorer}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#004A93] px-4 py-2 text-sm font-semibold text-white hover:bg-[#00397A]"
        >
          <Compass className="h-4 w-4" />
          Ir al Explorador MBA
        </button>
      </div>
    );
  }

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-white p-6 shadow-xs" />;
  }

  const rows: { label: string; render: (o: ProgramOffering) => string }[] = [
    { label: "Institución", render: (o) => o.institution.canonical_name },
    { label: "País / Ciudad", render: (o) => `${o.institution.country_code}${o.institution.city ? ` · ${o.institution.city}` : ""}` },
    { label: "Rol Benchmarking", render: (o) => o.institution.benchmark_role },
    { label: "Título / Disciplina", render: (o) => `${o.degree_type} (${o.discipline_code})` },
    { label: "Modalidad", render: (o) => o.modality ?? "No reportado" },
    { label: "Idioma", render: (o) => o.language ?? "No reportado" },
    {
      label: "Duración",
      render: (o) => (o.duration_months ? `${o.duration_months} meses` : "No reportado"),
    },
    { label: "Créditos", render: (o) => (o.credits ? `${o.credits}` : "No reportado") },
    {
      label: "Matrícula",
      render: (o) =>
        o.tuition_amount !== null && o.tuition_currency
          ? `${Number(o.tuition_amount).toLocaleString()} ${o.tuition_currency} (${o.tuition_period ?? "N/R"})`
          : "No reportado",
    },
    {
      label: "Acreditaciones",
      render: (o) => (o.accreditations.length > 0 ? o.accreditations.join(", ") : "No reportado"),
    },
    {
      label: "Especializaciones",
      render: (o) => (o.specializations.length > 0 ? o.specializations.join(", ") : "No reportado"),
    },
    {
      label: "Calidad de Datos",
      render: (o) => o.quality_status,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#212844]">
            Matriz Comparativa ({items.length} programas seleccionados)
          </h2>
          <p className="text-xs text-slate-500">
            Los programas de UNIMINUTO se destacan como referencia ancla en dorado.
          </p>
        </div>
        <button
          type="button"
          onClick={onClearSelection}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Limpiar selección
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead>
            <tr>
              <th className="w-52 bg-[#212844] px-4 py-4 text-left text-xs font-bold uppercase tracking-wider text-white">
                Criterio
              </th>
              {items.map((item) => {
                const isOwn = item.institution.benchmark_role === "own";
                return (
                  <th
                    key={item.id}
                    className={`min-w-[220px] px-4 py-4 text-left ${
                      isOwn ? "bg-[#FFD300] text-[#212844]" : "bg-[#004A93] text-white"
                    }`}
                  >
                    <div className="text-[11px] font-bold uppercase opacity-85">
                      {item.institution.short_name || item.institution.canonical_name}
                    </div>
                    <div className="mt-0.5 text-sm font-bold">{item.program_name}</div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={row.label} className="hover:bg-slate-50">
                <td className="bg-slate-50/70 px-4 py-3 text-xs font-bold uppercase tracking-wide text-[#00397A]">
                  {row.label}
                </td>
                {items.map((item) => {
                  const val = row.render(item);
                  const isMissing = val === "No reportado";
                  return (
                    <td
                      key={item.id}
                      className={`px-4 py-3 ${
                        isMissing ? "italic text-slate-400" : "font-medium text-[#212844]"
                      }`}
                    >
                      {val}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr>
              <td className="bg-slate-50/70 px-4 py-3 text-xs font-bold uppercase tracking-wide text-[#00397A]">
                Fuente y Consulta
              </td>
              {items.map((item) => (
                <td key={item.id} className="px-4 py-3 text-xs">
                  <a
                    href={item.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#004A93] hover:underline"
                  >
                    {item.source_code} <ExternalLink className="h-3 w-3" />
                  </a>
                  <div className="text-slate-500">
                    {new Date(item.last_consulted_at).toLocaleDateString()}
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
