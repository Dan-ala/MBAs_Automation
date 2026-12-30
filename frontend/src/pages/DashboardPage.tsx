import { useEffect, useState } from "react";
import {
  ArrowRight,
  Award,
  Building2,
  Clock,
  Database,
  Globe2,
  GraduationCap,
  ShieldCheck,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CaditPixelMosaic } from "../components/CaditPixelMosaic";
import { api } from "../services/api";
import type { DashboardSummary, ProgramOffering } from "../types/academic";

const CADIT_COLORS = ["#004A93", "#3D7CC9", "#FFD300", "#00397A", "#212844"];

const MODALITY_LABELS: Record<string, string> = {
  online: "Virtual",
  onsite: "Presencial",
  hybrid: "Híbrida",
  executive: "Executive",
  unknown: "No reportado",
};

const QUALITY_LABELS: Record<string, string> = {
  verified: "Verificado",
  needs_review: "Por revisar",
  incomplete: "Incompleto",
};

interface DashboardPageProps {
  onNavigate: (tab: "explorer" | "compare" | "sources") => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [offerings, setOfferings] = useState<ProgramOffering[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.getDashboardSummary(), api.listOfferings()])
      .then(([sum, offs]) => {
        setSummary(sum);
        setOfferings(offs);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 shadow-xs">
        No se pudo conectar con el backend ({error}). Verifica que FastAPI esté activo en el puerto
        8000.
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl bg-white p-5 shadow-xs" />
        ))}
      </div>
    );
  }

  const ownOfferings = offerings.filter((o) => o.institution.benchmark_role === "own");
  const benchmarkOfferings = offerings.filter((o) => o.institution.benchmark_role !== "own");

  const avgDurationOwn =
    ownOfferings.filter((o) => o.duration_months).length > 0
      ? (
          ownOfferings.reduce((acc, o) => acc + Number(o.duration_months || 0), 0) /
          ownOfferings.filter((o) => o.duration_months).length
        ).toFixed(1)
      : null;

  const avgDurationBench =
    benchmarkOfferings.filter((o) => o.duration_months).length > 0
      ? (
          benchmarkOfferings.reduce((acc, o) => acc + Number(o.duration_months || 0), 0) /
          benchmarkOfferings.filter((o) => o.duration_months).length
        ).toFixed(1)
      : null;

  const accreditedBenchCount = benchmarkOfferings.filter(
    (o) => o.accreditations.length > 0
  ).length;

  const modalityData = summary.by_modality.map((m) => ({
    name: MODALITY_LABELS[m.label] ?? m.label,
    value: m.count,
  }));

  const qualityData = summary.by_quality_status.map((q) => ({
    name: QUALITY_LABELS[q.label] ?? q.label,
    count: q.count,
  }));

  const kpis = [
    {
      label: "Ofertas Analizadas",
      value: summary.total_offerings,
      sub: `${summary.by_degree_type.map((d) => `${d.label}: ${d.count}`).join(" · ") || "Sin datos"}`,
      icon: GraduationCap,
      gradient: "from-[#004A93] to-[#00397A] text-white",
      iconBg: "bg-white/15 text-[#FFD300]",
      subColor: "text-[#CBDAF0]",
    },
    {
      label: "Instituciones",
      value: summary.total_institutions,
      sub: `${summary.by_country.length} países cubiertos`,
      icon: Building2,
      gradient: "bg-white text-[#212844] border border-[#D9DEE8]",
      iconBg: "bg-[#004A93]/10 text-[#004A93]",
      subColor: "text-[#4F5670]",
    },
    {
      label: "Oferta UNIMINUTO",
      value: summary.own_offerings,
      sub: "Programas ancla del benchmark",
      icon: ShieldCheck,
      gradient: "bg-white text-[#212844] border border-[#D9DEE8] border-b-4 border-b-[#FFD300]",
      iconBg: "bg-[#FFD300]/25 text-[#212844]",
      subColor: "text-[#4F5670]",
    },
    {
      label: "Referentes Externos",
      value: summary.national_competitor_offerings + summary.international_reference_offerings,
      sub: `${summary.national_competitor_offerings} nacionales · ${summary.international_reference_offerings} internacionales`,
      icon: Globe2,
      gradient: "bg-white text-[#212844] border border-[#D9DEE8]",
      iconBg: "bg-[#3D7CC9]/15 text-[#004A93]",
      subColor: "text-[#4F5670]",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Banner Ejecutivo CADIT (Manual de Marca) */}
      <section className="relative overflow-hidden rounded-2xl border border-[#D9DEE8] bg-white px-6 py-6 shadow-xs">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D9DEE8] bg-[#F7F9FC] px-3 py-1 text-[11px] font-semibold text-[#004A93]">
              <span className="h-2 w-2 rounded-full bg-[#FFD300]" />
              Datos que deciden, procesos que transforman · CADIT
            </div>

            <h2 className="text-2xl font-bold leading-tight tracking-tight text-[#212844] sm:text-3xl">
              Inteligencia académica,{" "}
              <span className="text-[#004A93]">benchmarking con evidencia</span>
            </h2>

            <p className="text-sm leading-relaxed text-[#4F5670]">
              Comparación trazable de maestrías nacionales e internacionales frente a la oferta
              de <span className="font-semibold text-[#212844]">UNIMINUTO</span>, con fuentes
              oficiales verificadas (<span className="font-semibold text-[#004A93]">ROR</span>,{" "}
              <span className="font-semibold text-[#004A93]">DEQAR</span> y sitios oficiales) e
              histórico inmutable de cambios.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("explorer")}
                className="inline-flex items-center gap-2 rounded-xl bg-[#004A93] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#00397A]"
              >
                Explorar oferta MBA / EMBA
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("sources")}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] px-4 py-2 text-xs font-bold text-[#212844] transition hover:border-[#004A93] hover:text-[#004A93]"
              >
                <Database className="h-3.5 w-3.5 text-[#004A93]" />
                Ver conectores y trazabilidad
              </button>
            </div>
          </div>

          {/* Composición oficial: Búho CADIT sobre mosaico de cuadritos de datos */}
          <div className="hidden shrink-0 flex-col items-end self-end md:flex">
            <img
              src="/assets/cadit-faceta-birrete.svg"
              alt="Búho CADIT Académico"
              className="-mb-2 mr-4 h-24 w-auto drop-shadow-xs"
            />
            <CaditPixelMosaic variant="hero" />
          </div>
        </div>
      </section>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          const isHero = kpi.gradient.includes("from-");
          return (
            <div
              key={kpi.label}
              className={`rounded-2xl p-5 shadow-xs transition hover:shadow-md ${
                isHero ? `bg-gradient-to-br ${kpi.gradient}` : kpi.gradient
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <span
                    className={`text-xs font-semibold uppercase tracking-wider ${
                      isHero ? "text-[#CBDAF0]" : "text-[#4F5670]"
                    }`}
                  >
                    {kpi.label}
                  </span>
                  <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums">{kpi.value}</p>
                </div>
                <div className={`rounded-xl p-2.5 ${kpi.iconBg}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className={`mt-3 text-xs font-medium ${kpi.subColor}`}>{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Posicionamiento UNIMINUTO */}
      <div className="rounded-2xl border border-[#D9DEE8] bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D9DEE8] pb-4">
          <div>
            <span className="inline-block rounded-full bg-[#FFD300]/30 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#212844]">
              Benchmarking Estratégico
            </span>
            <h2 className="mt-1 text-base font-bold text-[#212844]">
              Posicionamiento UNIMINUTO frente a Referentes
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("explorer")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#004A93] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#00397A]"
          >
            Explorar ofertas
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-[#D9DEE8]/70 bg-[#F7F9FC] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-[#00397A]">
              <Clock className="h-4 w-4 text-[#004A93]" />
              Duración Promedio
            </div>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="text-2xl font-bold tabular-nums text-[#212844]">
                {avgDurationOwn ? `${avgDurationOwn} m` : "N/R"}
              </span>
              <span className="text-xs text-[#4F5670]">
                UNIMINUTO vs. {avgDurationBench ? `${avgDurationBench} m` : "N/R"} referentes
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[#D9DEE8]/70 bg-[#F7F9FC] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-[#00397A]">
              <Award className="h-4 w-4 text-[#E0A800]" />
              Acreditaciones Internacionales
            </div>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="text-2xl font-bold tabular-nums text-[#212844]">
                {accreditedBenchCount}
              </span>
              <span className="text-xs text-[#4F5670]">
                referentes con AACSB / AMBA / EQUIS registradas
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[#D9DEE8]/70 bg-[#F7F9FC] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-[#00397A]">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Cobertura de Datos
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#4F5670]">
              Las matrículas no publicadas abiertamente se mantienen como{" "}
              <span className="font-semibold text-[#212844]">No reportado</span> hasta validar
              fuentes oficiales o carga curada.
            </p>
          </div>
        </div>
      </div>

      {/* Gráficas Interactivas */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Países */}
        <div className="rounded-2xl border border-[#D9DEE8] bg-white p-5 shadow-xs">
          <h3 className="mb-1 text-sm font-bold text-[#212844]">Ofertas por País</h3>
          <p className="mb-4 text-xs text-[#4F5670]">Cobertura geográfica actual</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.by_country} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D9DEE8" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#212844" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#4F5670" }} />
                <Tooltip
                  contentStyle={{ borderRadius: "10px", border: "1px solid #D9DEE8", fontSize: "12px" }}
                />
                <Bar dataKey="count" name="Ofertas" fill="#004A93" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Modalidades */}
        <div className="rounded-2xl border border-[#D9DEE8] bg-white p-5 shadow-xs">
          <h3 className="mb-1 text-sm font-bold text-[#212844]">Distribución por Modalidad</h3>
          <p className="mb-4 text-xs text-[#4F5670]">Virtual, presencial, híbrida y executive</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={modalityData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={4}
                >
                  {modalityData.map((entry, idx) => (
                    <Cell key={entry.name} fill={CADIT_COLORS[idx % CADIT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: "10px", border: "1px solid #D9DEE8", fontSize: "12px" }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap justify-center gap-3 text-xs">
            {modalityData.map((entry, idx) => (
              <span key={entry.name} className="inline-flex items-center gap-1.5 text-[#212844]">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: CADIT_COLORS[idx % CADIT_COLORS.length] }}
                />
                {entry.name} ({entry.value})
              </span>
            ))}
          </div>
        </div>

        {/* Calidad */}
        <div className="rounded-2xl border border-[#D9DEE8] bg-white p-5 shadow-xs">
          <h3 className="mb-1 text-sm font-bold text-[#212844]">Calidad y Completitud</h3>
          <p className="mb-4 text-xs text-[#4F5670]">Validación estricta sin datos inventados</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={qualityData} layout="vertical" margin={{ top: 8, right: 16, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D9DEE8" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#4F5670" }} />
                <YAxis type="category" dataKey="name" width={85} tick={{ fontSize: 12, fill: "#212844" }} />
                <Tooltip
                  contentStyle={{ borderRadius: "10px", border: "1px solid #D9DEE8", fontSize: "12px" }}
                />
                <Bar dataKey="count" name="Ofertas" fill="#3D7CC9" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
