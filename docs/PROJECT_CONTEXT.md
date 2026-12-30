# Global Academic Intelligence — UNIMINUTO (CADIT)

> Documento vivo de contexto del proyecto. Mantener actualizado tras cada hito aprobado.

## 1. Objetivo
Plataforma institucional de Inteligencia Académica Global para la Corporación Universitaria Minuto de Dios (UNIMINUTO) que recopila, organiza, consulta y analiza programas de maestría a nivel mundial para benchmarking académico:
- Posicionamiento de los programas de UNIMINUTO.
- Diferencias entre la oferta académica nacional e internacional.
- Tendencias en programas de maestría.
- Especializaciones y oportunidades académicas.
- Competidores y referentes internacionales.

## 2. Alcance
- **Cobertura temática:** Todas las áreas de maestría (*All Masters*).
- **Fase piloto (punto de partida):** **MBA y Executive MBA**. La arquitectura debe soportar incorporar nuevas disciplinas sin reconstruir la aplicación.
- **Ejes transversales de análisis estratégico (en todo programa y país):**
  1. **Énfasis de la universidad** (`university_emphasis`)
  2. **Orientación al estudiante / perfil de salida** (`student_orientation`)
  3. **Enfoque de la carrera / programa** (`program_focus`)
  4. **Enfoque del país del posgrado** (`country_focus`)
- **Producto:**
  1. Aplicación web interna con **dashboards web integrados**, explorador, comparador y gestión/curación de datos (no se usará Power BI en Fase 1).
  2. Sistema de datos trazable, versionado y validado.

## 3. Principios de Ingeniería y Datos
- Arquitectura modular y escalable; separación clara entre frontend, backend y almacenamiento.
- **Trazabilidad obligatoria:** Todo dato debe conservar `source_name`, `source_url` y `consulted_at` (fecha de consulta).
- **Históricos:** Conservar snapshots temporales; no sobrescribir cambios relevantes sin registro histórico.
- **Calidad y no invención:** Validar esquemas, evitar duplicados y dejar campos faltantes explícitamente nulos (`null`).
- **Cumplimiento legal en fuentes (*Compliance-first*):** No asumir extracción masiva sin revisar términos de uso / autorización.
- **Desarrollo progresivo:** Explicar y aprobar antes de implementar módulos grandes; evitar dependencias o código innecesario.

## 4. Fuentes de Información
- **Referencia clave solicitada:** [Mastersportal](https://www.mastersportal.com/) (sin acceso institucional ni API privada actualmente; sujeto a revisión de términos de uso antes de cualquier automatización).
- **Fuentes piloto iniciales:**
  - Datos oficiales propios de **UNIMINUTO**.
  - Fuentes públicas oficiales nacionales (ej. **SNIES Colombia**).
  - Fuentes/APIs abiertas internacionales (ej. **ROR**, **OpenAlex**) y cargas estructuradas curadas.

## 5. Stack Tecnológico y Despliegue
- **Repositorio Git:** `https://github.com/Dan-ala/MBAs_Automation.git`
- **Backend:** Python 3.12 + FastAPI + SQLAlchemy 2.0 + Alembic + Pydantic v2.
- **Base de datos:** PostgreSQL 16 (esquema relacional core + `JSONB` para atributos específicos por disciplina).
- **Frontend:** React + TypeScript + Vite + Tailwind CSS.
- **Entorno local:** Docker + Docker Compose.
- **Despliegue futuro:** Azure (Container Apps / App Service + Azure Database for PostgreSQL).
- **Autenticación:** Sin login en Fase 1 (local); integración con **Microsoft Entra ID** planificada para despliegue en Azure.

## 6. Identidad Visual (Marca CADIT)
Extraída en modo solo lectura desde la carpeta institucional de marca (`CADIT-logo-horizontal-color.svg`):
- **Azul primario:** `#004A93`
- **Azul oscuro:** `#00397A`
- **Azul marino (textos/contornos):** `#212844`
- **Azul claro (acentos):** `#3D7CC9`
- **Amarillo acento:** `#FFD300` (variante `#E0A800`)
- **Blanco:** `#FFFFFF`

## 7. Estado Actual
- [x] Arquitectura inicial, stack y decisiones base aprobadas.
- [x] Esqueleto mínimo del repositorio.
- [x] Revisión y aprobación del modelo de datos v1.
- [x] Modelos SQLAlchemy, migración inicial Alembic y seed base (MBA/EMBA + fuentes).
- [x] Esquemas Pydantic, servicio de ingesta/deduplicación e históricos y API REST v1.
- [x] Frontend Web (identidad CADIT, dashboards web, explorador, comparador y carga curada).
- [x] Ejecución integrada local (SQLite dual + migraciones + seed + pruebas E2E pasando).
- [x] Primer dataset piloto MBA/EMBA (UNIMINUTO + referentes) y conectores (ROR API + importador CSV + monitor `ingestion_runs`).
- [x] Conector oficial DEQAR (Europa) y `OfficialSiteCrawler` seguro (SSRF guard, HTTPS, `robots.txt`, JSON-LD).
- [ ] Edición curada desde UI, gestión de nuevas disciplinas (*All Masters*) y despliegue en Azure con Entra ID.
