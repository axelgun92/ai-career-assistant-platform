// LE-02 (December 9, 2026): the assessed-language triage fingerprint follows
// Language Eligibility Plan rev 2.1 §3.6, {rules, facts, confirmed,
// profile}, through the production triage service and repository on the
// test database. A change to any assessed language input makes the stored
// assessment stale even when the outcome stays the same (the independently
// reproduced case: German B2 → C1 on an assessed English posting). Jobs never
// assessed stay byte-identical, the non-language components behave as
// before, incidental description edits cause no churn, nothing is written by
// a staleness check, and nothing is evaluated. No provider, no evaluator call.
import { createHash, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRetrievalIngestionService, languageProfileSchema, type LanguageProfile } from "@ai-career/core";
import {
  PrismaConfirmedFactRepository,
  PrismaEvaluationQueryRepository,
  PrismaEvaluationRepository,
  PrismaEvaluationTaskRepository,
  PrismaManualOpportunityRepository,
  PrismaPreEvaluatorTriageRepository,
  PrismaUserEligibilityRepository,
} from "@ai-career/database";
import { createRetrievedOpportunityNormalizer, readLanguageFacts } from "@ai-career/normalization";
import { collectFixture } from "../support/adapter-fixture-harness";
import { createBudgetService } from "../../apps/web/src/server/budget-service";
import { createConfirmedFactHandlers } from "../../apps/web/src/server/confirmed-fact-service";
import { createEvaluationService } from "../../apps/web/src/server/evaluation-service";
import { createPreEvaluatorTriageService } from "../../apps/web/src/server/pre-evaluator-triage-service";
import { reassessStaleTriage } from "../../apps/web/src/server/triage-reassessment";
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
const ingestion = createRetrievalIngestionService({ repository: new PrismaManualOpportunityRepository(), normalizer: createRetrievedOpportunityNormalizer() });
const cleanup = createCleanup();
const token = `Lfp${randomUUID().slice(0, 8)}`;
let activeBefore: { userProfileId: string } | null = null;
let eligibilityBefore: Awaited<ReturnType<typeof eligibility.get>> = null;
let profileId = "";

const profile = (overrides: Partial<LanguageProfile> & { german?: string | null } = {}): LanguageProfile => {
  const { german = "B2", ...rest } = overrides;
  return languageProfileSchema.parse({
    schemaVersion: 2,
    acceptedJdLanguages: ["en"],
    languages: [
      { code: "en", native: true, proficiency: null },
      ...(german ? [{ code: "de", native: false, proficiency: { scale: "CEFR", level: german, stated: null } }] : []),
    ],
    rejectUnsupportedJdLanguage: true,
    rejectUnmetMandatory: true,
    ...rest,
  });
};

beforeAll(async () => {
  await cleanup.before();
  activeBefore = await database.activeUserProfile.findUnique({ where: { domain: "customer-success" }, select: { userProfileId: true } });
  eligibilityBefore = await eligibility.get();
  const created = await createProfile(cleanup, `Language fingerprint ${token}`);
  profileId = created.id;
  await database.activeUserProfile.upsert({ where: { domain: "customer-success" }, create: { domain: "customer-success", userProfileId: created.id }, update: { userProfileId: created.id } });
  await eligibility.save({ authorizedRegions: ["US"], citizenshipRegions: ["US"], languageProfile: profile() });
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

const duties = "Own onboarding, adoption and renewals for a portfolio of mid-market SaaS customers and run quarterly business reviews with their executives.";
const germanB1 = `${duties} German at B1 level or above is required.`;

async function job(description: string, assessed = true) {
  const company = await database.company.create({ data: { name: `Lfpco ${token} ${randomUUID().slice(0, 4)}` } });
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
async function setFacts(id: string, description: string) {
  const language = readLanguageFacts({ description, observedAt: null });
  await database.opportunity.update({ where: { id }, data: { jdLanguage: language.jdLanguage as object, languageRequirements: language.languageRequirements as object } });
}
const stored = async (id: string) => (await triageRepository.get(id))!;
const staleness = (id: string) => triageService.gate.staleness!({ opportunityId: id, domain: "customer-success", profile: { id: profileId, version: 1 } });
const reassessAll = () => reassessStaleTriage({ assess: (opportunityId) => evaluation.assessTriage(opportunityId, { onlyIfStale: true }) });
const historyLength = async (id: string) => (await triageRepository.history(id)).length;

describe("assessed-language fingerprint (LE-02)", () => {
  it("makes a same-outcome German proficiency change (B2 → C1) stale on an assessed English posting, real and constructed", async () => {
    await eligibility.save({ languageProfile: profile() });
    // A real English Greenhouse posting stored by the production ingestion
    // (assessed facts) and a constructed one with a German B1 requirement.
    const [listing] = await collectFixture("greenhouse");
    const ingested = await ingestion.ingest({ ...listing!, externalId: `${listing!.externalId}-${token}`, company: `${listing!.company} ${token}` });
    cleanup.opportunityIds.push(ingested.opportunityId);
    const constructed = await job(germanB1);
    const outcomes = new Map<string, string>();
    for (const id of [ingested.opportunityId, constructed]) {
      await evaluation.assessTriage(id);
      outcomes.set(id, (await stored(id)).outcome);
      expect(await staleness(id)).toBe("CURRENT");
    }
    expect(outcomes.get(constructed)).toBe("EVALUATE");
    await eligibility.save({ languageProfile: profile({ german: "C1" }) });
    const before = new Map<string, Awaited<ReturnType<typeof stored>>>();
    for (const id of [ingested.opportunityId, constructed]) {
      before.set(id, await stored(id));
      // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
      expect(await staleness(id), id).toBe("INPUT_CHANGED");
    }
    await reassessAll();
    for (const id of [ingested.opportunityId, constructed]) {
      const after = await stored(id);
      // The same outcome (and reasons) as before: only the input changed.
      expect(after.outcome).toBe(outcomes.get(id));
      expect(after.reasons).toEqual(before.get(id)!.reasons);
      expect(after.inputFingerprint).not.toBe(before.get(id)!.inputFingerprint);
      expect(await staleness(id)).toBe("CURRENT");
    }
  });

  it("makes same-outcome changes to the assessed requirement facts stale", async () => {
    await eligibility.save({ languageProfile: profile() });
    const id = await job(germanB1);
    await evaluation.assessTriage(id);
    await setFacts(id, `${duties} German at A2 level or above is required.`);
    expect(await staleness(id)).toBe("INPUT_CHANGED");
    await reassessAll();
    expect((await stored(id)).outcome).toBe("EVALUATE");
    // The posting language facts too: a second, incidental French sentence
    // adds no counting language, so nothing changes; a complete parallel
    // French version does (same outcome: English stays complete).
    await setFacts(id, `${duties} German at A2 level or above is required. Merci.`);
    expect(await staleness(id)).toBe("CURRENT");
    await setFacts(
      id,
      `${duties} German at A2 level or above is required.\n\nVous pilotez l'onboarding, l'adoption et les renouvellements d'un portefeuille de clients SaaS et animez les revues trimestrielles avec leurs dirigeants. L'allemand de niveau A2 ou supérieur est requis.`,
    );
    expect(await staleness(id)).toBe("INPUT_CHANGED");
  });

  it("makes same-outcome changes to confirmed language facts stale, and keeps the confirmations", async () => {
    await eligibility.save({ languageProfile: profile() });
    const id = await job(germanB1);
    await evaluation.assessTriage(id);
    const confirm = (level: string) =>
      facts.save(
        new Request("http://test", { method: "POST", body: JSON.stringify({ fieldName: "languageRequirements", value: { none: false, requirements: [{ language: "de", strength: "REQUIRED", native: false, proficiency: { scale: "CEFR", level }, modality: "ANY" }] } }) }),
        id,
      );
    const first = (await stored(id)).inputFingerprint;
    await confirm("B1"); // the same requirement as the captured facts
    const second = await stored(id);
    expect(second.outcome).toBe("EVALUATE");
    expect(second.inputFingerprint).not.toBe(first);
    await confirm("B2"); // still met with German B2
    const third = await stored(id);
    expect(third.outcome).toBe("EVALUATE");
    expect(third.inputFingerprint).not.toBe(second.inputFingerprint);
    // A later profile change re-triages without touching the confirmation.
    await eligibility.save({ languageProfile: profile({ german: "C1" }) });
    await reassessAll();
    expect(await database.userConfirmedFact.findUniqueOrThrow({ where: { opportunityId_fieldName: { opportunityId: id, fieldName: "languageRequirements" } } })).toMatchObject({
      revokedAt: null,
      value: expect.objectContaining({ requirements: [expect.objectContaining({ language: "de", proficiency: { scale: "CEFR", level: "B2" } })] }),
    });
    expect(await staleness(id)).toBe("CURRENT");
  });

  it("keeps the same fingerprint for confirmed requirements stated in another order (LE-02 canonical ordering)", async () => {
    await eligibility.save({ languageProfile: profile() });
    const id = await job(germanB1);
    await evaluation.assessTriage(id);
    const german = { language: "de", strength: "REQUIRED", native: false, proficiency: { scale: "CEFR", level: "B1" }, modality: "ANY" };
    const english = { language: "en", strength: "REQUIRED", native: true, proficiency: null, modality: "ANY" };
    const confirm = (requirements: unknown[]) =>
      facts.save(new Request("http://test", { method: "POST", body: JSON.stringify({ fieldName: "languageRequirements", value: { none: false, requirements } }) }), id);
    await confirm([german, english]);
    const first = await stored(id);
    expect(await staleness(id)).toBe("CURRENT");
    // The same two simultaneous requirements, stored in the other order.
    await database.userConfirmedFact.update({
      where: { opportunityId_fieldName: { opportunityId: id, fieldName: "languageRequirements" } },
      data: { value: { none: false, requirements: [english, german] } },
    });
    const history = await historyLength(id);
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(await staleness(id)).toBe("CURRENT");
    // Saving them again in that order through the production handler keeps
    // the assessment's fingerprint and outcome.
    await confirm([english, german]);
    const second = await stored(id);
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect({ fingerprint: second.inputFingerprint, outcome: second.outcome }).toEqual({ fingerprint: first.inputFingerprint, outcome: first.outcome });
    expect(await historyLength(id)).toBeGreaterThanOrEqual(history);
    // A meaningful change (the German level) is still stale-making.
    await database.userConfirmedFact.update({
      where: { opportunityId_fieldName: { opportunityId: id, fieldName: "languageRequirements" } },
      data: { value: { none: false, requirements: [english, { ...german, proficiency: { scale: "CEFR", level: "A2" } }] } },
    });
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(await staleness(id)).toBe("INPUT_CHANGED");
  });

  it("makes every same-outcome profile change stale: accepted languages, professional languages, switches", async () => {
    await eligibility.save({ languageProfile: profile() });
    const id = await job(germanB1);
    await evaluation.assessTriage(id);
    const variants: LanguageProfile[] = [
      profile({ acceptedJdLanguages: ["en", "fr"] }),
      languageProfileSchema.parse({ ...profile(), languages: [...profile().languages, { code: "es", native: false, proficiency: { scale: "CEFR", level: "B1", stated: null } }] }),
      profile({ rejectUnmetMandatory: false }),
      profile({ rejectUnsupportedJdLanguage: false }),
    ];
    for (const variant of variants) {
      await eligibility.save({ languageProfile: variant });
      expect(await staleness(id), JSON.stringify(variant)).toBe("INPUT_CHANGED");
      await reassessAll();
      expect((await stored(id)).outcome).toBe("EVALUATE");
      expect(await staleness(id)).toBe("CURRENT");
    }
  });

  it("re-triages outcome-changing inputs, and keeps the fingerprint for the same canonical inputs", async () => {
    await eligibility.save({ languageProfile: profile() });
    const id = await job(germanB1);
    await evaluation.assessTriage(id);
    const before = (await stored(id)).inputFingerprint;
    // The same profile in another order: the same canonical input.
    const reordered = languageProfileSchema.parse({ ...profile({ acceptedJdLanguages: ["en"] }), languages: [...profile().languages].reverse() });
    await eligibility.save({ languageProfile: reordered });
    expect(await staleness(id)).toBe("CURRENT");
    await reassessAll();
    expect((await stored(id)).inputFingerprint).toBe(before);
    // German removed: the requirement is no longer met.
    await eligibility.save({ languageProfile: profile({ german: null }) });
    expect(await staleness(id)).toBe("INPUT_CHANGED");
    await reassessAll();
    expect(await stored(id)).toMatchObject({ outcome: "REJECT", reasons: [expect.objectContaining({ code: "language-requirement-unmet" })] });
  });

  it("does not churn on incidental description edits", async () => {
    await eligibility.save({ languageProfile: profile() });
    const id = await job(germanB1);
    await evaluation.assessTriage(id);
    const before = (await stored(id)).inputFingerprint;
    for (const edited of [
      `${duties} You will also lead onboarding webinars for new accounts. German at B1 level or above is required.`,
      `German at B1 level or above is required. ${duties}`,
      `${germanB1}\n\nWe offer flexible hours and a learning budget.`,
    ]) {
      await setFacts(id, edited);
      expect(await staleness(id), edited).toBe("CURRENT");
    }
    await reassessAll();
    expect((await stored(id)).inputFingerprint).toBe(before);
  });

  it("keeps unassessed jobs byte-identical and non-language components unchanged; staleness checks write nothing; nothing is evaluated", async () => {
    await eligibility.save({ languageProfile: profile() });
    const unassessed = await job(germanB1, false);
    const assessed = await job(germanB1);
    for (const id of [unassessed, assessed]) await evaluation.assessTriage(id);
    const fingerprint = (await stored(unassessed)).inputFingerprint;
    const histories = [await historyLength(unassessed), await historyLength(assessed)];
    const rows = await database.opportunity.findMany({ where: { id: { in: [unassessed, assessed] } }, orderBy: { id: "asc" } });
    for (const variant of [profile({ german: "C1" }), profile({ acceptedJdLanguages: ["en", "de"] }), null]) {
      await eligibility.save({ languageProfile: variant });
      expect(await staleness(unassessed)).toBe("CURRENT");
      await staleness(assessed);
      // A staleness check writes nothing.
      expect([await historyLength(unassessed), await historyLength(assessed)]).toEqual(histories);
    }
    await reassessAll();
    expect((await stored(unassessed)).inputFingerprint).toBe(fingerprint);
    expect(await historyLength(unassessed)).toBe(1);
    // Opportunity rows (facts, description, timestamps) are untouched.
    expect(await database.opportunity.findMany({ where: { id: { in: [unassessed, assessed] } }, orderBy: { id: "asc" } })).toEqual(rows);
    // A geographic eligibility change still reaches every job, as before.
    await eligibility.save({ authorizedRegions: ["US", "CA"] });
    expect(await staleness(unassessed)).not.toBe("CURRENT");
    expect(await staleness(assessed)).not.toBe("CURRENT");
    await eligibility.save({ authorizedRegions: ["US"] });
    // No evaluation, task or provider attempt for any job in this file.
    expect(await database.evaluation.count({ where: { opportunityId: { in: cleanup.opportunityIds } } })).toBe(0);
    expect(await database.evaluationTask.count({ where: { evaluation: { opportunityId: { in: cleanup.opportunityIds } } } })).toBe(0);
  });

  it("re-triages a legitimate re-observation that changes the language facts", async () => {
    await eligibility.save({ languageProfile: profile() });
    const [listing] = await collectFixture("greenhouse");
    const base = { ...listing!, externalId: `${listing!.externalId}-${token}-reobs`, company: `${listing!.company} ${token} R` };
    const first = await ingestion.ingest({ ...base, retrieval: { ...base.retrieval!, contentHash: createHash("sha256").update(`${token}-reobs-1`).digest("hex") } });
    cleanup.opportunityIds.push(first.opportunityId);
    await evaluation.assessTriage(first.opportunityId);
    expect(await staleness(first.opportunityId)).toBe("CURRENT");
    // The same listing observed again with a German requirement added.
    // (A new content hash, as the adapter computes for changed content.)
    const second = await ingestion.ingest({ ...base, description: `${base.description}\n\nGerman at B1 level or above is required.`, retrieval: { ...base.retrieval!, contentHash: createHash("sha256").update(`${token}-reobs-2`).digest("hex") } });
    expect(second.opportunityId).toBe(first.opportunityId);
    expect(await staleness(first.opportunityId)).toBe("INPUT_CHANGED");
    await reassessAll();
    expect(await staleness(first.opportunityId)).toBe("CURRENT");
  });
});
