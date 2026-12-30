import { createContext, ReactNode, useContext, useEffect, useState } from "react";

export type Lang = "es" | "en";

const STORAGE_KEY = "cadit_gai_lang";

const COUNTRY_NAMES_I18N: Record<Lang, Record<string, string>> = {
  es: {
    CO: "Colombia",
    DE: "Alemania",
    FR: "Francia",
    ES: "España",
    NL: "Países Bajos",
    US: "Estados Unidos",
    MX: "México",
  },
  en: {
    CO: "Colombia",
    DE: "Germany",
    FR: "France",
    ES: "Spain",
    NL: "Netherlands",
    US: "United States",
    MX: "Mexico",
  },
};

const MODALITY_I18N: Record<Lang, Record<string, string>> = {
  es: {
    online: "Virtual",
    onsite: "Presencial",
    hybrid: "Híbrida",
    executive: "Executive",
    unknown: "No reportado",
  },
  en: {
    online: "Online",
    onsite: "On-site",
    hybrid: "Hybrid",
    executive: "Executive",
    unknown: "Not reported",
  },
};

const QUALITY_I18N: Record<Lang, Record<string, string>> = {
  es: {
    verified: "Verificado",
    needs_review: "Por revisar",
    incomplete: "Incompleto",
  },
  en: {
    verified: "Verified",
    needs_review: "Needs review",
    incomplete: "Incomplete",
  },
};

const ROLE_I18N: Record<Lang, Record<string, string>> = {
  es: {
    own: "UNIMINUTO",
    national_competitor: "Competidor Nacional",
    international_reference: "Referente Internacional",
  },
  en: {
    own: "UNIMINUTO",
    national_competitor: "National Competitor",
    international_reference: "International Benchmark",
  },
};

const COUNTRY_FOCUS_EN: Record<string, string> = {
  CO: "Colombian ecosystem focused on regional productivity, SME transformation, sustainability, and social impact.",
  DE: "German ecosystem geared toward Industry 4.0, applied engineering, advanced manufacturing, technology, and sustainability.",
  FR: "French ecosystem focused on global corporate leadership, luxury management, international finance, and European strategy.",
  ES: "Ibero-American and European hub oriented toward digital transformation, global entrepreneurship, and international business.",
  MX: "Latin American ecosystem oriented toward regional executive leadership, family business, innovation, and emerging markets.",
  NL: "European logistics and finance hub focused on international trade, sustainability, and multicultural management.",
  US: "US ecosystem oriented toward venture capital, technological innovation, executive leadership, and global scale.",
};

const EXACT_AXIS_EN: Record<string, string> = {
  "Educación de calidad accesible con impacto social y transformación territorial en Colombia.":
    "Accessible quality education focused on social impact and territorial transformation in Colombia.",
  "Profesionales y líderes empresariales que buscan fortalecer la competitividad y perdurabilidad organizacional 100% virtual.":
    "Professionals and business leaders seeking to strengthen organizational competitiveness and sustainability in a 100% online format.",
  "Cuatro componentes directivos: estratégico, gerencial, estructural y de recursos humanos.":
    "Four managerial pillars: strategic, executive management, organizational structure, and human resources.",
  "Desarrollo humano, responsabilidad social y gestión del conocimiento aplicada al tejido productivo.":
    "Human development, social responsibility, and knowledge management applied to the productive sector.",
  "Directivos y profesionales orientados a la toma de decisiones estratégicas con valor económico y social.":
    "Managers and professionals focused on strategic decision-making with both economic and social value.",
  "Profundización en innovación, gestión del conocimiento, sostenibilidad y liderazgo competitivo.":
    "Specialization in innovation, knowledge management, sustainability, and competitive leadership.",
  "Alta exigencia académica e investigación gerencial con acreditación internacional Triple Corona.":
    "High academic rigor and management research backed by Triple Crown international accreditation.",
  "Ejecutivos y gerentes proyectados hacia posiciones de alta dirección regional y corporativa.":
    "Executives and managers aiming for senior regional and corporate leadership roles.",
  "Liderazgo estratégico, toma de decisiones analíticas y visión global en formato online flexible.":
    "Strategic leadership, analytical decision-making, and global vision in a flexible online format.",
  "Liderazgo ejecutivo de alto nivel respaldado por Triple Corona en Colombia.":
    "Senior executive leadership backed by Triple Crown accreditation in Colombia.",
  "Altos directivos y tomadores de decisión corporativa en Latinoamérica.":
    "Senior executives and corporate decision-makers across Latin America.",
  "Gobierno corporativo, estrategia ejecutiva y liderazgo transformacional.":
    "Corporate governance, executive strategy, and transformational leadership.",
  "Vinculación empresa-universidad e innovación empresarial desde Antioquia hacia el país.":
    "Industry-university collaboration and corporate innovation extending from Antioquia across Colombia.",
  "Profesionales en ejercicio orientados a dirección estratégica en sectores privado, público o mixto.":
    "Practicing professionals focused on strategic management across private, public, and hybrid sectors.",
  "Finanzas, marketing, operaciones, analítica de datos y resiliencia directiva.":
    "Finance, marketing, operations, data analytics, and managerial resilience.",
  "Liderazgo emprendedor e innovación tecnológica en América Latina.":
    "Entrepreneurial leadership and technological innovation across Latin America.",
  "Líderes y empresarios latinoamericanos enfocados en creación de valor y transformación digital.":
    "Latin American leaders and entrepreneurs focused on value creation and digital transformation.",
  "Estrategia digital, empresa familiar y retorno de inversión en mercados emergentes.":
    "Digital strategy, family business, and return on investment in emerging markets.",
  "Innovación educativa, tecnología aplicada, emprendimiento y diversidad internacional.":
    "Educational innovation, applied technology, entrepreneurship, and international diversity.",
  "Ejecutivos globales con 5 a 10 años de experiencia que buscan flexibilidad internacional.":
    "Global executives with 5 to 10 years of experience seeking international flexibility.",
  "Gobernanza, IA, emprendimiento, innovación y semanas de inmersión presencial global.":
    "Governance, AI, entrepreneurship, innovation, and global in-person immersion weeks.",
};

interface I18nContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  tr: (es: string, en: string) => string;
  labelCountry: (code: string) => string;
  labelModality: (modality: string | null | undefined) => string;
  labelQuality: (quality: string) => string;
  labelRole: (role: string) => string;
  labelTuitionPeriod: (period: string | null | undefined) => string | null;
  labelProgramStatus: (raw: string | undefined) => string;
  translateAxis: (raw: string | undefined, countryCode?: string) => string;
  formatNumber: (value: number | string) => string;
  formatDate: (iso: string, withTime?: boolean) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === "en" ? "en" : "es";
    } catch {
      return "es";
    }
  });

  const setLang = (next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value: I18nContextValue = {
    lang,
    setLang,
    toggleLang: () => setLang(lang === "es" ? "en" : "es"),
    tr: (es, en) => (lang === "en" ? en : es),
    labelCountry: (code) => COUNTRY_NAMES_I18N[lang][code] ?? code,
    labelModality: (modality) => {
      if (!modality) return lang === "en" ? "N/R" : "N/R";
      return MODALITY_I18N[lang][modality] ?? modality;
    },
    labelQuality: (quality) => QUALITY_I18N[lang][quality] ?? quality,
    labelRole: (role) => ROLE_I18N[lang][role] ?? role,
    labelTuitionPeriod: (period) => {
      if (!period) return null;
      if (period === "per_semester") {
        return lang === "en" ? "per semester" : "por semestre";
      }
      if (period === "per_year") {
        return lang === "en" ? "per year" : "por año";
      }
      if (period === "total_program") {
        return lang === "en" ? "full program" : "programa completo";
      }
      return period;
    },
    labelProgramStatus: (raw) => {
      if (!raw) return lang === "en" ? "Active Program" : "Programa Activo";
      if (lang === "es") return raw;
      if (raw === "Activo (SNIES)") return "Active (SNIES)";
      if (raw === "Activo (Triple Corona)") return "Active (Triple Crown)";
      if (raw.startsWith("Activo")) return raw.replace("Activo", "Active");
      return raw;
    },
    translateAxis: (raw, countryCode) => {
      if (!raw) return "";
      if (lang === "es") return raw;
      if (
        countryCode &&
        COUNTRY_FOCUS_EN[countryCode] &&
        (raw.includes("Ecosistema") || raw.includes("Hub "))
      ) {
        return COUNTRY_FOCUS_EN[countryCode];
      }
      return EXACT_AXIS_EN[raw] ?? raw;
    },
    formatNumber: (v) =>
      Number(v).toLocaleString(lang === "en" ? "en-US" : "es-CO"),
    formatDate: (iso, withTime = false) => {
      const d = new Date(iso);
      const locale = lang === "en" ? "en-US" : "es-CO";
      return withTime ? d.toLocaleString(locale) : d.toLocaleDateString(locale);
    },
  };

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within LanguageProvider");
  }
  return ctx;
}
