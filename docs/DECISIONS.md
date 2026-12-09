# Registro de Decisiones Técnicas (ADR)

## ADR-001: Dashboards Web en lugar de Power BI (Fase 1)
- **Decisión:** Implementar los dashboards analíticos directamente en la aplicación web interna en lugar de crear vistas/reportes en Power BI.
- **Motivo:** Despliegue más sencillo, menor fricción operativa y experiencia unificada de consulta, comparación y análisis.

## ADR-002: Núcleo relacional PostgreSQL + JSONB por disciplina
- **Decisión:** Usar PostgreSQL 16 con tablas normalizadas para el núcleo común de cualquier maestría y columnas `JSONB` validadas por esquema para atributos específicos de cada disciplina (ej. MBA vs. otras maestrías).
- **Motivo:** Permite iniciar con MBA/Executive MBA y escalar a *All Masters* sin migraciones destructivas ni reconstrucción de la aplicación.

## ADR-003: Stack FastAPI + React (Vite + TypeScript)
- **Decisión:** Backend en Python/FastAPI y Frontend en React + Vite + TypeScript + Tailwind CSS.
- **Motivo:** Validación estricta de datos con Pydantic v2, bajo consumo de recursos, separación limpia frontend/backend y portabilidad directa a contenedores en Azure.

## ADR-004: Autenticación diferida a fase Azure
- **Decisión:** Trabajar sin login durante la Fase 1 local y preparar el backend/frontend para integrar Microsoft Entra ID (Azure AD) al desplegar en Azure.
- **Motivo:** Agilizar la construcción y validación del MVP funcional sin bloquear pruebas locales.

## ADR-005: Enfoque *Compliance-first* para fuentes externas
- **Decisión:** Iniciar el piloto con datos de UNIMINUTO, fuentes públicas oficiales (SNIES, ROR, OpenAlex) y cargas curadas, manteniendo `mastersportal.com` como referencia estratégica sujeta a revisión de términos de uso o acceso autorizado.
- **Motivo:** Evitar riesgos legales/técnicos y garantizar trazabilidad completa (`fuente`, `URL`, `fecha de consulta`).

## ADR-006: Soporte dual SQLite (local) / PostgreSQL (Azure/Docker)
- **Decisión:** Usar tipos portables en SQLAlchemy 2.0 (`Uuid` y `JSON().with_variant(JSONB(), "postgresql")`) y `sa.func.now()` en migraciones, dejando `sqlite:///./gai_local.db` por defecto para desarrollo local ligero sin Docker.
- **Motivo:** Permite ejecutar y validar el sistema completo en equipos con poco espacio en disco sin perder compatibilidad con PostgreSQL 16 + JSONB en Azure.
