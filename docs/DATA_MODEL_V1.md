# Modelo de Datos v1 — Global Academic Intelligence

Diseño relacional en **PostgreSQL 16** orientado a trazabilidad completa, conservación de históricos, deduplicación y extensibilidad de **MBA / Executive MBA** hacia **All Masters**.

## 1. Diagrama Entidad-Relación (Núcleo v1)

```text
institutions (1) ────────< (N) programs (1) ────────< (N) program_offerings
      │                                                       │
      │                                                       ├──< (N) program_snapshots
      │                                                       │         │
      └── (country_code, ror_id, snies_code)                  │         ▼
                                                              └───> sources
disciplines (1) ─────────< (N) programs                       (N) <─── ingestion_runs
```

## 2. Tablas Principales

### 2.1 `disciplines` (Escalabilidad *All Masters*)
Permite organizar todas las áreas de maestría sin cambiar el esquema.
- `id` (UUID, PK)
- `code` (VARCHAR, UNIQUE) — ej. `mba`, `emba`, `data_science`, `education`
- `name` (VARCHAR) — ej. `Master of Business Administration`
- `parent_id` (UUID, FK nullable a `disciplines.id`) — jerarquía de áreas (ej. *Business & Management* → *MBA*)
- `attribute_schema` (JSONB) — definición de campos específicos esperados para esa disciplina

### 2.2 `institutions` (Universidades y Escuelas de Negocio)
- `id` (UUID, PK)
- `canonical_name` (VARCHAR, NOT NULL)
- `short_name` (VARCHAR, nullable) — ej. `UNIMINUTO`
- `country_code` (CHAR(2), NOT NULL) — ISO 3166-1 alpha-2 (ej. `CO`, `US`, `ES`)
- `city` (VARCHAR, nullable)
- `institution_type` (VARCHAR, nullable) — `public`, `private`, `business_school`, `unknown`
- `benchmark_role` (VARCHAR, NOT NULL) — `own` (UNIMINUTO), `national_competitor`, `international_reference`
- `ror_id` (VARCHAR, UNIQUE, nullable) — identificador global abierto (Research Organization Registry)
- `snies_code` (VARCHAR, UNIQUE, nullable) — identificador oficial Colombia cuando aplique
- `website_url` (TEXT, nullable)
- `created_at`, `updated_at` (TIMESTAMPTZ)

### 2.3 `programs` (Definición académica del programa)
- `id` (UUID, PK)
- `institution_id` (UUID, FK -> `institutions.id`)
- `discipline_id` (UUID, FK -> `disciplines.id`)
- `canonical_name` (VARCHAR, NOT NULL)
- `degree_type` (VARCHAR, NOT NULL) — `MBA`, `EMBA`, `MSc`, `MA`, `LLM`, `Other`
- `canonical_key` (VARCHAR, UNIQUE, NOT NULL) — clave normalizada para evitar duplicados (`institution_id + normalized_name + degree_type`)
- `is_active` (BOOLEAN, default `true`)
- `created_at`, `updated_at` (TIMESTAMPTZ)

### 2.4 `program_offerings` (Estado actual validado de una oferta)
Un programa puede tener distintas ofertas (ej. presencial vs. virtual, o distintas sedes).
- `id` (UUID, PK)
- `program_id` (UUID, FK -> `programs.id`)
- `modality` (VARCHAR, nullable) — `onsite`, `online`, `hybrid`, `executive` (`null` si no se conoce)
- `language` (VARCHAR, nullable) — ISO 639-1 (ej. `es`, `en`, `bilingual`)
- `duration_months` (NUMERIC(5,1), nullable)
- `credits` (NUMERIC(6,1), nullable)
- `tuition_amount` (NUMERIC(12,2), nullable) — **nunca inventado**; `null` si no está publicado
- `tuition_currency` (CHAR(3), nullable) — ISO 4217 (`COP`, `USD`, `EUR`)
- `tuition_period` (VARCHAR, nullable) — `total_program`, `per_year`, `per_semester`
- `accreditations` (JSONB, default `[]`) — ej. `["AACSB", "AMBA", "EQUIS", "CNA"]`
- `specializations` (JSONB, default `[]`) — ej. `["Finanzas", "Analítica de Negocios"]`
- `discipline_attributes` (JSONB, default `{}`) — atributos propios de la disciplina y ejes estratégicos transversales:
  - *Ejemplo MBA/EMBA:* `min_experience_years`, `gmat_required`, `average_gmat`, `avg_work_experience_years`, `avg_salary_amount`, `class_size`, `intake`, `international_students_pct`, `women_pct`, `snies_program_code`.
  - *Ejes estratégicos transversales (todos los posgrados):* `university_emphasis` (énfasis de la universidad), `student_orientation` (hacia dónde orienta a los estudiantes), `program_focus` (enfoque de la carrera), `country_focus` (enfoque del país del posgrado).
- **Trazabilidad del dato vigente:**
  - `primary_source_id` (UUID, FK -> `sources.id`)
  - `source_url` (TEXT, NOT NULL)
  - `last_consulted_at` (TIMESTAMPTZ, NOT NULL)
  - `last_snapshot_id` (UUID, nullable)
  - `quality_status` (VARCHAR, NOT NULL) — `verified`, `needs_review`, `incomplete`

### 2.5 `sources` e `ingestion_runs` (Gobernanza y Compliance)
- **`sources`**: `id`, `code` (ej. `uniminuto_official`, `snies_co`, `ror_api`, `manual_curated`, `mastersportal_ref`), `name`, `base_url`, `source_type` (`official`, `open_api`, `curated_manual`, `reference_portal`), `tos_reviewed` (BOOLEAN), `is_enabled_for_automation` (BOOLEAN), `notes`.
- **`ingestion_runs`**: `id`, `source_id`, `started_at`, `finished_at`, `status` (`running`, `completed`, `failed`), `records_read`, `records_created`, `records_updated`, `records_skipped_duplicate`, `error_summary`.

### 2.6 `program_snapshots` (Histórico inmutable)
Cada consulta o actualización relevante inserta un registro histórico sin borrar los anteriores:
- `id` (UUID, PK)
- `offering_id` (UUID, FK -> `program_offerings.id`)
- `source_id` (UUID, FK -> `sources.id`)
- `ingestion_run_id` (UUID, FK nullable -> `ingestion_runs.id`)
- `source_url` (TEXT, NOT NULL)
- `consulted_at` (TIMESTAMPTZ, NOT NULL)
- `content_hash` (CHAR(64), NOT NULL) — SHA-256 del payload normalizado para detectar si hubo cambio real
- `normalized_data` (JSONB, NOT NULL) — fotografía completa de los campos en esa fecha
- `raw_payload` (JSONB, nullable) — respuesta cruda original cuando aplique

## 3. Reglas clave de calidad y deduplicación
1. **Cero datos inventados:** Cualquier campo no encontrado en la fuente se almacena como `null` y queda reflejado en `quality_status` (o métricas de completitud en el dashboard).
2. **Deduplicación en dos niveles:**
   - Instituciones: por `ror_id`, `snies_code` o `(lower(canonical_name), country_code)`.
   - Ofertas: por `(program_id, modality, language)` y `canonical_key`.
3. **Histórico sin ruido:** Si una nueva consulta produce el mismo `content_hash` que el último snapshot, solo se actualiza `last_consulted_at` (confirmando vigencia sin duplicar snapshots idénticos). Si cambia, se crea un nuevo snapshot.
