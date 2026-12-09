// WP2: product-wide coverage classification (December 8, 2026). Run once,
// through vitest (see the ledger), after a reviewed change: it rewrites
//   tests/fixtures/coverage/field-expectations.json  (reviewed values),
//   tests/unit/source-field-coverage.test.ts         (annotated assertions),
// and the PRODUCT_WIDE cells of tests/fixtures/coverage/source-coverage.json.
// The values were reviewed field by field against each evidence item's raw
// data and description (cue search for every Unknown on a text-derived
// field); the review's outcome is the classification below, not the
// snapshot itself.
import { writeFileSync } from "node:fs";
import { createManualOpportunityNormalizer, createRetrievedOpportunityNormalizer, linkedInEvidenceDiagnostics } from "@ai-career/normalization";
import { coverageEvidence } from "./coverage-evidence";
import { contractFields, loadMatrix, matrixFile, type CoverageCell } from "./coverage-matrix";

export const productFields = contractFields.filter((field) => field !== "jdLanguage" && field !== "languageRequirements");

// Never populated by the normalizers (the whole description is kept in
// jobDescription); equity only from a pasted posting's own label.
const notExtracted = ["benefits", "additionalNotes", "compensationNotes", "responsibilities", "requirements"];
const reason = {
  notExtracted: "Not populated by normalization by design: the full description is kept in jobDescription.",
  equity: "Equity is read only from a pasted posting's own label (manual and paste paths); other paths never populate it.",
  companyId: "Assigned at persistence (company resolution), not by normalization.",
};

// Confirmed defects found by the WP2 review (source.path.field → defect).
export const defects: Record<string, string> = {
  "greenhouse.API.residencyRequirement": "S2/S3: GitLab 8716179002 lists three alternative remote countries; a pay-scope 'residents of the United States only' makes it US_REQUIRED (WP3).",
  "greenhouse.API.residencyRegions": "S2/S3 (WP3).",
  "greenhouse.API.compensationBasis": "D1: 'The base salary range …' states the basis a sentence away from the range (WP6).",
  "smartrecruiters.API.workAuthorizationRequirement": "S9: 'Indefinite U.S. work authorized individuals only' not read (D3, WP6).",
  "smartrecruiters.API.workAuthorizationRegions": "S9 (D3, WP6).",
  "smartrecruiters.API.visaSponsorship": "S9: 'Future sponsorship for work authorization unavailable' not read (D3, WP6).",
  "lever.API.relocationSupport": "V1 relocation offer: 'Relocation assistance' in the benefits list not read (WP6).",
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
  "linkedin.EXT_A.relocationSupport": "V1 relocation offer: TENEX 'option of a company paid relocation package' not read (WP6).",
  "linkedin.EXT_B.relocationSupport": "V1 relocation offer (WP6).",
  "linkedin.EXT_B.compensationBasis": "D1: Juniper Square 'U.S. base salary range … Canadian base salary range' tiers; basis not recorded (WP6).",
  "manual.MANUAL.relocationSupport": "V1 relocation offer (WP6).",
  "manual.MANUAL.compensationBasis": "D1: Juniper Square base tiers (WP6).",
  "manual.PASTE.relocationSupport": "V1 relocation offer (WP6).",
  "manual.PASTE.compensationBasis": "D1: Juniper Square base tiers (WP6).",
};

const noRealModeAPage = ["lever", "ashby", "workable", "wellfound", "himalayas", "working-nomads"];
const blockOf = (source: string, path: string) => `${source}.${path}`;

export async function buildFieldCoverage() {
  const retrieved = createRetrievedOpportunityNormalizer(linkedInEvidenceDiagnostics);
  const manual = createManualOpportunityNormalizer();
  const expectations: Record<string, { evidence: string[]; listings: Record<string, Record<string, unknown>> }> = {};
  for (const item of await coverageEvidence()) {
    const { opportunity } = await (item.normalizer === "manual" ? manual : retrieved).normalize(item.raw);
    const plain = JSON.parse(JSON.stringify(opportunity)) as Record<string, unknown>;
    const block = (expectations[blockOf(item.source, item.path)] ??= { evidence: [], listings: {} });
    if (!block.evidence.includes(item.evidencePath)) block.evidence.push(item.evidencePath);
    block.listings[item.label] = Object.fromEntries(productFields.filter((field) => !defects[`${item.source}.${item.path}.${field}`]).map((field) => [field, plain[field] ?? null]));
  }
  writeFileSync("tests/fixtures/coverage/field-expectations.json", `${JSON.stringify(expectations, null, 1)}\n`);

  const matrix = loadMatrix();
  const asserted: Record<string, string[]> = {};
  for (const cell of matrix.cells) {
    if (cell.scope !== "PRODUCT_WIDE") continue;
    const key = `${cell.source}.${cell.path}.${cell.field}`;
    const block = expectations[blockOf(cell.source, cell.path)];
    const update = (status: CoverageCell["status"], expected: string, extra: Partial<CoverageCell> = {}) =>
      Object.assign(cell, { status, expected, pending: false, limitation: null, deferral: null, evidence: [], tests: [], ...extra });
    if (cell.field === "companyId") update("NA", reason.companyId);
    else if (notExtracted.includes(cell.field)) update("EXP", reason.notExtracted);
    else if (cell.field === "equity" && cell.source !== "manual") update("EXP", reason.equity);
    else if (defects[key]) {
      update("DEF", "the posting's statement read correctly", { limitation: defects[key], evidence: block ? block.evidence.map((path) => ({ path, kind: "real" as const })) : [] });
    } else if (!block) {
      update("PROPOSED_DEFER", "covered once a real page sample exists", {
        limitation: noRealModeAPage.includes(cell.source)
          ? `No real ${cell.source} Mode A page is retained. Mode A uses the shared capture mapping and normalizer, exercised on real pages of other sites and by the language path-parity tests; a real sample upgrades the cell.`
          : "No real evidence retained for this source and path.",
      });
    } else {
      update("RT", "the reviewed normalized value for every real evidence item", {
        evidence: block.evidence.map((path) => ({ path, kind: "real" as const })),
        tests: [`tests/unit/source-field-coverage.test.ts::${cell.id}`],
        impl: cell.impl || "shared normalizers (packages/normalization) via the source's acquisition path",
      });
      (asserted[blockOf(cell.source, cell.path)] ??= []).push(cell.id);
    }
  }
  writeFileSync(matrixFile, `${JSON.stringify(matrix, null, 2)}\n`);

  const blocks = Object.keys(expectations).sort();
  const lines = [
    "// Product-wide field coverage (Normalization Plan WP2, December 8, 2026).",
    "// GENERATED by tests/support/build-field-coverage.ts from reviewed values:",
    "// every real evidence item of each source × path is normalized through its",
    "// production path and every product field (except confirmed defects, which",
    "// are asserted once fixed) must equal the reviewed value in",
    "// tests/fixtures/coverage/field-expectations.json.",
    'import { readFileSync } from "node:fs";',
    'import { describe, expect, it } from "vitest";',
    'import { createManualOpportunityNormalizer, createRetrievedOpportunityNormalizer, linkedInEvidenceDiagnostics } from "@ai-career/normalization";',
    'import { coverageEvidence, type EvidenceItem } from "../support/coverage-evidence";',
    "",
    'const expectations = JSON.parse(readFileSync("tests/fixtures/coverage/field-expectations.json", "utf8")) as Record<string, { listings: Record<string, Record<string, unknown>> }>;',
    "const retrieved = createRetrievedOpportunityNormalizer(linkedInEvidenceDiagnostics);",
    "const manual = createManualOpportunityNormalizer();",
    "let evidence: EvidenceItem[] | null = null;",
    "async function actual(block: string) {",
    "  evidence ??= await coverageEvidence();",
    "  const listings: Record<string, Record<string, unknown>> = {};",
    "  for (const item of evidence.filter((entry) => `${entry.source}.${entry.path}` === block)) {",
    '    const { opportunity } = await (item.normalizer === "manual" ? manual : retrieved).normalize(item.raw);',
    "    const plain = JSON.parse(JSON.stringify(opportunity)) as Record<string, unknown>;",
    "    listings[item.label] = Object.fromEntries(Object.keys(expectations[block]!.listings[item.label]!).map((field) => [field, plain[field] ?? null]));",
    "  }",
    "  return listings;",
    "}",
    "",
    'describe("every product field on every source × path with real evidence", () => {',
  ];
  for (const block of blocks) {
    lines.push(`  it("${block}", { timeout: 60_000 }, async () => {`);
    lines.push(`    const listings = await actual("${block}");`);
    lines.push(`    // coverage: ${(asserted[block] ?? []).join(", ")}`);
    lines.push(`    expect(listings).toEqual(expectations["${block}"]!.listings);`);
    lines.push("  });");
  }
  lines.push("});", "");
  writeFileSync("tests/unit/source-field-coverage.test.ts", lines.join("\n"));
  return { blocks: blocks.length, defects: Object.keys(defects).length };
}
