// Frozen evaluator boundary (Language Eligibility Plan §10; Normalization
// Plan "Verification applied in steps 5–7"). Every adapter fixture listing
// and two manual entries are ingested with the production normalizers and
// their EvaluationSubject is loaded. The serialized subjects (identifiers and
// database timestamps canonicalized) must be byte-identical to the ones the
// accepted baseline d87635111a6340490af8bbd18cfacf3cfe3c4ab0 produced
// (tests/fixtures/evaluator-subject/subjects-d876351.json.gz, recorded by running
// this same file at the baseline with RECORD_EVALUATOR_SUBJECTS=<file>).
// The subject is the evaluator's only opportunity input, so routing and stage
// selection — deterministic functions of it and the profile — are unchanged
// too. No provider is called.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRetrievalIngestionService, rawOpportunitySchema } from "@ai-career/core";
import { PrismaEvaluationRepository, PrismaManualOpportunityRepository } from "@ai-career/database";
import { createManualOpportunityNormalizer, createRetrievedOpportunityNormalizer, linkedInEvidenceDiagnostics } from "@ai-career/normalization";
import { createCleanup, database } from "../support/budget-integration";
import { collectFixture, fixtureAdapterKeys } from "../support/adapter-fixture-harness";

const cleanup = createCleanup();
const repository = new PrismaManualOpportunityRepository();
const retrieved = createRetrievalIngestionService({ repository, normalizer: createRetrievedOpportunityNormalizer(linkedInEvidenceDiagnostics) });
const manualNormalizer = createManualOpportunityNormalizer();
const evaluations = new PrismaEvaluationRepository();
const expectedFile = "tests/fixtures/evaluator-subject/subjects-d876351.json.gz";

beforeEach(() => cleanup.before());
afterEach(async () => {
  const opportunityIds = [...new Set(cleanup.opportunityIds)];
  cleanup.opportunityIds.splice(0, cleanup.opportunityIds.length, ...opportunityIds);
  for (;;) {
    const leaves = await database.sourceRecord.findMany({ where: { opportunityId: { in: opportunityIds }, laterObservations: { none: {} } }, select: { id: true } });
    if (!leaves.length) break;
    await database.sourceRecord.deleteMany({ where: { id: { in: leaves.map((leaf) => leaf.id) } } });
  }
  await cleanup.after();
});
afterAll(() => database.$disconnect());

// Identifiers, database-assigned timestamps and the order of provenance rows
// written in one transaction (equal createdAt; it varies between two runs of
// the baseline itself) vary by run; everything else must be byte-identical.
function canonical(value: unknown): string {
  const ids = new Map<string, string>();
  const subject = JSON.parse(JSON.stringify(value)) as { provenance?: Array<Record<string, unknown>> } | null;
  if (subject?.provenance) {
    const key = (row: Record<string, unknown>) => JSON.stringify([row.fieldName, row.sourceField, row.kind, row.normalizedValue, row.sourceText]);
    subject.provenance.sort((a, b) => key(a).localeCompare(key(b)));
  }
  value = subject;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return JSON.stringify(value, (key, item) => {
    if (["createdAt", "updatedAt"].includes(key)) return "<timestamp>";
    if (typeof item === "string" && uuid.test(item)) {
      if (!ids.has(item)) ids.set(item, `<id-${ids.size + 1}>`);
      return ids.get(item);
    }
    return item;
  });
}

const manualTexts = [
  "Customer Success Manager — Mid-level individual contributor\nWe provide SaaS products to small and medium-sized businesses.\nFull-time, remote within the United States.\nAnnual base salary: $80,000-$100,000 USD.\nRequired:\n3+ years of direct SaaS Customer Success Manager experience. Fluent German is required.",
  "Responsable Customer Success (H/F)\nVous accompagnez nos clients PME dans l'adoption de notre plateforme SaaS et pilotez les renouvellements.\nProfil recherché : au moins 3 ans d'expérience, anglais courant.",
];

describe("evaluator subjects are byte-identical to the accepted baseline", () => {
  it("for every adapter fixture listing and manual entries", async () => {
    const subjects: Record<string, string> = {};
    for (const key of fixtureAdapterKeys) {
      for (const raw of await collectFixture(key)) {
        const result = await retrieved.ingest(raw);
        cleanup.opportunityIds.push(result.opportunityId);
        const subject = await evaluations.loadSubject({ opportunityId: result.opportunityId, userProfileId: null });
        subjects[`${key}:${raw.externalId}`] = canonical(subject);
      }
    }
    for (const [index, text] of manualTexts.entries()) {
      const raw = rawOpportunitySchema.parse({
        source: "manual", sourceType: "MANUAL", sourceUrl: null, applicationUrl: null, domain: "customer-success", externalId: null,
        requisitionId: null, title: "Customer Success Manager", company: `Subject Regression ${index}`, location: null, description: text,
        salaryText: null, employmentType: null, postingDate: null, sourceMetadata: null, rawPayload: null, discoveredAt: new Date("2026-12-01T00:00:00Z"),
      });
      const { opportunity, provenance } = await manualNormalizer.normalize(raw);
      const created = await repository.ingestManualOpportunity({ rawOpportunity: raw, opportunity, provenance, duplicateResolution: null });
      cleanup.opportunityIds.push(created.opportunityId);
      const subject = await evaluations.loadSubject({ opportunityId: created.opportunityId, userProfileId: null });
      subjects[`manual:${index}`] = canonical(subject);
    }
    if (process.env.RECORD_EVALUATOR_SUBJECTS) {
      writeFileSync(process.env.RECORD_EVALUATOR_SUBJECTS, `${JSON.stringify(subjects, null, 1)}\n`);
      return;
    }
    // Listings of sources removed since the baseline (Adzuna, December 8,
    // 2026, WP1) are no longer collected; every other subject must match.
    const removedSources = ["adzuna"];
    const recorded = JSON.parse(gunzipSync(readFileSync(expectedFile)).toString("utf8")) as Record<string, string>;
    const expected = Object.fromEntries(Object.entries(recorded).filter(([label]) => !removedSources.includes(label.split(":")[0]!)));
    expect(Object.keys(recorded).length - Object.keys(expected).length).toBe(2);
    expect(Object.keys(subjects).sort()).toEqual(Object.keys(expected).sort());
    for (const [label, subject] of Object.entries(subjects)) {
      // coverage: *.*.eligibility:language.EVALUATOR_SUBJECT_UNCHANGED
      expect(createHash("sha256").update(subject).digest("hex"), label).toBe(createHash("sha256").update(expected[label]).digest("hex"));
      expect(subject, label).not.toMatch(/jdLanguage|languageRequirements|postingLanguage":/);
    }
  });
});
