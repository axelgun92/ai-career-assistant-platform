# Coverage and regression matrix

- `source-coverage.json` — one cell per source × acquisition path × normalized field × semantic class (schema in `tests/support/coverage-matrix.ts`; JSON Schema mirror in `source-coverage.schema.json`). `pending: true` placeholders are never counted complete.
- `fixture-evidence.json` — real/synthetic classification of fixture locations without a `meta.json` (adapter fixtures carry `"evidence"` in `tests/fixtures/sources/*/meta.json`).
- Checked by `tests/unit/source-coverage-matrix.test.ts`; `pnpm coverage:report` regenerates `SOURCE_COVERAGE.md`; `pnpm coverage:scaffold` adds missing placeholders without touching existing cells.
- Workflow: AGENTS.md, "Extraction / Normalization Change Workflow".
