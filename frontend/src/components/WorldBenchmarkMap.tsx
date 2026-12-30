import { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Clock,
  Compass,
  Crosshair,
  DollarSign,
  ExternalLink,
  FilterX,
  Globe2,
  GripHorizontal,
  History,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Paperclip,
  Plus,
  Scale,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import worldGlobeGeo from "../data/worldGlobeGeo.json";
import { useI18n } from "../i18n/LanguageContext";
import type { ProgramOffering } from "../types/academic";

interface GlobeCountry {
  iso: string;
  name: string;
  cont: string;
  rings: [number, number][][];
}

const COUNTRIES = worldGlobeGeo as GlobeCountry[];
const DEG2RAD = Math.PI / 180;
const EARTH_RADIUS_KM = 6371;
const BOGOTA_LAT = 4.71;
const BOGOTA_LON = -74.07;

type ViewModePreset = "bogota" | "eu" | "na" | "co";
type LensMode = "country_focus" | "tuition" | "duration" | "accreditation";
type CardTab = "metrics" | "focus";

interface AzimuthalCamera {
  key: ViewModePreset;
  label: string;
  centerLat: number;
  centerLon: number;
  maxDistKm: number;
  showRings: boolean;
}

const VIEW_CAMERAS: Record<ViewModePreset, AzimuthalCamera> = {
  bogota: {
    key: "bogota",
    label: "Vista Azimutal (Bogotá)",
    centerLat: BOGOTA_LAT,
    centerLon: BOGOTA_LON,
    maxDistKm: 11200,
    showRings: true,
  },
  eu: {
    key: "eu",
    label: "Enfocar Europa",
    centerLat: 47.8,
    centerLon: 5.5,
    maxDistKm: 1950,
    showRings: false,
  },
  na: {
    key: "na",
    label: "Enfocar Norteamérica",
    centerLat: 33.5,
    centerLon: -98.0,
    maxDistKm: 3400,
    showRings: false,
  },
  co: {
    key: "co",
    label: "Enfocar Colombia",
    centerLat: 5.2,
    centerLon: -74.5,
    maxDistKm: 1150,
    showRings: false,
  },
};

const VIEW_CAMERA_LABELS_EN: Record<ViewModePreset, string> = {
  bogota: "Azimuthal View (Bogotá)",
  eu: "Focus Europe",
  na: "Focus North America",
  co: "Focus Colombia",
};

const LENS_OPTIONS: { key: LensMode; labelEs: string; labelEn: string }[] = [
  { key: "country_focus", labelEs: "Red Global & Enfoque", labelEn: "Global Network & Focus" },
  { key: "tuition", labelEs: "Por Matrícula", labelEn: "By Tuition" },
  { key: "duration", labelEs: "Por Duración", labelEn: "By Duration" },
  { key: "accreditation", labelEs: "Triple Corona & GMAT", labelEn: "Triple Crown & GMAT" },
];

const COUNTRY_NAMES: Record<string, string> = {
  CO: "Colombia",
  DE: "Alemania",
  FR: "Francia",
  ES: "España",
  NL: "Países Bajos",
  US: "Estados Unidos",
  MX: "México",
};

const COUNTRY_CENTERS: Record<string, [number, number]> = {
  CO: [4.71, -74.07],
  DE: [51.1, 10.4],
  FR: [46.6, 2.2],
  ES: [40.4, -3.7],
  NL: [52.1, 5.3],
  US: [38.5, -98.0],
  MX: [23.6, -102.5],
};

const CITY_COORDS: Record<string, [number, number]> = {
  bogota: [4.71, -74.07],
  medellin: [6.24, -75.58],
  monterrey: [25.68, -100.31],
  berkeley: [37.87, -122.27],
  madrid: [40.42, -3.7],
  barcelona: [41.39, 2.17],
  rotterdam: [51.92, 4.48],
  berlin: [52.52, 13.4],
  "frankfurt am main": [50.11, 8.68],
  mannheim: [49.49, 8.47],
  cologne: [50.94, 6.96],
  leipzig: [51.34, 12.37],
  bremen: [53.08, 8.8],
  pforzheim: [48.89, 8.7],
  reutlingen: [48.49, 9.21],
  "oestrich-winkel": [50.01, 8.03],
  gengenbach: [48.4, 8.01],
  esslingen: [48.74, 9.31],
  vallendar: [50.4, 7.62],
  paris: [48.86, 2.35],
  lyon: [45.76, 4.84],
  grenoble: [45.19, 5.72],
  lille: [50.63, 3.06],
  nantes: [47.22, -1.55],
  bordeaux: [44.84, -0.58],
  fontainebleau: [48.4, 2.7],
  "sophia antipolis": [43.62, 7.05],
};

const MODALITY_LABELS: Record<string, string> = {
  online: "Virtual",
  onsite: "Presencial",
  hybrid: "Híbrida",
  executive: "Executive",
};

function resolveCoords(o: ProgramOffering): [number, number] {
  const cityRaw = (o.institution.city || "").toLowerCase();
  const nameRaw = o.institution.canonical_name.toLowerCase();
  const cityClean = cityRaw
    .replace("cedex 01", "")
    .replace("cedex 11", "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

  if (cityClean && CITY_COORDS[cityClean]) return CITY_COORDS[cityClean];
  if (nameRaw.includes("whu")) return CITY_COORDS.vallendar;
  if (nameRaw.includes("esslingen")) return CITY_COORDS.esslingen;
  if (nameRaw.includes("hwr") || nameRaw.includes("berlin")) return CITY_COORDS.berlin;
  if (nameRaw.includes("audencia")) return CITY_COORDS.nantes;
  if (nameRaw.includes("edhec") || nameRaw.includes("ieseg") || nameRaw.includes("iÉseg")) {
    return CITY_COORDS.lille;
  }
  if (nameRaw.includes("essec") || nameRaw.includes("paris")) return CITY_COORDS.paris;
  if (nameRaw.includes("insead")) return CITY_COORDS.fontainebleau;
  if (nameRaw.includes("kedge")) return CITY_COORDS.bordeaux;
  if (nameRaw.includes("skema")) return CITY_COORDS["sophia antipolis"];
  if (nameRaw.includes("grenoble")) return CITY_COORDS.grenoble;
  return COUNTRY_CENTERS[o.institution.country_code] || [20, 0];
}

function greatCircleDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const p1 = lat1 * DEG2RAD;
  const p2 = lat2 * DEG2RAD;
  const dLam = (lon2 - lon1) * DEG2RAD;
  const cosC = Math.max(
    -1,
    Math.min(1, Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dLam))
  );
  return Math.round(EARTH_RADIUS_KM * Math.acos(cosC));
}

function azimuthalProject(
  lat: number,
  lon: number,
  cLat: number,
  cLon: number,
  cx: number,
  cy: number,
  pxPerRad: number
): { x: number; y: number; c: number } {
  const phi = lat * DEG2RAD;
  const lam = lon * DEG2RAD;
  const phi0 = cLat * DEG2RAD;
  const lam0 = cLon * DEG2RAD;
  const dLam = lam - lam0;

  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const sinPhi0 = Math.sin(phi0);
  const cosPhi0 = Math.cos(phi0);
  const cosDLam = Math.cos(dLam);

  const cosC = Math.max(-1, Math.min(1, sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosDLam));
  const c = Math.acos(cosC);
  const sinC = Math.sin(c);
  const k = c < 1e-6 || Math.abs(sinC) < 1e-6 ? 1 : c / sinC;

  const nx = k * cosPhi * Math.sin(dLam);
  const ny = k * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosDLam);

  return {
    x: cx + nx * pxPerRad,
    y: cy - ny * pxPerRad,
    c,
  };
}

function shortSchoolLabel(o: ProgramOffering): string {
  const base = o.institution.short_name || o.institution.canonical_name;
  return base
    .replace("Business School", "")
    .replace("Graduate School of Management", "")
    .replace("University of Applied Sciences", "")
    .replace("School of Management", "")
    .replace("- Universidad de Navarra", "")
    .split("(")[0]
    .trim()
    .slice(0, 20);
}

function approxTuitionUsd(o: ProgramOffering): number {
  if (o.tuition_amount === null) return 0;
  const amt = Number(o.tuition_amount);
  if (o.tuition_currency === "COP") return amt / 4200;
  if (o.tuition_currency === "EUR") return amt * 1.08;
  return amt;
}

interface WorldBenchmarkMapProps {
  offerings: ProgramOffering[];
  selectedIds: string[];
  onToggleCompare: (id: string) => void;
  onOpenDetail: (item: ProgramOffering) => void;
  hasParentFilters?: boolean;
  onResetParentFilters?: () => void;
}

export function WorldBenchmarkMap({
  offerings,
  selectedIds,
  onToggleCompare,
  onOpenDetail,
  hasParentFilters = false,
  onResetParentFilters,
}: WorldBenchmarkMapProps) {
  const {
    lang,
    tr,
    labelCountry,
    labelModality,
    translateAxis,
    formatNumber,
  } = useI18n();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({ width: 920, height: 560 });

  const [viewPreset, setViewPreset] = useState<ViewModePreset>("bogota");
  const [zoomMult, setZoomMult] = useState(1.0);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [lens, setLens] = useState<LensMode>("country_focus");
  const [activeCountry, setActiveCountry] = useState<string>("");
  const [cardTab, setCardTab] = useState<CardTab>("metrics");
  const [mobileDeckTab, setMobileDeckTab] = useState<"ref" | "own">("ref");
  const [showAllGallery, setShowAllGallery] = useState(false);

  // Clean non-saturated initial state: compact pills by default, expand & drag on demand
  const [ownExpanded, setOwnExpanded] = useState(false);
  const [refExpanded, setRefExpanded] = useState(false);
  const [ownPos, setOwnPos] = useState({ x: 16, y: 310 });
  const [refPos, setRefPos] = useState({ x: 580, y: 16 });

  const mapDragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const cardDragRef = useRef<{
    target: "own" | "ref" | null;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ target: null, startX: 0, startY: 0, origX: 0, origY: 0 });

  const ownOfferings = useMemo(
    () => offerings.filter((o) => o.institution.benchmark_role === "own"),
    [offerings]
  );
  const externalOfferings = useMemo(
    () => offerings.filter((o) => o.institution.benchmark_role !== "own"),
    [offerings]
  );

  const [activeOwnId, setActiveOwnId] = useState<string | null>(ownOfferings[0]?.id ?? null);
  const [selectedRefId, setSelectedRefId] = useState<string | null>(
    externalOfferings.find((o) => o.institution.short_name === "ESMT")?.id ??
      externalOfferings.find((o) => o.institution.country_code === "FR")?.id ??
      externalOfferings[0]?.id ??
      null
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const isCompactMap = stageSize.width < 680;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 120) {
        const w = Math.round(r.width);
        const h = w < 680 ? 350 : 570;
        setStageSize({ width: w, height: h });
        setOwnPos((p) => ({
          x: Math.min(Math.max(12, p.x), Math.max(12, w - 255)),
          y: Math.min(Math.max(52, h - 250), Math.max(52, p.y)),
        }));
        setRefPos((p) => ({
          x: Math.min(Math.max(12, w - 328), Math.max(12, p.x)),
          y: Math.min(Math.max(16, p.y), Math.max(16, h - 320)),
        }));
      }
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const camera = VIEW_CAMERAS[viewPreset];
  const cx = stageSize.width / 2 + panOffset.x;
  const cy = stageSize.height / 2 + panOffset.y;
  const diskRadius = Math.min(stageSize.width, stageSize.height) * 0.44;
  const effectiveMaxRad = camera.maxDistKm / zoomMult / EARTH_RADIUS_KM;
  const pxPerRad = diskRadius / effectiveMaxRad;

  const resetCameraTo = (preset: ViewModePreset) => {
    setViewPreset(preset);
    setZoomMult(1.0);
    setPanOffset({ x: 0, y: 0 });
  };

  const countryStats = useMemo(() => {
    const map = new Map<
      string,
      { count: number; tripleCrown: number; avgDuration: number | null; countryFocus: string | null }
    >();
    const grouped = new Map<string, ProgramOffering[]>();
    offerings.forEach((o) => {
      const cc = o.institution.country_code;
      if (!grouped.has(cc)) grouped.set(cc, []);
      grouped.get(cc)!.push(o);
    });
    grouped.forEach((list, cc) => {
      const durs = list.map((i) => Number(i.duration_months)).filter((n) => !Number.isNaN(n) && n > 0);
      const focus =
        list
          .map((i) => i.discipline_attributes?.country_focus)
          .find((v): v is string => Boolean(v)) ?? null;
      map.set(cc, {
        count: list.length,
        tripleCrown: list.filter((i) => i.accreditations.length >= 3).length,
        avgDuration:
          durs.length > 0
            ? Math.round((durs.reduce((a, b) => a + b, 0) / durs.length) * 10) / 10
            : null,
        countryFocus: focus,
      });
    });
    return map;
  }, [offerings]);

  const azimuthalCountries = useMemo(() => {
    return COUNTRIES.map((country) => {
      const paths: string[] = [];
      for (const ring of country.rings) {
        if (ring.length < 3) continue;
        const pts = ring.map(([lon, lat]) =>
          azimuthalProject(lat, lon, camera.centerLat, camera.centerLon, cx, cy, pxPerRad)
        );
        if (pts.every((p) => p.c > effectiveMaxRad * 1.25)) continue;
        let wraps = false;
        for (let i = 1; i < pts.length; i++) {
          if (Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) > diskRadius * 0.72) {
            wraps = true;
            break;
          }
        }
        if (wraps) continue;
        const cmds = [`M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`];
        for (let i = 1; i < pts.length; i++) {
          cmds.push(`L${pts[i].x.toFixed(1)},${pts[i].y.toFixed(1)}`);
        }
        cmds.push("Z");
        paths.push(cmds.join(""));
      }
      return {
        iso: country.iso,
        name: country.name,
        d: paths.join(" "),
        hasData: countryStats.has(country.iso),
        isColombia: country.iso === "CO",
      };
    }).filter((c) => c.d);
  }, [camera, cx, cy, pxPerRad, effectiveMaxRad, diskRadius, countryStats]);

  const graticulePaths = useMemo(() => {
    const lines: string[] = [];
    for (let lat = -60; lat <= 60; lat += 30) {
      const segs: string[] = [];
      for (let lon = -180; lon <= 180; lon += 6) {
        const p = azimuthalProject(lat, lon, camera.centerLat, camera.centerLon, cx, cy, pxPerRad);
        if (p.c <= effectiveMaxRad * 1.15) {
          segs.push(`${segs.length === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`);
        } else if (segs.length > 0) {
          lines.push(segs.join(""));
          segs.length = 0;
        }
      }
      if (segs.length > 1) lines.push(segs.join(""));
    }
    for (let lon = -150; lon <= 180; lon += 30) {
      const segs: string[] = [];
      for (let lat = -80; lat <= 80; lat += 5) {
        const p = azimuthalProject(lat, lon, camera.centerLat, camera.centerLon, cx, cy, pxPerRad);
        if (p.c <= effectiveMaxRad * 1.15) {
          segs.push(`${segs.length === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`);
        } else if (segs.length > 0) {
          lines.push(segs.join(""));
          segs.length = 0;
        }
      }
      if (segs.length > 1) lines.push(segs.join(""));
    }
    return lines;
  }, [camera, cx, cy, pxPerRad, effectiveMaxRad]);

  const projectedPins = useMemo(() => {
    const coordGroups = new Map<string, number>();
    return offerings
      .map((o) => {
        const [baseLat, baseLon] = resolveCoords(o);
        const bucket = `${baseLat.toFixed(1)},${baseLon.toFixed(1)}`;
        const idx = coordGroups.get(bucket) ?? 0;
        coordGroups.set(bucket, idx + 1);

        const pos = azimuthalProject(
          baseLat,
          baseLon,
          camera.centerLat,
          camera.centerLon,
          cx,
          cy,
          pxPerRad
        );
        const angle = idx * 2.15;
        const spreadPx =
          idx === 0
            ? 0
            : viewPreset === "bogota" && zoomMult <= 1.1
              ? 3.5
              : 13 + Math.floor(idx / 3) * 8;
        const x = pos.x + Math.cos(angle) * spreadPx;
        const y = pos.y + Math.sin(angle) * spreadPx;
        const distFromDiskCenter = Math.hypot(x - cx, y - cy);
        const distKm = greatCircleDistanceKm(BOGOTA_LAT, BOGOTA_LON, baseLat, baseLon);

        return {
          offering: o,
          x,
          y,
          distKm,
          visible:
            viewPreset === "bogota"
              ? distFromDiskCenter <= diskRadius + 6
              : x >= 12 && x <= stageSize.width - 12 && y >= 12 && y <= stageSize.height - 12,
        };
      })
      .filter((p) => p.visible);
  }, [offerings, camera, cx, cy, pxPerRad, viewPreset, zoomMult, diskRadius, stageSize]);

  const bogotaProj = azimuthalProject(
    BOGOTA_LAT,
    BOGOTA_LON,
    camera.centerLat,
    camera.centerLon,
    cx,
    cy,
    pxPerRad
  );

  const activeOwn = offerings.find((o) => o.id === activeOwnId) ?? ownOfferings[0] ?? null;
  const activeRef = offerings.find((o) => o.id === selectedRefId) ?? externalOfferings[0] ?? null;
  const activeRefPin = projectedPins.find((p) => p.offering.id === activeRef?.id) ?? null;
  const hoveredPin = projectedPins.find((p) => p.offering.id === hoveredId) ?? null;

  const distanceRingsKm = [2500, 5000, 7500, 10000];

  const listOfferings = useMemo(() => {
    const base = activeCountry
      ? externalOfferings.filter((o) => o.institution.country_code === activeCountry)
      : externalOfferings;
    return [...base].sort((a, b) => {
      if (lens === "tuition") return approxTuitionUsd(b) - approxTuitionUsd(a);
      if (lens === "duration") return Number(b.duration_months || 0) - Number(a.duration_months || 0);
      if (lens === "accreditation") return b.accreditations.length - a.accreditations.length;
      return 0;
    });
  }, [externalOfferings, activeCountry, lens]);

  const refAttrs = activeRef?.discipline_attributes || {};
  const refCampusImg = refAttrs.campus_image_url ? String(refAttrs.campus_image_url) : null;
  const ownAttrs = activeOwn?.discipline_attributes || {};
  const ownCampusImg = ownAttrs.campus_image_url ? String(ownAttrs.campus_image_url) : null;

  const startCardDrag = (target: "own" | "ref", e: React.PointerEvent) => {
    e.stopPropagation();
    const orig = target === "own" ? ownPos : refPos;
    cardDragRef.current = {
      target,
      startX: e.clientX,
      startY: e.clientY,
      origX: orig.x,
      origY: orig.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const moveCardDrag = (e: React.PointerEvent) => {
    if (!cardDragRef.current.target) return;
    e.stopPropagation();
    const dx = e.clientX - cardDragRef.current.startX;
    const dy = e.clientY - cardDragRef.current.startY;
    const maxW = cardDragRef.current.target === "own" ? 248 : 316;
    const maxH = cardDragRef.current.target === "own" ? 210 : 280;
    const nx = Math.max(8, Math.min(stageSize.width - maxW, cardDragRef.current.origX + dx));
    const ny = Math.max(8, Math.min(stageSize.height - maxH, cardDragRef.current.origY + dy));
    if (cardDragRef.current.target === "own") setOwnPos({ x: nx, y: ny });
    else setRefPos({ x: nx, y: ny });
  };

  const endCardDrag = () => {
    cardDragRef.current.target = null;
  };

  return (
    <div className="space-y-4">
      {/* Barra superior limpia: Filtro de países y lente */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D9DEE8] bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-bold text-[#212844]">
            <Globe2 className="h-4 w-4 text-[#004A93]" />
            {tr("Países:", "Countries:")}
          </span>
          <button
            type="button"
            onClick={() => setActiveCountry("")}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              !activeCountry
                ? "bg-[#212844] text-white"
                : "border border-[#D9DEE8] bg-[#F7F9FC] text-[#4F5670] hover:border-[#004A93]"
            }`}
          >
            {tr("Todos", "All")} ({externalOfferings.length})
          </button>
          {Array.from(countryStats.entries())
            .filter(([cc]) => cc !== "CO")
            .map(([cc, st]) => {
              const active = activeCountry === cc;
              return (
                <button
                  key={cc}
                  type="button"
                  onClick={() => {
                    const next = active ? "" : cc;
                    setActiveCountry(next);
                    if (next) {
                      const first = externalOfferings.find((o) => o.institution.country_code === next);
                      if (first) setSelectedRefId(first.id);
                      if (["DE", "FR", "ES", "NL"].includes(next)) {
                        resetCameraTo("eu");
                      } else if (["US", "MX"].includes(next)) {
                        resetCameraTo("na");
                      }
                    }
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-[#004A93] text-white"
                      : "border border-[#D9DEE8] bg-[#F7F9FC] text-[#4F5670] hover:border-[#004A93]"
                  }`}
                >
                  {labelCountry(cc)} ({st.count})
                </button>
              );
            })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {LENS_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setLens(opt.key)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                lens === opt.key
                  ? "bg-[#FFD300] font-bold text-[#212844]"
                  : "bg-[#F7F9FC] text-[#4F5670] hover:text-[#004A93]"
              }`}
            >
              {lang === "en" ? opt.labelEn : opt.labelEs}
            </button>
          ))}

          {(activeCountry ||
            lens !== "country_focus" ||
            viewPreset !== "bogota" ||
            zoomMult !== 1 ||
            panOffset.x !== 0 ||
            panOffset.y !== 0 ||
            hasParentFilters) && (
            <button
              type="button"
              onClick={() => {
                setActiveCountry("");
                setLens("country_focus");
                resetCameraTo("bogota");
                onResetParentFilters?.();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E11D48]/30 bg-[#FFF1F2] px-2.5 py-1 text-[11px] font-bold text-[#BE123C] transition hover:border-[#E11D48] hover:bg-[#FFE4E6]"
              title={tr("Limpiar filtros del mapa y del explorador", "Clear map and explorer filters")}
            >
              <FilterX className="h-3.5 w-3.5" />
              {tr("Limpiar filtros", "Clear filters")}
            </button>
          )}
        </div>
      </div>

      {/* Escenario Azimutal Navegable (Arrastrar mapa + Tarjetas minimizables y movibles) */}
      <div
        ref={stageRef}
        className="relative overflow-hidden rounded-2xl border border-[#D9DEE8] bg-[#F7F6F1] shadow-xs"
        style={{ height: `${stageSize.height}px` }}
      >
        <svg
          viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
          className="h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
          role="img"
          aria-label="UNIMINUTO Red Global Proyección Azimutal"
          onPointerDown={(e) => {
            mapDragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
            (e.currentTarget as Element).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!mapDragRef.current.active) return;
            const dx = e.clientX - mapDragRef.current.lastX;
            const dy = e.clientY - mapDragRef.current.lastY;
            mapDragRef.current.lastX = e.clientX;
            mapDragRef.current.lastY = e.clientY;
            setPanOffset((prev) => ({
              x: Math.max(-360, Math.min(360, prev.x + dx)),
              y: Math.max(-260, Math.min(260, prev.y + dy)),
            }));
          }}
          onPointerUp={() => {
            mapDragRef.current.active = false;
          }}
        >
          <defs>
            <clipPath id="azDiskClip">
              {viewPreset === "bogota" ? (
                <circle cx={cx} cy={cy} r={diskRadius} />
              ) : (
                <rect x={0} y={0} width={stageSize.width} height={stageSize.height} />
              )}
            </clipPath>
            <radialGradient id="azOcean" cx="50%" cy="48%" r="55%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="75%" stopColor="#F5F4EE" />
              <stop offset="100%" stopColor="#EAE8DF" />
            </radialGradient>
            <filter id="cardDrop" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#212844" floodOpacity="0.22" />
            </filter>
          </defs>

          {camera.showRings &&
            [1.18, 1.38].map((mult, idx) => (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r={diskRadius * mult}
                fill="none"
                stroke="#DCD8CA"
                strokeWidth="0.9"
              />
            ))}

          <line x1={0} y1={cy} x2={stageSize.width} y2={cy} stroke="#DDD9CC" strokeWidth="0.9" />
          <line x1={cx} y1={0} x2={cx} y2={stageSize.height} stroke="#DDD9CC" strokeWidth="0.9" />

          {viewPreset === "bogota" && (
            <circle
              cx={cx}
              cy={cy}
              r={diskRadius}
              fill="url(#azOcean)"
              stroke="#C5C0B0"
              strokeWidth="1.2"
            />
          )}

          <g clipPath="url(#azDiskClip)">
            <g>
              {graticulePaths.map((d, idx) => (
                <path key={idx} d={d} fill="none" stroke="#DFDCD0" strokeWidth="0.7" />
              ))}
            </g>

            <g>
              {azimuthalCountries.map((c, idx) => {
                const isFocused = c.iso === activeCountry;
                const fill = c.isColombia
                  ? "#FFD300"
                  : isFocused && c.hasData
                    ? "#004A93"
                    : c.hasData
                      ? "#D3E0EE"
                      : "#EBE8DF";
                const stroke = c.isColombia
                  ? "#B89500"
                  : c.hasData
                    ? "#7898BD"
                    : "#CEC9BA";
                return (
                  <path
                    key={`${c.iso}-${idx}`}
                    d={c.d}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={c.hasData ? 1.05 : 0.75}
                    className={
                      c.hasData
                        ? "cursor-pointer transition-colors hover:fill-[#9EC0E6]"
                        : undefined
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!c.hasData) return;
                      if (c.iso === "CO") {
                        resetCameraTo("co");
                        setActiveCountry("");
                        setOwnExpanded(true);
                      } else {
                        setActiveCountry(c.iso);
                        const first = externalOfferings.find(
                          (o) => o.institution.country_code === c.iso
                        );
                        if (first) {
                          setSelectedRefId(first.id);
                          setRefExpanded(true);
                        }
                      }
                    }}
                  >
                    <title>{c.name}</title>
                  </path>
                );
              })}
            </g>

            {camera.showRings &&
              distanceRingsKm.map((km) => {
                const rPx = (km / EARTH_RADIUS_KM) * pxPerRad;
                if (rPx > diskRadius + 5) return null;
                return (
                  <g key={km}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={rPx}
                      fill="none"
                      stroke="#BDB7A7"
                      strokeWidth="0.9"
                      strokeDasharray={km === 10000 ? undefined : "4 3"}
                    />
                    <text
                      x={cx + rPx * 0.45}
                      y={cy + rPx * 0.87}
                      fontSize="10"
                      fontWeight="600"
                      fill="#706B5E"
                    >
                      {km.toLocaleString("en-US")} km
                    </text>
                  </g>
                );
              })}

            {projectedPins
              .filter((p) => p.offering.institution.benchmark_role !== "own")
              .map((pin) => {
                const isSelected = activeRef?.id === pin.offering.id;
                const isSameCountry =
                  activeCountry && pin.offering.institution.country_code === activeCountry;
                if (!isSelected && !isSameCountry && viewPreset !== "bogota") return null;
                return (
                  <line
                    key={`ray-${pin.offering.id}`}
                    x1={bogotaProj.x}
                    y1={bogotaProj.y}
                    x2={pin.x}
                    y2={pin.y}
                    stroke={isSelected ? "#00397A" : "#647B99"}
                    strokeWidth={isSelected ? 1.8 : 0.9}
                    strokeOpacity={isSelected ? 0.9 : 0.42}
                  />
                );
              })}
          </g>

          {(viewPreset === "bogota" || viewPreset === "co") && (
            <g
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                setOwnExpanded((v) => !v);
                setMobileDeckTab("own");
              }}
            >
              <circle cx={bogotaProj.x} cy={bogotaProj.y} r={14} fill="#FFD300" fillOpacity={0.35} />
              <circle
                cx={bogotaProj.x}
                cy={bogotaProj.y}
                r={7.5}
                fill="#FFD300"
                stroke="#FFFFFF"
                strokeWidth={2.5}
              />
              <text
                x={bogotaProj.x + 14}
                y={bogotaProj.y - 1}
                fontSize="11.5"
                fontWeight="800"
                fill="#212844"
              >
                BOGOTÁ, COLOMBIA
              </text>
              <text x={bogotaProj.x + 14} y={bogotaProj.y + 12} fontSize="10" fill="#4F5670">
                UNIMINUTO (Ancla)
              </text>
            </g>
          )}

          {/* Marcadores clicables */}
          <g>
            {projectedPins.map((pin) => {
              const isOwn = pin.offering.institution.benchmark_role === "own";
              if (isOwn && viewPreset === "bogota") return null;
              const isNat = pin.offering.institution.benchmark_role === "national_competitor";
              const isSelected = activeRef?.id === pin.offering.id || activeOwn?.id === pin.offering.id;
              const isHovered = hoveredId === pin.offering.id;
              const fill = isOwn ? "#FFD300" : isNat ? "#3D7CC9" : "#1E3A6D";
              const scale = isSelected || isHovered ? 1.25 : 0.92;

              return (
                <g
                  key={pin.offering.id}
                  transform={`translate(${pin.x}, ${pin.y}) scale(${scale})`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredId(pin.offering.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isOwn) {
                      setActiveOwnId(pin.offering.id);
                      setOwnExpanded(true);
                      setMobileDeckTab("own");
                    } else {
                      setSelectedRefId(pin.offering.id);
                      setRefExpanded(true);
                      setMobileDeckTab("ref");
                    }
                    setCardTab("metrics");
                  }}
                >
                  {isSelected && (
                    <circle cx={0} cy={-8} r={11} fill="#FFD300" fillOpacity={0.35} />
                  )}
                  <path
                    d="M0,0 C-5,-7 -8,-11 -8,-15 A8,8 0 1,1 8,-15 C8,-11 5,-7 0,0 Z"
                    fill={fill}
                    stroke="#FFFFFF"
                    strokeWidth="1.4"
                    filter="url(#cardDrop)"
                  />
                  <circle cx={0} cy={-15} r={2.6} fill="#FFFFFF" />
                </g>
              );
            })}
          </g>

          {/* Línea conectora dinámica hacia la postal derecha cuando está expandida */}
          {!isCompactMap && refExpanded && activeRefPin && stageSize.width >= 720 && (
            <line
              x1={activeRefPin.x}
              y1={activeRefPin.y - 12}
              x2={refPos.x + 150}
              y2={refPos.y + 60}
              stroke="#004A93"
              strokeWidth="1.2"
              strokeDasharray="4 3"
              strokeOpacity="0.6"
            />
          )}
        </svg>

        {/* Título editorial arriba izquierda */}
        <div className="pointer-events-none absolute top-3 left-3.5 max-w-[230px] sm:top-4 sm:left-5 sm:max-w-xs">
          <div className="text-sm font-extrabold tracking-tight text-[#212844] sm:text-xl">
            UNIMINUTO | <span className="text-[#004A93]">{tr("RED GLOBAL", "GLOBAL NETWORK")}</span>
          </div>
          <div className="text-[11px] font-bold text-[#212844] sm:text-xs">
            {lang === "en" ? VIEW_CAMERA_LABELS_EN[camera.key] : camera.label} ·{" "}
            {tr("Arrastra para mover el mapa", "Drag to pan map")}
          </div>
        </div>

        {/* UNIMINUTO: Solo flotante en escritorio; en móvil vive limpio debajo del mapa */}
        {!isCompactMap && activeOwn &&
          (!ownExpanded ? (
            <button
              type="button"
              onClick={() => setOwnExpanded(true)}
              className="absolute bottom-4 left-4 z-20 inline-flex items-center gap-2 rounded-full border border-[#D4AD00] bg-white/95 py-1.5 pr-3 pl-1.5 text-xs font-bold text-[#212844] shadow-md backdrop-blur-xs transition hover:scale-102 hover:bg-[#FFFDF0]"
            >
              {ownCampusImg && (
                <img
                  src={ownCampusImg}
                  alt=""
                  className="h-6 w-6 rounded-full object-cover ring-1 ring-[#FFD300]"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              )}
              <span>UNIMINUTO Bogotá (0 km)</span>
              <Maximize2 className="h-3.5 w-3.5 text-[#004A93]" />
            </button>
          ) : (
            <div
              style={{
                left: `${Math.min(ownPos.x, Math.max(8, stageSize.width - 252))}px`,
                top: `${ownPos.y}px`,
              }}
              className="absolute z-20 w-60 overflow-hidden rounded-xl border border-[#D9DEE8] bg-white shadow-xl"
            >
              {/* Barra arrastrable y controles minimizar/cerrar */}
              <div
                onPointerDown={(e) => startCardDrag("own", e)}
                onPointerMove={moveCardDrag}
                onPointerUp={endCardDrag}
                className="flex cursor-move items-center justify-between bg-[#212844] px-2.5 py-1.5 text-[10px] font-bold text-white select-none"
              >
                <span className="inline-flex items-center gap-1 text-[#FFD300]">
                  <GripHorizontal className="h-3.5 w-3.5" />
                  UNIMINUTO · 0 km
                </span>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setOwnExpanded(false)}
                  className="rounded p-0.5 text-white/80 hover:bg-white/15 hover:text-white"
                  title={tr("Minimizar tarjeta", "Minimize card")}
                >
                  <Minimize2 className="h-3 w-3" />
                </button>
              </div>

              <div className="relative h-20 w-full bg-[#00397A]">
                {ownCampusImg && (
                  <img
                    src={ownCampusImg}
                    alt="UNIMINUTO Bogotá"
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                )}
              </div>

              <div className="p-2.5 text-xs">
                <div className="flex flex-wrap gap-1">
                  {ownOfferings.map((own) => (
                    <button
                      key={own.id}
                      type="button"
                      onClick={() => setActiveOwnId(own.id)}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition ${
                        activeOwn.id === own.id
                          ? "bg-[#004A93] text-white"
                          : "bg-[#F7F9FC] text-[#4F5670] hover:bg-[#EEF4FB]"
                      }`}
                    >
                      SNIES {String(own.discipline_attributes?.snies_program_code || "MBA")}
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 truncate text-[11px] font-bold text-[#212844]">
                  {activeOwn.program_name}
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-[#4F5670]">
                  <span>
                    {activeOwn.duration_months}m ·{" "}
                    {activeOwn.tuition_amount
                      ? `$${formatNumber(activeOwn.tuition_amount)}`
                      : "N/R"}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenDetail(activeOwn)}
                    className="font-bold text-[#004A93] hover:underline"
                  >
                    {tr("Ficha →", "Details →")}
                  </button>
                </div>
              </div>
            </div>
          ))}

        {/* REFERENTE: Solo flotante en escritorio; en móvil vive limpio debajo del mapa */}
        {!isCompactMap && activeRef &&
          (!refExpanded ? (
            <button
              type="button"
              onClick={() => setRefExpanded(true)}
              className="absolute top-4 right-4 z-20 inline-flex items-center gap-2 rounded-full border border-[#004A93]/40 bg-white/95 py-1.5 pr-3 pl-1.5 text-xs font-bold text-[#212844] shadow-md backdrop-blur-xs transition hover:scale-102 hover:bg-[#F0F6FE]"
            >
              {refCampusImg && (
                <img
                  src={refCampusImg}
                  alt=""
                  className="h-6 w-6 rounded-full object-cover ring-1 ring-[#004A93]"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              )}
              <span>
                {shortSchoolLabel(activeRef)} ({activeRef.institution.country_code})
              </span>
              <Maximize2 className="h-3.5 w-3.5 text-[#004A93]" />
            </button>
          ) : (
            <div
              style={{
                left: `${Math.min(refPos.x, Math.max(8, stageSize.width - 296))}px`,
                top: `${refPos.y}px`,
              }}
              className="absolute z-20 w-72 overflow-hidden rounded-2xl border border-[#D9DEE8] bg-white shadow-2xl sm:w-80"
            >
              {/* Barra arrastrable superior */}
              <div
                onPointerDown={(e) => startCardDrag("ref", e)}
                onPointerMove={moveCardDrag}
                onPointerUp={endCardDrag}
                className="flex cursor-move items-center justify-between bg-[#212844] px-3 py-1.5 text-[10px] font-bold text-white select-none"
              >
                <span className="inline-flex items-center gap-1.5 text-[#CBDAF0]">
                  <GripHorizontal className="h-3.5 w-3.5 text-[#FFD300]" />
                  {labelCountry(activeRef.institution.country_code)}
                  {activeRefPin && ` · ${formatNumber(activeRefPin.distKm)} km`}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => setRefExpanded(false)}
                    className="rounded p-0.5 text-white/80 hover:bg-white/15 hover:text-white"
                    title={tr("Minimizar tarjeta", "Minimize card")}
                  >
                    <Minimize2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => setRefExpanded(false)}
                    className="rounded p-0.5 text-white/80 hover:bg-white/15 hover:text-white"
                    title={tr("Cerrar", "Close")}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="relative h-24 w-full bg-gradient-to-r from-[#212844] to-[#004A93]">
                {refCampusImg && (
                  <img
                    src={refCampusImg}
                    alt={activeRef.institution.canonical_name}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/20 to-transparent" />
                <span className="absolute top-2 right-2 rounded-full bg-white/90 p-1 text-[#4F5670] shadow-xs">
                  <Paperclip className="h-3 w-3" />
                </span>
                <div className="absolute right-3 bottom-2 left-3 text-white">
                  <div className="truncate text-[11px] font-semibold text-[#FFD300]">
                    {activeRef.institution.canonical_name}
                  </div>
                  <div className="truncate text-xs font-bold">{activeRef.program_name}</div>
                </div>
              </div>

              <div className="flex border-b border-[#D9DEE8] bg-[#F7F9FC] text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setCardTab("metrics")}
                  className={`flex-1 py-1.5 transition ${
                    cardTab === "metrics"
                      ? "border-b-2 border-[#004A93] bg-white text-[#004A93]"
                      : "text-[#4F5670] hover:text-[#212844]"
                  }`}
                >
                  {tr("Datos del MBA", "MBA Metrics")}
                </button>
                <button
                  type="button"
                  onClick={() => setCardTab("focus")}
                  className={`flex-1 py-1.5 transition ${
                    cardTab === "focus"
                      ? "border-b-2 border-[#004A93] bg-white text-[#004A93]"
                      : "text-[#4F5670] hover:text-[#212844]"
                  }`}
                >
                  {tr("4 Ejes de Enfoque", "4 Strategic Axes")}
                </button>
              </div>

              <div className="p-3 text-xs">
                {cardTab === "metrics" ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F7F9FC] p-2">
                      <div>
                        <span className="text-[10px] text-[#4F5670]">
                          {tr("Matrícula", "Tuition")}
                        </span>
                        <p className="flex items-center gap-0.5 font-bold text-[#212844]">
                          <DollarSign className="h-3 w-3 text-[#004A93]" />
                          {activeRef.tuition_amount !== null
                            ? `${formatNumber(activeRef.tuition_amount)} ${activeRef.tuition_currency}`
                            : "N/R"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#4F5670]">
                          {tr("Duración", "Duration")}
                        </span>
                        <p className="flex items-center gap-1 font-bold text-[#212844]">
                          <Clock className="h-3 w-3 text-[#004A93]" />
                          {activeRef.duration_months
                            ? `${activeRef.duration_months} ${tr("meses", "months")}`
                            : "N/R"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#4F5670]">
                          {tr("Modalidad", "Modality")}
                        </span>
                        <p className="font-bold text-[#212844]">
                          {activeRef.modality ? labelModality(activeRef.modality) : "N/R"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#4F5670]">
                          {tr("GMAT / Salario", "GMAT / Salary")}
                        </span>
                        <p className="flex items-center gap-1 font-bold text-[#212844]">
                          <TrendingUp className="h-3 w-3 text-emerald-600" />
                          {refAttrs.average_gmat
                            ? `GMAT ${String(refAttrs.average_gmat)}`
                            : refAttrs.avg_salary_amount
                              ? `${formatNumber(String(refAttrs.avg_salary_amount))} ${String(refAttrs.avg_salary_currency || "")}`
                              : refAttrs.snies_program_code
                                ? `SNIES ${String(refAttrs.snies_program_code)}`
                                : "N/R"}
                        </p>
                      </div>
                    </div>

                    {activeRef.accreditations.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {activeRef.accreditations.map((acc) => (
                          <span
                            key={acc}
                            className="inline-flex items-center gap-1 rounded-full bg-[#FFD300]/30 px-2 py-0.5 text-[10px] font-bold text-[#212844]"
                          >
                            <Award className="h-2.5 w-2.5 text-[#E0A800]" />
                            {acc}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="max-h-32 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
                    {Boolean(refAttrs.university_emphasis) && (
                      <div>
                        <span className="font-bold text-[#004A93]">
                          {tr("Énfasis uni:", "University:")}
                        </span>{" "}
                        <span className="text-[#212844]">
                          {translateAxis(String(refAttrs.university_emphasis))}
                        </span>
                      </div>
                    )}
                    {Boolean(refAttrs.student_orientation) && (
                      <div>
                        <span className="font-bold text-[#004A93]">
                          {tr("Orientación:", "Student focus:")}
                        </span>{" "}
                        <span className="text-[#212844]">
                          {translateAxis(String(refAttrs.student_orientation))}
                        </span>
                      </div>
                    )}
                    {Boolean(refAttrs.program_focus) && (
                      <div>
                        <span className="font-bold text-[#004A93]">
                          {tr("Carrera:", "Curriculum:")}
                        </span>{" "}
                        <span className="text-[#212844]">
                          {translateAxis(String(refAttrs.program_focus))}
                        </span>
                      </div>
                    )}
                    {Boolean(refAttrs.country_focus) && (
                      <div>
                        <span className="font-bold text-[#004A93]">
                          {tr("País:", "Country:")}
                        </span>{" "}
                        <span className="text-[#212844]">
                          {translateAxis(
                            String(refAttrs.country_focus),
                            activeRef.institution.country_code
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#D9DEE8] pt-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleCompare(activeRef.id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                      selectedIds.includes(activeRef.id)
                        ? "bg-[#FFD300] text-[#212844]"
                        : "border border-[#D9DEE8] bg-[#F7F9FC] text-[#004A93] hover:border-[#004A93]"
                    }`}
                  >
                    <Scale className="h-3 w-3" />
                    {selectedIds.includes(activeRef.id)
                      ? tr("En comparador", "Selected")
                      : tr("Comparar", "Compare")}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <a
                      href={activeRef.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-[#D9DEE8] p-1.5 text-[#004A93] hover:bg-[#F7F9FC]"
                      title={tr("Fuente oficial", "Official source")}
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(activeRef)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#004A93] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#00397A]"
                    >
                      <History className="h-3 w-3" />
                      {tr("Ver ficha", "View details")}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}

        {/* Tooltip limpio al pasar el mouse */}
        {hoveredPin && (
          <div
            style={{
              left: `${Math.min(stageSize.width - 230, Math.max(12, hoveredPin.x + 12))}px`,
              top: `${Math.min(stageSize.height - 95, Math.max(60, hoveredPin.y - 36))}px`,
            }}
            className="pointer-events-none absolute z-30 w-52 rounded-xl border border-[#004A93] bg-white/95 p-2.5 text-xs shadow-lg backdrop-blur-xs"
          >
            <div className="font-bold text-[#004A93]">
              {shortSchoolLabel(hoveredPin.offering)} ({hoveredPin.offering.institution.country_code})
            </div>
            <div className="font-semibold text-[#212844]">{hoveredPin.offering.program_name}</div>
            <div className="mt-0.5 text-[11px] text-[#4F5670]">
              {formatNumber(hoveredPin.distKm)} {tr("km de Bogotá", "km from Bogotá")} ·{" "}
              {hoveredPin.offering.duration_months ? `${hoveredPin.offering.duration_months}m` : "N/R"}
            </div>
          </div>
        )}

        {/* Controles abajo derecha (compactos en celular, completos en escritorio) */}
        {isCompactMap ? (
          <div className="absolute right-2.5 bottom-2.5 z-20 flex items-center gap-1 rounded-xl border border-[#D9DEE8] bg-white/95 p-1 text-[10px] font-bold text-[#212844] shadow-md backdrop-blur-xs">
            <button
              type="button"
              onClick={() => {
                resetCameraTo("bogota");
                setActiveCountry("");
              }}
              className={`rounded-lg px-2 py-1 transition ${
                viewPreset === "bogota" ? "bg-[#FFD300] text-[#212844]" : "hover:bg-[#F0F6FE]"
              }`}
              title={tr("Centrar en Bogotá", "Center on Bogotá")}
            >
              BOG
            </button>
            <button
              type="button"
              onClick={() => resetCameraTo("eu")}
              className={`rounded-lg px-2 py-1 transition ${
                viewPreset === "eu" ? "bg-[#004A93] text-white" : "hover:bg-[#F0F6FE]"
              }`}
              title={tr("Enfocar Europa", "Focus Europe")}
            >
              EU
            </button>
            <button
              type="button"
              onClick={() => resetCameraTo("na")}
              className={`rounded-lg px-2 py-1 transition ${
                viewPreset === "na" ? "bg-[#004A93] text-white" : "hover:bg-[#F0F6FE]"
              }`}
              title={tr("Enfocar Norteamérica", "Focus North America")}
            >
              NA
            </button>
            <span className="h-4 w-px bg-[#D9DEE8]" />
            <button
              type="button"
              onClick={() => setZoomMult((z) => Math.min(2.8, Number((z + 0.35).toFixed(2))))}
              className="rounded-lg bg-[#F7F9FC] p-1 text-[#004A93]"
              title={tr("Acercar", "Zoom in")}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomMult((z) => Math.max(0.85, Number((z - 0.35).toFixed(2))))}
              className="rounded-lg bg-[#F7F9FC] p-1 text-[#004A93]"
              title={tr("Alejar", "Zoom out")}
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="absolute right-4 bottom-4 z-20 flex flex-col gap-1.5 rounded-xl border border-[#D9DEE8] bg-white/95 p-2 text-[11px] font-semibold text-[#212844] shadow-md backdrop-blur-xs">
            <button
              type="button"
              onClick={() => {
                resetCameraTo("bogota");
                setActiveCountry("");
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-left transition ${
                viewPreset === "bogota"
                  ? "bg-[#FFD300] font-bold text-[#212844]"
                  : "hover:bg-[#F0F6FE]"
              }`}
            >
              <Crosshair className="h-3.5 w-3.5 text-[#004A93]" />
              {tr("Centrar en Bogotá", "Center on Bogotá")}
            </button>
            <button
              type="button"
              onClick={() => resetCameraTo("eu")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-left transition ${
                viewPreset === "eu" ? "bg-[#004A93] text-white" : "hover:bg-[#F0F6FE]"
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              {tr("Enfocar Europa", "Focus Europe")}
            </button>
            <button
              type="button"
              onClick={() => resetCameraTo("na")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-left transition ${
                viewPreset === "na" ? "bg-[#004A93] text-white" : "hover:bg-[#F0F6FE]"
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              {tr("Enfocar Norteamérica", "Focus North America")}
            </button>
            <div className="flex items-center gap-1 border-t border-[#D9DEE8] pt-1">
              <button
                type="button"
                onClick={() => setZoomMult((z) => Math.min(2.8, Number((z + 0.35).toFixed(2))))}
                className="flex flex-1 items-center justify-center rounded-lg bg-[#F7F9FC] py-1 hover:bg-[#EEF4FB]"
                title={tr("Acercar", "Zoom in")}
              >
                <Plus className="h-3.5 w-3.5 text-[#004A93]" />
              </button>
              <button
                type="button"
                onClick={() => setZoomMult((z) => Math.max(0.85, Number((z - 0.35).toFixed(2))))}
                className="flex flex-1 items-center justify-center rounded-lg bg-[#F7F9FC] py-1 hover:bg-[#EEF4FB]"
                title={tr("Alejar", "Zoom out")}
              >
                <Minus className="h-3.5 w-3.5 text-[#004A93]" />
              </button>
            </div>
          </div>
        )}

        {/* Leyenda inferior centrada */}
        <div className="pointer-events-none absolute bottom-4 left-1/2 hidden -translate-x-1/2 items-center gap-4 rounded-full border border-[#D9DEE8] bg-white/95 px-4 py-1.5 text-[11px] font-medium text-[#4F5670] shadow-sm backdrop-blur-xs lg:flex">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#212844]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FFD300] ring-1 ring-[#B89500]" />
            {tr("UNIMINUTO (Centro)", "UNIMINUTO (Center)")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3D7CC9]" />
            {tr("Nacional", "National")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#1E3A6D]" />
            {tr("Internacional", "International")}
          </span>
        </div>
      </div>

      {/* Panel dedicado en celular debajo del mapa (sin solaparse nunca) */}
      {isCompactMap && (activeRef || activeOwn) && (
        <div className="overflow-hidden rounded-2xl border border-[#D9DEE8] bg-white shadow-sm">
          {/* Selector entre Referente y UNIMINUTO */}
          <div className="flex items-center justify-between gap-2 border-b border-[#D9DEE8] bg-[#F7F9FC] p-2">
            <div className="flex flex-1 gap-1.5">
              {activeRef && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileDeckTab("ref");
                    setRefExpanded(true);
                  }}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                    mobileDeckTab === "ref" && refExpanded
                      ? "bg-[#004A93] text-white shadow-2xs"
                      : "bg-white text-[#212844] ring-1 ring-[#D9DEE8]"
                  }`}
                >
                  <span className="truncate">{shortSchoolLabel(activeRef)}</span>
                  <span className="opacity-75">({activeRef.institution.country_code})</span>
                </button>
              )}
              {activeOwn && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileDeckTab("own");
                    setOwnExpanded(true);
                  }}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                    mobileDeckTab === "own" && ownExpanded
                      ? "bg-[#FFD300] text-[#212844] shadow-2xs"
                      : "bg-white text-[#212844] ring-1 ring-[#D9DEE8]"
                  }`}
                >
                  <span>UNIMINUTO (0 km)</span>
                </button>
              )}
            </div>

            {((mobileDeckTab === "ref" && refExpanded) ||
              (mobileDeckTab === "own" && ownExpanded)) && (
              <button
                type="button"
                onClick={() => {
                  if (mobileDeckTab === "ref") setRefExpanded(false);
                  else setOwnExpanded(false);
                }}
                className="rounded-lg p-1.5 text-[#4F5670] hover:bg-slate-200/70"
                title={tr("Ocultar detalle", "Hide detail")}
              >
                <Minimize2 className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Tarjeta móvil del Referente */}
          {mobileDeckTab === "ref" && refExpanded && activeRef && (
            <div>
              <div className="relative h-28 w-full bg-gradient-to-r from-[#212844] to-[#004A93]">
                {refCampusImg && (
                  <img
                    src={refCampusImg}
                    alt={activeRef.institution.canonical_name}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/20 to-transparent" />
                <div className="absolute right-3 bottom-2.5 left-3 text-white">
                  <div className="text-[11px] font-semibold text-[#FFD300]">
                    {activeRef.institution.canonical_name} · {labelCountry(activeRef.institution.country_code)}
                    {activeRefPin ? ` · ${formatNumber(activeRefPin.distKm)} km` : ""}
                  </div>
                  <div className="text-sm font-bold leading-snug">{activeRef.program_name}</div>
                </div>
              </div>

              <div className="flex border-b border-[#D9DEE8] bg-[#F7F9FC] text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setCardTab("metrics")}
                  className={`flex-1 py-2 transition ${
                    cardTab === "metrics"
                      ? "border-b-2 border-[#004A93] bg-white text-[#004A93]"
                      : "text-[#4F5670]"
                  }`}
                >
                  {tr("Datos del MBA", "MBA Metrics")}
                </button>
                <button
                  type="button"
                  onClick={() => setCardTab("focus")}
                  className={`flex-1 py-2 transition ${
                    cardTab === "focus"
                      ? "border-b-2 border-[#004A93] bg-white text-[#004A93]"
                      : "text-[#4F5670]"
                  }`}
                >
                  {tr("4 Ejes de Enfoque", "4 Strategic Axes")}
                </button>
              </div>

              <div className="p-3.5 text-xs">
                {cardTab === "metrics" ? (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[#F7F9FC] p-3">
                      <div>
                        <span className="text-[10px] text-[#4F5670]">{tr("Matrícula", "Tuition")}</span>
                        <p className="font-bold text-[#212844]">
                          {activeRef.tuition_amount !== null
                            ? `${formatNumber(activeRef.tuition_amount)} ${activeRef.tuition_currency}`
                            : "N/R"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#4F5670]">{tr("Duración", "Duration")}</span>
                        <p className="font-bold text-[#212844]">
                          {activeRef.duration_months
                            ? `${activeRef.duration_months} ${tr("meses", "months")}`
                            : "N/R"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#4F5670]">{tr("Modalidad", "Modality")}</span>
                        <p className="font-bold text-[#212844]">
                          {activeRef.modality ? labelModality(activeRef.modality) : "N/R"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#4F5670]">{tr("GMAT / Salario", "GMAT / Salary")}</span>
                        <p className="font-bold text-[#212844]">
                          {refAttrs.average_gmat
                            ? `GMAT ${String(refAttrs.average_gmat)}`
                            : refAttrs.avg_salary_amount
                              ? `${formatNumber(String(refAttrs.avg_salary_amount))} ${String(refAttrs.avg_salary_currency || "")}`
                              : "N/R"}
                        </p>
                      </div>
                    </div>

                    {activeRef.accreditations.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {activeRef.accreditations.map((acc) => (
                          <span
                            key={acc}
                            className="inline-flex items-center gap-1 rounded-full bg-[#FFD300]/30 px-2.5 py-0.5 text-[10px] font-bold text-[#212844]"
                          >
                            <Award className="h-2.5 w-2.5 text-[#E0A800]" />
                            {acc}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2 text-xs">
                    {Boolean(refAttrs.university_emphasis) && (
                      <div>
                        <span className="font-bold text-[#004A93]">{tr("Énfasis:", "University:")}</span>{" "}
                        {translateAxis(String(refAttrs.university_emphasis))}
                      </div>
                    )}
                    {Boolean(refAttrs.program_focus) && (
                      <div>
                        <span className="font-bold text-[#004A93]">{tr("Carrera:", "Curriculum:")}</span>{" "}
                        {translateAxis(String(refAttrs.program_focus))}
                      </div>
                    )}
                    {Boolean(refAttrs.country_focus) && (
                      <div>
                        <span className="font-bold text-[#004A93]">{tr("País:", "Country:")}</span>{" "}
                        {translateAxis(String(refAttrs.country_focus), activeRef.institution.country_code)}
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#D9DEE8] pt-3">
                  <button
                    type="button"
                    onClick={() => onToggleCompare(activeRef.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ${
                      selectedIds.includes(activeRef.id)
                        ? "bg-[#FFD300] text-[#212844]"
                        : "border border-[#D9DEE8] bg-[#F7F9FC] text-[#004A93]"
                    }`}
                  >
                    <Scale className="h-3.5 w-3.5" />
                    {selectedIds.includes(activeRef.id)
                      ? tr("En comparador", "Selected")
                      : tr("Comparar", "Compare")}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDetail(activeRef)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#004A93] px-3.5 py-2 text-xs font-bold text-white"
                  >
                    <History className="h-3.5 w-3.5" />
                    {tr("Ver ficha completa", "Full details")}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tarjeta móvil de UNIMINUTO */}
          {mobileDeckTab === "own" && ownExpanded && activeOwn && (
            <div className="p-3.5 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {ownOfferings.map((own) => (
                  <button
                    key={own.id}
                    type="button"
                    onClick={() => setActiveOwnId(own.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      activeOwn.id === own.id
                        ? "bg-[#004A93] text-white"
                        : "bg-[#F7F9FC] text-[#4F5670]"
                    }`}
                  >
                    SNIES {String(own.discipline_attributes?.snies_program_code || "MBA")}
                  </button>
                ))}
              </div>
              <div className="mt-2.5 text-sm font-bold text-[#212844]">{activeOwn.program_name}</div>
              <div className="mt-1 flex items-center justify-between text-xs text-[#4F5670]">
                <span>
                  {activeOwn.duration_months} {tr("meses", "months")} ·{" "}
                  {activeOwn.tuition_amount ? `$${formatNumber(activeOwn.tuition_amount)} COP` : "N/R"}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenDetail(activeOwn)}
                  className="font-bold text-[#004A93] hover:underline"
                >
                  {tr("Ver ficha →", "Details →")}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Galería inferior de Universidades */}
      <div className="rounded-2xl border border-[#D9DEE8] bg-white p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#212844]">
            <Sparkles className="h-4 w-4 text-[#004A93]" />
            <span>
              {tr("Red de Referentes", "Benchmark Network")} ({listOfferings.length}{" "}
              {tr("programas", "programs")}
              {activeCountry ? ` ${tr("en", "in")} ${labelCountry(activeCountry)}` : ""})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowAllGallery((v) => !v)}
            className="text-[11px] font-semibold text-[#004A93] hover:underline"
          >
            {activeCountry || showAllGallery
              ? tr(
                  "Haz clic en una escuela para abrir su postal en el mapa",
                  "Click any school to open its card on the map"
                )
              : `${tr("Ver todas", "View all")} (${listOfferings.length}) →`}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(activeCountry || showAllGallery ? listOfferings : listOfferings.slice(0, 8)).map((o) => {
            const isSelected = activeRef?.id === o.id && refExpanded;
            const img = o.discipline_attributes?.campus_image_url
              ? String(o.discipline_attributes.campus_image_url)
              : null;
            const [lat, lon] = resolveCoords(o);
            const km = greatCircleDistanceKm(BOGOTA_LAT, BOGOTA_LON, lat, lon);

            return (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setSelectedRefId(o.id);
                  setRefExpanded(true);
                  setMobileDeckTab("ref");
                  setCardTab("metrics");
                }}
                className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left text-xs transition ${
                  isSelected
                    ? "border-[#004A93] bg-[#F0F6FE] ring-1 ring-[#004A93]"
                    : "border-[#D9DEE8] bg-[#F7F9FC] hover:border-[#3D7CC9]"
                }`}
              >
                {img ? (
                  <img
                    src={img}
                    alt=""
                    className="h-11 w-11 shrink-0 rounded-lg object-cover ring-1 ring-black/10"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#004A93]/10 text-[11px] font-bold text-[#004A93]">
                    {o.institution.country_code}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold text-[#212844]">{shortSchoolLabel(o)}</div>
                  <div className="truncate text-[10px] text-[#4F5670]">{o.program_name}</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold text-[#004A93]">
                    <span>{o.institution.country_code}</span>
                    <span>·</span>
                    <span>{formatNumber(km)} km</span>
                    {o.tuition_amount !== null && (
                      <>
                        <span>·</span>
                        <span>
                          {formatNumber(o.tuition_amount)} {o.tuition_currency}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
