import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  PlusCircle,
  RefreshCw,
} from "lucide-react";
import { api } from "../services/api";
import type {
  BenchmarkRole,
  CsvImportResult,
  IngestionRunItem,
  Modality,
  SourceItem,
} from "../types/academic";

export function SourcesPage() {
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [runs, setRuns] = useState<IngestionRunItem[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [rorLoading, setRorLoading] = useState(false);
  const [rorResult, setRorResult] = useState<string | null>(null);

  const [crawlLoading, setCrawlLoading] = useState(false);
  const [crawlResult, setCrawlResult] = useState<string | null>(null);

  const [deqarLoading, setDeqarLoading] = useState(false);
  const [deqarResult, setDeqarResult] = useState<string | null>(null);

  const [csvLoading, setCsvLoading] = useState(false);
  const [csvResult, setCsvResult] = useState<CsvImportResult | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);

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

  const loadRuns = () => {
    api
      .listIngestionRuns()
      .then(setRuns)
      .catch(() => setRuns([]));
  };

  useEffect(() => {
    api
      .listSources()
      .then(setSources)
      .catch(() => setSources([]));
    loadRuns();
  }, []);

  const handleRorEnrich = async () => {
    setRorLoading(true);
    setRorResult(null);
    try {
      const run = await api.triggerRorEnrichment();
      setRorResult(
        `ROR completado: ${run.records_updated} actualizadas, ${run.records_skipped_duplicate} sin coincidencia/omitidas.`
      );
      loadRuns();
    } catch (err) {
      setRorResult(`Error ROR: ${(err as Error).message}`);
    } finally {
      setRorLoading(false);
    }
  };

  const handleAllowlistCrawl = async () => {
    setCrawlLoading(true);
    setCrawlResult(null);
    try {
      const run = await api.triggerPilotAllowlistCrawl();
      setCrawlResult(
        `Allowlist EU/US: ${run.records_read} leídas · ${run.records_created} creadas · ${run.records_updated} actualizadas · ${run.records_skipped_duplicate} omitidas.`
      );
      loadRuns();
    } catch (err) {
      setCrawlResult(`Error Crawler: ${(err as Error).message}`);
    } finally {
      setCrawlLoading(false);
    }
  };

  const handleDeqarSync = async () => {
    setDeqarLoading(true);
    setDeqarResult(null);
    try {
      const run = await api.triggerDeqarSync("MBA", 20);
      setDeqarResult(
        `DEQAR Europa: ${run.records_read} leídas · ${run.records_created} creadas · ${run.records_updated} actualizadas · ${run.records_skipped_duplicate} omitidas.`
      );
      loadRuns();
    } catch (err) {
      setDeqarResult(`DEQAR pendiente de token / error: ${(err as Error).message}`);
    } finally {
      setDeqarLoading(false);
    }
  };

  const handleCsvUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvLoading(true);
    setCsvResult(null);
    setCsvError(null);
    try {
      const text = await file.text();
      const res = await api.importCsv(text, "manual_curated");
      setCsvResult(res);
      loadRuns();
    } catch (err) {
      setCsvError((err as Error).message);
    } finally {
      setCsvLoading(false);
      e.target.value = "";
    }
  };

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
    <div className="space-y-6">
      {/* Encabezado CADIT */}
      <div className="flex items-center gap-4 rounded-2xl border border-[#D9DEE8] bg-white px-5 py-4 shadow-xs">
        <img
          src="/assets/cadit-faceta-portatil.svg"
          alt="Fuentes y Conectores CADIT"
          className="h-12 w-12 shrink-0"
        />
        <div>
          <h2 className="text-sm font-bold text-[#212844]">
            Conectores Oficiales, Gobernanza (ToS) e Ingesta Auditada
          </h2>
          <p className="text-xs text-[#4F5670]">
            Cada fuente valida términos de uso y deja registro completo de su corrida en{" "}
            <span className="font-mono-cadit font-semibold text-[#004A93]">ingestion_runs</span>.
          </p>
        </div>
      </div>

      {/* Barra de Ingesta Automatizada y CSV */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#D9DEE8] bg-white p-6 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[#212844]">
                <RefreshCw className="h-5 w-5 text-[#004A93]" />
                Conectores Oficiales (ROR, DEQAR y EU/US)
              </h2>
              <p className="mt-1 text-xs text-[#4F5670]">
                Enriquece instituciones con ROR (CC0), rastrea la allowlist oficial EU/US o
                sincroniza acreditaciones europeas vía DEQAR API v2 (requiere token institucional).
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={rorLoading}
              onClick={handleRorEnrich}
              className="inline-flex items-center gap-2 rounded-xl bg-[#004A93] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#00397A] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${rorLoading ? "animate-spin" : ""}`} />
              {rorLoading ? "Consultando ROR..." : "Enriquecer Universidades (ROR)"}
            </button>
            <button
              type="button"
              disabled={crawlLoading}
              onClick={handleAllowlistCrawl}
              className="inline-flex items-center gap-2 rounded-xl border border-[#004A93] bg-white px-3.5 py-2 text-xs font-bold text-[#004A93] transition hover:bg-[#F7F9FC] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${crawlLoading ? "animate-spin" : ""}`} />
              {crawlLoading ? "Rastreando EU/US..." : "Rastrear Allowlist EU & US"}
            </button>
            <button
              type="button"
              disabled={deqarLoading}
              onClick={handleDeqarSync}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] px-3.5 py-2 text-xs font-bold text-[#212844] transition hover:border-[#004A93] hover:text-[#004A93] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${deqarLoading ? "animate-spin" : ""}`} />
              {deqarLoading ? "Sincronizando DEQAR..." : "Sincronizar DEQAR (Europa)"}
            </button>
          </div>
          {rorResult && (
            <p className="mt-3 rounded-xl bg-[#F7F9FC] px-3 py-2 text-xs font-medium text-[#00397A]">
              {rorResult}
            </p>
          )}
          {crawlResult && (
            <p className="mt-2 rounded-xl bg-[#F7F9FC] px-3 py-2 text-xs font-medium text-[#00397A]">
              {crawlResult}
            </p>
          )}
          {deqarResult && (
            <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
              {deqarResult}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[#212844]">
                <FileSpreadsheet className="h-5 w-5 text-[#004A93]" />
                Importador Masivo CSV
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Carga lotes validados con trazabilidad obligatoria. Las celdas vacías se conservan
                como `null` sin inventar datos.
              </p>
            </div>
            <a
              href={api.csvTemplateUrl}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#004A93] hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5" />
              Plantilla CSV
            </a>
          </div>

          <div className="mt-4">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#FFD300] px-4 py-2 text-xs font-bold text-[#212844] shadow-xs hover:bg-[#E0A800]">
              <FileSpreadsheet className="h-4 w-4" />
              {csvLoading ? "Importando CSV..." : "Seleccionar y cargar CSV"}
              <input
                type="file"
                accept=".csv,text/csv"
                disabled={csvLoading}
                onChange={handleCsvUpload}
                className="hidden"
              />
            </label>
          </div>

          {csvError && (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
              {csvError}
            </p>
          )}
          {csvResult && (
            <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900">
              <span className="font-bold">Resultado ({csvResult.status}):</span>{" "}
              {csvResult.records_read} leídas · {csvResult.records_created} creadas ·{" "}
              {csvResult.records_updated} actualizadas · {csvResult.records_skipped_duplicate} sin
              cambios.
              {csvResult.errors.length > 0 && (
                <ul className="mt-1 list-disc pl-4 text-amber-800">
                  {csvResult.errors.slice(0, 3).map((err) => (
                    <li key={err.row_number}>
                      Fila {err.row_number}: {err.error}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Fuentes + Registro Manual */}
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
              Registro Curado Individual (con Trazabilidad)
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

      {/* Monitor de Ingestion Runs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#212844]">
            <Activity className="h-5 w-5 text-[#004A93]" />
            Historial de Ejecuciones (`ingestion_runs`)
          </h2>
          <button
            type="button"
            onClick={loadRuns}
            className="text-xs font-semibold text-[#004A93] hover:underline"
          >
            Actualizar
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-bold uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Fuente</th>
                <th className="px-3 py-2.5">Estado</th>
                <th className="px-3 py-2.5">Leídas</th>
                <th className="px-3 py-2.5">Creadas</th>
                <th className="px-3 py-2.5">Actualizadas</th>
                <th className="px-3 py-2.5">Omitidas</th>
                <th className="px-3 py-2.5">Fecha</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {runs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-slate-400">
                    Aún no hay ejecuciones registradas.
                  </td>
                </tr>
              ) : (
                runs.map((run) => (
                  <tr key={run.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#212844]">
                      {run.source_code}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          run.status === "completed"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {run.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">{run.records_read}</td>
                    <td className="px-3 py-2.5 font-semibold text-emerald-700">
                      {run.records_created}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-[#004A93]">
                      {run.records_updated}
                    </td>
                    <td className="px-3 py-2.5 text-slate-500">{run.records_skipped_duplicate}</td>
                    <td className="px-3 py-2.5 text-slate-500">
                      {new Date(run.started_at).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
