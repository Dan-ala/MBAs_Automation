import { FormEvent, useEffect, useState } from "react";
import { CheckCircle2, Database, ExternalLink, PlusCircle } from "lucide-react";
import { api } from "../services/api";
import type { BenchmarkRole, Modality, SourceItem } from "../types/academic";

export function SourcesPage() {
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [institutionName, setInstitutionName] = useState("");
  const [countryCode, setCountryCode] = useState("CO");
  const [benchmarkRole, setBenchmarkRole] = useState<BenchmarkRole>("own");
  const [programName, setProgramName] = useState("");
  const [disciplineCode, setDisciplineCode] = useState("mba");
  const [modality, setModality] = useState<Modality | "">("online");
  const [durationMonths, setDurationMonths] = useState("");
  const [tuitionAmount, setTuitionAmount] = useState("");
  const [tuitionCurrency, setTuitionCurrency] = useState("COP");
  const [sourceCode, setSourceCode] = useState("manual_curated");
  const [sourceUrl, setSourceUrl] = useState("");

  useEffect(() => {
    api
      .listSources()
      .then(setSources)
      .catch(() => setSources([]));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    try {
      const res = await api.ingestOffering({
        institution: {
          canonical_name: institutionName,
          country_code: countryCode,
          benchmark_role: benchmarkRole,
        },
        discipline_code: disciplineCode,
        program_name: programName,
        degree_type: disciplineCode === "emba" ? "EMBA" : "MBA",
        modality: modality || null,
        language: countryCode.toUpperCase() === "CO" ? "es" : null,
        duration_months: durationMonths ? Number(durationMonths) : null,
        tuition_amount: tuitionAmount ? Number(tuitionAmount) : null,
        tuition_currency: tuitionAmount ? tuitionCurrency : null,
        tuition_period: tuitionAmount ? "total_program" : null,
        accreditations: [],
        specializations: [],
        discipline_attributes: {},
        source_code: sourceCode,
        source_url: sourceUrl,
        consulted_at: new Date().toISOString(),
      });
      setStatusMsg(`Registro guardado (${res.action} · calidad: ${res.quality_status}).`);
      setProgramName("");
      setSourceUrl("");
    } catch (err) {
      setStatusMsg(`Error: ${(err as Error).message}`);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center gap-2">
          <Database className="h-5 w-5 text-[#004A93]" />
          <h2 className="text-base font-bold text-[#212844]">
            Fuentes Registradas y Gobernanza (ToS)
          </h2>
        </div>
        <div className="space-y-3">
          {sources.map((src) => (
            <div
              key={src.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm transition hover:bg-slate-50"
            >
              <div className="flex items-start justify-between gap-2">
                <a
                  href={src.base_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-bold text-[#004A93] hover:underline"
                >
                  {src.name}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    src.is_enabled_for_automation
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {src.is_enabled_for_automation ? "Automatizable" : "Solo curación/referencia"}
                </span>
              </div>
              <div className="mt-1.5 text-xs text-slate-500">
                Código: <span className="font-mono font-semibold">{src.code}</span> · ToS
                revisados: {src.tos_reviewed ? "Sí" : "Pendiente"}
              </div>
              {src.notes && <p className="mt-1.5 text-xs text-slate-600">{src.notes}</p>}
            </div>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <PlusCircle className="h-5 w-5 text-[#004A93]" />
          <h2 className="text-base font-bold text-[#212844]">
            Registro Curado de Oferta (con Trazabilidad)
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            value={institutionName}
            onChange={(e) => setInstitutionName(e.target.value)}
            placeholder="Institución (ej. UNIMINUTO)"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#004A93] focus:bg-white focus:outline-none"
          />
          <div className="flex gap-2">
            <input
              required
              maxLength={2}
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value.toUpperCase())}
              placeholder="CO"
              className="w-20 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center text-sm font-semibold focus:border-[#004A93] focus:bg-white focus:outline-none"
            />
            <select
              value={benchmarkRole}
              onChange={(e) => setBenchmarkRole(e.target.value as BenchmarkRole)}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#004A93] focus:outline-none"
            >
              <option value="own">UNIMINUTO</option>
              <option value="national_competitor">Competidor Nacional</option>
              <option value="international_reference">Referente Internacional</option>
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            value={programName}
            onChange={(e) => setProgramName(e.target.value)}
            placeholder="Nombre del programa"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#004A93] focus:bg-white focus:outline-none"
          />
          <select
            value={disciplineCode}
            onChange={(e) => setDisciplineCode(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#004A93] focus:outline-none"
          >
            <option value="mba">MBA</option>
            <option value="emba">Executive MBA</option>
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <select
            value={modality}
            onChange={(e) => setModality(e.target.value as Modality | "")}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#004A93] focus:outline-none"
          >
            <option value="">Modalidad (N/R)</option>
            <option value="onsite">Presencial</option>
            <option value="online">Virtual</option>
            <option value="hybrid">Híbrida</option>
            <option value="executive">Executive</option>
          </select>
          <input
            type="number"
            value={durationMonths}
            onChange={(e) => setDurationMonths(e.target.value)}
            placeholder="Duración (meses)"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#004A93] focus:bg-white focus:outline-none"
          />
          <div className="flex gap-1">
            <input
              type="number"
              value={tuitionAmount}
              onChange={(e) => setTuitionAmount(e.target.value)}
              placeholder="Matrícula"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#004A93] focus:bg-white focus:outline-none"
            />
            <input
              maxLength={3}
              value={tuitionCurrency}
              onChange={(e) => setTuitionCurrency(e.target.value.toUpperCase())}
              className="w-16 rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-center text-sm font-semibold"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <select
            value={sourceCode}
            onChange={(e) => setSourceCode(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#004A93] focus:outline-none"
          >
            <option value="manual_curated">manual_curated</option>
            <option value="uniminuto_official">uniminuto_official</option>
            <option value="snies_co">snies_co</option>
          </select>
          <input
            required
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="URL exacta de la fuente"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#004A93] focus:bg-white focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-[#004A93] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#00397A]"
        >
          Guardar Oferta Validada
        </button>

        {statusMsg && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {statusMsg}
          </div>
        )}
      </form>
    </div>
  );
}
