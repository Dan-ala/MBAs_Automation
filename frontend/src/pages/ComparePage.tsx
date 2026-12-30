import { Fragment, ReactNode, useEffect, useState } from "react";
import {
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  Compass,
  DollarSign,
  ExternalLink,
  Filter,
  Globe2,
  GraduationCap,
  Lightbulb,
  Plus,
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
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../services/api";
import type { ProgramOffering } from "../types/academic";

interface ComparePageProps {
  selectedIds: string[];
  onToggleCompare: (id: string) => void;
  onClearSelection: () => void;
  onGoToExplorer: () => void;
}

const ROLE_META: Record<
  string,
  { label: string; headerBg: string; borderTop: string; pill: string }
> = {
  own: {
    label: "UNIMINUTO (Ancla)",
    headerBg: "bg-[#FFFDF0]",
    borderTop: "border-t-4 border-t-[#FFD300]",
    pill: "bg-[#FFD300] text-[#212844] font-bold",
  },
  national_competitor: {
    label: "Competidor Nacional",
    headerBg: "bg-[#F7FAFF]",
    borderTop: "border-t-4 border-t-[#004A93]",
    pill: "bg-[#004A93]/10 text-[#004A93] font-semibold",
  },
  international_reference: {
    label: "Referente Internacional",
    headerBg: "bg-[#F7F9FC]",
    borderTop: "border-t-4 border-t-[#212844]",
    pill: "bg-[#212844]/10 text-[#212844] font-semibold",
  },
};

const MODALITY_LABELS: Record<string, string> = {
  online: "Virtual",
  onsite: "Presencial",
  hybrid: "Híbrida",
  executive: "Executive",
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

function buildUniminutoInsights(items: ProgramOffering[]): StrategicInsight[] {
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
      title: "Brecha de acreditación internacional",
      detail: `Los referentes seleccionados cuentan con ${missingAccreds.join(", ")}. Avanzar en acreditaciones internacionales (ej. AMBA / AACSB) fortalecería el posicionamiento de UNIMINUTO.`,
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
        title: "Ventaja en agilidad de titulación",
        detail: `${anchor.program_name} (${ownDur} meses) es más corto que el promedio de las contrapartes (${avgRefDur.toFixed(1)} meses), un atributo atractivo para profesionales activos.`,
        tone: "strength",
      });
    } else if (ownDur > avgRefDur) {
      insights.push({
        title: "Oportunidad de ruta intensiva",
        detail: `El programa ancla dura ${ownDur} meses frente a ${avgRefDur.toFixed(1)} meses en promedio de los referentes. Evaluar rutas aceleradas o microcredenciales intermedias puede aumentar competitividad.`,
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
      title: "Visibilizar indicadores de empleabilidad y perfil de ingreso",
      detail: `Las escuelas referentes publican salario post-MBA, años de experiencia y perfil de cohorte. Incorporar cifras verificadas de empleabilidad e impacto de egresados mejora la propuesta de valor.`,
      tone: "opportunity",
    });
  }

  // 4. Costos y accesibilidad (COP vs COP o internacional)
  const copRefs = refs.filter((r) => r.tuition_amount && r.tuition_currency === "COP");
  if (anchor.tuition_amount && anchor.tuition_currency === "COP" && copRefs.length > 0) {
    const cheapestRef = Math.min(...copRefs.map((r) => Number(r.tuition_amount)));
    if (Number(anchor.tuition_amount) < cheapestRef) {
      insights.push({
        title: "Ventaja competitiva en accesibilidad económica",
        detail: `La matrícula oficial de UNIMINUTO ($${Number(anchor.tuition_amount).toLocaleString("es-CO")} COP por periodo) se mantiene por debajo de la oferta nacional privada comparada.`,
        tone: "strength",
      });
    }
  }

  // 5. Enfoques diferenciales detectados en contrapartes
  const refFocuses = refs
    .map((r) => r.discipline_attributes?.program_focus)
    .filter((v): v is string => Boolean(v));
  if (refFocuses.length > 0) {
    insights.push({
      title: "Focos curriculares a observar en referentes",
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
  const [items, setItems] = useState<ProgramOffering[]>([]);
  const [allOfferings, setAllOfferings] = useState<ProgramOffering[]>([]);
  const [onlyPopulated, setOnlyPopulated] = useState(true);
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
            Aún no has seleccionado programas para comparar
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#4F5670]">
            Elige uno o más programas de UNIMINUTO y compáralos lado a lado frente a referentes
            nacionales e internacionales.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onGoToExplorer}
              className="inline-flex items-center gap-2 rounded-xl bg-[#004A93] px-4 py-2 text-xs font-bold text-white hover:bg-[#00397A]"
            >
              <Compass className="h-4 w-4" />
              Ir al Explorador MBA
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
                Cargar comparativa rápida (UNIMINUTO vs Referente)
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

  const ownCount = items.filter((i) => i.institution.benchmark_role === "own").length;
  const externalCount = items.length - ownCount;
  const countries = [...new Set(items.map((i) => i.institution.country_code))];
  const allAccreds = [...new Set(items.flatMap((i) => i.accreditations))];
  const insights = buildUniminutoInsights(items);

  const sections: {
    title: string;
    icon: typeof GraduationCap;
    rows: CompareRowDef[];
  }[] = [
    {
      title: "1. Perfil General y Vigencia",
      icon: GraduationCap,
      rows: [
        {
          id: "modality",
          label: "Modalidad y Formato",
          hint: "Presencial, virtual, híbrida o executive",
          hasValue: (o) => Boolean(o.modality || o.discipline_attributes?.format_type),
          render: (o) => (
            <div className="space-y-1">
              <span className="inline-block rounded-lg bg-[#004A93]/10 px-2.5 py-0.5 text-xs font-bold text-[#004A93]">
                {o.modality ? MODALITY_LABELS[o.modality] ?? o.modality : "No reportado"}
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
          label: "Idioma",
          hint: "Lengua de instrucción",
          hasValue: (o) => Boolean(o.language),
          render: (o) =>
            o.language ? (
              <span className="font-semibold uppercase text-[#212844]">{o.language}</span>
            ) : (
              <span className="italic text-slate-400">No reportado</span>
            ),
        },
        {
          id: "intake",
          label: "Inicio / Cohorte",
          hint: "Mes de ingreso y tamaño de clase",
          hasValue: (o) =>
            Boolean(o.discipline_attributes?.intake || o.discipline_attributes?.class_size),
          render: (o) => {
            const intake = o.discipline_attributes?.intake;
            const size = o.discipline_attributes?.class_size;
            if (!intake && !size) return <span className="italic text-slate-400">No reportado</span>;
            return (
              <div className="space-y-0.5 text-xs">
                {Boolean(intake) && (
                  <div className="font-semibold text-[#212844]">Inicio: {String(intake)}</div>
                )}
                {size !== undefined && (
                  <div className="inline-flex items-center gap-1 text-[#4F5670]">
                    <Users className="h-3 w-3 text-[#004A93]" />
                    {String(size)} estudiantes
                  </div>
                )}
              </div>
            );
          },
        },
      ],
    },
    {
      title: "2. Estructura Académica y Costos",
      icon: Clock,
      rows: [
        {
          id: "duration",
          label: "Duración",
          hint: "Comparación proporcional en meses",
          hasValue: (o) => o.duration_months !== null,
          render: (o) => {
            if (!o.duration_months) {
              return <span className="italic text-slate-400">No reportado</span>;
            }
            const pct = Math.min(100, Math.round((Number(o.duration_months) / maxDuration) * 100));
            const isOwn = o.institution.benchmark_role === "own";
            return (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#212844]">
                  <span>{o.duration_months} meses</span>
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
          label: "Créditos",
          hint: "Carga académica total",
          hasValue: (o) => o.credits !== null,
          render: (o) => {
            if (!o.credits) return <span className="italic text-slate-400">No reportado</span>;
            const pct = Math.min(100, Math.round((Number(o.credits) / maxCredits) * 100));
            return (
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-[#212844]">{o.credits} créditos</span>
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
          label: "Matrícula / Inversión",
          hint: "Valor oficial publicado sin estimaciones",
          hasValue: (o) =>
            o.tuition_amount !== null || Boolean(o.discipline_attributes?.credit_unit_value_cop),
          render: (o) => {
            const sub = o.discipline_attributes?.subsidized_tuition_cop;
            const unitCredit = o.discipline_attributes?.credit_unit_value_cop;
            if (o.tuition_amount !== null && o.tuition_currency) {
              const periodText =
                o.tuition_period === "per_semester"
                  ? "por semestre / periodo"
                  : o.tuition_period === "per_year"
                    ? "por año"
                    : "programa completo";
              return (
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1 text-sm font-bold tabular-nums text-[#212844]">
                    <DollarSign className="h-3.5 w-3.5 text-[#004A93]" />
                    {Number(o.tuition_amount).toLocaleString("es-CO")} {o.tuition_currency}
                  </div>
                  <div className="text-[11px] text-[#4F5670]">{periodText}</div>
                  {sub !== undefined && (
                    <div className="text-[11px] font-medium text-emerald-700">
                      Con subsidio sede: ${Number(sub).toLocaleString("es-CO")} COP
                    </div>
                  )}
                </div>
              );
            }
            if (unitCredit !== undefined) {
              return (
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-[#212844]">
                    ${Number(unitCredit).toLocaleString("es-CO")} COP / crédito
                  </div>
                  <div className="text-[11px] text-[#4F5670]">Tarifa por crédito</div>
                </div>
              );
            }
            return <span className="italic text-slate-400">No reportado</span>;
          },
        },
        {
          id: "accreditations",
          label: "Acreditaciones",
          hint: "AACSB, AMBA, EQUIS u otras",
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
              <span className="italic text-slate-400">Sin registro internacional</span>
            ),
        },
        {
          id: "specializations",
          label: "Especializaciones / Enfoques",
          hint: "Áreas de profundización",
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
              <span className="italic text-slate-400">No reportado</span>
            ),
        },
      ],
    },
    {
      title: "3. Indicadores de Cohorte y Retorno (Benchmarking MBA)",
      icon: TrendingUp,
      rows: [
        {
          id: "gmat",
          label: "GMAT Promedio",
          hint: "Puntaje promedio de admisión",
          hasValue: (o) => o.discipline_attributes?.average_gmat !== undefined,
          render: (o) =>
            o.discipline_attributes?.average_gmat !== undefined ? (
              <span className="rounded-lg bg-[#004A93]/10 px-2.5 py-1 text-xs font-bold tabular-nums text-[#004A93]">
                {String(o.discipline_attributes.average_gmat)}
              </span>
            ) : (
              <span className="italic text-slate-400">No reportado</span>
            ),
        },
        {
          id: "work_exp",
          label: "Experiencia Laboral",
          hint: "Años requeridos o promedio",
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
                  {String(avg)} años promedio
                </span>
              );
            }
            if (min !== undefined) {
              return <span className="text-xs font-medium text-[#212844]">Mín. {String(min)}</span>;
            }
            return <span className="italic text-slate-400">No reportado</span>;
          },
        },
        {
          id: "salary",
          label: "Salario Promedio Egresados",
          hint: "Compensación reportada post-MBA",
          hasValue: (o) => o.discipline_attributes?.avg_salary_amount !== undefined,
          render: (o) => {
            const sal = o.discipline_attributes?.avg_salary_amount;
            const cur = o.discipline_attributes?.avg_salary_currency;
            if (sal === undefined) return <span className="italic text-slate-400">No reportado</span>;
            return (
              <span className="text-xs font-bold tabular-nums text-emerald-700">
                {Number(sal).toLocaleString("es-CO")} {String(cur || "")}
              </span>
            );
          },
        },
        {
          id: "diversity",
          label: "Internacionales y Mujeres",
          hint: "Composición de la cohorte",
          hasValue: (o) =>
            o.discipline_attributes?.international_students_pct !== undefined ||
            o.discipline_attributes?.women_pct !== undefined,
          render: (o) => {
            const intl = o.discipline_attributes?.international_students_pct;
            const women = o.discipline_attributes?.women_pct;
            if (intl === undefined && women === undefined) {
              return <span className="italic text-slate-400">No reportado</span>;
            }
            return (
              <div className="space-y-2 text-[11px]">
                {intl !== undefined && (
                  <div>
                    <div className="flex justify-between font-semibold text-[#212844]">
                      <span>Internacionales</span>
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
                      <span>Mujeres</span>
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
      title: "4. Enfoque Estratégico (Universidad, Estudiante, Carrera y País)",
      icon: Target,
      rows: [
        {
          id: "university_emphasis",
          label: "Énfasis de la Universidad",
          hint: "Sello o fortaleza institucional",
          hasValue: (o) => Boolean(o.discipline_attributes?.university_emphasis),
          render: (o) =>
            o.discipline_attributes?.university_emphasis ? (
              <p className="text-xs leading-relaxed text-[#212844]">
                {String(o.discipline_attributes.university_emphasis)}
              </p>
            ) : (
              <span className="italic text-slate-400">No reportado</span>
            ),
        },
        {
          id: "student_orientation",
          label: "Orientación al Estudiante",
          hint: "Hacia dónde orienta a sus estudiantes",
          hasValue: (o) => Boolean(o.discipline_attributes?.student_orientation),
          render: (o) =>
            o.discipline_attributes?.student_orientation ? (
              <p className="text-xs leading-relaxed text-[#212844]">
                {String(o.discipline_attributes.student_orientation)}
              </p>
            ) : (
              <span className="italic text-slate-400">No reportado</span>
            ),
        },
        {
          id: "program_focus",
          label: "Enfoque de la Carrera",
          hint: "Propuesta curricular del posgrado",
          hasValue: (o) => Boolean(o.discipline_attributes?.program_focus),
          render: (o) =>
            o.discipline_attributes?.program_focus ? (
              <p className="text-xs leading-relaxed text-[#212844]">
                {String(o.discipline_attributes.program_focus)}
              </p>
            ) : (
              <span className="italic text-slate-400">No reportado</span>
            ),
        },
        {
          id: "country_focus",
          label: "Enfoque del País del Posgrado",
          hint: "Ecosistema económico y académico del país",
          hasValue: (o) => Boolean(o.discipline_attributes?.country_focus),
          render: (o) =>
            o.discipline_attributes?.country_focus ? (
              <p className="text-xs leading-relaxed text-[#212844]">
                {String(o.discipline_attributes.country_focus)}
              </p>
            ) : (
              <span className="italic text-slate-400">No reportado</span>
            ),
        },
      ],
    },
    {
      title: "5. Trazabilidad y Respaldo Oficial",
      icon: ShieldCheck,
      rows: [
        {
          id: "snies",
          label: "Registro Oficial (SNIES)",
          hint: "Código y resolución vigente en Colombia",
          hasValue: (o) => Boolean(o.discipline_attributes?.snies_program_code),
          render: (o) => {
            const code = o.discipline_attributes?.snies_program_code;
            const res = o.discipline_attributes?.snies_resolution;
            if (!code) return <span className="italic text-slate-400">No aplica / N/R</span>;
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
          label: "Fuente y Fecha de Consulta",
          hint: "Enlace directo verificado",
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
                Consultado: {new Date(o.last_consulted_at).toLocaleDateString("es-CO")}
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
                Comparador Analítico ({items.length} programas en evaluación)
              </h2>
              <p className="text-xs text-[#4F5670]">
                {ownCount > 0
                  ? `Contraevaluando ${ownCount} programa(s) ancla de UNIMINUTO frente a ${externalCount} referente(s) en ${countries.join(", ")}.`
                  : `Comparando ${items.length} programas de ${countries.join(", ")}. Agrega un programa de UNIMINUTO para activar el análisis de brechas.`}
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
              {onlyPopulated ? "Solo variables con datos" : "Todas las variables"}
            </button>

            <button
              type="button"
              onClick={onClearSelection}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] px-3 py-2 text-xs font-semibold text-[#212844] hover:bg-slate-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpiar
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
                  title="Quitar de la comparación"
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
                <option value="">Agregar otro programa...</option>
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

      {/* Panel de Oportunidades y Enfoque para UNIMINUTO */}
      {insights.length > 0 && (
        <section className="rounded-2xl border border-[#CBDAF0] bg-gradient-to-r from-[#F7FAFF] to-white p-5 shadow-xs">
          <div className="mb-3 flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-[#E0A800]" />
            <div>
              <h3 className="text-sm font-bold text-[#212844]">
                ¿En qué puede enfocarse o mejorar UNIMINUTO frente a estas contrapartes?
              </h3>
              <p className="text-xs text-[#4F5670]">
                Lectura automática basada exclusivamente en los atributos verificados de la selección actual
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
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
                      ? "Fortaleza"
                      : ins.tone === "opportunity"
                        ? "Oportunidad"
                        : "Enfoque"}
                  </span>
                  <span>{ins.title}</span>
                </div>
                <p className="leading-relaxed text-[#4F5670]">{ins.detail}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Gráfica visual de brechas + Lectura Ejecutiva */}
      {items.length >= 2 && (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="rounded-2xl border border-[#D9DEE8] bg-white p-5 shadow-xs lg:col-span-2">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#212844]">
                  Comparativa Visual de Duración (meses)
                </h3>
                <p className="text-xs text-[#4F5670]">
                  Amarillo: UNIMINUTO · Azul: Referentes externos
                </p>
              </div>
              <BookOpen className="h-4 w-4 text-[#004A93]" />
            </div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D9DEE8" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#212844" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#4F5670" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #D9DEE8",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="duration" name="Meses" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.isOwn ? "#FFD300" : "#004A93"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#D9DEE8] bg-white p-5 shadow-xs">
            <div>
              <span className="inline-block rounded-full bg-[#004A93]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#004A93]">
                Resumen de Selección
              </span>
              <h3 className="mt-2 text-sm font-bold text-[#212844]">
                Qué estás comparando aquí
              </h3>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#4F5670]">
                <li className="flex items-start gap-2">
                  <Globe2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#004A93]" />
                  <span>
                    <strong className="text-[#212844]">Cobertura:</strong> {countries.length} país(es)
                    ({countries.join(", ")}).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Award className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E0A800]" />
                  <span>
                    <strong className="text-[#212844]">Acreditaciones:</strong>{" "}
                    {allAccreds.length > 0 ? allAccreds.join(", ") : "Sin sellos registrados en selección"}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>
                    <strong className="text-[#212844]">Trazabilidad:</strong> Todos los programas
                    tienen fuente verificada e historial de cambios.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Matriz Agrupada por Bloques */}
      <div className="overflow-x-auto rounded-2xl border border-[#D9DEE8] bg-white shadow-xs">
        <table className="min-w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#D9DEE8]">
              <th className="w-60 bg-[#212844] px-5 py-4 text-left text-xs font-bold uppercase tracking-wider text-white">
                Criterio de Benchmarking
              </th>
              {items.map((item) => {
                const role =
                  ROLE_META[item.institution.benchmark_role] ?? ROLE_META.international_reference;
                return (
                  <th
                    key={item.id}
                    className={`min-w-[240px] border-l border-[#D9DEE8] px-5 py-4 text-left align-top ${role.headerBg} ${role.borderTop}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] ${role.pill}`}>
                        {role.label}
                      </span>
                      {item.is_active && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Activo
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
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {sections.map((section) => {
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
  );
}
