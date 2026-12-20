// WP2: writes tests/unit/source-field-coverage.test.ts and the PRODUCT_WIDE
// field and semantic-class cells of the coverage matrix from the
// hand-authored expectations (tests/fixtures/coverage/field-coverage-expectations.json).
// Test tooling only; run with `pnpm coverage:field-tests` after a reviewed
// change to the expectations. That script runs writeCoverage under vitest
// (tests/support/coverage-writer.run.ts), which resolves the workspace
// packages the replay of reviewed cells needs. It never authors from normalizer output: the
// expected values, the recorded deviations and the classifications all come
// from the expectations file and the rules below. The one exception verifies,
// never authors: a cell credited by a manual review approval is credited only
// when the current replay's observed value is the one approved (Codex WP2
// review of 7fc82ba), checked by the same reviewedProblem the generated test
// calls.
//
// A field cell (source × path × field) aggregates every specimen of that
// source and path that authors the field: the primary item, class items and
// historical items. A confirmed defect on any of them keeps the cell DEF even
// when another specimen passes, so a defect is never displaced by a change of
// specimen (Codex WP2 review, finding 3).
import { readFileSync, writeFileSync } from "node:fs";
import { contractFields, fixtureEvidenceKind, loadMatrix, matrixFile, type CoverageCell } from "./coverage-matrix";
import { itemDifference, normalizedItems, observedValue, reviewedProblem, type ExpectedItem } from "./field-coverage";

// The current replay's observed value of a cell ("<item key>.<field>");
// undefined when it was not replayed (the cell then cannot be verified).
export type ReplayedValue = (cell: string) => { value: unknown } | undefined;
const notReplayed: ReplayedValue = () => undefined;

export const expectationsFile = "tests/fixtures/coverage/field-coverage-expectations.json";
export const fieldTestFile = "tests/unit/source-field-coverage.test.ts";

const productFields = contractFields.filter((field) => field !== "jdLanguage" && field !== "languageRequirements");

type Artifact = { path: string; locate: unknown };
type Item = { label: string; specimen: { url: string | null; tier: "historical" | "live"; artifacts: Artifact[] }; expected: Record<string, unknown>; basis: Record<string, string> };
type Deviation = { disposition: "DEFECT" | "OUTLIER_PROPOSED" | "DECISION_PENDING" | "EXTERNAL_LIMITATION"; defect: string; workPackage: string; explanation: string };
type CoverageClass = { id: string; field: string; class: string; expected: string; demonstratedBy: Array<{ ref: string }>; status: CoverageCell["status"] | null; workPackage: string | null; limitation: string | null };
// A comparison that needed review, approved by a person: the exact expected and
// observed values, who approved it, when and why (validated by
// reviewApprovalProblem in tests/support/field-coverage.ts).
type Review = { expected: unknown; observed: unknown; reviewer: string; date: string; reason: string };
type Expectations = {
  reviews?: Record<string, Review>;
  items: Record<string, Item>;
  classItems: Record<string, Item>;
  historicalItems: Record<string, Item>;
  deviations: Record<string, Deviation>;
  classes: CoverageClass[];
};

const blockOf = (key: string) => key.split("#")[0]!;
const splitRef = (ref: string) => ({ key: ref.slice(0, ref.lastIndexOf(".")), field: ref.slice(ref.lastIndexOf(".") + 1) });
const itemOf = (expectations: Expectations, key: string) => expectations.items[key] ?? expectations.classItems[key] ?? expectations.historicalItems[key];
const kindOfItem = (expectations: Expectations, key: string) => (expectations.items[key] ? "primary" : expectations.classItems[key] ? "class item" : "historical");
export const testName = (expectations: Expectations, key: string) => `${fieldTestFile}::${key} (${expectations.items[key]?.label ?? kindOfItem(expectations, key)})`;
const allKeys = (expectations: Expectations) => [...Object.keys(expectations.items), ...Object.keys(expectations.classItems), ...Object.keys(expectations.historicalItems)];

const evidenceOf = (items: Item[]) => {
  const seen = new Map<string, CoverageCell["evidence"][number]>();
  for (const item of items) {
    for (const artifact of item.specimen.artifacts) {
      if (!seen.has(artifact.path)) seen.set(artifact.path, { path: artifact.path, kind: fixtureEvidenceKind(artifact.path) ?? "real", tier: item.specimen.tier });
      else if (item.specimen.tier === "live") seen.get(artifact.path)!.tier = "live";
    }
  }
  return [...seen.values()];
};

// The cell status from the deviations among its specimens.
function statusOf(deviations: Array<[string, Deviation]>): { status: CoverageCell["status"]; limitation: string } | null {
  const describe = (entries: Array<[string, Deviation]>) => entries.map(([cell, deviation]) => `${cell}: ${deviation.defect} → ${deviation.workPackage}: ${deviation.explanation}`).join(" | ");
  const of = (disposition: Deviation["disposition"]) => deviations.filter(([, deviation]) => deviation.disposition === disposition);
  if (of("DEFECT").length) return { status: "DEF", limitation: describe(of("DEFECT")) };
  if (of("EXTERNAL_LIMITATION").length) return { status: "EXT", limitation: describe(of("EXTERNAL_LIMITATION")) };
  if (of("DECISION_PENDING").length) return { status: "UV", limitation: `Expected value awaits Alex's decision: ${describe(of("DECISION_PENDING"))}` };
  if (of("OUTLIER_PROPOSED").length) return { status: "UV", limitation: `Proposed acceptable outlier, awaiting Alex's decision: ${describe(of("OUTLIER_PROPOSED"))}` };
  return null;
}

// A semantic-class cell (cross-source): RT when every demonstrating
// assertion is real evidence equal to its authored value; DEF when one of
// them is a recorded defect; otherwise the status the class records (DEF,
// UV or EXP, with its limitation and owning work package).
export function describeClass(entry: CoverageClass, expectations: Expectations): Pick<CoverageCell, "expected" | "evidence" | "tests" | "status" | "limitation"> {
  const refs = entry.demonstratedBy.map((evidence) => splitRef(evidence.ref));
  for (const ref of refs) {
    const item = itemOf(expectations, ref.key);
    if (!item || !(ref.field in item.expected)) throw new Error(`${entry.id}: ${ref.key}.${ref.field} has no authored value`);
  }
  const keys = [...new Set(refs.map((ref) => ref.key))];
  const evidence = evidenceOf(keys.map((key) => itemOf(expectations, key)!));
  const tests = keys.map((key) => testName(expectations, key));
  const deviating = entry.demonstratedBy.map((evidence) => evidence.ref).filter((ref) => expectations.deviations[ref]?.disposition === "DEFECT");
  const owner = entry.workPackage ? `${entry.workPackage}: ` : "";
  if (entry.status) return { expected: entry.expected, evidence, tests, status: entry.status, limitation: `${owner}${entry.limitation ?? ""}${deviating.length ? ` Reproduced by: ${deviating.join(", ")}.` : ""}`.trim() };
  if (deviating.length) return { expected: entry.expected, evidence, tests, status: "DEF", limitation: `${owner}defects ${deviating.join(", ")} (see the field cells).` };
  return { expected: entry.expected, evidence, tests, status: evidence.length && evidence.every((item) => item.kind === "real") ? "RT" : "SY", limitation: null };
}

// Fields no normalizer fills on a path, by design (EXP): the whole
// description is kept in jobDescription, and equity is read only by the
// manual-entry pasted-posting reader (Core TDD v1.24 §51).
const notExtracted = ["responsibilities", "requirements", "benefits", "additionalNotes", "compensationNotes"];
const byDesign = (block: string, field: string) =>
  notExtracted.includes(field) ? "Not populated by normalization by design: the full description is kept in jobDescription (Core TDD v1.24 §51)." :
  field === "equity" && !block.startsWith("manual.") ? "Equity is read only by the manual-entry pasted-posting reader; retrieval adapters and the browser extension leave it empty (Core TDD v1.24 §51)." :
  null;

// Source × path combinations with no retained or acquirable real evidence.
const noEvidence: Record<string, string> = {
  "himalayas.EXT_A": "No real Himalayas job page captured: himalayas.app served a Cloudflare bot challenge (HTTP 403) to the cloud capture browser (December 19, 2026); no stored capture exists. Unverified pending an ordinary local capture attempt (Alex, Phase 1); not deferred.",
  "working-nomads.EXT_A": "Unverified: a sampled /job/go/<id>/ link redirected to the employer or a category page (December 19, 2026). Whether native Working Nomads job pages exist is to be verified on a current listing (Phase 1); not NA.",
};

export function describeCell(block: string, field: string, expectations: Expectations, replayed: ReplayedValue = notReplayed): Pick<CoverageCell, "expected" | "evidence" | "tests" | "status" | "limitation"> {
  const primary = expectations.items[block];
  if (!primary) return { expected: "pending product-wide coverage (WP2)", evidence: [], tests: [], status: "UV", limitation: noEvidence[block] ?? "No real evidence item." };
  const keys = allKeys(expectations).filter((key) => blockOf(key) === block && field in itemOf(expectations, key)!.expected);
  const evidence = evidenceOf(keys.map((key) => itemOf(expectations, key)!));
  const tests = keys.map((key) => testName(expectations, key));
  const basis = primary.basis[field];
  const others = keys.filter((key) => key !== block);
  const expected = `${field} of ${primary.label}: ${JSON.stringify(primary.expected[field])}${basis ? ` — ${basis}` : ""}${others.length ? ` (also asserted on ${others.join(", ")})` : ""}`;
  const deviated = statusOf(keys.map((key) => `${key}.${field}`).filter((cell) => expectations.deviations[cell]).map((cell) => [cell, expectations.deviations[cell]!]));
  if (deviated) return { expected, evidence, tests, ...deviated };
  const reviewed = keys.map((key) => `${key}.${field}`).filter((cell) => expectations.reviews?.[cell]);
  // A reviewed cell is credited only when the current replay's observed value
  // is known, the comparison still needs review, and the approval accepts the
  // exact expected and observed values (reviewedProblem). Otherwise it stays
  // uncredited.
  const unverified = reviewed.filter((cell) => {
    const current = replayed(cell);
    if (!current) return true;
    const item = itemOf(expectations, cell.slice(0, cell.lastIndexOf(".")))! as unknown as ExpectedItem;
    const found = itemDifference(item, field, current.value, item.expected[field]);
    return !found?.startsWith("REVIEW:") || reviewedProblem(cell, found, expectations.reviews, item.expected[field], current.value) !== null;
  });
  if (unverified.length) return { expected, evidence, tests, status: "UV", limitation: `Manual review approval not verified against the current replay (missing replay, incomplete approval, or approved for other expected or observed values): ${unverified.join(", ")}` };
  if (reviewed.length) {
    const limitation = `Equivalence confirmed by manual review: ${reviewed.map((cell) => `${cell} (${expectations.reviews![cell]!.reviewer}, ${expectations.reviews![cell]!.date}: ${expectations.reviews![cell]!.reason})`).join(" | ")}`;
    return { expected, evidence, tests, status: evidence.every((item) => item.kind === "real") ? "RT" : "SY", limitation };
  }
  const design = byDesign(block, field);
  if (design) return { expected, evidence, tests, status: "EXP", limitation: design };
  return { expected, evidence, tests, status: evidence.every((item) => item.kind === "real") ? "RT" : "SY", limitation: null };
}

const skipExcerpt = ["source", "sourceType", "externalListingId", "canonicalUrl", "jobDescription"];

export function renderTest(expectations: Expectations): string {
  const classIds = new Map<string, string[]>();
  for (const entry of expectations.classes) for (const evidence of entry.demonstratedBy) classIds.set(evidence.ref, [...(classIds.get(evidence.ref) ?? []), entry.id]);
  const assertion = (key: string, field: string) => {
    const ids = [`${blockOf(key)}.${field}.FIELD`, ...(classIds.get(`${key}.${field}`) ?? [])];
    return [`    // coverage: ${ids.join(" ")}`, `    expect(problem(${JSON.stringify(key)}, ${JSON.stringify(field)}), ${JSON.stringify(`${key}.${field}`)}).toBeNull();`];
  };
  const block = (title: string, entries: Array<[string, Item]>, label: (key: string, item: Item) => string, fields: (item: Item) => string[]) => {
    lines.push(`describe(${JSON.stringify(title)}, () => {`);
    for (const [key, item] of entries.sort(([a], [b]) => a.localeCompare(b))) {
      lines.push(`  it(${JSON.stringify(label(key, item))}, () => {`);
      for (const field of fields(item)) lines.push(...assertion(key, field));
      lines.push("  });");
    }
    lines.push("});", "");
  };
  const lines = [
    "// Product-wide field coverage (Normalization Implementation Plan WP2; Phase 0 repair, December 19, 2026).",
    "// GENERATED by tests/support/field-coverage-writer.ts (pnpm coverage:field-tests) from",
    "// tests/fixtures/coverage/field-coverage-expectations.json — do not edit by hand.",
    "//",
    "// Each real specimen is normalized through its production path and every authored",
    "// field must equal the value authored by hand from the raw evidence (never from",
    "// normalizer output), compared by field type (tests/support/field-coverage.ts). A",
    "// recorded deviation asserts the value the normalizer produces today; the binding",
    "// block asserts that every specimen is located in its cited artifact and that every",
    "// stated value and class demonstration is stated in that specimen.",
    'import { beforeAll, describe, expect, it } from "vitest";',
    'import { readFileSync } from "node:fs";',
    'import { allItems, authoredItem, cueFiles, cueSentences, excerptProblem, itemDifference, replayBindingProblem, reviewApprovalProblem, reviewedProblem, expectations, normalizedItems, observedValue, productFields, specimenSegment, type ProductField } from "../support/field-coverage";',
    "",
    "let items: Awaited<ReturnType<typeof normalizedItems>>;",
    "beforeAll(async () => {",
    "  items = await normalizedItems();",
    "}, 300_000);",
    "",
    "const authored = (key: string, field: string) => authoredItem(key)!.expected[field];",
    "const reviews = (expectations as unknown as { reviews?: Record<string, unknown> }).reviews;",
    "const observed = (key: string, field: string) => observedValue(items[key]!.output, field);",
    "// Null when the comparison passes, or the observed value is exactly the recorded",
    "// deviation, or a comparison that needed review has a valid approval for this",
    "// exact cell, expected and observed value (reviewedProblem). A MISMATCH, or a",
    "// REVIEW without such an approval, fails.",
    "function problem(key: string, field: string): string | null {",
    "  const deviation = expectations.deviations[`${key}.${field}`];",
    "  if (!deviation) {",
    "    const found = itemDifference(authoredItem(key)!, field, observed(key, field), authored(key, field));",
    "    return reviewedProblem(`${key}.${field}`, found, reviews, authored(key, field), observed(key, field));",
    "  }",
    "  return JSON.stringify(observed(key, field)) === JSON.stringify(deviation.observed) ? null : `recorded deviation changed: was ${JSON.stringify(deviation.observed)}, now ${JSON.stringify(observed(key, field))}`;",
    "}",
    "",
  ];
  block("every contract field of every source × path with real evidence equals its authored value", Object.entries(expectations.items), (key, item) => `${key} (${item.label})`, () => [...productFields]);
  block("further real specimens demonstrating semantic classes", Object.entries(expectations.classItems), (key) => `${key} (class item)`, (item) => Object.keys(item.expected));
  block("historical specimens of confirmed defects (regression only; never live acceptance)", Object.entries(expectations.historicalItems), (key) => `${key} (historical)`, (item) => Object.keys(item.expected));
  lines.push(
    'describe("evidence binding, recorded deviations and authored values", () => {',
    '  it("every specimen is located exactly once in each cited artifact", () => {',
    "    for (const [key, item] of allItems()) for (const artifact of item.specimen.artifacts) expect(() => specimenSegment(artifact), `${key}: ${artifact.path}`).not.toThrow();",
    "  });",
    '  it("every replayed specimen is the specimen its citations locate", () => {',
    "    for (const [key, entry] of Object.entries(items)) expect(replayBindingProblem(authoredItem(key)!, entry.item.raw), key).toBeNull();",
    "  });",
    '  it("every stated authored value cites what states it in its own specimen", () => {',
    `    const identity = new Set(${JSON.stringify(skipExcerpt)});`,
    "    for (const [key, item] of allItems()) {",
    "      for (const [field, value] of Object.entries(item.expected)) {",
    "        if (identity.has(field) || value === null || (Array.isArray(value) && value.length === 0)) continue;",
    "        const excerpt = item.excerpts[field];",
    "        expect(excerpt === undefined ? `no excerpt for ${field}` : excerptProblem(item, excerpt), `${key}.${field}`).toBeNull();",
    "      }",
    "    }",
    "  });",
    '  it("every class demonstration is stated in its own specimen", () => {',
    "    for (const entry of expectations.classes) for (const evidence of entry.demonstratedBy) {",
    '      const key = evidence.ref.slice(0, evidence.ref.lastIndexOf("."));',
    "      expect(excerptProblem(authoredItem(key)!, evidence.excerpt), `${entry.id} ← ${evidence.ref}`).toBeNull();",
    "    }",
    "  });",
    '  it("every asserted Unknown whose specimen mentions the subject has a reviewed disposition (cue audit)", () => {',
    "    const audit = (JSON.parse(readFileSync(cueFiles.audit, \"utf8\")) as { cells: Record<string, { disposition: string; reason: string }> }).cells;",
    "    const dispositions = new Set([\"UNSTATED\", \"NOT_A_STATEMENT\", \"AMBIGUOUS_OR_CONFLICTING\", \"BY_APPROVED_DESIGN\"]);",
    "    // Primary items, and live specimens (Phase 1) for the fields they author.",
    "    const audited = [...Object.entries(expectations.items), ...Object.entries(expectations.classItems).filter(([, item]) => item.specimen.tier === \"live\")];",
    "    for (const [key, item] of audited) for (const field of productFields.filter((name) => name in item.expected)) {",
    "      const value = item.expected[field];",
    "      if (!(value === null || (Array.isArray(value) && value.length === 0)) || expectations.deviations[`${key}.${field}`]) continue;",
    "      if (!cueSentences(item, field as ProductField).length) continue;",
    "      const entry = audit[`${key}.${field}`];",
    "      expect(entry && dispositions.has(entry.disposition) && entry.reason.length > 10 ? null : \"no reviewed disposition\", `${key}.${field}`).toBeNull();",
    "    }",
    // Scans every live specimen's text for cues: over vitest's 5 s default under full-suite load.
    "  }, 60_000);",
    '  it("each recorded deviation still differs from the authored value", () => {',
    "    for (const cell of Object.keys(expectations.deviations)) {",
    '      const key = cell.slice(0, cell.lastIndexOf("."));',
    '      const field = cell.slice(cell.lastIndexOf(".") + 1);',
    "      expect(itemDifference(authoredItem(key)!, field, observed(key, field), authored(key, field)), cell).not.toBeNull();",
    "    }",
    "  });",
    '  it("each recorded manual review is a complete, current approval of a comparison that needs review", () => {',
    "    for (const [cell, approval] of Object.entries(reviews ?? {})) {",
    '      const key = cell.slice(0, cell.lastIndexOf("."));',
    '      const field = cell.slice(cell.lastIndexOf(".") + 1);',
    "      if (!authoredItem(key) || !(field in authoredItem(key)!.expected)) { expect(\"no such specimen field\", cell).toBeNull(); continue; }",
    "      expect(itemDifference(authoredItem(key)!, field, observed(key, field), authored(key, field))?.startsWith(\"REVIEW:\") ? null : \"not a comparison needing review\", cell).toBeNull();",
    "      expect(reviewApprovalProblem(approval, authored(key, field), observed(key, field)), cell).toBeNull();",
    "    }",
    "  });",
    '  it("every authoring correction cites the rule, accepted behaviour or decision behind it", () => {',
    "    for (const correction of (expectations as unknown as { corrections: Array<{ cell: string; reason: string }> }).corrections) {",
    "      expect(/§51|[Aa]ccepted|decision|[Aa]pproved|plan|Codex/.test(correction.reason) ? null : \"no cited rule\", correction.cell).toBeNull();",
    "    }",
    "  });",
    '  it("every primary item has an authored value for every contract field", () => {',
    "    for (const [key, item] of Object.entries(expectations.items)) expect(Object.keys(item.expected).sort(), key).toEqual([...productFields].sort());",
    "  });",
    "});",
    "",
  );
  return lines.join("\n");
}

export async function writeCoverage(): Promise<void> {
  const expectations = JSON.parse(readFileSync(expectationsFile, "utf8")) as Expectations;
  // Only reviewed cells need the replay, the same one the generated test makes.
  let replayed = notReplayed;
  if (Object.keys(expectations.reviews ?? {}).length) {
    const items = await normalizedItems();
    replayed = (cell) => {
      const entry = items[cell.slice(0, cell.lastIndexOf("."))];
      return entry ? { value: observedValue(entry.output, cell.slice(cell.lastIndexOf(".") + 1)) } : undefined;
    };
  }
  writeFileSync(fieldTestFile, renderTest(expectations));
  const matrix = loadMatrix();
  let changed = 0;
  for (const cell of matrix.cells) {
    if (cell.scope !== "PRODUCT_WIDE" || cell.class !== "FIELD" || !productFields.includes(cell.field as (typeof productFields)[number])) continue;
    const impl = cell.source === "manual" ? "packages/normalization/src/index.ts (createManualOpportunityNormalizer)" : "packages/normalization/src/retrieved.ts (createRetrievedOpportunityNormalizer)";
    Object.assign(cell, describeCell(`${cell.source}.${cell.path}`, cell.field, expectations, replayed), { impl, deferral: null });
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
