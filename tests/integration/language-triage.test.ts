// Language eligibility in pre-evaluator triage on the test database
// (Language Eligibility Plan §3.6, WP-L3), through the real triage of the
// evaluation service: an unassessed job's fingerprint does not move when the
// language profile is saved, changed or cleared, or when stale triage is
// reassessed at worker start; an assessed job is re-triaged by a profile
// change; a confirmed language fact overrides and re-runs triage; a language
// REJECT is never admitted to evaluation and is dismissed with its reasons
// kept. No provider, no evaluator call.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRetrievalIngestionService, createTitlePolicy, languageProfileSchema, type LanguageProfile } from "@ai-career/core";
import { customerSuccessDefaultTitlePolicy } from "@ai-career/customer-success";
import {
  PrismaConfirmedFactRepository,
  PrismaEvaluationQueryRepository,
  PrismaEvaluationRepository,
  PrismaEvaluationTaskRepository,
  PrismaManualOpportunityRepository,
  PrismaPreEvaluatorTriageRepository,
  PrismaTriageRoutingRepository,
  PrismaUserEligibilityRepository,
} from "@ai-career/database";
import { createRetrievedOpportunityNormalizer, readLanguageFacts } from "@ai-career/normalization";
import { collectFixture } from "../support/adapter-fixture-harness";
import { collectPosting, postingById } from "../support/authentic-postings";
import { createBudgetService } from "../../apps/web/src/server/budget-service";
import { createConfirmedFactHandlers } from "../../apps/web/src/server/confirmed-fact-service";
import { createEvaluationService } from "../../apps/web/src/server/evaluation-service";
import { createPreEvaluatorTriageService } from "../../apps/web/src/server/pre-evaluator-triage-service";
import { reassessStaleTriage } from "../../apps/web/src/server/triage-reassessment";
import { createTriageRouting } from "../../apps/web/src/server/triage-routing";
import { createCleanup, createProfile, database, semanticConfig } from "../support/budget-integration";

const triageRepository = new PrismaPreEvaluatorTriageRepository();
const triageService = createPreEvaluatorTriageService({ repository: triageRepository });
const evaluation = createEvaluationService({
  queries: new PrismaEvaluationQueryRepository(),
  evaluations: new PrismaEvaluationRepository(),
  tasks: new PrismaEvaluationTaskRepository(),
  semanticConfig,
  jobMaxAttempts: 1,
  admissionGate: createBudgetService({ pricingCurrencies: () => ["USD"] }).gate,
  triageGate: triageService.gate,
});
const store = new PrismaConfirmedFactRepository();
const facts = createConfirmedFactHandlers({
  store,
  captured: (opportunityId) => store.capturedFacts(opportunityId),
  reassess: async (opportunityId) => {
    const result = await evaluation.assessTriage(opportunityId, { trigger: "USER_CORRECTION" });
    return result.status === "ASSESSED" ? { outcome: result.triage.outcome } : null;
  },
});
const eligibility = new PrismaUserEligibilityRepository();
const cleanup = createCleanup();
const token = `Lang${randomUUID().slice(0, 8)}`;
let activeBefore: { userProfileId: string } | null = null;
let eligibilityBefore: Awaited<ReturnType<typeof eligibility.get>> = null;
let profileId = "";

const alex: LanguageProfile = languageProfileSchema.parse({
  schemaVersion: 2,
  acceptedJdLanguages: ["en"],
  languages: [{ code: "en", native: true, proficiency: null }],
  rejectUnsupportedJdLanguage: true,
  rejectUnmetMandatory: true,
});

beforeAll(async () => {
  await cleanup.before();
  activeBefore = await database.activeUserProfile.findUnique({ where: { domain: "customer-success" }, select: { userProfileId: true } });
  eligibilityBefore = await eligibility.get();
  const profile = await createProfile(cleanup, `Language triage ${token}`);
  profileId = profile.id;
  await database.activeUserProfile.upsert({ where: { domain: "customer-success" }, create: { domain: "customer-success", userProfileId: profile.id }, update: { userProfileId: profile.id } });
  await eligibility.save({ authorizedRegions: ["US"], citizenshipRegions: ["US"], languageProfile: null });
});

afterAll(async () => {
  const ids = [...cleanup.opportunityIds];
  for (;;) {
    const leaves = await database.sourceRecord.findMany({ where: { opportunityId: { in: ids }, laterObservations: { none: {} } }, select: { id: true } });
    if (!leaves.length) break;
    await database.sourceRecord.deleteMany({ where: { id: { in: leaves.map((leaf) => leaf.id) } } });
  }
  if (activeBefore) await database.activeUserProfile.update({ where: { domain: "customer-success" }, data: { userProfileId: activeBefore.userProfileId } });
  else await database.activeUserProfile.deleteMany({ where: { domain: "customer-success" } });
  if (eligibilityBefore) {
    await eligibility.save({ authorizedRegions: eligibilityBefore.authorizedRegions, citizenshipRegions: eligibilityBefore.citizenshipRegions, languageProfile: eligibilityBefore.languageProfile });
  } else await database.userEligibility.deleteMany({ where: { id: "user" } });
  await cleanup.after();
  await database.$disconnect();
});

// Authentic postings (approved December 17, 2026): GitLab's Customer Success
// Architect listing as retrieved on October 16 and again on December 17 (a
// salary block added), Deliveroo's complete French posting, and Hopper's
// complete French and English posting.
let englishText = "";
let englishReobserved = "";
let frenchText = "";
let bilingualText = "";
beforeAll(async () => {
  englishText = (await collectFixture("greenhouse")).find((listing) => listing.externalId === "8877426002")!.description!;
  [englishReobserved, frenchText, bilingualText] = await Promise.all(["8877426002", "8330909", "8b3a31e4"].map(async (id) => (await collectPosting(postingById(id))).description));
});

// An otherwise evaluated job; `assessed` stores the language facts the
// production readers produce for its description, else they stay {}.
async function job(description: string, assessed: boolean) {
  const company = await database.company.create({ data: { name: `Langco ${token} ${randomUUID().slice(0, 4)}` } });
  const language = assessed ? readLanguageFacts({ description, observedAt: null }) : null;
  const opportunity = await database.opportunity.create({
    data: {
      domain: "customer-success", status: "NORMALIZED", companyId: company.id, title: "Customer Success Manager",
      location: "Remote - United States", remoteStatus: "REMOTE", workArrangements: ["REMOTE"], employmentType: "FULL_TIME",
      residencyRequirement: "US_REQUIRED", residencyRegions: ["US"], compensationBasis: "BASE", salaryMin: 70_000, salaryMax: 85_000, currency: "USD",
      jobDescription: description,
      ...(language ? { jdLanguage: language.jdLanguage as object, languageRequirements: language.languageRequirements as object } : {}),
    },
  });
  cleanup.opportunityIds.push(opportunity.id);
  return opportunity.id;
}
// Real retrieved jobs (the committed Greenhouse and Workable API fixtures,
// including a real Russian posting), stored by the production ingestion and
// then made to look as jobs saved before language assessment existed ({}).
const ingestion = createRetrievalIngestionService({ repository: new PrismaManualOpportunityRepository(), normalizer: createRetrievedOpportunityNormalizer() });
async function realJobs(options: { unassessed: boolean }) {
  const ids: string[] = [];
  for (const key of ["greenhouse", "workable"] as const) {
    for (const listing of await collectFixture(key)) {
      const result = await ingestion.ingest({ ...listing, externalId: `${listing.externalId}-${token}-${randomUUID().slice(0, 4)}`, company: `${listing.company} ${token}` });
      cleanup.opportunityIds.push(result.opportunityId);
      if (options.unassessed) await database.opportunity.update({ where: { id: result.opportunityId }, data: { jdLanguage: {}, languageRequirements: {} } });
      ids.push(result.opportunityId);
    }
  }
  return ids;
}
const stored = async (id: string) => (await triageRepository.get(id))!;
const reassessAll = () => reassessStaleTriage({ assess: (opportunityId) => evaluation.assessTriage(opportunityId, { onlyIfStale: true }) });
const staleness = (id: string, version: number) => triageService.gate.staleness!({ opportunityId: id, domain: "customer-success", profile: { id: profileId, version } });

describe("fingerprint neutrality for jobs never assessed for language", () => {
  it("keeps every fingerprint and writes nothing when the language profile is saved, changed or cleared, or at worker start", async () => {
    await eligibility.save({ languageProfile: null });
    const ids = [await job(bilingualText, false), ...(await realJobs({ unassessed: true }))];
    for (const id of ids) await evaluation.assessTriage(id);
    const first = new Map(await Promise.all(ids.map(async (id) => [id, (await stored(id)).inputFingerprint] as const)));
    const histories = async () => Promise.all(ids.map(async (id) => (await triageRepository.history(id)).length));
    for (const languageProfile of [alex, { ...alex, rejectUnsupportedJdLanguage: false }, null]) {
      await eligibility.save({ languageProfile });
      for (const id of ids) {
        // coverage: *.*.eligibility:language.FINGERPRINT_NEUTRAL_SAVE
        expect(await staleness(id, 1), id).toBe("CURRENT");
      }
      await reassessAll();
      for (const id of ids) {
        // coverage: *.*.eligibility:language.FINGERPRINT_NEUTRAL_WORKER
        expect((await stored(id)).inputFingerprint, id).toBe(first.get(id));
      }
    }
    expect((await histories()).every((count) => count === 1)).toBe(true);
  });
});

describe("language-assessed jobs", () => {
  it("are re-triaged by a profile change and rejected only when the profile says so", async () => {
    await eligibility.save({ languageProfile: null });
    const french = await job(frenchText, true);
    const english = await job(englishText, true);
    await evaluation.assessTriage(french);
    await evaluation.assessTriage(english);
    // Not configured: no language reason.
    expect((await stored(french)).outcome).toBe("EVALUATE");
    await eligibility.save({ languageProfile: alex });
    expect(await staleness(french, 1)).toBe("INPUT_CHANGED");
    await reassessAll();
    expect(await stored(french)).toMatchObject({ outcome: "REJECT", reasons: [expect.objectContaining({ code: "language-jd-unsupported", disposition: "REJECT" })] });
    expect((await stored(english)).outcome).toBe("EVALUATE");
    // The switch off: held for review instead.
    await eligibility.save({ languageProfile: { ...alex, rejectUnsupportedJdLanguage: false } });
    await reassessAll();
    expect((await stored(french)).outcome).toBe("NEEDS_REVIEW");
    await eligibility.save({ languageProfile: alex });
    await reassessAll();
  });

  it("stay current when the description changes but the language assessment does not", async () => {
    await eligibility.save({ languageProfile: alex });
    const id = await job(englishText, true);
    await evaluation.assessTriage(id);
    const before = await stored(id);
    // The same listing re-observed with a salary block added.
    const edited = readLanguageFacts({ description: englishReobserved, observedAt: null });
    await database.opportunity.update({ where: { id }, data: { jdLanguage: edited.jdLanguage as object, languageRequirements: edited.languageRequirements as object } });
    expect(await staleness(id, 1)).toBe("CURRENT");
    expect((await stored(id)).inputFingerprint).toBe(before.inputFingerprint);
  });

  it("a language REJECT is never admitted to evaluation and is dismissed with its reasons kept", async () => {
    await eligibility.save({ languageProfile: alex });
    const id = await job(frenchText, true);
    await expect(evaluation.requestEvaluation(id, { userProfileId: profileId })).resolves.toMatchObject({ outcome: "REJECT" });
    // coverage: *.*.eligibility:language.REJECT_NOT_ADMITTED
    expect(await database.evaluation.count({ where: { opportunityId: id } })).toBe(0);
    expect(await database.evaluationTask.count({ where: { evaluation: { opportunityId: id } } })).toBe(0);
    const routing = new PrismaTriageRoutingRepository();
    const policy = createTitlePolicy(customerSuccessDefaultTitlePolicy);
    const route = createTriageRouting({
      triageOutcome: async (opportunityId) => (await database.preEvaluatorTriage.findUnique({ where: { opportunityId } }))?.outcome ?? null,
      title: async (opportunityId) => (await database.opportunity.findUnique({ where: { id: opportunityId } }))?.title ?? null,
      titlePolicy: async () => policy,
      dismiss: (input) => routing.dismissAutomatically(input),
    });
    expect(await route(id)).toMatchObject({ status: "DISMISSED", reason: "TRIAGE_REJECT" });
    // coverage: *.*.eligibility:language.REJECT_RETAINED
    expect(await database.opportunity.findUniqueOrThrow({ where: { id }, select: { status: true } })).toEqual({ status: "REJECTED_BY_USER" });
    expect((await stored(id)).reasons.map((reason) => reason.code)).toEqual(["language-jd-unsupported"]);
  });
});

describe("confirmed language facts", () => {
  it("override the captured facts, make a never-assessed job assessable, and re-run triage at once", async () => {
    await eligibility.save({ languageProfile: alex });
    const id = await job(englishText, false);
    await evaluation.assessTriage(id);
    const before = await stored(id);
    expect(before.outcome).toBe("EVALUATE");
    const post = (body: unknown) => facts.save(new Request("http://test", { method: "POST", body: JSON.stringify(body) }), id);
    const response = await post({ fieldName: "languageRequirements", value: { none: false, requirements: [{ language: "de", strength: "REQUIRED", native: false, proficiency: { scale: "CEFR", level: "C1" }, modality: "ANY" }] } });
    // coverage: *.*.eligibility:language.CONFIRMED_OVERRIDE
    expect(((await response.json()) as { triage: unknown }).triage).toEqual({ outcome: "REJECT" });
    expect((await stored(id)).reasons.map((reason) => reason.code)).toEqual(["language-requirement-unmet"]);
    expect((await stored(id)).inputFingerprint).not.toBe(before.inputFingerprint);
    // The normalized facts were not written.
    expect(await database.opportunity.findUniqueOrThrow({ where: { id }, select: { jdLanguage: true, languageRequirements: true } })).toEqual({ jdLanguage: {}, languageRequirements: {} });
    // The same on a real stored job saved before language assessment.
    const [real] = await realJobs({ unassessed: true });
    await evaluation.assessTriage(real!);
    const realBefore = (await stored(real!)).outcome;
    const realResponse = await facts.save(
      new Request("http://test", { method: "POST", body: JSON.stringify({ fieldName: "languageRequirements", value: { none: false, requirements: [{ language: "de", strength: "REQUIRED", native: true, proficiency: null, modality: "SPOKEN" }] } }) }),
      real!,
    );
    // coverage: *.*.eligibility:language.CONFIRMED_OVERRIDE
    expect(((await realResponse.json()) as { triage: unknown }).triage).toEqual({ outcome: "REJECT" });
    expect(realBefore).not.toBe("REJECT");
    // Posting languages alone: requirements stay not assessed (no reason).
    await facts.undo(new Request(`http://test?field=languageRequirements`, { method: "DELETE" }), id);
    await post({ fieldName: "jdLanguages", value: { completeVersions: ["en"] } });
    expect((await stored(id)).outcome).toBe("EVALUATE");
  });
});
