import { useState } from "react";
import {
  BarChart3,
  Compass,
  Database,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CaditPixelMosaic } from "./components/CaditPixelMosaic";
import { ComparePage } from "./pages/ComparePage";
import { DashboardPage } from "./pages/DashboardPage";
import { ExplorerPage } from "./pages/ExplorerPage";
import { SourcesPage } from "./pages/SourcesPage";

type TabKey = "dashboard" | "explorer" | "compare" | "sources";

const TAB_META: Record<TabKey, { title: string; subtitle: string }> = {
  dashboard: {
    title: "Inteligencia Académica Global",
    subtitle: "Posicionamiento UNIMINUTO frente a oferta nacional e internacional",
  },
  explorer: {
    title: "Explorador de Programas MBA / EMBA",
    subtitle: "Consulta trazable, filtros de benchmarking y snapshots históricos",
  },
  compare: {
    title: "Comparador Académico Lado a Lado",
    subtitle: "Análisis comparativo de estructura, duración, acreditaciones y fuentes",
  },
  sources: {
    title: "Gobernanza de Fuentes y Carga Curada",
    subtitle: "Conectores oficiales (ROR, DEQAR, EU/US), importación CSV y trazabilidad",
  },
};

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const toggleCompare = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const navItems: { key: TabKey; label: string; icon: typeof BarChart3; badge?: number }[] = [
    { key: "dashboard", label: "Dashboard Ejecutivo", icon: BarChart3 },
    { key: "explorer", label: "Explorador MBA", icon: Compass },
    {
      key: "compare",
      label: "Comparador",
      icon: Scale,
      badge: selectedIds.length > 0 ? selectedIds.length : undefined,
    },
    { key: "sources", label: "Fuentes y Carga", icon: Database },
  ];

  const meta = TAB_META[activeTab];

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
              Unidad de Conocimiento, Analítica, Datos, IA y Transformación Digital
            </p>
            <div className="mt-3 flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFD300] px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#212844]">
                <Sparkles className="h-3 w-3" />
                PILOTO MBA / EMBA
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
                <span>Trazabilidad Activa</span>
              </div>
              <span className="text-[10px] font-normal text-[#CBDAF0]/80">
                Vicerrectoría Académica
              </span>
            </div>
          </div>
          <p className="mt-2 leading-relaxed text-[#CBDAF0]">
            Cada registro conserva fuente oficial, URL exacta, fecha de consulta e historial de
            cambios sin datos inventados.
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
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5">
            <div className="flex items-center gap-3">
              <img
                src="/assets/cadit-icon.svg"
                alt="CADIT"
                className="h-8 w-8 lg:hidden"
              />
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold tracking-tight text-[#212844]">
                    {meta.title}
                  </h1>
                </div>
                <p className="text-xs text-[#4F5670]">{meta.subtitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {selectedIds.length > 0 && activeTab !== "compare" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("compare")}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#FFD300] px-3.5 py-2 text-xs font-bold text-[#212844] shadow-xs transition hover:bg-[#E0A800]"
                >
                  <Scale className="h-3.5 w-3.5" />
                  Comparar seleccionados ({selectedIds.length})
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

          {/* Mobile nav */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-[#D9DEE8] px-4 py-2 lg:hidden">
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    active
                      ? "bg-[#004A93] text-white"
                      : "bg-[#F7F9FC] text-[#4F5670]"
                  }`}
                >
                  {item.label}
                  {item.badge !== undefined ? ` (${item.badge})` : ""}
                </button>
              );
            })}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-6">
          {activeTab === "dashboard" && (
            <DashboardPage onNavigate={(tab) => setActiveTab(tab)} />
          )}
          {activeTab === "explorer" && (
            <ExplorerPage
              selectedIds={selectedIds}
              onToggleCompare={toggleCompare}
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
    </div>
  );
}

export default App;
