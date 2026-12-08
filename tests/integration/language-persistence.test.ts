// Language eligibility, WP-L2 on the test database (Language Eligibility
// Plan §3.4, §3.5): the two normalized facts are stored and projected on
// every ingestion path; an extension re-read follows the evidence-only rule
// (a read finding no requirement never erases stated ones, but does assess an
// opportunity saved before assessment existed — X1(a)); the platform-level
// language profile is saved without touching the countries and vice versa;
// the read-only suggestion reads the stored description. No provider, no
// evaluator, no network.
import { randomInt, randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createManualOpportunityService,
  createRetrievalIngestionService,
  extensionCaptureSchemaVersion,
  languageProfileSchema,
  pageReaderRevision,
  rawOpportunitySchema,
} from "@ai-career/core";
import { customerSuccessDiscoveryConfiguration } from "@ai-career/customer-success";
import {
  PrismaConfirmedFactRepository,
  PrismaExtensionLookupRepository,
  PrismaManualOpportunityRepository,
  PrismaUserEligibilityRepository,
} from "@ai-career/database";
import { createManualOpportunityNormalizer, createRetrievedOpportunityNormalizer } from "@ai-career/normalization";
import { createExtensionCaptureService } from "../../apps/web/src/server/extension-capture";
import { collectFixture } from "../support/adapter-fixture-harness";
import { createCleanup, database } from "../support/budget-integration";

const cleanup = createCleanup();
const repository = new PrismaManualOpportunityRepository();
const ingestion = createRetrievalIngestionService({ repository, normalizer: createRetrievedOpportunityNormalizer() });
const manual = createManualOpportunityService({ repository, normalizer: createManualOpportunityNormalizer() });
const clock = { now: new Date("2026-12-08T09:00:00.000Z") };
const service = createExtensionCaptureService({
  ingestion,
  lookup: new PrismaExtensionLookupRepository(),
  latestEvaluation: async () => null,
  discovery: customerSuccessDiscoveryConfiguration,
  now: () => clock.now,
});
const run = randomUUID().slice(0, 8);
let pairing: { id: string; label: string; tokenHint: string; createdAt: Date; lastUsedAt: Date | null; revokedAt: Date | null };

const body = (extra: string) =>
  [
    "About the role",
    "You will own onboarding, adoption and renewals for a portfolio of mid-market SaaS customers and run quarterly business reviews.",
    "Requirements",
    "3+ years of customer success experience at a SaaS company.",
    extra,
    `Reference ${run}.`,
  ].join("\n\n");

async function capture(pageUrl: string, description: string) {
  clock.now = new Date(clock.now.getTime() + 60_000);
  const envelope = {
    schemaVersion: extensionCaptureSchemaVersion,
    pageUrl,
    extractor: "structured-data",
    capturedAt: clock.now.toISOString(),
    extensionVersion: "0.3.0",
    readerRevision: pageReaderRevision,
    fields: { title: "Customer Success Manager", company: `Sprachco ${run}`, location: "Berlin, Germany", employmentType: "Full-time", description },
    editedFields: [],
  };
  const { result } = await service.capture(envelope as never, pairing);
  if (!cleanup.opportunityIds.includes(result.opportunityId)) cleanup.opportunityIds.push(result.opportunityId);
  return result;
}
const stored = (id: string) => database.opportunity.findUniqueOrThrow({ where: { id }, select: { jdLanguage: true, languageRequirements: true } });
const summary = (value: unknown) => (value as { summary?: string }).summary;
const url = () => `https://www.welcometothejungle.com/en/companies/sprachco/jobs/csm-${randomInt(1e6, 9e6)}`;

beforeEach(async () => {
  await cleanup.before();
  pairing = await database.extensionPairing.create({ data: { label: "language persistence", tokenHash: randomUUID(), tokenHint: "test" } });
});
afterEach(async () => {
  const ids = [...cleanup.opportunityIds];
  for (;;) {
    const leaves = await database.sourceRecord.findMany({ where: { opportunityId: { in: ids }, laterObservations: { none: {} } }, select: { id: true } });
    if (!leaves.length) break;
    await database.sourceRecord.deleteMany({ where: { id: { in: leaves.map((leaf) => leaf.id) } } });
  }
  await database.duplicateReference.deleteMany({ where: { OR: [{ opportunityId: { in: ids } }, { relatedOpportunityId: { in: ids } }] } });
  await cleanup.after();
  await database.extensionPairing.deleteMany({ where: { id: pairing.id } });
});
afterAll(() => database.$disconnect());

describe("stored language facts", () => {
  it("are written on capture and an extension re-read never erases stated requirements", async () => {
    const pageUrl = url();
    const first = await capture(pageUrl, body("Fluent German is required."));
    const saved = await stored(first.opportunityId);
    expect((saved.jdLanguage as { status: string }).status).toBe("ASSESSED");
    expect(summary(saved.languageRequirements)).toBe("STATED");
    // The same listing read again, now stating no language: kept as stated.
    const again = await capture(pageUrl, body("Excellent communication skills."));
    expect(again.opportunityId).toBe(first.opportunityId);
    expect(summary((await stored(first.opportunityId)).languageRequirements)).toBe("STATED");
    // An explicit statement replaces it.
    await capture(pageUrl, body("German is not required; all work is in English."));
    const replaced = (await stored(first.opportunityId)).languageRequirements as { expression: unknown };
    expect(JSON.stringify(replaced.expression)).toContain('"strength":"NOT_REQUIRED"');
  });

  it("are assessed on the next legitimate re-observation of a job saved before assessment existed (X1(a), no backfill)", async () => {
    const pageUrl = url();
    const first = await capture(pageUrl, body("Excellent communication skills."));
    // As saved before December 8: unassessed.
    await database.opportunity.update({ where: { id: first.opportunityId }, data: { jdLanguage: {}, languageRequirements: {} } });
    expect(await stored(first.opportunityId)).toEqual({ jdLanguage: {}, languageRequirements: {} });
    await capture(pageUrl, body("Excellent written communication skills."));
    const after = await stored(first.opportunityId);
    expect((after.jdLanguage as { status: string }).status).toBe("ASSESSED");
    expect(summary(after.languageRequirements)).toBe("NONE_STATED");
  });

  it("carry the structured posting language from an API and are written on a manual entry, shown on the detail", async () => {
    const [listing] = await collectFixture("greenhouse");
    const api = await ingestion.ingest({ ...listing!, externalId: `${listing!.externalId}-${run}`, company: `Greenhouse ${run}` });
    cleanup.opportunityIds.push(api.opportunityId);
    expect((await stored(api.opportunityId)).jdLanguage).toMatchObject({ status: "ASSESSED", structuredPostingLanguage: "en", structuredDisagreement: false });

    const raw = rawOpportunitySchema.parse({
      source: "manual", sourceType: "MANUAL", sourceUrl: null, applicationUrl: null, domain: "customer-success", externalId: null,
      requisitionId: null, title: "Customer Success Manager", company: `Manual ${run}`, location: null, description: body("Spanish at B2 level is preferred."),
      salaryText: null, employmentType: null, postingDate: null, sourceMetadata: null, rawPayload: null, discoveredAt: new Date("2026-12-08T00:00:00Z"),
    });
    const { opportunity, provenance } = await createManualOpportunityNormalizer().normalize(raw);
    const created = await repository.ingestManualOpportunity({ rawOpportunity: raw, opportunity, provenance, duplicateResolution: null });
    const id = created.opportunityId;
    cleanup.opportunityIds.push(id);
    const detail = await manual.getById(id);
    expect(summary(detail!.opportunity.languageRequirements)).toBe("STATED");
    expect((detail!.opportunity.jdLanguage as { status: string }).status).toBe("ASSESSED");
    const confirmed = new PrismaConfirmedFactRepository();
    expect(summary((await confirmed.capturedFacts(id))!.languageRequirements)).toBe("STATED");
    const suggestion = await confirmed.languageSuggestionInput(id);
    expect(suggestion!.description).toContain("Spanish at B2 level is preferred.");
    expect(suggestion!.postingLanguage).toBeNull();
  });
});

describe("the platform-level language profile", () => {
  const eligibility = new PrismaUserEligibilityRepository();
  let before: Awaited<ReturnType<typeof eligibility.get>> = null;
  beforeEach(async () => {
    before = await eligibility.get();
  });
  afterEach(async () => {
    if (before) await eligibility.save({ authorizedRegions: before.authorizedRegions, citizenshipRegions: before.citizenshipRegions, languageProfile: before.languageProfile });
    else await database.userEligibility.deleteMany({ where: { id: "user" } });
  });

  it("is saved and cleared without touching the countries, and kept on a geographic save", async () => {
    const profile = languageProfileSchema.parse({
      schemaVersion: 2,
      acceptedJdLanguages: ["en"],
      languages: [{ code: "en", native: true, proficiency: null }],
      rejectUnsupportedJdLanguage: true,
      rejectUnmetMandatory: true,
    });
    await eligibility.save({ authorizedRegions: ["US"], citizenshipRegions: ["US"] });
    expect((await eligibility.save({ languageProfile: profile })).authorizedRegions).toEqual(["US"]);
    expect((await eligibility.get())!.languageProfile).toEqual(profile);
    const geographic = await eligibility.save({ authorizedRegions: ["US", "CA"], citizenshipRegions: ["US"] });
    expect(geographic.languageProfile).toEqual(profile);
    const cleared = await eligibility.save({ languageProfile: null });
    expect(cleared).toMatchObject({ authorizedRegions: ["CA", "US"], languageProfile: null });
    const row = await database.userEligibility.findUniqueOrThrow({ where: { id: "user" }, select: { languageProfile: true } });
    expect(row.languageProfile).toBeNull();
  });
});
