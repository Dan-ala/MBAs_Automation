"""Safe, robots-compliant first-party crawler for official university program pages."""

from datetime import datetime, timezone
import ipaddress
import json
import re
import socket
from typing import Any
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import IngestionRun, Source
from app.schemas.academic import InstitutionInput, ProgramOfferingIngestRequest
from app.services.program_service import ingest_offering

USER_AGENT = "UNIMINUTO-GAI-AcademicBot/0.1 (+https://www.uniminuto.edu/)"
MAX_RESPONSE_BYTES = 2 * 1024 * 1024  # 2 MB cap


def validate_safe_public_https_url(url: str) -> str:
    """Ensure URL is public HTTPS and does not resolve to private/loopback IPs (SSRF protection)."""
    parsed = urlparse(url.strip())
    if parsed.scheme != "https" or not parsed.hostname:
        raise ValueError(f"Only public https:// URLs are allowed: {url}")

    hostname = parsed.hostname
    try:
        addr_info = socket.getaddrinfo(hostname, 443, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise ValueError(f"Could not resolve hostname {hostname}: {exc}") from exc

    for info in addr_info:
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
            raise ValueError(f"Blocked non-public IP address for host {hostname}")

    return url.strip()


def is_allowed_by_robots(url: str, timeout: float = 8.0) -> bool:
    """Check domain robots.txt before fetching any page."""
    parsed = urlparse(url)
    robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"
    try:
        with httpx.Client(timeout=timeout, headers={"User-Agent": USER_AGENT}) as client:
            resp = client.get(robots_url)
            if resp.status_code == 404:
                return True
            if resp.status_code >= 400:
                return False
            parser = RobotFileParser()
            parser.parse(resp.text.splitlines())
            return parser.can_fetch(USER_AGENT, url)
    except httpx.HTTPError:
        return False


def extract_json_ld_courses(html: str) -> list[dict[str, Any]]:
    """Extract Schema.org JSON-LD blocks without executing any scripts."""
    blocks = re.findall(
        r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
        html,
        flags=re.IGNORECASE | re.DOTALL,
    )
    results: list[dict[str, Any]] = []
    for raw in blocks:
        try:
            data = json.loads(raw.strip())
        except json.JSONDecodeError:
            continue
        items = data if isinstance(data, list) else [data]
        for item in items:
            if isinstance(item, dict):
                results.append(item)
    return results


def _infer_modality_from_text(text: str) -> str | None:
    lowered = text.lower()
    if "online" in lowered or "virtual" in lowered:
        return "online"
    if "hybrid" in lowered or "blended" in lowered or "semipresencial" in lowered:
        return "hybrid"
    if "executive" in lowered:
        return "executive"
    if "full-time" in lowered or "on-campus" in lowered or "presencial" in lowered:
        return "onsite"
    return None


def _extract_program_fields(html: str, fallback_name: str) -> dict[str, Any]:
    """Extract only explicit metadata from official HTML/JSON-LD; never invent missing fields."""
    json_ld_items = extract_json_ld_courses(html)
    course_node = next(
        (
            item
            for item in json_ld_items
            if str(item.get("@type", "")).lower() in {"course", "educationaloccupationalprogram"}
        ),
        None,
    )

    title_match = re.search(r"<title[^>]*>(.*?)</title>", html, flags=re.IGNORECASE | re.DOTALL)
    html_title = re.sub(r"\s+", " ", title_match.group(1)).strip() if title_match else None

    program_name = (
        str(course_node.get("name")).strip()
        if course_node and course_node.get("name")
        else fallback_name
    )
    modality = None
    if course_node:
        mode_text = json.dumps(course_node.get("hasCourseInstance", ""))
        modality = _infer_modality_from_text(mode_text)
    if not modality and html_title:
        modality = _infer_modality_from_text(html_title)

    return {
        "program_name": program_name,
        "modality": modality,
        "html_title": html_title,
        "json_ld_found": course_node is not None,
    }


def crawl_official_targets(
    db: Session, targets: list[dict[str, Any]]
) -> IngestionRun:
    """Crawl an allowlist of official university URLs safely and idempotently."""
    source = db.scalar(select(Source).where(Source.code == "official_site_crawler"))
    if not source or not source.is_enabled_for_automation:
        raise ValueError("Source 'official_site_crawler' is not enabled.")

    run = IngestionRun(source_id=source.id, status="running", records_read=len(targets))
    db.add(run)
    db.flush()

    errors: list[str] = []
    with httpx.Client(
        timeout=10.0,
        headers={"User-Agent": USER_AGENT},
        follow_redirects=False,
    ) as client:
        for target in targets:
            url = str(target["url"])
            try:
                safe_url = validate_safe_public_https_url(url)
                if not is_allowed_by_robots(safe_url):
                    run.records_skipped_duplicate += 1
                    errors.append(f"Blocked by robots.txt: {safe_url}")
                    continue

                resp = client.get(safe_url)
                if resp.status_code >= 300:
                    run.records_skipped_duplicate += 1
                    errors.append(f"HTTP {resp.status_code} for {safe_url}")
                    continue

                content = resp.content[:MAX_RESPONSE_BYTES].decode("utf-8", errors="replace")
                extracted = _extract_program_fields(content, target["program_name"])

                payload = ProgramOfferingIngestRequest(
                    institution=InstitutionInput(
                        canonical_name=target["institution_name"],
                        country_code=target["country_code"],
                        city=target.get("city"),
                        benchmark_role=target.get("benchmark_role", "international_reference"),
                        website_url=f"https://{urlparse(safe_url).netloc}/",
                    ),
                    discipline_code=target.get("discipline_code", "mba"),
                    program_name=extracted["program_name"],
                    degree_type=target.get("degree_type", "MBA"),
                    modality=extracted["modality"] or target.get("modality"),  # type: ignore[arg-type]
                    language=target.get("language"),
                    discipline_attributes={
                        "html_title": extracted["html_title"],
                        "json_ld_found": extracted["json_ld_found"],
                    },
                    source_code="official_site_crawler",
                    source_url=safe_url,
                    consulted_at=datetime.now(timezone.utc),
                )
                result = ingest_offering(db, payload, ingestion_run_id=run.id)
                if result.action == "created":
                    run.records_created += 1
                elif result.action == "updated":
                    run.records_updated += 1
                else:
                    run.records_skipped_duplicate += 1
            except Exception as exc:
                errors.append(f"{url}: {exc}")

    run.status = "completed"
    if errors:
        run.error_summary = "; ".join(errors[:5])
    run.finished_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(run)
    return run
