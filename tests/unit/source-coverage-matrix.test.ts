// Permanent coverage completeness check (December 8, 2026; Normalization
// Implementation Plan §D rule 4, Language Eligibility Plan §9).
// Structural rules always block. The INTERIM_WORKSTREAM and PRODUCT_WIDE
// gates block only once the matrix's `enforcement` switches them to
// "enforce" (language acceptance, then the end of step 6 per Normalization
// Plan §D rule 4). A passing check is
// not proof of semantic correctness; the annotated assertions are reviewed.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  annotatedCells,
  contractFields,
  coverageReportFile,
  loadMatrix,
  removedSources,
  renderReport,
  sourcePaths,
  validateMatrix,
  type CoverageMatrix,
} from "../support/coverage-matrix";

const matrix = loadMatrix();
const problems = validateMatrix(matrix);

describe("the source coverage matrix", () => {
  it("is structurally valid: schema, references, evidence kinds, annotations, deferral records", () => {
    expect(problems.structural).toEqual([]);
  });

  it("has a cell for every retained source × applicable path × the 43-field contract", () => {
    expect(contractFields).toHaveLength(43);
    for (const [source, list] of Object.entries(sourcePaths)) {
      for (const path of list) {
        for (const field of contractFields) {
          expect(matrix.cells.some((cell) => cell.source === source && cell.path === path && cell.field === field), `${source} × ${path} × ${field}`).toBe(true);
        }
      }
    }
    expect(matrix.cells.filter((cell) => removedSources.includes(cell.source))).toEqual([]);
  });

  it("enforces the interim workstream gate when switched on", () => {
    if (matrix.enforcement.INTERIM_WORKSTREAM === "enforce") expect(problems.interim).toEqual([]);
    else expect(problems.interim.length).toBeGreaterThanOrEqual(0);
  });

  it("enforces the product-wide gate when switched on", () => {
    if (matrix.enforcement.PRODUCT_WIDE === "enforce") expect(problems.productWide).toEqual([]);
    else expect(problems.productWide.length).toBeGreaterThanOrEqual(0);
  });

  it("keeps SOURCE_COVERAGE.md current (pnpm coverage:report)", () => {
    expect(readFileSync(coverageReportFile, "utf8")).toBe(renderReport(matrix, problems));
  });
});

describe("the coverage rules themselves", () => {
  const base: CoverageMatrix = { version: 1, enforcement: { INTERIM_WORKSTREAM: "enforce", PRODUCT_WIDE: "report" }, cells: [] };
  const cell = (overrides: Record<string, unknown>) => ({
    id: "*.*.jdLanguage.EXAMPLE",
    source: "*",
    path: "*" as const,
    field: "jdLanguage" as const,
    class: "EXAMPLE",
    expected: "x",
    impl: "",
    evidence: [],
    tests: [],
    status: "RT" as const,
    limitation: null,
    deferral: null,
    scope: "INTERIM_WORKSTREAM" as const,
    pending: false,
    ...overrides,
  });
  const files: Record<string, string> = {
    "real.json": "{}",
    "synthetic.json": "{}",
    "t.test.ts": "  // coverage: *.*.jdLanguage.EXAMPLE\n  expect(1).toBe(1);\n  // coverage: *.*.jdLanguage.DANGLING\n  const x = 1;\n",
  };
  const read = (file: string) => files[file] ?? null;
  const kind = (file: string) => (file === "real.json" ? "real" : file === "synthetic.json" ? "synthetic" : null);
  const structural = (cells: unknown[]) =>
    validateMatrix({ ...base, cells: cells as CoverageMatrix["cells"] }, read, kind).structural.filter((problem) => !problem.startsWith("missing cell"));

  it("accepts RT only with real evidence and an annotated assertion", () => {
    expect(structural([cell({ evidence: [{ path: "real.json", kind: "real" }], tests: ["t.test.ts::x"] })])).toEqual([]);
    expect(structural([cell({ evidence: [{ path: "synthetic.json", kind: "synthetic" }], tests: ["t.test.ts::x"] })])).toContain("*.*.jdLanguage.EXAMPLE: RT requires real evidence");
    expect(structural([cell({ evidence: [{ path: "real.json", kind: "real" }] })])).toContain("*.*.jdLanguage.EXAMPLE: RT requires at least one annotated assertion");
  });

  it("rejects a fixture whose recorded kind contradicts the cell", () => {
    expect(structural([cell({ evidence: [{ path: "synthetic.json", kind: "real" }], tests: ["t.test.ts::x"] })])[0]).toMatch(/is synthetic, cell says real/);
  });

  it("requires the annotation directly above an expect(", () => {
    expect(annotatedCells(files["t.test.ts"]).valid.has("*.*.jdLanguage.EXAMPLE")).toBe(true);
    expect(annotatedCells(files["t.test.ts"]).dangling).toEqual(["*.*.jdLanguage.DANGLING"]);
    expect(structural([cell({ id: "*.*.jdLanguage.DANGLING", class: "DANGLING", status: "SY", evidence: [{ path: "synthetic.json", kind: "synthetic" }], tests: ["t.test.ts::x"] })])[0]).toMatch(/no "\/\/ coverage/);
  });

  it("requires approver and date for DEFER and blocks PROPOSED_DEFER at the gate", () => {
    expect(structural([cell({ status: "DEFER", tests: ["t.test.ts::x"], deferral: { state: "DEFER", approver: null, date: null, limitation: "x" } })])).toContain("*.*.jdLanguage.EXAMPLE: DEFER needs an approver and a date");
    const gated = validateMatrix({ ...base, cells: [cell({ status: "PROPOSED_DEFER", deferral: { state: "PROPOSED_DEFER", approver: null, date: null, limitation: "x" } })] as CoverageMatrix["cells"] }, read, kind);
    expect(gated.interim[0]).toMatch(/PROPOSED_DEFER \(needs Alex's approval\)/);
  });

  it("never counts a pending placeholder as complete", () => {
    const gated = validateMatrix({ ...base, cells: [cell({ status: "EXP", pending: true })] as CoverageMatrix["cells"] }, read, kind);
    expect(gated.interim).toEqual(["*.*.jdLanguage.EXAMPLE: pending"]);
  });
});
