import { Fragment, ReactNode, useEffect, useState } from "react";
import {
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  DollarSign,
  ExternalLink,
  Filter,
  Globe2,
  GraduationCap,
  Lightbulb,
  Plus,
  Printer,
  Radar as RadarIcon,
  ShieldCheck,
  Target,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Lang, useI18n } from "../i18n/LanguageContext";
import { api } from "../services/api";
import type { ProgramOffering } from "../types/academic";

interface ComparePageProps {
  selectedIds: string[];
  onToggleCompare: (id: string) => void;
  onClearSelection: () => void;
  onGoToExplorer: () => void;
}

const ROLE_STYLES: Record<
  string,
  { headerBg: string; borderTop: string; pill: string }
> = {
  own: {
    headerBg: "bg-[#FFFDF0]",
    borderTop: "border-t-4 border-t-[#FFD300]",
    pill: "bg-[#FFD300] text-[#212844] font-bold",
  },
  national_competitor: {
    headerBg: "bg-[#F7FAFF]",
    borderTop: "border-t-4 border-t-[#004A93]",
    pill: "bg-[#004A93]/10 text-[#004A93] font-semibold",
  },
  international_reference: {
    headerBg: "bg-[#F7F9FC]",
    borderTop: "border-t-4 border-t-[#212844]",
    pill: "bg-[#212844]/10 text-[#212844] font-semibold",
  },
};

interface CompareRowDef {
  id: string;
  label: string;
  hint: string;
  hasValue: (o: ProgramOffering) => boolean;
  render: (o: ProgramOffering) => ReactNode;
}

interface StrategicInsight {
  title: string;
  detail: string;
  tone: "opportunity" | "strength" | "focus";
}

function buildUniminutoInsights(
  items: ProgramOffering[],
  lang: Lang,
  translateAxis: (raw: string | undefined, countryCode?: string) => string
): StrategicInsight[] {
  const isEn = lang === "en";
  const ownList = items.filter((i) => i.institution.benchmark_role === "own");
  const refs = items.filter((i) => i.institution.benchmark_role !== "own");
  if (ownList.length === 0 || refs.length === 0) return [];

  const anchor = ownList[0];
  const insights: StrategicInsight[] = [];

  // 1. Acreditaciones internacionales
  const refAccreds = [...new Set(refs.flatMap((r) => r.accreditations))];
  const missingAccreds = refAccreds.filter((a) => !anchor.accreditations.includes(a));
  if (missingAccreds.length > 0) {
    insights.push({
      title: isEn
        ? "International accreditation gap"
        : "Brecha de acreditación internacional",
      detail: isEn
        ? `Selected benchmarks hold ${missingAccreds.join(", ")}. Pursuing international accreditations (e.g., AMBA / AACSB) would strengthen UNIMINUTO's positioning.`
        : `Los referentes seleccionados cuentan con ${missingAccreds.join(", ")}. Avanzar en acreditaciones internacionales (ej. AMBA / AACSB) fortalecería el posicionamiento de UNIMINUTO.`,
      tone: "opportunity",
    });
  }

  // 2. Duración y carga académica
  const refDurations = refs.map((r) => Number(r.duration_months)).filter((n) => !Number.isNaN(n) && n > 0);
  if (anchor.duration_months && refDurations.length > 0) {
    const ownDur = Number(anchor.duration_months);
    const avgRefDur = refDurations.reduce((a, b) => a + b, 0) / refDurations.length;
    if (ownDur < avgRefDur) {
      insights.push({
        title: isEn ? "Faster graduation advantage" : "Ventaja en agilidad de titulación",
        detail: isEn
          ? `${anchor.program_name} (${ownDur} months) is shorter than the benchmark average (${avgRefDur.toFixed(1)} months), an attractive differentiator for working professionals.`
          : `${anchor.program_name} (${ownDur} meses) es más corto que el promedio de las contrapartes (${avgRefDur.toFixed(1)} meses), un atributo atractivo para profesionales activos.`,
        tone: "strength",
      });
    } else if (ownDur > avgRefDur) {
      insights.push({
        title: isEn ? "Intensive track opportunity" : "Oportunidad de ruta intensiva",
        detail: isEn
          ? `The anchor program spans ${ownDur} months compared to a ${avgRefDur.toFixed(1)}-month benchmark average. Accelerated tracks or stackable microcredentials could boost competitiveness.`
          : `El programa ancla dura ${ownDur} meses frente a ${avgRefDur.toFixed(1)} meses en promedio de los referentes. Evaluar rutas aceleradas o microcredenciales intermedias puede aumentar competitividad.`,
        tone: "opportunity",
      });
    }
  }

  // 3. Visibilidad de indicadores de cohorte / retorno
  const refHasCohortMetrics = refs.some(
    (r) =>
      r.discipline_attributes?.average_gmat !== undefined ||
      r.discipline_attributes?.avg_salary_amount !== undefined ||
      r.discipline_attributes?.avg_work_experience_years !== undefined
  );
  const anchorHasCohortMetrics =
    anchor.discipline_attributes?.average_gmat !== undefined ||
    anchor.discipline_attributes?.avg_salary_amount !== undefined;
  if (refHasCohortMetrics && !anchorHasCohortMetrics) {
    insights.push({
      title: isEn
        ? "Highlight employability & intake metrics"
        : "Visibilizar indicadores de empleabilidad y perfil de ingreso",
      detail: isEn
        ? "Benchmark schools publish post-MBA salary, work experience, and cohort demographics. Publishing verified alumni impact figures strengthens UNIMINUTO's value proposition."
        : "Las escuelas referentes publican salario post-MBA, años de experiencia y perfil de cohorte. Incorporar cifras verificadas de empleabilidad e impacto de egresados mejora la propuesta de valor.",
      tone: "opportunity",
    });
  }

  // 4. Costos y accesibilidad (COP vs COP)
  const copRefs = refs.filter((r) => r.tuition_amount && r.tuition_currency === "COP");
  if (anchor.tuition_amount && anchor.tuition_currency === "COP" && copRefs.length > 0) {
    const cheapestRef = Math.min(...copRefs.map((r) => Number(r.tuition_amount)));
    if (Number(anchor.tuition_amount) < cheapestRef) {
      insights.push({
        title: isEn
          ? "Competitive tuition accessibility advantage"
          : "Ventaja competitiva en accesibilidad económica",
        detail: isEn
          ? `UNIMINUTO's official tuition ($${Number(anchor.tuition_amount).toLocaleString("en-US")} COP per term) remains below the compared private Colombian benchmark.`
          : `La matrícula oficial de UNIMINUTO ($${Number(anchor.tuition_amount).toLocaleString("es-CO")} COP por periodo) se mantiene por debajo de la oferta nacional privada comparada.`,
        tone: "strength",
      });
    }
  }

  // 5. Enfoques diferenciales detectados en contrapartes
  const refFocuses = refs
    .map((r) =>
      translateAxis(
        r.discipline_attributes?.program_focus
          ? String(r.discipline_attributes.program_focus)
          : undefined,
        r.institution.country_code
      )
    )
    .filter((v): v is string => Boolean(v));
  if (refFocuses.length > 0) {
    insights.push({
      title: isEn
        ? "Curricular focus areas observed in benchmarks"
        : "Focos curriculares a observar en referentes",
      detail: refFocuses.slice(0, 2).join(" · "),
      tone: "focus",
    });
  }

  return insights;
}

export function ComparePage({
  selectedIds,
  onToggleCompare,
  onClearSelection,
  onGoToExplorer,
}: ComparePageProps) {
  const {
    lang,
    tr,
    labelModality,
    labelRole,
    labelTuitionPeriod,
    translateAxis,
    formatNumber,
    formatDate,
  } = useI18n();
  const [items, setItems] = useState<ProgramOffering[]>([]);
  const [allOfferings, setAllOfferings] = useState<ProgramOffering[]>([]);
  const [onlyPopulated, setOnlyPopulated] = useState(true);
  const [desktopSectionFilter, setDesktopSectionFilter] = useState<"all" | number>("all");
  const [mobileSectionIdx, setMobileSectionIdx] = useState<number>(1);
  const [showInsights, setShowInsights] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api
      .listOfferings()
      .then(setAllOfferings)
      .catch(() => setAllOfferings([]));
  }, []);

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

  const availableToAdd = allOfferings.filter((o) => !selectedIds.includes(o.id));

  if (selectedIds.length === 0) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-dashed border-[#D9DEE8] bg-white p-10 text-center shadow-xs">
          <img
            src="/assets/cadit-faceta-medalla.svg"
            alt="Comparador CADIT"
            className="mx-auto mb-3 h-14 w-14"
          />
          <h2 className="text-base font-bold text-[#212844]">
            {tr(
              "Aún no has seleccionado programas para comparar",
              "No programs selected for comparison yet"
            )}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#4F5670]">
            {tr(
              "Elige uno o más programas de UNIMINUTO y compáralos lado a lado frente a referentes nacionales e internacionales.",
              "Select one or more UNIMINUTO programs and compare them side by side against national and international benchmarks."
            )}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onGoToExplorer}
              className="inline-flex items-center gap-2 rounded-xl bg-[#004A93] px-4 py-2 text-xs font-bold text-white hover:bg-[#00397A]"
            >
              <Compass className="h-4 w-4" />
              {tr("Ir al Explorador MBA", "Go to MBA Explorer")}
            </button>
            {allOfferings.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  const own = allOfferings.find((o) => o.institution.benchmark_role === "own");
                  const bench =
                    allOfferings.find((o) => o.institution.short_name === "ESMT") ||
                    allOfferings.find((o) => o.institution.benchmark_role !== "own");
                  if (own) onToggleCompare(own.id);
                  if (bench) onToggleCompare(bench.id);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FFD300] px-4 py-2 text-xs font-bold text-[#212844] hover:bg-[#E0A800]"
              >
                <BarChart3 className="h-4 w-4" />
                {tr(
                  "Cargar comparativa rápida (UNIMINUTO vs Referente)",
                  "Load quick comparison (UNIMINUTO vs Benchmark)"
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-white p-6 shadow-xs" />;
  }

  const maxDuration = Math.max(
    12,
    ...items.map((i) => (i.duration_months ? Number(i.duration_months) : 0))
  );
  const maxCredits = Math.max(
    24,
    ...items.map((i) => (i.credits ? Number(i.credits) : 0))
  );

  const chartData = items.map((item) => ({
    name: `${item.institution.short_name || item.institution.canonical_name.slice(0, 14)} (${item.degree_type})`,
    duration: item.duration_months ? Number(item.duration_months) : 0,
    credits: item.credits ? Number(item.credits) : 0,
    isOwn: item.institution.benchmark_role === "own",
  }));

  const radarPrograms = items.slice(0, 4);
  const RADAR_COLORS = ["#E0A800", "#004A93", "#3D7CC9", "#212844"];
  const radarAxesData = [
    {
      axis: tr("Acreditación", "Accreditation"),
      ...Object.fromEntries(
        radarPrograms.map((p) => [p.id, Math.min(100, Math.round((p.accreditations.length / 3) * 100))])
      ),
    },
    {
      axis: tr("Agilidad", "Agility"),
      ...Object.fromEntries(
        radarPrograms.map((p) => [
          p.id,
          p.duration_months
            ? Math.max(20, Math.min(100, Math.round((1 - (Number(p.duration_months) - 10) / 26) * 100)))
            : 0,
        ])
      ),
    },
    {
      axis: tr("Global %", "Intl. %"),
      ...Object.fromEntries(
        radarPrograms.map((p) => [
          p.id,
          p.discipline_attributes?.international_students_pct !== undefined
            ? Math.min(100, Number(p.discipline_attributes.international_students_pct))
            : 0,
        ])
      ),
    },
    {
      axis: tr("GMAT", "GMAT"),
      ...Object.fromEntries(
        radarPrograms.map((p) => [
          p.id,
          p.discipline_attributes?.average_gmat !== undefined
            ? Math.min(100, Math.round(((Number(p.discipline_attributes.average_gmat) - 450) / 300) * 100))
            : 0,
        ])
      ),
    },
    {
      axis: tr("Cobertura", "Data Richness"),
      ...Object.fromEntries(
        radarPrograms.map((p) => {
          const filled = [
            p.duration_months !== null,
            p.tuition_amount !== null,
            p.accreditations.length > 0,
            Boolean(p.discipline_attributes?.university_emphasis),
            Boolean(p.discipline_attributes?.program_focus),
            Boolean(p.source_url),
          ].filter(Boolean).length;
          return [p.id, Math.round((filled / 6) * 100)];
        })
      ),
    },
  ];

  const ownCount = items.filter((i) => i.institution.benchmark_role === "own").length;
  const externalCount = items.length - ownCount;
  const countries = [...new Set(items.map((i) => i.institution.country_code))];
  const allAccreds = [...new Set(items.flatMap((i) => i.accreditations))];
  const insights = buildUniminutoInsights(items, lang, translateAxis);
  const notReported = tr("No reportado", "Not reported");

  const sections: {
    title: string;
    icon: typeof GraduationCap;
    rows: CompareRowDef[];
  }[] = [
    {
      title: tr("1. Perfil General y Vigencia", "1. General Profile & Format"),
      icon: GraduationCap,
      rows: [
        {
          id: "modality",
          label: tr("Modalidad y Formato", "Modality & Format"),
          hint: tr("Presencial, virtual, híbrida o executive", "On-site, online, hybrid, or executive"),
          hasValue: (o) => Boolean(o.modality || o.discipline_attributes?.format_type),
          render: (o) => (
            <div className="space-y-1">
              <span className="inline-block rounded-lg bg-[#004A93]/10 px-2.5 py-0.5 text-xs font-bold text-[#004A93]">
                {o.modality ? labelModality(o.modality) : notReported}
              </span>
              {Boolean(o.discipline_attributes?.format_type) && (
                <div className="text-[11px] text-[#4F5670]">
                  {String(o.discipline_attributes.format_type)}
                </div>
              )}
            </div>
          ),
        },
        {
          id: "language",
          label: tr("Idioma", "Language"),
          hint: tr("Lengua de instrucción", "Language of instruction"),
          hasValue: (o) => Boolean(o.language),
          render: (o) =>
            o.language ? (
              <span className="font-semibold uppercase text-[#212844]">{o.language}</span>
            ) : (
              <span className="italic text-slate-400">{notReported}</span>
            ),
        },
        {
          id: "intake",
          label: tr("Inicio / Cohorte", "Intake / Class Size"),
          hint: tr("Mes de ingreso y tamaño de clase", "Intake month and cohort size"),
          hasValue: (o) =>
            Boolean(o.discipline_attributes?.intake || o.discipline_attributes?.class_size),
          render: (o) => {
            const intake = o.discipline_attributes?.intake;
            const size = o.discipline_attributes?.class_size;
            if (!intake && !size) return <span className="italic text-slate-400">{notReported}</span>;
            return (
              <div className="space-y-0.5 text-xs">
                {Boolean(intake) && (
                  <div className="font-semibold text-[#212844]">
                    {tr("Inicio:", "Intake:")} {String(intake)}
                  </div>
                )}
                {size !== undefined && (
                  <div className="inline-flex items-center gap-1 text-[#4F5670]">
                    <Users className="h-3 w-3 text-[#004A93]" />
                    {String(size)} {tr("estudiantes", "students")}
                  </div>
                )}
              </div>
            );
          },
        },
      ],
    },
    {
      title: tr("2. Estructura Académica y Costos", "2. Academic Structure & Tuition"),
      icon: Clock,
      rows: [
        {
          id: "duration",
          label: tr("Duración", "Duration"),
          hint: tr("Comparación proporcional en meses", "Proportional comparison in months"),
          hasValue: (o) => o.duration_months !== null,
          render: (o) => {
            if (!o.duration_months) {
              return <span className="italic text-slate-400">{notReported}</span>;
            }
            const pct = Math.min(100, Math.round((Number(o.duration_months) / maxDuration) * 100));
            const isOwn = o.institution.benchmark_role === "own";
            return (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#212844]">
                  <span>
                    {o.duration_months} {tr("meses", "months")}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E9EEF6]">
                  <div
                    className={`h-full rounded-full ${isOwn ? "bg-[#FFD300]" : "bg-[#004A93]"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          },
        },
        {
          id: "credits",
          label: tr("Créditos", "Credits"),
          hint: tr("Carga académica total", "Total academic credit load"),
          hasValue: (o) => o.credits !== null,
          render: (o) => {
            if (!o.credits) return <span className="italic text-slate-400">{notReported}</span>;
            const pct = Math.min(100, Math.round((Number(o.credits) / maxCredits) * 100));
            return (
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-[#212844]">
                  {o.credits} {tr("créditos", "credits")}
                </span>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E9EEF6]">
                  <div
                    className="h-full rounded-full bg-[#3D7CC9]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          },
        },
        {
          id: "tuition",
          label: tr("Matrícula / Inversión", "Tuition / Investment"),
          hint: tr("Valor oficial publicado sin estimaciones", "Official published tuition without estimates"),
          hasValue: (o) =>
            o.tuition_amount !== null || Boolean(o.discipline_attributes?.credit_unit_value_cop),
          render: (o) => {
            const sub = o.discipline_attributes?.subsidized_tuition_cop;
            const unitCredit = o.discipline_attributes?.credit_unit_value_cop;
            if (o.tuition_amount !== null && o.tuition_currency) {
              const periodText = labelTuitionPeriod(o.tuition_period) ?? tr("programa completo", "full program");
              return (
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1 text-sm font-bold tabular-nums text-[#212844]">
                    <DollarSign className="h-3.5 w-3.5 text-[#004A93]" />
                    {formatNumber(o.tuition_amount)} {o.tuition_currency}
                  </div>
                  <div className="text-[11px] text-[#4F5670]">{periodText}</div>
                  {sub !== undefined && (
                    <div className="text-[11px] font-medium text-emerald-700">
                      {tr("Con subsidio sede:", "Campus subsidy:")} ${formatNumber(String(sub))} COP
                    </div>
                  )}
                </div>
              );
            }
            if (unitCredit !== undefined) {
              return (
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-[#212844]">
                    ${formatNumber(String(unitCredit))} COP / {tr("crédito", "credit")}
                  </div>
                  <div className="text-[11px] text-[#4F5670]">{tr("Tarifa por crédito", "Per-credit rate")}</div>
                </div>
              );
            }
            return <span className="italic text-slate-400">{notReported}</span>;
          },
        },
        {
          id: "accreditations",
          label: tr("Acreditaciones", "Accreditations"),
          hint: tr("AACSB, AMBA, EQUIS u otras", "AACSB, AMBA, EQUIS, and others"),
          hasValue: (o) => o.accreditations.length > 0,
          render: (o) =>
            o.accreditations.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {o.accreditations.map((acc) => (
                  <span
                    key={acc}
                    className="inline-flex items-center gap-1 rounded-full bg-[#FFD300]/30 px-2.5 py-0.5 text-[11px] font-bold text-[#212844]"
                  >
                    <Award className="h-3 w-3 text-[#E0A800]" />
                    {acc}
                  </span>
                ))}
              </div>
            ) : (
              <span className="italic text-slate-400">
                {tr("Sin registro internacional", "No international seal recorded")}
              </span>
            ),
        },
        {
          id: "specializations",
          label: tr("Especializaciones / Enfoques", "Specializations / Tracks"),
          hint: tr("Áreas de profundización", "Concentration areas"),
          hasValue: (o) => o.specializations.length > 0,
          render: (o) =>
            o.specializations.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {o.specializations.map((spec) => (
                  <span
                    key={spec}
                    className="rounded-md border border-[#CBDAF0] bg-[#F7F9FC] px-2 py-0.5 text-[11px] font-medium text-[#004A93]"
                  >
                    {spec}
                  </span>
                ))}
              </div>
            ) : (
              <span className="italic text-slate-400">{notReported}</span>
            ),
        },
      ],
    },
    {
      title: tr(
        "3. Indicadores de Cohorte y Retorno (Benchmarking MBA)",
        "3. Cohort & ROI Indicators (MBA Benchmarking)"
      ),
      icon: TrendingUp,
      rows: [
        {
          id: "gmat",
          label: tr("GMAT Promedio", "Average GMAT"),
          hint: tr("Puntaje promedio de admisión", "Average admission score"),
          hasValue: (o) => o.discipline_attributes?.average_gmat !== undefined,
          render: (o) =>
            o.discipline_attributes?.average_gmat !== undefined ? (
              <span className="rounded-lg bg-[#004A93]/10 px-2.5 py-1 text-xs font-bold tabular-nums text-[#004A93]">
                {String(o.discipline_attributes.average_gmat)}
              </span>
            ) : (
              <span className="italic text-slate-400">{notReported}</span>
            ),
        },
        {
          id: "work_exp",
          label: tr("Experiencia Laboral", "Work Experience"),
          hint: tr("Años requeridos o promedio", "Required or average years"),
          hasValue: (o) =>
            o.discipline_attributes?.avg_work_experience_years !== undefined ||
            o.discipline_attributes?.min_experience_years !== undefined,
          render: (o) => {
            const avg = o.discipline_attributes?.avg_work_experience_years;
            const min = o.discipline_attributes?.min_experience_years;
            if (avg !== undefined) {
              return (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#212844]">
                  <Briefcase className="h-3.5 w-3.5 text-[#004A93]" />
                  {String(avg)} {tr("años promedio", "yrs avg.")}
                </span>
              );
            }
            if (min !== undefined) {
              return (
                <span className="text-xs font-medium text-[#212844]">
                  {tr("Mín.", "Min.")} {String(min)}
                </span>
              );
            }
            return <span className="italic text-slate-400">{notReported}</span>;
          },
        },
        {
          id: "salary",
          label: tr("Salario Promedio Egresados", "Average Post-MBA Salary"),
          hint: tr("Compensación reportada post-MBA", "Reported graduate compensation"),
          hasValue: (o) => o.discipline_attributes?.avg_salary_amount !== undefined,
          render: (o) => {
            const sal = o.discipline_attributes?.avg_salary_amount;
            const cur = o.discipline_attributes?.avg_salary_currency;
            if (sal === undefined) return <span className="italic text-slate-400">{notReported}</span>;
            return (
              <span className="text-xs font-bold tabular-nums text-emerald-700">
                {formatNumber(String(sal))} {String(cur || "")}
              </span>
            );
          },
        },
        {
          id: "diversity",
          label: tr("Internacionales y Mujeres", "International & Women %"),
          hint: tr("Composición de la cohorte", "Cohort composition"),
          hasValue: (o) =>
            o.discipline_attributes?.international_students_pct !== undefined ||
            o.discipline_attributes?.women_pct !== undefined,
          render: (o) => {
            const intl = o.discipline_attributes?.international_students_pct;
            const women = o.discipline_attributes?.women_pct;
            if (intl === undefined && women === undefined) {
              return <span className="italic text-slate-400">{notReported}</span>;
            }
            return (
              <div className="space-y-2 text-[11px]">
                {intl !== undefined && (
                  <div>
                    <div className="flex justify-between font-semibold text-[#212844]">
                      <span>{tr("Internacionales", "International")}</span>
                      <span>{String(intl)}%</span>
                    </div>
                    <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E9EEF6]">
                      <div
                        className="h-full rounded-full bg-[#004A93]"
                        style={{ width: `${Math.min(100, Number(intl))}%` }}
                      />
                    </div>
                  </div>
                )}
                {women !== undefined && (
                  <div>
                    <div className="flex justify-between font-semibold text-[#212844]">
                      <span>{tr("Mujeres", "Women")}</span>
                      <span>{String(women)}%</span>
                    </div>
                    <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E9EEF6]">
                      <div
                        className="h-full rounded-full bg-[#FFD300]"
                        style={{ width: `${Math.min(100, Number(women))}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          },
        },
      ],
    },
    {
      title: tr(
        "4. Enfoque Estratégico (Universidad, Estudiante, Carrera y País)",
        "4. Strategic Focus (University, Student, Program & Country)"
      ),
      icon: Target,
      rows: [
        {
          id: "university_emphasis",
          label: tr("Énfasis de la Universidad", "University Emphasis"),
          hint: tr("Sello o fortaleza institucional", "Institutional focus or strength"),
          hasValue: (o) => Boolean(o.discipline_attributes?.university_emphasis),
          render: (o) =>
            o.discipline_attributes?.university_emphasis ? (
              <p className="text-xs leading-relaxed text-[#212844]">
                {translateAxis(String(o.discipline_attributes.university_emphasis))}
              </p>
            ) : (
              <span className="italic text-slate-400">{notReported}</span>
            ),
        },
        {
          id: "student_orientation",
          label: tr("Orientación al Estudiante", "Student Orientation"),
          hint: tr("Hacia dónde orienta a sus estudiantes", "Target student direction & career path"),
          hasValue: (o) => Boolean(o.discipline_attributes?.student_orientation),
          render: (o) =>
            o.discipline_attributes?.student_orientation ? (
              <p className="text-xs leading-relaxed text-[#212844]">
                {translateAxis(String(o.discipline_attributes.student_orientation))}
              </p>
            ) : (
              <span className="italic text-slate-400">{notReported}</span>
            ),
        },
        {
          id: "program_focus",
          label: tr("Enfoque de la Carrera", "Program Focus"),
          hint: tr("Propuesta curricular del posgrado", "Graduate program curriculum focus"),
          hasValue: (o) => Boolean(o.discipline_attributes?.program_focus),
          render: (o) =>
            o.discipline_attributes?.program_focus ? (
              <p className="text-xs leading-relaxed text-[#212844]">
                {translateAxis(String(o.discipline_attributes.program_focus))}
              </p>
            ) : (
              <span className="italic text-slate-400">{notReported}</span>
            ),
        },
        {
          id: "country_focus",
          label: tr("Enfoque del País del Posgrado", "Country Ecosystem Focus"),
          hint: tr("Ecosistema económico y académico del país", "National academic & economic ecosystem"),
          hasValue: (o) => Boolean(o.discipline_attributes?.country_focus),
          render: (o) =>
            o.discipline_attributes?.country_focus ? (
              <p className="text-xs leading-relaxed text-[#212844]">
                {translateAxis(
                  String(o.discipline_attributes.country_focus),
                  o.institution.country_code
                )}
              </p>
            ) : (
              <span className="italic text-slate-400">{notReported}</span>
            ),
        },
      ],
    },
    {
      title: tr("5. Trazabilidad y Respaldo Oficial", "5. Traceability & Official Backing"),
      icon: ShieldCheck,
      rows: [
        {
          id: "snies",
          label: tr("Registro Oficial (SNIES)", "Official Registry (SNIES)"),
          hint: tr("Código y resolución vigente en Colombia", "Colombian SNIES code & resolution"),
          hasValue: (o) => Boolean(o.discipline_attributes?.snies_program_code),
          render: (o) => {
            const code = o.discipline_attributes?.snies_program_code;
            const res = o.discipline_attributes?.snies_resolution;
            if (!code) return <span className="italic text-slate-400">{tr("No aplica / N/R", "N/A")}</span>;
            return (
              <div className="space-y-0.5 text-xs">
                <div className="font-mono-cadit font-bold text-[#212844]">SNIES {String(code)}</div>
                {Boolean(res) && <div className="text-[11px] text-[#4F5670]">Res. {String(res)}</div>}
              </div>
            );
          },
        },
        {
          id: "source",
          label: tr("Fuente y Fecha de Consulta", "Source & Consultation Date"),
          hint: tr("Enlace directo verificado", "Verified direct source link"),
          hasValue: () => true,
          render: (o) => (
            <div className="space-y-1.5 text-xs">
              <a
                href={o.source_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE8] bg-[#F7F9FC] px-2.5 py-1 font-semibold text-[#004A93] transition hover:border-[#004A93] hover:bg-white"
              >
                {o.source_code}
                <ExternalLink className="h-3 w-3" />
              </a>
              <div className="text-[11px] text-[#4F5670]">
                {tr("Consultado:", "Consulted:")} {formatDate(o.last_consulted_at)}
              </div>
            </div>
          ),
        },
      ],
    },
  ];

  return (
    <div className="space-y-5">
      {/* Encabezado y controles del Comparador */}
      <div className="rounded-2xl border border-[#D9DEE8] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src="/assets/cadit-faceta-medalla.svg"
              alt="Comparador CADIT"
              className="h-12 w-12 shrink-0"
            />
            <div>
              <h2 className="text-base font-bold text-[#212844]">
                {tr(
                  `Comparador Analítico (${items.length} programas en evaluación)`,
                  `Analytical Comparator (${items.length} programs under review)`
                )}
              </h2>
              <p className="text-xs text-[#4F5670]">
                {ownCount > 0
                  ? tr(
                      `Contraevaluando ${ownCount} programa(s) ancla de UNIMINUTO frente a ${externalCount} referente(s) en ${countries.join(", ")}.`,
                      `Benchmarking ${ownCount} UNIMINUTO anchor program(s) against ${externalCount} peer(s) across ${countries.join(", ")}.`
                    )
                  : tr(
                      `Comparando ${items.length} programas de ${countries.join(", ")}. Agrega un programa de UNIMINUTO para activar el análisis de brechas.`,
                      `Comparing ${items.length} programs from ${countries.join(", ")}. Add a UNIMINUTO program to enable gap analysis.`
                    )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyPopulated((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                onlyPopulated
                  ? "border-[#004A93] bg-[#004A93]/10 text-[#004A93]"
                  : "border-[#D9DEE8] bg-[#F7F9FC] text-[#4F5670]"
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              {onlyPopulated
                ? tr("Solo variables con datos", "Only populated fields")
                : tr("Todas las variables", "All fields")}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="hidden items-center gap-1.5 rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] px-3 py-2 text-xs font-semibold text-[#212844] hover:bg-slate-100 sm:inline-flex print:hidden"
              title={tr("Imprimir o guardar PDF", "Print or save PDF")}
            >
              <Printer className="h-3.5 w-3.5 text-[#004A93]" />
              {tr("Imprimir", "Print")}
            </button>

            <button
              type="button"
              onClick={onClearSelection}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] px-3 py-2 text-xs font-semibold text-[#212844] hover:bg-slate-100 print:hidden"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {tr("Limpiar", "Clear")}
            </button>
          </div>
        </div>

        {/* Chips removibles + selector rápido para agregar programa */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#D9DEE8] pt-4">
          {items.map((item) => {
            const isOwn = item.institution.benchmark_role === "own";
            return (
              <span
                key={item.id}
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                  isOwn
                    ? "bg-[#FFD300] text-[#212844]"
                    : "border border-[#D9DEE8] bg-[#F7F9FC] text-[#212844]"
                }`}
              >
                <span>
                  {item.institution.short_name || item.institution.canonical_name} ·{" "}
                  {item.program_name}
                </span>
                <button
                  type="button"
                  onClick={() => onToggleCompare(item.id)}
                  className="rounded-full p-0.5 hover:bg-black/10"
                  title={tr("Quitar de la comparación", "Remove from comparison")}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}

          {availableToAdd.length > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-[#004A93]/50 bg-white px-3 py-1 text-xs text-[#004A93]">
              <Plus className="h-3.5 w-3.5" />
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) onToggleCompare(e.target.value);
                }}
                className="max-w-[240px] bg-transparent font-semibold focus:outline-none"
              >
                <option value="">{tr("Agregar otro programa...", "Add another program...")}</option>
                {availableToAdd.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.institution.short_name || opt.institution.canonical_name} —{" "}
                    {opt.program_name} ({opt.institution.country_code})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Panel de Oportunidades y Enfoque para UNIMINUTO (colapsable en móvil) */}
      {insights.length > 0 && (
        <section className="rounded-2xl border border-[#CBDAF0] bg-gradient-to-r from-[#F7FAFF] to-white p-4 shadow-xs sm:p-5">
          <button
            type="button"
            onClick={() => setShowInsights((v) => !v)}
            className="flex w-full items-center justify-between gap-2 text-left"
          >
            <div className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 shrink-0 text-[#E0A800]" />
              <div>
                <h3 className="text-sm font-bold text-[#212844]">
                  {tr(
                    "¿En qué puede enfocarse o mejorar UNIMINUTO frente a estas contrapartes?",
                    "Where can UNIMINUTO focus or improve against these benchmarks?"
                  )}
                </h3>
                <p className="hidden text-xs text-[#4F5670] sm:block">
                  {tr(
                    "Lectura automática basada exclusivamente en los atributos verificados de la selección actual",
                    "Automated reading derived exclusively from verified attributes in the current selection"
                  )}
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#CBDAF0] bg-white px-2.5 py-1 text-[11px] font-bold text-[#004A93]">
              {showInsights ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{tr("Ocultar", "Hide")}</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  <span>{insights.length}</span>
                </>
              )}
            </span>
          </button>

          {showInsights && (
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {insights.map((ins) => (
                <div
                  key={ins.title}
                  className={`rounded-xl border bg-white p-3.5 text-xs ${
                    ins.tone === "strength"
                      ? "border-emerald-200"
                      : ins.tone === "opportunity"
                        ? "border-[#FFD300]"
                        : "border-[#CBDAF0]"
                  }`}
                >
                  <div className="mb-1 flex items-center gap-2 font-bold text-[#212844]">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] uppercase ${
                        ins.tone === "strength"
                          ? "bg-emerald-100 text-emerald-800"
                          : ins.tone === "opportunity"
                            ? "bg-[#FFD300]/35 text-[#212844]"
                            : "bg-[#004A93]/10 text-[#004A93]"
                      }`}
                    >
                      {ins.tone === "strength"
                        ? tr("Fortaleza", "Strength")
                        : ins.tone === "opportunity"
                          ? tr("Oportunidad", "Opportunity")
                          : tr("Enfoque", "Focus")}
                    </span>
                    <span>{ins.title}</span>
                  </div>
                  <p className="leading-relaxed text-[#4F5670]">{ins.detail}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Gráficas visuales: Radar Multidimensional + Duración + Lectura Ejecutiva */}
      {items.length >= 2 && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#D9DEE8] bg-white p-4 shadow-xs sm:p-5 lg:col-span-5">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#212844]">
                  {tr("Perfil Radar Multidimensional", "Multidimensional Radar Profile")}
                </h3>
                <p className="text-[11px] text-[#4F5670]">
                  {tr("Escala 0–100 según atributos verificados", "0–100 scale based on verified attributes")}
                </p>
              </div>
              <RadarIcon className="h-4 w-4 text-[#004A93]" />
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarAxesData} cx="50%" cy="50%" outerRadius="68%">
                  <PolarGrid stroke="#D9DEE8" />
                  <PolarAngleAxis dataKey="axis" tick={{ fontSize: 10, fill: "#212844", fontWeight: 600 }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  {radarPrograms.map((prog, idx) => {
                    const color =
                      prog.institution.benchmark_role === "own"
                        ? "#E0A800"
                        : RADAR_COLORS[(idx % (RADAR_COLORS.length - 1)) + 1];
                    const shortLabel =
                      prog.institution.short_name || prog.institution.canonical_name.slice(0, 14);
                    return (
                      <Radar
                        key={prog.id}
                        name={shortLabel}
                        dataKey={prog.id}
                        stroke={color}
                        fill={color}
                        fillOpacity={prog.institution.benchmark_role === "own" ? 0.25 : 0.14}
                        strokeWidth={2}
                      />
                    );
                  })}
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #D9DEE8",
                      fontSize: "11px",
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-[#D9DEE8] bg-white p-4 shadow-xs sm:p-5 lg:col-span-4">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#212844]">
                  {tr("Comparativa de Duración (meses)", "Duration Comparison (months)")}
                </h3>
                <p className="text-[11px] text-[#4F5670]">
                  {tr("Amarillo: UNIMINUTO · Azul: Referentes", "Yellow: UNIMINUTO · Blue: Peers")}
                </p>
              </div>
              <BookOpen className="h-4 w-4 text-[#004A93]" />
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D9DEE8" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#212844" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#4F5670" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #D9DEE8",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="duration" name={tr("Meses", "Months")} radius={[6, 6, 0, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.isOwn ? "#FFD300" : "#004A93"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#D9DEE8] bg-white p-4 shadow-xs sm:p-5 lg:col-span-3">
            <div>
              <span className="inline-block rounded-full bg-[#004A93]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#004A93]">
                {tr("Resumen de Selección", "Selection Summary")}
              </span>
              <h3 className="mt-2 text-sm font-bold text-[#212844]">
                {tr("Qué estás comparando aquí", "What you are comparing here")}
              </h3>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#4F5670]">
                <li className="flex items-start gap-2">
                  <Globe2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#004A93]" />
                  <span>
                    <strong className="text-[#212844]">{tr("Cobertura:", "Coverage:")}</strong>{" "}
                    {countries.length} {tr("país(es)", "country(ies)")} ({countries.join(", ")}).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Award className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E0A800]" />
                  <span>
                    <strong className="text-[#212844]">{tr("Acreditaciones:", "Accreditations:")}</strong>{" "}
                    {allAccreds.length > 0
                      ? allAccreds.join(", ")
                      : tr("Sin sellos registrados", "None recorded")}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>
                    <strong className="text-[#212844]">{tr("Trazabilidad:", "Traceability:")}</strong>{" "}
                    {tr(
                      "Fuentes oficiales verificadas e historial inmutable.",
                      "Verified official sources with immutable history."
                    )}
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* VISTA MÓVIL COMPACTA POR PESTAÑAS (sin scroll horizontal ni muros de texto) */}
      <div className="space-y-3 md:hidden">
        <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#D9DEE8] bg-white p-2 shadow-xs">
          {sections.map((sec, idx) => {
            const visibleRows = onlyPopulated
              ? sec.rows.filter((row) => items.some((item) => row.hasValue(item)))
              : sec.rows;
            if (visibleRows.length === 0) return null;
            const shortTitlesEs = ["Perfil", "Estructura y Costos", "Cohorte", "4 Ejes", "Fuentes"];
            const shortTitlesEn = ["Profile", "Tuition & Structure", "Cohort", "4 Axes", "Sources"];
            const label = lang === "en" ? shortTitlesEn[idx] : shortTitlesEs[idx];
            const active = mobileSectionIdx === idx;
            return (
              <button
                key={sec.title}
                type="button"
                onClick={() => setMobileSectionIdx(idx)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-[#004A93] text-white shadow-2xs"
                    : "bg-[#F7F9FC] text-[#4F5670]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {(() => {
          const activeSec = sections[mobileSectionIdx] ?? sections[0];
          const visibleRows = onlyPopulated
            ? activeSec.rows.filter((row) => items.some((item) => row.hasValue(item)))
            : activeSec.rows;

          return (
            <div className="space-y-3">
              {visibleRows.map((row) => (
                <div
                  key={`mob-${row.id}`}
                  className="rounded-2xl border border-[#D9DEE8] bg-white p-3.5 shadow-xs"
                >
                  <div className="mb-2.5 border-b border-[#D9DEE8]/70 pb-2">
                    <div className="text-xs font-bold text-[#212844]">{row.label}</div>
                    <div className="text-[11px] text-[#4F5670]">{row.hint}</div>
                  </div>
                  <div className="space-y-2.5">
                    {items.map((item) => {
                      const isOwn = item.institution.benchmark_role === "own";
                      return (
                        <div
                          key={`mob-${row.id}-${item.id}`}
                          className={`rounded-xl border p-2.5 ${
                            isOwn
                              ? "border-[#FFD300] bg-[#FFFDF0]"
                              : "border-[#D9DEE8]/70 bg-[#F7F9FC]"
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[#00397A]">
                              {item.institution.short_name || item.institution.canonical_name} ·{" "}
                              {item.program_name}
                            </span>
                            <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#4F5670] ring-1 ring-[#D9DEE8]">
                              {item.institution.country_code}
                            </span>
                          </div>
                          <div>{row.render(item)}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      {/* VISTA ESCRITORIO: Filtros de bloque + Matriz enriquecida con fotos de campus */}
      <div className="hidden space-y-3 md:block">
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#D9DEE8] bg-white px-4 py-2.5 shadow-xs print:hidden">
          <span className="text-[11px] font-bold uppercase tracking-wide text-[#4F5670]">
            {tr("Secciones:", "Sections:")}
          </span>
          <button
            type="button"
            onClick={() => setDesktopSectionFilter("all")}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              desktopSectionFilter === "all"
                ? "bg-[#212844] text-white"
                : "bg-[#F7F9FC] text-[#4F5670] hover:text-[#004A93]"
            }`}
          >
            {tr("Todas", "All")}
          </button>
          {sections.map((sec, idx) => (
            <button
              key={`pill-${sec.title}`}
              type="button"
              onClick={() => setDesktopSectionFilter(idx)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                desktopSectionFilter === idx
                  ? "bg-[#004A93] text-white"
                  : "bg-[#F7F9FC] text-[#4F5670] hover:text-[#004A93]"
              }`}
            >
              {sec.title.replace(/^\d+\.\s*/, "")}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto rounded-2xl border border-[#D9DEE8] bg-white shadow-xs">
          <table className="min-w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#D9DEE8]">
                <th className="w-60 bg-[#212844] px-5 py-4 text-left text-xs font-bold uppercase tracking-wider text-white">
                  {tr("Criterio de Benchmarking", "Benchmarking Criterion")}
                </th>
                {items.map((item) => {
                  const roleStyle =
                    ROLE_STYLES[item.institution.benchmark_role] ?? ROLE_STYLES.international_reference;
                  const campusImg = item.discipline_attributes?.campus_image_url
                    ? String(item.discipline_attributes.campus_image_url)
                    : null;
                  return (
                    <th
                      key={item.id}
                      className={`min-w-[240px] border-l border-[#D9DEE8] p-0 text-left align-top ${roleStyle.headerBg} ${roleStyle.borderTop}`}
                    >
                      {campusImg && (
                        <div className="relative h-16 w-full overflow-hidden bg-[#00397A]">
                          <img
                            src={campusImg}
                            alt={item.institution.canonical_name}
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              (e.currentTarget.parentElement as HTMLElement).style.display = "none";
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                        </div>
                      )}
                      <div className="px-5 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`rounded-full px-2.5 py-0.5 text-[10px] ${roleStyle.pill}`}>
                            {item.institution.benchmark_role === "own"
                              ? tr("UNIMINUTO (Ancla)", "UNIMINUTO (Anchor)")
                              : labelRole(item.institution.benchmark_role)}
                          </span>
                          {item.is_active && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              {tr("Activo", "Active")}
                            </span>
                          )}
                        </div>
                        <div className="mt-2 text-xs font-semibold text-[#4F5670]">
                          {item.institution.canonical_name} ({item.institution.country_code}
                          {item.institution.city ? ` · ${item.institution.city}` : ""})
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-[#212844]">
                          {item.program_name}
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {sections.map((section, idx) => {
                if (desktopSectionFilter !== "all" && desktopSectionFilter !== idx) return null;
                const visibleRows = onlyPopulated
                  ? section.rows.filter((row) => items.some((item) => row.hasValue(item)))
                  : section.rows;

                if (visibleRows.length === 0) return null;
                const SIcon = section.icon;

                return (
                  <Fragment key={`sec-${section.title}`}>
                    <tr className="border-y border-[#D9DEE8] bg-[#EEF3FA]">
                      <td
                        colSpan={items.length + 1}
                        className="px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-[#00397A]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <SIcon className="h-4 w-4 text-[#004A93]" />
                          {section.title}
                        </span>
                      </td>
                    </tr>
                    {visibleRows.map((row) => (
                      <tr
                        key={row.id}
                        className="border-b border-[#D9DEE8]/70 transition hover:bg-[#F7F9FC]"
                      >
                        <td className="bg-[#FAFBFD] px-5 py-3.5 align-top">
                          <div className="text-xs font-bold text-[#212844]">{row.label}</div>
                          <div className="mt-0.5 text-[11px] text-[#4F5670]">{row.hint}</div>
                        </td>
                        {items.map((item) => (
                          <td
                            key={`${row.id}-${item.id}`}
                            className="border-l border-[#D9DEE8]/70 px-5 py-3.5 align-top"
                          >
                            {row.render(item)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
