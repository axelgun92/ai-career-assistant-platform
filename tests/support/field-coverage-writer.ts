// WP2: writes tests/unit/source-field-coverage.test.ts and the PRODUCT_WIDE
// field cells of the coverage matrix from the hand-authored expectations
// (tests/fixtures/coverage/field-coverage-expectations.json). Test tooling
// only; run with `pnpm coverage:field-tests` after a reviewed change to the
// expectations. It never reads normalizer output: the expected values, the
// recorded deviations and the cell classifications all come from the
// expectations file and the rules below.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { contractFields, fixtureEvidenceKind, loadMatrix, matrixFile, type CoverageCell } from "./coverage-matrix";

export const expectationsFile = "tests/fixtures/coverage/field-coverage-expectations.json";
export const fieldTestFile = "tests/unit/source-field-coverage.test.ts";

const productFields = contractFields.filter((field) => field !== "jdLanguage" && field !== "languageRequirements");

type Item = { label: string; evidencePath: string; expected: Record<string, unknown>; basis: Record<string, string> };
type CoverageClass = { id: string; field: string; class: string; expected: string; demonstratedBy: string[]; status: CoverageCell["status"] | null; workPackage: string | null; limitation: string | null };
type Expectations = {
  items: Record<string, Item>;
  classItems: Record<string, Item>;
  deviations: Record<string, { defect: string; workPackage: string; explanation: string }>;
  classes: CoverageClass[];
};

const testName = (key: string, expectations: Expectations) => `${fieldTestFile}::${key} (${expectations.items[key]?.label ?? "class item"})`;
const splitRef = (ref: string) => ({ key: ref.slice(0, ref.lastIndexOf(".")), field: ref.slice(ref.lastIndexOf(".") + 1) });

// A semantic-class cell (cross-source): RT when every demonstrating
// assertion is a real item that equals its authored value; DEF when any of
// them is a recorded deviation; otherwise the status the class records
// (DEF, UV or EXP, with its limitation and owning work package).
export function describeClass(entry: CoverageClass, expectations: Expectations): Pick<CoverageCell, "expected" | "evidence" | "tests" | "status" | "limitation"> {
  const refs = entry.demonstratedBy.map(splitRef);
  for (const ref of refs) {
    const item = expectations.items[ref.key] ?? expectations.classItems[ref.key];
    if (!item || !(ref.field in item.expected)) throw new Error(`${entry.id}: ${ref.key}.${ref.field} has no authored value`);
  }
  const items = [...new Set(refs.map((ref) => ref.key))];
  const evidence = [...new Set(items.map((key) => (expectations.items[key] ?? expectations.classItems[key])!.evidencePath))].map((file) => ({ path: file, kind: fixtureEvidenceKind(file) ?? ("real" as const) }));
  const tests = items.map((key) => testName(key, expectations));
  const deviating = entry.demonstratedBy.filter((ref) => expectations.deviations[ref]);
  const owner = entry.workPackage ? `${entry.workPackage}: ` : "";
  if (entry.status) return { expected: entry.expected, evidence, tests, status: entry.status, limitation: `${owner}${entry.limitation ?? ""}${deviating.length ? ` Reproduced by: ${deviating.join(", ")}.` : ""}`.trim() };
  if (deviating.length) return { expected: entry.expected, evidence, tests, status: "DEF", limitation: `${owner}deviations ${deviating.join(", ")} (see the field cells).` };
  return { expected: entry.expected, evidence, tests, status: evidence.every((item) => item.kind === "real") && evidence.length ? "RT" : "SY", limitation: null };
}

// Fields no normalizer fills on a path, by design (EXP): the whole
// description is kept in jobDescription, and equity is read only by the
// manual-entry pasted-posting reader (Core TDD v1.24 §51).
const notExtracted = ["responsibilities", "requirements", "benefits", "additionalNotes", "compensationNotes"];
const byDesign = (key: string, field: string) =>
  notExtracted.includes(field) ? "Not populated by normalization by design: the full description is kept in jobDescription (Core TDD v1.24 §51)." :
  field === "equity" && !key.startsWith("manual.") ? "Equity is read only by the manual-entry pasted-posting reader; retrieval adapters and the browser extension leave it empty (Core TDD v1.24 §51)." :
  null;

// Source × path combinations with no retained or acquirable real evidence.
const noEvidence: Record<string, string> = {
  "himalayas.EXT_A": "No real Himalayas job page could be captured: himalayas.app serves a Cloudflare bot challenge (HTTP 403) to the capture browser (December 19, 2026); no stored capture exists. Unverified; deferral decision requested from Alex (not a DEFER).",
  "working-nomads.EXT_A": "Working Nomads has no job page of its own: /job/go/<id>/ redirects to the employer's posting or a category page (December 19, 2026), so a capture is always of another site. Unverified; applicability (NA) decision requested from Alex.",
};

export function describeCell(key: string, field: string, expectations: Expectations): Pick<CoverageCell, "expected" | "evidence" | "tests" | "status" | "limitation"> {
  const item = expectations.items[key];
  if (!item) return { expected: "pending product-wide coverage (WP2)", evidence: [], tests: [], status: "UV", limitation: noEvidence[key] ?? "No real evidence item." };
  const kind = fixtureEvidenceKind(item.evidencePath);
  const evidence = [{ path: item.evidencePath, kind: kind ?? "real" }];
  const tests = [testName(key, expectations)];
  const value = JSON.stringify(item.expected[field]);
  const basis = item.basis[field];
  const expected = `${field} of ${item.label}: ${value}${basis ? ` — ${basis}` : ""}`;
  const deviation = expectations.deviations[`${key}.${field}`];
  if (deviation) return { expected, evidence, tests, status: "DEF", limitation: `${deviation.defect} → ${deviation.workPackage}: ${deviation.explanation}` };
  const design = byDesign(key, field);
  if (design) return { expected, evidence, tests, status: "EXP", limitation: design };
  return { expected, evidence, tests, status: kind === "real" ? "RT" : "SY", limitation: null };
}

export function renderTest(expectations: Expectations): string {
  const classIds = new Map<string, string[]>();
  for (const entry of expectations.classes) for (const ref of entry.demonstratedBy) classIds.set(ref, [...(classIds.get(ref) ?? []), entry.id]);
  const assertion = (key: string, field: string, fieldCell: boolean) => {
    const ids = [...(fieldCell ? [`${key}.${field}.FIELD`] : []), ...(classIds.get(`${key}.${field}`) ?? [])];
    return [
      ...(ids.length ? [`    // coverage: ${ids.join(" ")}`] : []),
      `    expect(observed(${JSON.stringify(key)}, ${JSON.stringify(field)}), ${JSON.stringify(`${key}.${field}`)}).toEqual(expected(${JSON.stringify(key)}, ${JSON.stringify(field)}));`,
    ];
  };
  const lines = [
    "// Product-wide field coverage (Normalization Implementation Plan WP2, December 19, 2026).",
    "// GENERATED by tests/support/field-coverage-writer.ts (pnpm coverage:field-tests) from",
    "// tests/fixtures/coverage/field-coverage-expectations.json — do not edit by hand.",
    "//",
    "// Each real evidence item is normalized through its production path and every",
    "// contract field must equal the value authored by hand from the raw evidence",
    "// (never from normalizer output). A recorded deviation asserts the value the",
    "// normalizer produces today, and the last block asserts that it still differs",
    "// from the authored value, so a correction surfaces here.",
    'import { beforeAll, describe, expect, it } from "vitest";',
    'import { authoredItem, authoredMatcher, expectations, normalizedItems, observedValue, productFields, satisfies } from "../support/field-coverage";',
    "",
    "let items: Awaited<ReturnType<typeof normalizedItems>>;",
    "beforeAll(async () => {",
    "  items = await normalizedItems();",
    "}, 300_000);",
    "",
    "const authored = (key: string, field: string) => authoredItem(key)!.expected[field];",
    "const observed = (key: string, field: string) => observedValue(items[key]!.output, field, authored(key, field));",
    "const expected = (key: string, field: string) => {",
    "  const deviation = expectations.deviations[`${key}.${field}`];",
    "  return deviation ? deviation.observed : authoredMatcher(authored(key, field), items[key]!.item);",
    "};",
    "",
    'describe("every contract field of every source × path with real evidence equals its authored value", () => {',
  ];
  for (const [key, item] of Object.entries(expectations.items).sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`  it(${JSON.stringify(`${key} (${item.label})`)}, () => {`);
    for (const field of productFields) lines.push(...assertion(key, field, true));
    lines.push("  });");
  }
  lines.push(
    "});",
    "",
    'describe("further real items demonstrating semantic classes", () => {',
  );
  for (const [key, item] of Object.entries(expectations.classItems).sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`  it(${JSON.stringify(`${key} (class item)`)}, () => {`);
    for (const field of Object.keys(item.expected)) lines.push(...assertion(key, field, false));
    lines.push("  });");
  }
  lines.push(
    "});",
    "",
    'describe("recorded deviations and authored values", () => {',
    '  it("each recorded deviation still differs from the authored value", () => {',
    "    for (const cell of Object.keys(expectations.deviations)) {",
    '      const key = cell.slice(0, cell.lastIndexOf("."));',
    '      const field = cell.slice(cell.lastIndexOf(".") + 1);',
    "      expect(satisfies(observed(key, field), authored(key, field), items[key]!.item), cell).toBe(false);",
    "    }",
    "  });",
    '  it("every item has an authored value for every contract field", () => {',
    "    for (const [key, item] of Object.entries(expectations.items)) expect(Object.keys(item.expected).sort(), key).toEqual([...productFields].sort());",
    "  });",
    "});",
    "",
  );
  return lines.join("\n");
}

function main() {
  const expectations = JSON.parse(readFileSync(expectationsFile, "utf8")) as Expectations;
  writeFileSync(fieldTestFile, renderTest(expectations));
  const matrix = loadMatrix();
  let changed = 0;
  for (const cell of matrix.cells) {
    if (cell.scope !== "PRODUCT_WIDE" || cell.class !== "FIELD" || !productFields.includes(cell.field as (typeof productFields)[number])) continue;
    const impl = cell.source === "manual" ? "packages/normalization/src/index.ts (createManualOpportunityNormalizer)" : "packages/normalization/src/retrieved.ts (createRetrievedOpportunityNormalizer)";
    Object.assign(cell, describeCell(`${cell.source}.${cell.path}`, cell.field, expectations), { impl, deferral: null });
    // Unverified combinations stay pending: they are never counted complete.
    cell.pending = !expectations.items[`${cell.source}.${cell.path}`];
    changed += 1;
  }
  // Semantic-class cells are rewritten from the expectations' class list.
  const managed = new Set(expectations.classes.map((entry) => entry.id));
  matrix.cells = matrix.cells.filter((cell) => !managed.has(cell.id));
  for (const entry of expectations.classes) {
    matrix.cells.push({
      id: entry.id, source: "*", path: "*", field: entry.field as CoverageCell["field"], class: entry.class,
      impl: "packages/normalization/src (shared job-text, residency and compensation readers)", deferral: null, scope: "PRODUCT_WIDE", pending: false,
      ...describeClass(entry, expectations),
    });
  }
  writeFileSync(matrixFile, `${JSON.stringify(matrix, null, 2)}\n`);
  console.log(`wrote ${fieldTestFile}; classified ${changed} product-wide field cells and ${expectations.classes.length} semantic-class cells`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) main();
