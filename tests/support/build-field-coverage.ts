// WP2: product-wide coverage classification (Normalization Plan step 6,
// December 9, 2026). Test tooling only; run with `pnpm coverage:build-fields`
// after a reviewed change. It rewrites:
//   tests/fixtures/coverage/field-expectations.json  (reviewed values),
//   tests/unit/source-field-coverage.test.ts         (one annotated assertion per cell),
//   the PRODUCT_WIDE cells of tests/fixtures/coverage/source-coverage.json.
//
// Every real evidence item of a source × path is normalized through its
// production path (coverage-evidence.ts). The values were reviewed field by
// field against each item's raw data and description; a value found wrong is
// a confirmed defect (`defects` below): its cell is DEF, assigned to the work
// package that corrects it, and it is excluded from the expectations until
// that package asserts the corrected value. The review is the classification;
// the snapshot only freezes reviewed values.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createManualOpportunityNormalizer, createRetrievedOpportunityNormalizer, linkedInEvidenceDiagnostics } from "@ai-career/normalization";
import { coverageEvidence, type EvidenceItem } from "./coverage-evidence";
import { contractFields, loadMatrix, matrixFile, type CoverageCell } from "./coverage-matrix";

export const expectationsFile = "tests/fixtures/coverage/field-expectations.json";
export const fieldTestFile = "tests/unit/source-field-coverage.test.ts";

// The language fields keep their INTERIM_WORKSTREAM cells (WP-L4).
export const productFields = contractFields.filter((field) => field !== "jdLanguage" && field !== "languageRequirements");

// Long text is compared by digest so the expectations file stays reviewable.
export function comparable(value: unknown): unknown {
  if (value === undefined) return null;
  if (typeof value === "string" && value.length > 200) return `sha256:${createHash("sha256").update(value).digest("hex").slice(0, 16)} length:${value.length}`;
  return value;
}

export async function normalizedFields(item: EvidenceItem, normalizers = { retrieved: createRetrievedOpportunityNormalizer(linkedInEvidenceDiagnostics), manual: createManualOpportunityNormalizer() }) {
  const { opportunity } = await (item.normalizer === "manual" ? normalizers.manual : normalizers.retrieved).normalize(item.raw);
  const plain = JSON.parse(JSON.stringify(opportunity)) as Record<string, unknown>;
  return Object.fromEntries(productFields.map((field) => [field, comparable(plain[field])]));
}

// Never populated by the normalizers: the whole description is kept in
// jobDescription. Equity is read only from a pasted posting's own label.
const notExtracted = ["benefits", "additionalNotes", "compensationNotes", "responsibilities", "requirements"];
const reason = {
  notExtracted: "Not populated by normalization by design: the full description is kept in jobDescription.",
  equity: "Equity is read only from a pasted posting's own label (manual and paste paths); other paths never populate it.",
  companyId: "Assigned at persistence (company resolution), not by normalization.",
};

// Confirmed defects from the WP2 review (source.path.field → finding and the
// work package that corrects it).
export const defects: Record<string, string> = {
  "greenhouse.API.residencyRequirement": "S2/S3: GitLab 8716179002 lists three alternative remote countries; a pay-scope 'residents of the United States only' makes it US_REQUIRED (WP3).",
  "greenhouse.API.residencyRegions": "S2/S3 (WP3).",
  "greenhouse.API.compensationBasis": "D1: 'The base salary range …' states the basis a sentence away from the range (WP6).",
  "smartrecruiters.API.workAuthorizationRequirement": "S9: 'Indefinite U.S. work authorized individuals only' not read (D3, WP6).",
  "smartrecruiters.API.workAuthorizationRegions": "S9 (D3, WP6).",
  "smartrecruiters.API.visaSponsorship": "S9: 'Future sponsorship for work authorization unavailable' not read (D3, WP6).",
  "lever.API.relocationSupport": "Relocation offer: 'Relocation assistance' in the benefits list not read (WP6).",
  "ashby.API.location": "S5: secondaryLocations not promoted (WP4, after V4).",
  "ashby.API.residencyRequirement": "S5: 'Remote - Canada' secondary location missing; US_REQUIRED from the primary only (WP4, after V4).",
  "ashby.API.residencyRegions": "S5 (WP4, after V4).",
  "workable.API.residencyRequirement": "Remote jurisdiction: 'full-time remote role based in the US' not read (WP3).",
  "workable.API.residencyRegions": "Remote jurisdiction (WP3).",
  "remote-ok.API.residencyRequirement": "S2: 'can be located anywhere in the US or Canada' not read (WP3).",
  "remote-ok.API.residencyRegions": "S2 (WP3).",
  "himalayas.API.residencyRequirement": "S4: 'Estonia, Latvia, Lithuania, Poland, Spain' makes the whole list Unknown (D4, WP6).",
  "himalayas.API.residencyRegions": "S4 (D4, WP6).",
  "working-nomads.API.remoteStatus": "Compound header: 'Remote, U.S.-based, 1099 independent contractor' and 'Remote | Independent Contractor' not read (WP3).",
  "working-nomads.API.workArrangements": "Compound header (WP3).",
  "working-nomads.API.employmentType": "N3: '1099 independent contractor' / 'Independent Contractor' statement not read (WP3).",
  "working-nomads.API.residencyRequirement": "S2: 'USA, Canada, Ireland or UK only' and 'U.S.-based' not read (WP3).",
  "working-nomads.API.residencyRegions": "S2 (WP3).",
  "we-work-remotely.FEED.location": "S6: the RSS region is merged into location ('Anywhere in the World, Maryland') (WP4).",
  "we-work-remotely.FEED.residencyRequirement": "S6: region 'USA Only' never read as hiring eligibility (WP4).",
  "we-work-remotely.FEED.residencyRegions": "S6 (WP4).",
  "we-work-remotely.FEED.salaryMin": "N1: 'Compensation: $45–60K' (shared K suffix) not read (WP3).",
  "we-work-remotely.FEED.salaryMax": "N1 (WP3).",
  "we-work-remotely.FEED.currency": "N1 (WP3).",
  "workday.PUBLIC.closingDate": "N2: 'The application deadline … is the same as the posting end date stated as below: 11/30/2026' not read (WP3).",
  "workday.PUBLIC.compensationBasis": "D1: 'annualized base salary ranges' with location tiers; basis not recorded (WP6).",
  "workday.EXT_A.compensationBasis": "D1: ServiceTitan tiers are base salary ('In addition to base salary and variable commission'); basis not recorded (WP6).",
  "linkedin.EXT_A.relocationSupport": "Relocation offer: TENEX 'option of a company paid relocation package' not read (WP6).",
  "linkedin.EXT_B.relocationSupport": "Relocation offer (WP6).",
  "linkedin.EXT_B.compensationBasis": "D1: Juniper Square 'U.S. base salary range … Canadian base salary range' tiers; basis not recorded (WP6).",
  "manual.MANUAL.relocationSupport": "Relocation offer (WP6).",
  "manual.MANUAL.compensationBasis": "D1: Juniper Square base tiers (WP6).",
  "manual.PASTE.relocationSupport": "Relocation offer (WP6).",
  "manual.PASTE.compensationBasis": "D1: Juniper Square base tiers (WP6).",
  "manual.PASTE.title": "N4: the pasted-posting reader shortens the leading line 'Customer Success Manager - Global Trade' to 'Customer Success Manager' and rejects 'Customer Success Manager, Scaled Mid-Market' (title Unknown) (WP3).",
  "remote-ok.EXT_A.residencyRequirement": "Remote jurisdiction: INNERGY 'This is a U.S.-based remote role … only able to consider candidates residing in certain U.S. states' not read (WP3).",
  "remote-ok.EXT_A.residencyRegions": "Remote jurisdiction (WP3).",
  "remote-ok.EXT_A.residencyExclusions": "INNERGY 'candidates located in California, Colorado, New York, Illinois, Washington … are not eligible' not read (WP3).",
};

// Sources with no retained real Mode A page.
const noRealModeAPage = ["lever", "ashby", "workable", "wellfound", "himalayas", "working-nomads"];
const blockOf = (source: string, path: string) => `${source}.${path}`;

type Block = { evidence: string[]; listings: Record<string, Record<string, unknown>> };

export async function collectBlocks(): Promise<Record<string, Block>> {
  const normalizers = { retrieved: createRetrievedOpportunityNormalizer(linkedInEvidenceDiagnostics), manual: createManualOpportunityNormalizer() };
  const blocks: Record<string, Block> = {};
  for (const item of await coverageEvidence()) {
    const block = (blocks[blockOf(item.source, item.path)] ??= { evidence: [], listings: {} });
    if (!block.evidence.includes(item.evidencePath)) block.evidence.push(item.evidencePath);
    block.listings[item.label] = await normalizedFields(item, normalizers);
  }
  return blocks;
}

export async function buildFieldCoverage() {
  const blocks = await collectBlocks();
  // Expectations: field → listing → reviewed value, without defect fields.
  const expectations: Record<string, { evidence: string[]; fields: Record<string, Record<string, unknown>> }> = {};
  for (const [key, block] of Object.entries(blocks)) {
    const fields: Record<string, Record<string, unknown>> = {};
    for (const field of productFields) {
      if (defects[`${key}.${field}`] || field === "companyId" || notExtracted.includes(field)) continue;
      if (field === "equity" && !key.startsWith("manual.")) continue;
      fields[field] = Object.fromEntries(Object.entries(block.listings).map(([label, values]) => [label, values[field]]));
    }
    expectations[key] = { evidence: block.evidence, fields };
  }
  writeFileSync(expectationsFile, `${JSON.stringify(expectations, null, 1)}\n`);

  const matrix = loadMatrix();
  const asserted: Record<string, Array<{ field: string; id: string }>> = {};
  const summary: Record<string, number> = {};
  for (const cell of matrix.cells) {
    if (cell.scope !== "PRODUCT_WIDE") continue;
    const key = blockOf(cell.source, cell.path);
    const block = expectations[key];
    const update = (status: CoverageCell["status"], expected: string, extra: Partial<CoverageCell> = {}) =>
      Object.assign(cell, { status, expected, pending: false, limitation: null, deferral: null, evidence: [], tests: [], ...extra });
    if (cell.field === "companyId") update("NA", reason.companyId);
    else if (notExtracted.includes(cell.field)) update("EXP", reason.notExtracted);
    else if (cell.field === "equity" && cell.source !== "manual") update("EXP", reason.equity);
    else if (defects[`${key}.${cell.field}`]) {
      update("DEF", "the posting's statement read correctly", { limitation: defects[`${key}.${cell.field}`], evidence: block ? block.evidence.map((path) => ({ path, kind: "real" as const })) : [] });
    } else if (!block) {
      update("PROPOSED_DEFER", "covered once a real page sample exists", {
        limitation: noRealModeAPage.includes(cell.source)
          ? `No real ${cell.source} Mode A page is retained. Mode A uses the shared capture mapping and normalizer, exercised on real pages of other sites and by the language path-parity tests; a real sample upgrades the cell.`
          : "No real evidence retained for this source and path.",
        deferral: { state: "PROPOSED_DEFER", approver: null, date: null, limitation: "Needs Alex's approval: no real sample for this source and path." },
      });
    } else {
      update("RT", "the reviewed normalized value for every real evidence item", {
        evidence: block.evidence.map((path) => ({ path, kind: "real" as const })),
        tests: [`${fieldTestFile}::${cell.id}`],
        impl: cell.impl || "shared normalizers (packages/normalization) via the source's acquisition path",
      });
      (asserted[key] ??= []).push({ field: cell.field, id: cell.id });
    }
    summary[cell.status] = (summary[cell.status] ?? 0) + 1;
  }
  writeFileSync(matrixFile, `${JSON.stringify(matrix, null, 2)}\n`);

  const lines = [
    "// Product-wide field coverage (Normalization Plan WP2, December 9, 2026).",
    "// GENERATED by tests/support/build-field-coverage.ts (pnpm coverage:build-fields)",
    "// from reviewed values: every real evidence item of each source × path is",
    "// normalized through its production path, and each covered product field",
    "// must equal its reviewed value in tests/fixtures/coverage/field-expectations.json.",
    "// Confirmed defects (DEF cells) are not asserted here; the work package that",
    "// corrects each one adds its own assertion.",
    'import { readFileSync } from "node:fs";',
    'import { beforeAll, describe, expect, it } from "vitest";',
    'import { coverageEvidence } from "../support/coverage-evidence";',
    'import { normalizedFields } from "../support/build-field-coverage";',
    "",
    'type Expectations = Record<string, { fields: Record<string, Record<string, unknown>> }>;',
    'const expectations = JSON.parse(readFileSync("tests/fixtures/coverage/field-expectations.json", "utf8")) as Expectations;',
    "const evidence = coverageEvidence();",
    "",
    "async function actual(block: string) {",
    "  const listings: Record<string, Record<string, unknown>> = {};",
    "  for (const item of (await evidence).filter((entry) => `${entry.source}.${entry.path}` === block)) listings[item.label] = await normalizedFields(item);",
    "  return (field: string) => Object.fromEntries(Object.entries(listings).map(([label, values]) => [label, values[field]]));",
    "}",
    "",
    'describe("every covered product field on every source × path with real evidence", () => {',
  ];
  for (const key of Object.keys(expectations).sort()) {
    lines.push(`  describe("${key}", () => {`);
    lines.push("    let field: (name: string) => Record<string, unknown>;");
    lines.push(`    beforeAll(async () => { field = await actual("${key}"); }, 120_000);`);
    lines.push(`    it("normalizes each field to its reviewed value", () => {`);
    for (const { field, id } of (asserted[key] ?? []).sort((a, b) => a.field.localeCompare(b.field))) {
      lines.push(`      // coverage: ${id}`);
      lines.push(`      expect(field("${field}"), "${field}").toEqual(expectations["${key}"]!.fields["${field}"]);`);
    }
    lines.push("    });", "  });");
  }
  lines.push("});", "");
  writeFileSync(fieldTestFile, lines.join("\n"));
  return { blocks: Object.keys(expectations).length, defects: Object.keys(defects).length, summary };
}
