// Permanent Coverage and Regression Matrix (December 8, 2026; Normalization
// Implementation Plan §D, Language Eligibility Plan §9). Test tooling only.
//
// tests/fixtures/coverage/source-coverage.json holds one cell per
// (source, acquisition path, normalized field, semantic class). This module
// validates the matrix structurally (schema, references, evidence kinds,
// assertion annotations, deferral records) and reports completeness for the
// two enforcement scopes. Passing it is NOT proof of semantic correctness:
// adequacy of each annotated assertion is confirmed in review.
//
//   pnpm coverage:report    regenerate SOURCE_COVERAGE.md from the matrix
//   pnpm coverage:scaffold  add missing pending placeholder cells (never edits existing cells)
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

export const matrixFile = "tests/fixtures/coverage/source-coverage.json";
export const evidenceManifestFile = "tests/fixtures/coverage/fixture-evidence.json";
export const coverageReportFile = "AI Job Assistant Project/Md and README Docs/SOURCE_COVERAGE.md";

export const paths = ["API", "FEED", "EMBEDDED", "PUBLIC", "EXT_A", "EXT_B", "MANUAL", "PASTE"] as const;
export const statuses = ["RT", "R", "SY", "IA", "DEF", "EXP", "EXT", "NA", "UV", "PROPOSED_DEFER", "DEFER"] as const;

// The normalized contract: the 41 baseline fields (d876351) plus the two
// Amendment L fields.
export const contractFields = [
  "additionalNotes", "applicationUrl", "atsPlatform", "atsRequisitionId", "benefits", "bonus", "canonicalUrl", "closingDate",
  "companyId", "compensationBasis", "compensationNotes", "compensationTiers", "currency", "department", "employerOfRecordRegions",
  "employmentType", "equity", "externalListingId", "jobDescription", "location", "postingDate", "relocationSupport", "remoteStatus",
  "requirements", "residencyExclusions", "residencyRegions", "residencyRequirement", "responsibilities", "salaryMax", "salaryMin",
  "salaryText", "seniority", "seniorityLabel", "source", "sourceType", "timeZoneRequirements", "title", "visaSponsorship",
  "workArrangements", "workAuthorizationRegions", "workAuthorizationRequirement",
  "jdLanguage", "languageRequirements",
] as const;

// Eligibility (outcome) cells use a pseudo-field.
export const eligibilityFields = ["eligibility:language", "eligibility:geography", "eligibility:salary"] as const;

// Retained sources and the acquisition paths each one supports. Adzuna is
// scheduled for removal (Normalization Plan §G, WP1) and has no cells.
export const sourcePaths: Record<string, Array<(typeof paths)[number]>> = {
  greenhouse: ["API", "EXT_A"],
  lever: ["API", "EXT_A"],
  ashby: ["API", "EXT_A"],
  smartrecruiters: ["API", "EXT_A"],
  workday: ["PUBLIC", "EXT_A"],
  workable: ["API", "EXT_A"],
  wellfound: ["EMBEDDED", "EXT_A"],
  "remote-ok": ["API", "EXT_A"],
  "we-work-remotely": ["FEED", "EXT_A"],
  himalayas: ["API", "EXT_A"],
  "working-nomads": ["API", "EXT_A"],
  linkedin: ["EXT_A", "EXT_B"],
  "welcome-to-the-jungle": ["EXT_A", "EXT_B"],
  manual: ["MANUAL", "PASTE"],
};
export const removedSources = ["adzuna"];

export const cellSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9*:-]+(\.[A-Za-z0-9*:_-]+)+$/),
    source: z.string(),
    path: z.union([z.enum(paths), z.literal("*")]),
    field: z.union([z.enum(contractFields), z.enum(eligibilityFields)]),
    class: z.string().min(1),
    expected: z.string().min(1),
    impl: z.string(),
    // tier (WP2, December 19, 2026): "live" evidence was confirmed published
    // when collected and counts toward live acceptance; "historical" evidence
    // (retained captures and fixtures, possibly expired) is regression only.
    evidence: z.array(z.object({ path: z.string(), kind: z.enum(["real", "synthetic"]), tier: z.enum(["historical", "live"]).optional() }).strict()),
    tests: z.array(z.string().regex(/^[^:]+::.+$/)),
    status: z.enum(statuses),
    limitation: z.string().nullable(),
    deferral: z
      .object({ state: z.enum(["PROPOSED_DEFER", "DEFER"]), approver: z.string().nullable(), date: z.string().nullable(), limitation: z.string() })
      .strict()
      .nullable(),
    scope: z.enum(["INTERIM_WORKSTREAM", "PRODUCT_WIDE"]),
    pending: z.boolean().default(false),
  })
  .strict();
export type CoverageCell = z.infer<typeof cellSchema>;

export const matrixSchema = z
  .object({
    version: z.literal(1),
    enforcement: z.object({ INTERIM_WORKSTREAM: z.enum(["report", "enforce"]), PRODUCT_WIDE: z.enum(["report", "enforce"]) }).strict(),
    cells: z.array(cellSchema),
  })
  .strict();
export type CoverageMatrix = z.infer<typeof matrixSchema>;

export const evidenceManifestSchema = z.record(z.string(), z.object({ evidence: z.enum(["real", "synthetic"]), note: z.string() }).strict());

export function loadMatrix(file = matrixFile): CoverageMatrix {
  return matrixSchema.parse(JSON.parse(readFileSync(file, "utf8")));
}

// The evidence kind a fixture path carries: a sources/<name>/meta.json
// "evidence" flag, or the fixture manifest (longest matching prefix).
export function fixtureEvidenceKind(fixturePath: string, manifest = evidenceManifestSchema.parse(JSON.parse(readFileSync(evidenceManifestFile, "utf8")))): "real" | "synthetic" | null {
  const sourceMeta = /^tests\/fixtures\/sources\/([^/]+)\//.exec(fixturePath);
  if (sourceMeta) {
    const meta = path.join("tests/fixtures/sources", sourceMeta[1], "meta.json");
    if (existsSync(meta)) {
      const evidence = (JSON.parse(readFileSync(meta, "utf8")) as { evidence?: string }).evidence;
      if (evidence === "real" || evidence === "synthetic") return evidence;
    }
  }
  const match = Object.keys(manifest)
    .filter((prefix) => fixturePath === prefix || fixturePath.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`) || fixturePath.startsWith(prefix))
    .sort((a, b) => b.length - a.length)[0];
  return match ? manifest[match].evidence : null;
}

// `// coverage: <id>` must sit directly above (ignoring blank lines) a line
// that contains `expect(`. Returns the annotated cell ids of a test file.
export function annotatedCells(source: string): { valid: Set<string>; dangling: string[] } {
  const lines = source.split("\n");
  const valid = new Set<string>();
  const dangling: string[] = [];
  lines.forEach((line, index) => {
    const match = /\/\/\s*coverage:\s*(.+)$/.exec(line.trim());
    if (!match) return;
    const ids = match[1].split(/[\s,]+/).filter(Boolean);
    let next = index + 1;
    while (next < lines.length && !lines[next].trim()) next += 1;
    const ok = next < lines.length && lines[next].includes("expect(");
    for (const id of ids) (ok ? valid.add(id) : dangling.push(id));
  });
  return { valid, dangling };
}

export interface MatrixProblems {
  structural: string[]; // always blocking
  interim: string[]; // blocking only when INTERIM_WORKSTREAM is enforced
  productWide: string[]; // blocking only when PRODUCT_WIDE is enforced
}

const passing = new Set(["RT", "EXP", "EXT", "NA", "DEFER"]);

// Live evidence (WP2, Codex review of 7e8df70): an artifact counts as live
// only with a collection record in tests/fixtures/coverage/live-evidence.json
// that matches the file's content and records that the posting was
// published when collected. A tier label alone never earns live credit.
//   PUBLIC_FETCH         fetched fresh from the public source (normalization
//                        replays it offline)
//   PRODUCT_ACQUISITION  acquired by the product itself (adapter run or the
//                        browser extension), then exported
export const liveEvidenceFile = "tests/fixtures/coverage/live-evidence.json";
export const liveRecordSchema = z
  .object({
    url: z.string().url(),
    collectedAt: z.string().datetime({ offset: true }),
    httpStatus: z.number().int(),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    acquisition: z.enum(["PUBLIC_FETCH", "PRODUCT_ACQUISITION"]),
    operator: z.string().min(1),
    liveness: z.object({ published: z.boolean(), checks: z.array(z.string().min(1)).min(1) }).strict(),
  })
  .strict();
export type LiveRecord = z.infer<typeof liveRecordSchema>;
export function loadLiveRecords(file = liveEvidenceFile): Record<string, LiveRecord> {
  if (!existsSync(file)) return {};
  return z.object({ note: z.string(), records: z.record(z.string(), liveRecordSchema) }).strict().parse(JSON.parse(readFileSync(file, "utf8"))).records;
}
// Null when the artifact is verified live evidence; otherwise why not.
export function liveEvidenceProblem(artifactPath: string, records: Record<string, LiveRecord>, readBytes: (file: string) => Buffer | null = (file) => (existsSync(file) ? readFileSync(file) : null)): string | null {
  const record = records[artifactPath];
  if (!record) return "no collection record";
  const bytes = readBytes(artifactPath);
  if (!bytes) return "artifact missing";
  if (createHash("sha256").update(bytes).digest("hex") !== record.sha256) return "artifact content does not match its collection record";
  if (record.httpStatus !== 200) return `collected with HTTP ${record.httpStatus}`;
  if (!record.liveness.published) return "not published when collected";
  return null;
}

export function validateMatrix(matrix: CoverageMatrix, readFile: (file: string) => string | null = (file) => (existsSync(file) ? readFileSync(file, "utf8") : null), kindOf: (fixture: string) => "real" | "synthetic" | null = (fixture) => fixtureEvidenceKind(fixture), liveRecords: Record<string, LiveRecord> = loadLiveRecords()): MatrixProblems {
  const problems: MatrixProblems = { structural: [], interim: [], productWide: [] };
  const ids = new Set<string>();
  const annotationCache = new Map<string, ReturnType<typeof annotatedCells> | null>();
  const annotations = (file: string) => {
    if (!annotationCache.has(file)) {
      const text = readFile(file);
      annotationCache.set(file, text === null ? null : annotatedCells(text));
    }
    return annotationCache.get(file)!;
  };
  for (const cell of matrix.cells) {
    if (ids.has(cell.id)) problems.structural.push(`${cell.id}: duplicate id`);
    ids.add(cell.id);
    if (cell.source !== "*" && !(cell.source in sourcePaths)) problems.structural.push(`${cell.id}: unknown or removed source ${cell.source}`);
    if (cell.source !== "*" && cell.path !== "*" && !sourcePaths[cell.source]?.includes(cell.path)) problems.structural.push(`${cell.id}: path ${cell.path} not applicable to ${cell.source}`);
    for (const evidence of cell.evidence) {
      if (evidence.tier === "live") {
        const problem = liveEvidenceProblem(evidence.path, liveRecords);
        if (problem) problems.structural.push(`${cell.id}: evidence ${evidence.path} is labelled live but ${problem}`);
      }
      if (readFile(evidence.path) === null) problems.structural.push(`${cell.id}: evidence ${evidence.path} does not exist`);
      const kind = kindOf(evidence.path);
      if (kind === null) problems.structural.push(`${cell.id}: evidence ${evidence.path} has no real/synthetic classification`);
      else if (kind !== evidence.kind) problems.structural.push(`${cell.id}: evidence ${evidence.path} is ${kind}, cell says ${evidence.kind}`);
    }
    for (const test of cell.tests) {
      const [file] = test.split("::");
      const found = annotations(file);
      if (!found) problems.structural.push(`${cell.id}: test file ${file} does not exist`);
      else if (!found.valid.has(cell.id)) problems.structural.push(`${cell.id}: ${file} has no "// coverage: ${cell.id}" directly above an expect(`);
    }
    if (cell.deferral?.state === "DEFER" && (!cell.deferral.approver || !cell.deferral.date)) problems.structural.push(`${cell.id}: DEFER needs an approver and a date`);
    if (cell.status === "DEFER" && cell.deferral?.state !== "DEFER") problems.structural.push(`${cell.id}: status DEFER without an approved deferral record`);
    if (cell.status === "RT" && !cell.evidence.some((evidence) => evidence.kind === "real")) problems.structural.push(`${cell.id}: RT requires real evidence`);
    if ((cell.status === "RT" || cell.status === "SY" || cell.status === "DEFER") && cell.tests.length === 0) problems.structural.push(`${cell.id}: ${cell.status} requires at least one annotated assertion`);
    if (cell.status === "DEFER" && cell.tests.length === 0) problems.structural.push(`${cell.id}: DEFER keeps meaningful synthetic regression tests`);
    const gate = cell.scope === "INTERIM_WORKSTREAM" ? problems.interim : problems.productWide;
    if (cell.pending) gate.push(`${cell.id}: pending`);
    else if (!passing.has(cell.status)) gate.push(`${cell.id}: status ${cell.status}${cell.status === "PROPOSED_DEFER" ? " (needs Alex's approval)" : ""}`);
  }
  // Completeness: every retained source × applicable path × contract field has a cell.
  for (const [source, sourcePathList] of Object.entries(sourcePaths)) {
    for (const p of sourcePathList) {
      for (const field of contractFields) {
        if (!matrix.cells.some((cell) => cell.source === source && cell.path === p && cell.field === field)) {
          problems.structural.push(`missing cell: ${source} × ${p} × ${field}`);
        }
      }
    }
  }
  for (const removed of removedSources) {
    if (matrix.cells.some((cell) => cell.source === removed)) problems.structural.push(`removed source ${removed} still has cells`);
  }
  return problems;
}

// Placeholder cells for every source × path × field without a cell: pending,
// unverified, product-wide scope (never counted complete).
export function scaffold(matrix: CoverageMatrix): CoverageMatrix {
  const cells = [...matrix.cells];
  for (const [source, sourcePathList] of Object.entries(sourcePaths)) {
    for (const p of sourcePathList) {
      for (const field of contractFields) {
        if (cells.some((cell) => cell.source === source && cell.path === p && cell.field === field)) continue;
        cells.push({
          id: `${source}.${p}.${field}.FIELD`,
          source,
          path: p,
          field,
          class: "FIELD",
          expected: "pending product-wide coverage (WP2)",
          impl: "",
          evidence: [],
          tests: [],
          status: "UV",
          limitation: null,
          deferral: null,
          scope: "PRODUCT_WIDE",
          pending: true,
        });
      }
    }
  }
  return { ...matrix, cells };
}

export function renderReport(matrix: CoverageMatrix, problems: MatrixProblems): string {
  const count = (scope: string, predicate: (cell: CoverageCell) => boolean) => matrix.cells.filter((cell) => cell.scope === scope && predicate(cell)).length;
  const lines = [
    "# Source Coverage (generated — do not edit)",
    "",
    "Generated by `pnpm coverage:report` from `tests/fixtures/coverage/source-coverage.json`.",
    "Codes: RT real+asserting test; R real, no assertion; SY synthetic only; IA implementation analysis; DEF confirmed defect; EXP expected; EXT external limitation; NA not applicable; UV unverified; PROPOSED_DEFER (unapproved); DEFER (approved, with approver/date/limitation).",
    "A complete matrix is not proof of semantic correctness.",
    "",
    `Enforcement: INTERIM_WORKSTREAM=${matrix.enforcement.INTERIM_WORKSTREAM}, PRODUCT_WIDE=${matrix.enforcement.PRODUCT_WIDE}`,
    "",
    "| Scope | Cells | Pending | RT | DEFER | SY | EXP/EXT/NA | UV | DEF | Other |",
    "|---|---|---|---|---|---|---|---|---|---|",
  ];
  for (const scope of ["INTERIM_WORKSTREAM", "PRODUCT_WIDE"]) {
    const rest = (cell: CoverageCell) => !["RT", "DEFER", "SY", "EXP", "EXT", "NA", "UV", "DEF"].includes(cell.status);
    lines.push(
      `| ${scope} | ${count(scope, () => true)} | ${count(scope, (cell) => cell.pending)} | ${count(scope, (cell) => cell.status === "RT")} | ${count(scope, (cell) => cell.status === "DEFER")} | ${count(scope, (cell) => cell.status === "SY")} | ${count(scope, (cell) => ["EXP", "EXT", "NA"].includes(cell.status))} | ${count(scope, (cell) => cell.status === "UV")} | ${count(scope, (cell) => cell.status === "DEF")} | ${count(scope, rest)} |`,
    );
  }
  // Live acceptance (WP2): a cell counts only with an RT assertion on live
  // evidence; historical evidence alone never completes it.
  const records = loadLiveRecords();
  const verified = (item: CoverageCell["evidence"][number]) => item.tier === "live" && liveEvidenceProblem(item.path, records) === null;
  const liveBy = (scope: string, acquisition: LiveRecord["acquisition"]) =>
    count(scope, (cell) => cell.status === "RT" && cell.evidence.some((item) => verified(item) && records[item.path]!.acquisition === acquisition));
  const historicalOnlyRt = (scope: string) => count(scope, (cell) => cell.status === "RT" && !cell.evidence.some(verified));
  lines.push(
    "",
    "## Live acceptance",
    "",
    "Live credit needs a verified collection record (`tests/fixtures/coverage/live-evidence.json`: URL, time, HTTP status, liveness checks and the artifact's SHA-256); a tier label alone earns none.",
    "",
    "| Scope | RT on fresh public fetch (offline replay) | RT on product acquisition | RT on historical evidence only |",
    "|---|---|---|---|",
  );
  for (const scope of ["INTERIM_WORKSTREAM", "PRODUCT_WIDE"]) lines.push(`| ${scope} | ${liveBy(scope, "PUBLIC_FETCH")} | ${liveBy(scope, "PRODUCT_ACQUISITION")} | ${historicalOnlyRt(scope)} |`);
  lines.push("", "## Workstream and non-placeholder cells", "", "| Cell | Source | Path | Field | Class | Status | Evidence | Limitation / deferral |", "|---|---|---|---|---|---|---|---|");
  for (const cell of matrix.cells.filter((item) => !(item.pending && item.class === "FIELD"))) {
    const evidence = cell.evidence.map((item) => `${item.kind}${item.tier ? ` (${item.tier})` : ""}`).join(", ") || "—";
    const note = cell.deferral ? `${cell.deferral.state} (${cell.deferral.approver ?? "—"}, ${cell.deferral.date ?? "—"}): ${cell.deferral.limitation}` : (cell.limitation ?? "");
    lines.push(`| \`${cell.id}\` | ${cell.source} | ${cell.path} | ${cell.field} | ${cell.class} | ${cell.pending ? `pending (${cell.status})` : cell.status} | ${evidence} | ${note.replace(/\|/g, "/")} |`);
  }
  lines.push("", "## Open problems", "", `- Structural: ${problems.structural.length}`, `- Interim workstream: ${problems.interim.length}`, `- Product-wide: ${problems.productWide.length}`, "");
  return `${lines.join("\n")}\n`;
}

function main() {
  const [command] = process.argv.slice(2);
  const matrix = loadMatrix();
  if (command === "scaffold") {
    writeFileSync(matrixFile, `${JSON.stringify(scaffold(matrix), null, 2)}\n`);
    console.log(`matrix now has ${scaffold(matrix).cells.length} cells`);
    return;
  }
  if (command === "report") {
    const problems = validateMatrix(matrix);
    writeFileSync(coverageReportFile, renderReport(matrix, problems));
    console.log(`wrote ${coverageReportFile} (${problems.structural.length} structural, ${problems.interim.length} interim, ${problems.productWide.length} product-wide open)`);
    return;
  }
  console.error("Usage: tsx tests/support/coverage-matrix.ts scaffold|report");
  process.exitCode = 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) main();
