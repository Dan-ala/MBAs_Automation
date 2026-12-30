import { useState } from "react";
import {
  BarChart3,
  Compass,
  Database,
  Languages,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CaditPixelMosaic } from "./components/CaditPixelMosaic";
import { LanguageProvider, useI18n } from "./i18n/LanguageContext";
import { ComparePage } from "./pages/ComparePage";
import { DashboardPage } from "./pages/DashboardPage";
import { ExplorerPage } from "./pages/ExplorerPage";
import { SourcesPage } from "./pages/SourcesPage";

type TabKey = "dashboard" | "explorer" | "compare" | "sources";

function AppShell() {
  const { lang, setLang, tr } = useI18n();
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const toggleCompare = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const tabMeta: Record<TabKey, { title: string; subtitle: string }> = {
    dashboard: {
      title: tr("Inteligencia Académica Global", "Global Academic Intelligence"),
      subtitle: tr(
        "Posicionamiento UNIMINUTO frente a oferta nacional e internacional",
        "UNIMINUTO positioning against national and international benchmarks"
      ),
    },
    explorer: {
      title: tr("Explorador de Programas MBA / EMBA", "MBA / EMBA Program Explorer"),
      subtitle: tr(
        "Consulta trazable, filtros de benchmarking y snapshots históricos",
        "Traceable catalog, benchmarking filters, and historical snapshots"
      ),
    },
    compare: {
      title: tr("Comparador Académico Lado a Lado", "Side-by-Side Academic Comparator"),
      subtitle: tr(
        "Análisis comparativo de estructura, duración, acreditaciones y fuentes",
        "Comparative analysis of structure, duration, accreditations, and official sources"
      ),
    },
    sources: {
      title: tr("Gobernanza de Fuentes y Carga Curada", "Source Governance & Curated Ingestion"),
      subtitle: tr(
        "Conectores oficiales (ROR, DEQAR, EU/US), importación CSV y trazabilidad",
        "Official connectors (ROR, DEQAR, EU/US), CSV bulk import, and full traceability"
      ),
    },
  };

  const navItems: {
    key: TabKey;
    label: string;
    mobileLabel: string;
    icon: typeof BarChart3;
    badge?: number;
  }[] = [
    {
      key: "dashboard",
      label: tr("Dashboard Ejecutivo", "Executive Dashboard"),
      mobileLabel: tr("Dashboard", "Dashboard"),
      icon: BarChart3,
    },
    {
      key: "explorer",
      label: tr("Explorador MBA", "MBA Explorer"),
      mobileLabel: tr("Explorador", "Explorer"),
      icon: Compass,
    },
    {
      key: "compare",
      label: tr("Comparador", "Comparator"),
      mobileLabel: tr("Comparar", "Compare"),
      icon: Scale,
      badge: selectedIds.length > 0 ? selectedIds.length : undefined,
    },
    {
      key: "sources",
      label: tr("Fuentes y Carga", "Sources & Data"),
      mobileLabel: tr("Fuentes", "Sources"),
      icon: Database,
    },
  ];

  const meta = tabMeta[activeTab];

  return (
    <div className="flex min-h-screen bg-[#F7F9FC] text-[#212844]">
      {/* Sidebar CADIT */}
      <aside className="relative hidden w-72 shrink-0 flex-col justify-between overflow-y-auto bg-gradient-to-b from-[#212844] via-[#00397A] to-[#004A93] text-white shadow-xl lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div>
          <div className="border-b border-white/10 px-6 py-5">
            <img
              src="/assets/cadit-logo-negativo.svg"
              alt="CADIT UNIMINUTO"
              className="h-9 w-auto"
            />
            <p className="mt-2.5 text-[11px] leading-snug text-[#CBDAF0]">
              {tr(
                "Unidad de Conocimiento, Analítica, Datos, IA y Transformación Digital",
                "Knowledge, Analytics, Data, AI & Digital Transformation Unit"
              )}
            </p>
            <div className="mt-3 flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFD300] px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#212844]">
                <Sparkles className="h-3 w-3" />
                {tr("PILOTO MBA / EMBA", "MBA / EMBA PILOT")}
              </span>
              <span className="text-[11px] font-medium text-[#CBDAF0]">All Masters</span>
            </div>
          </div>

          <nav className="space-y-1.5 px-4 py-6">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-medium transition-all ${
                    active
                      ? "bg-[#FFD300] font-semibold text-[#212844] shadow-md"
                      : "text-[#CBDAF0] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        active ? "bg-[#212844] text-[#FFD300]" : "bg-[#FFD300] text-[#212844]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="relative m-4 overflow-hidden rounded-xl border border-white/15 bg-white/8 p-4 text-xs text-[#CBDAF0]">
          <div className="flex items-center gap-2.5 font-semibold text-white">
            <img
              src="/assets/cadit-buho-negativo.svg"
              alt="Búho CADIT"
              className="h-7 w-7 shrink-0"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#FFD300]" />
                <span>{tr("Trazabilidad Activa", "Active Traceability")}</span>
              </div>
              <span className="text-[10px] font-normal text-[#CBDAF0]/80">
                {tr("Vicerrectoría Académica", "Academic Vice-Rectorate")}
              </span>
            </div>
          </div>
          <p className="mt-2 leading-relaxed text-[#CBDAF0]">
            {tr(
              "Cada registro conserva fuente oficial, URL exacta, fecha de consulta e historial de cambios sin datos inventados.",
              "Every record preserves its official source, exact URL, consultation date, and change history with zero invented data."
            )}
          </p>
          <div className="mt-3 flex justify-end">
            <CaditPixelMosaic variant="sidebar" />
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar Institucional */}
        <header className="sticky top-0 z-20 border-b border-[#D9DEE8] bg-white/95 backdrop-blur-xs">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src="/assets/cadit-icon.svg"
                alt="CADIT"
                className="h-8 w-8 shrink-0 lg:hidden"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-base font-bold tracking-tight text-[#212844] sm:text-lg">
                    {meta.title}
                  </h1>
                </div>
                <p className="hidden text-xs text-[#4F5670] sm:block">{meta.subtitle}</p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
              {/* Switch de idioma ES / EN */}
              <div
                className="inline-flex items-center rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] p-0.5 shadow-2xs"
                role="group"
                aria-label={tr("Seleccionar idioma", "Select language")}
              >
                <span className="hidden items-center pl-2 pr-1 text-[#004A93] sm:inline-flex">
                  <Languages className="h-3.5 w-3.5" />
                </span>
                <button
                  type="button"
                  onClick={() => setLang("es")}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                    lang === "es"
                      ? "bg-[#004A93] text-white shadow-2xs"
                      : "text-[#4F5670] hover:text-[#212844]"
                  }`}
                >
                  ES
                </button>
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                    lang === "en"
                      ? "bg-[#004A93] text-white shadow-2xs"
                      : "text-[#4F5670] hover:text-[#212844]"
                  }`}
                >
                  EN
                </button>
              </div>

              {selectedIds.length > 0 && activeTab !== "compare" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("compare")}
                  className="hidden items-center gap-2 rounded-lg bg-[#FFD300] px-3.5 py-2 text-xs font-bold text-[#212844] shadow-xs transition hover:bg-[#E0A800] lg:inline-flex"
                >
                  <Scale className="h-3.5 w-3.5" />
                  {tr("Comparar seleccionados", "Compare selected")} ({selectedIds.length})
                </button>
              )}

              <div className="hidden items-center gap-3 rounded-xl border border-[#D9DEE8] bg-[#F7F9FC] px-3.5 py-1.5 sm:flex">
                <img
                  src="/assets/uniminuto-logo-horizontal.png"
                  alt="UNIMINUTO"
                  className="h-6 w-auto"
                />
                <span className="h-4 w-px bg-[#D9DEE8]" />
                <img
                  src="/assets/cadit-letras-azul.svg"
                  alt="CADIT"
                  className="h-4 w-auto"
                />
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-24 sm:px-6 lg:py-6 lg:pb-8">
          {activeTab === "dashboard" && (
            <DashboardPage onNavigate={(tab) => setActiveTab(tab)} />
          )}
          {activeTab === "explorer" && (
            <ExplorerPage
              selectedIds={selectedIds}
              onToggleCompare={toggleCompare}
              onClearCompare={() => setSelectedIds([])}
              onGoToCompare={() => setActiveTab("compare")}
            />
          )}
          {activeTab === "compare" && (
            <ComparePage
              selectedIds={selectedIds}
              onToggleCompare={toggleCompare}
              onClearSelection={() => setSelectedIds([])}
              onGoToExplorer={() => setActiveTab("explorer")}
            />
          )}
          {activeTab === "sources" && <SourcesPage />}
        </main>
      </div>

      {/* Barra de navegación inferior fija para celular y tablet */}
      <nav
        aria-label={tr("Navegación móvil", "Mobile navigation")}
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#D9DEE8] bg-white/95 px-2 py-1.5 shadow-[0_-4px_20px_rgba(33,40,68,0.08)] backdrop-blur-md lg:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                active
                  ? "bg-[#004A93]/10 text-[#004A93]"
                  : "text-[#4F5670] hover:text-[#212844]"
              }`}
            >
              <div className="relative">
                <Icon className={`h-4 w-4 ${active ? "text-[#004A93]" : ""}`} />
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FFD300] px-1 text-[9px] font-bold text-[#212844] ring-1 ring-white">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="truncate">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <AppShell />
    </LanguageProvider>
  );
}

export default App;
