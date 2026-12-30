"""Controlled reference connector for FIND MBA (Germany, France & key international MBAs)."""

from datetime import datetime, timezone
from decimal import Decimal
from html import unescape
import re
import time
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import IngestionRun, Source
from app.schemas.academic import InstitutionInput, ProgramOfferingIngestRequest
from app.services.program_service import ingest_offering

FINDMBA_COUNTRY_URLS: dict[str, tuple[str, str]] = {
    "DE": ("https://find-mba.com/schools/europe/germany", "germany"),
    "FR": ("https://find-mba.com/schools/europe/france", "france"),
}

COUNTRY_FOCUS_DEFAULTS: dict[str, str] = {
    "DE": "Ecosistema alemán orientado a Industria 4.0, ingeniería aplicada, manufactura avanzada, tecnología y sostenibilidad.",
    "FR": "Ecosistema francés enfocado en liderazgo corporativo global, lujo, finanzas internacionales y estrategia europea.",
    "ES": "Hub iberoamericano-europeo orientado a transformación digital, emprendimiento global y negocios internacionales.",
    "NL": "Hub logístico y financiero europeo enfocado en comercio internacional, sostenibilidad y gestión multicultural.",
    "US": "Ecosistema estadounidense orientado a capital de riesgo, innovación tecnológica, liderazgo ejecutivo y escala global.",
}

CANONICAL_NAME_ALIASES: dict[str, str] = {
    "Rotterdam School of Management, Erasmus University (RSM)": "Rotterdam School of Management, Erasmus University",
    "University of California, Berkeley - Haas School of Business": "UC Berkeley Haas School of Business",
    "INSEAD - Europe Campus": "INSEAD",
}

CANONICAL_PROGRAM_ALIASES: dict[tuple[str, str], str] = {
    ("Rotterdam School of Management, Erasmus University", "Full-Time MBA"): "RSM Full-Time MBA",
    ("UC Berkeley Haas School of Business", "Full-Time MBA"): "Berkeley Full-Time MBA",
    ("ESMT Berlin", "Full-Time MBA"): "Full-Time MBA",
}

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}


def _detect_currency(html: str, label: str) -> str | None:
    match = re.search(rf"{re.escape(label)}.*?<i[^>]*fa-(eur|usd|gbp)[^>]*>", html, flags=re.S | re.I)
    return match.group(1).upper() if match else None


def _parse_number(raw: str | None) -> Decimal | None:
    if not raw:
        return None
    cleaned = re.sub(r"[^\d.]", "", raw.replace(",", ""))
    if not cleaned:
        return None
    try:
        return Decimal(cleaned)
    except Exception:
        return None


def _parse_pct(raw: str | None) -> int | None:
    if not raw:
        return None
    m = re.search(r"(\d+)", raw)
    return int(m.group(1)) if m else None


def _map_modality(program_title: str) -> str:
    lower = program_title.lower()
    if "executive" in lower:
        return "executive"
    if "online" in lower or "distance" in lower:
        return "online"
    if "part-time" in lower or "blended" in lower or "hybrid" in lower:
        return "hybrid"
    return "onsite"


def _map_language(raw_lang: str | None) -> str | None:
    if not raw_lang:
        return None
    lower = raw_lang.lower()
    if "english" in lower and "spanish" in lower:
        return "bilingual"
    if "english" in lower:
        return "en"
    if "spanish" in lower:
        return "es"
    if "french" in lower:
        return "fr"
    if "german" in lower:
        return "de"
    return raw_lang[:20]


def parse_findmba_school_html(
    html: str, url: str, country_code: str
) -> dict[str, Any] | None:
    """Parse structured Program Spotlight and institutional focus fields from a FIND MBA school page."""
    import json

    school_ld: dict[str, Any] = {}
    for block in re.findall(
        r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
        html,
        flags=re.S | re.I,
    ):
        try:
            obj = json.loads(block)
            if isinstance(obj, dict) and obj.get("@type") == "School":
                school_ld = obj
        except Exception:
            continue

    meta_desc = ""
    md = re.search(
        r'<meta[^>]*name=["\']description["\'][^>]*content=["\'](.*?)["\']',
        html,
        flags=re.S | re.I,
    )
    if md:
        meta_desc = unescape(md.group(1)).strip()

    campus_image_url = None
    og = re.search(
        r'<meta[^>]*property=["\']og:image["\'][^>]*content=["\']([^"\']+)["\']',
        html,
        flags=re.I,
    )
    if og:
        campus_image_url = unescape(og.group(1)).strip()

    tuition_currency = _detect_currency(html, "Tuition")
    salary_currency = _detect_currency(html, "Avg. Salary")

    clean = re.sub(r"<script.*?</script>|<style.*?</style>", " ", html, flags=re.S)
    clean = unescape(re.sub(r"<[^>]+>", "\n", clean))
    lines = [re.sub(r"\s+", " ", l).strip() for l in clean.splitlines() if l.strip()]

    spotlight_idx = next((i for i, l in enumerate(lines) if l.startswith("Program Spotlight:")), None)
    if spotlight_idx is None:
        return None

    program_title = lines[spotlight_idx].replace("Program Spotlight:", "").strip()
    block = lines[spotlight_idx + 1 : spotlight_idx + 42]

    def grab(label: str, offset: int = 1) -> str | None:
        for i, l in enumerate(block):
            if l == label and i + offset < len(block):
                val = block[i + offset]
                if val not in (
                    "Tuition",
                    "Duration",
                    "Class Size",
                    "Intake",
                    "Language",
                    "Average GMAT",
                    "Avg. Work Exp.",
                    "Avg. Salary",
                    "International",
                    "Women",
                ):
                    return val
        return None

    tuition_raw = grab("Tuition")
    dur_num = grab("Duration")
    class_size_raw = grab("Class Size")
    intake = grab("Intake")
    language_raw = grab("Language")
    avg_gmat_raw = grab("Average GMAT")
    avg_work_raw = grab("Avg. Work Exp.")
    avg_salary_raw = grab("Avg. Salary")
    women_raw = grab("Women")
    intl_raw = None
    for i, l in enumerate(block):
        if l == "International" and i + 2 < len(block) and block[i + 1] == "Students":
            intl_raw = block[i + 2]
            break

    accreds = [acc for acc in ("AACSB", "AMBA", "EQUIS") if acc in block]

    prog_overview = ""
    if "The Program" in lines:
        p_idx = lines.index("The Program")
        prog_overview = " ".join(lines[p_idx + 1 : p_idx + 4])[:320]

    school_overview = ""
    if "The Business School" in lines:
        s_idx = lines.index("The Business School")
        school_overview = " ".join(lines[s_idx + 1 : s_idx + 4])[:320]

    addr = school_ld.get("address") if isinstance(school_ld.get("address"), dict) else {}
    raw_name = unescape(str(school_ld.get("name") or lines[0].split("|")[0])).strip()
    canonical_name = CANONICAL_NAME_ALIASES.get(raw_name, raw_name)

    official_url = school_ld.get("url")
    if isinstance(official_url, str):
        official_url = unescape(official_url).split("?")[0]
    else:
        official_url = None

    tuition_amount = _parse_number(tuition_raw)
    duration_months = _parse_number(dur_num)
    salary_amount = _parse_number(avg_salary_raw)

    attrs: dict[str, Any] = {
        "format_type": program_title,
        "program_status": "Activo (FIND MBA)",
        "country_focus": COUNTRY_FOCUS_DEFAULTS.get(country_code.upper()),
    }
    if campus_image_url:
        attrs["campus_image_url"] = campus_image_url
    if isinstance(school_ld.get("image"), str):
        attrs["logo_url"] = unescape(school_ld["image"]).strip()
    if class_size_raw and class_size_raw.isdigit():
        attrs["class_size"] = int(class_size_raw)
    if intake:
        attrs["intake"] = intake
    if avg_gmat_raw and avg_gmat_raw.isdigit():
        attrs["average_gmat"] = int(avg_gmat_raw)
    if avg_work_raw:
        work_num = _parse_number(avg_work_raw)
        if work_num is not None:
            attrs["avg_work_experience_years"] = float(work_num)
    if salary_amount is not None:
        attrs["avg_salary_amount"] = int(salary_amount)
        if salary_currency:
            attrs["avg_salary_currency"] = salary_currency
    intl_pct = _parse_pct(intl_raw)
    if intl_pct is not None:
        attrs["international_students_pct"] = intl_pct
    women_pct = _parse_pct(women_raw)
    if women_pct is not None:
        attrs["women_pct"] = women_pct

    # Map real published text to strategic axes without inventing facts
    if school_overview:
        attrs["university_emphasis"] = school_overview
    elif meta_desc and "Get info about GMAT scores" not in meta_desc:
        attrs["university_emphasis"] = meta_desc[:320]

    if prog_overview:
        attrs["program_focus"] = prog_overview
        attrs["student_orientation"] = prog_overview[:220]
    elif meta_desc and "Get info about GMAT scores" not in meta_desc:
        attrs["program_focus"] = meta_desc[:260]

    default_prog_name = (
        f"{canonical_name.split(' - ')[0].split(',')[0]} {program_title}"
        if program_title in ("Full-Time MBA", "Part-Time MBA", "Executive MBA")
        else program_title
    )
    resolved_prog_name = CANONICAL_PROGRAM_ALIASES.get(
        (canonical_name, program_title), default_prog_name
    )

    return {
        "canonical_name": canonical_name,
        "country_code": country_code.upper(),
        "city": unescape(str(addr["addressLocality"])) if addr.get("addressLocality") else None,
        "website_url": official_url,
        "program_name": resolved_prog_name,
        "degree_type": "EMBA" if "executive" in program_title.lower() else "MBA",
        "modality": _map_modality(program_title),
        "language": _map_language(language_raw),
        "duration_months": duration_months,
        "tuition_amount": tuition_amount,
        "tuition_currency": tuition_currency if tuition_amount is not None else None,
        "tuition_period": "total_program" if tuition_amount is not None else None,
        "accreditations": accreds,
        "discipline_attributes": attrs,
        "source_url": url,
    }


def ingest_findmba_records(
    db: Session, records: list[dict[str, Any]], source_code: str = "findmba_ref"
) -> IngestionRun:
    """Ingest parsed FIND MBA records cleanly with full auditability."""
    source = db.scalar(select(Source).where(Source.code == source_code))
    if not source:
        raise ValueError(f"Unknown source: {source_code}")

    run = IngestionRun(source_id=source.id, status="running", records_read=len(records))
    db.add(run)
    db.flush()

    consulted_at = datetime.now(timezone.utc)
    try:
        for rec in records:
            payload = ProgramOfferingIngestRequest(
                institution=InstitutionInput(
                    canonical_name=rec["canonical_name"],
                    country_code=rec["country_code"],
                    city=rec.get("city"),
                    institution_type="business_school",
                    benchmark_role="international_reference",
                    website_url=rec.get("website_url"),
                ),
                discipline_code="emba" if rec["degree_type"] == "EMBA" else "mba",
                program_name=rec["program_name"],
                degree_type=rec["degree_type"],
                modality=rec.get("modality"),
                language=rec.get("language"),
                duration_months=rec.get("duration_months"),
                tuition_amount=rec.get("tuition_amount"),
                tuition_currency=rec.get("tuition_currency"),
                tuition_period=rec.get("tuition_period"),
                accreditations=rec.get("accreditations", []),
                specializations=[],
                discipline_attributes=rec.get("discipline_attributes", {}),
                source_code=source_code,
                source_url=rec["source_url"],
                consulted_at=consulted_at,
                raw_payload={
                    k: (str(v) if isinstance(v, Decimal) else v)
                    for k, v in rec.items()
                },
            )
            res = ingest_offering(db, payload, ingestion_run_id=run.id)
            if res.action == "created":
                run.records_created += 1
            elif res.action == "updated":
                run.records_updated += 1
            else:
                run.records_skipped_duplicate += 1

        run.status = "completed"
        run.finished_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(run)
        return run
    except Exception as exc:
        db.rollback()
        run_fail = db.get(IngestionRun, run.id)
        if run_fail:
            run_fail.status = "failed"
            run_fail.error_summary = str(exc)
            run_fail.finished_at = datetime.now(timezone.utc)
            db.commit()
        raise


def sync_findmba_country(db: Session, country_code: str, delay_seconds: float = 1.0) -> IngestionRun:
    """Politely fetch and ingest all FIND MBA schools with Spotlight data for DE or FR."""
    cc = country_code.upper()
    if cc not in FINDMBA_COUNTRY_URLS:
        raise ValueError(f"Unsupported FIND MBA country shortcut: {cc}")
    dir_url, slug = FINDMBA_COUNTRY_URLS[cc]
    parsed_records: list[dict[str, Any]] = []

    with httpx.Client(timeout=15.0, headers=HEADERS, follow_redirects=True) as client:
        dir_resp = client.get(dir_url)
        dir_resp.raise_for_status()
        paths = sorted(
            set(
                re.findall(
                    rf'href=["\'](https?://find-mba\.com/schools/[^"\'/#?]+/{slug}/[^"\'/#?]+|/schools/[^"\'/#?]+/{slug}/[^"\'/#?]+)["\']',
                    dir_resp.text,
                    re.I,
                )
            )
        )
        urls = [p if p.startswith("http") else f"https://find-mba.com{p}" for p in paths]
        for u in urls:
            time.sleep(delay_seconds)
            try:
                r = client.get(u)
                if r.status_code != 200:
                    continue
                item = parse_findmba_school_html(r.text, u, cc)
                if item:
                    parsed_records.append(item)
            except Exception:
                continue

    return ingest_findmba_records(db, parsed_records)
