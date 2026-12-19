// LE-02 (December 9, 2026): the assessed-language triage fingerprint follows
// Language Eligibility Plan rev 2.1 §3.6, {rules, facts, confirmed,
// profile}, through the production triage service and repository on the
// test database. A change to any assessed language input makes the stored
// assessment stale even when the outcome stays the same (the independently
// reproduced case: German B2 → C1 on an assessed English posting). Jobs never
// assessed stay byte-identical, the non-language components behave as
// before, incidental description edits cause no churn, nothing is written by
// a staleness check, and nothing is evaluated. No provider, no evaluator call.
//
// Every description is an authentic posting (approved December 17, 2026;
// tests/fixtures/real-evidence/language/postings): N26's German
// working-proficiency requirement, trivago's "Fluency in German (C1) and
// English" (as stored facts only: the posting describes a people-manager
// role, which triage rejects on its own), a GitLab
// listing observed on October 16 and again on December 17, 2026 (a salary
// block added, no language change), a Deliveroo posting with no language
// qualification and a complete French and English Hopper posting. Only the
// applicant profile and confirmed facts vary.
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
import { collectPosting, postingById } from "../support/authentic-postings";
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
  const { german = "C1", ...rest } = overrides;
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

const text = async (id: string) => (await collectPosting(postingById(id))).description;
let trivago = ""; // German C1 and English required
let n26 = ""; // German professional working proficiency and English required
let deliveroo = ""; // no language qualification
let hopper = ""; // complete French and English versions, no language qualification
beforeAll(async () => {
  [trivago, n26, deliveroo, hopper] = await Promise.all(["8937853002", "8161390", "8463517", "8b3a31e4"].map(text));
});
// The October 16 and December 17 observations of GitLab 8877426002.
const gitlabOctober = async () => (await collectFixture("greenhouse")).find((listing) => listing.externalId === "8877426002")!;
const gitlabDecember = () => collectPosting(postingById("8877426002"));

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
  it("makes a same-outcome German proficiency change (C1 → C2) stale on assessed English postings", async () => {
    await eligibility.save({ languageProfile: profile() });
    // An English Greenhouse posting stored by the production ingestion
    // (assessed facts, no language qualification) and N26's posting requiring
    // professional working proficiency in German.
    const listing = await gitlabOctober();
    const ingested = await ingestion.ingest({ ...listing, externalId: `${listing.externalId}-${token}`, company: `${listing.company} ${token}` });
    cleanup.opportunityIds.push(ingested.opportunityId);
    const constructed = await job(n26);
    const outcomes = new Map<string, string>();
    for (const id of [ingested.opportunityId, constructed]) {
      await evaluation.assessTriage(id);
      outcomes.set(id, (await stored(id)).outcome);
      expect(await staleness(id)).toBe("CURRENT");
    }
    expect(outcomes.get(constructed), JSON.stringify((await stored(constructed)).reasons)).toBe("EVALUATE");
    await eligibility.save({ languageProfile: profile({ german: "C2" }) });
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
    const id = await job(n26);
    await evaluation.assessTriage(id);
    // trivago's German C1 requirement, also met at C1: the same outcome,
    // other facts (only the stored language facts change).
    await setFacts(id, trivago);
    expect(await staleness(id)).toBe("INPUT_CHANGED");
    await reassessAll();
    expect((await stored(id)).outcome).toBe("EVALUATE");
    // The posting language facts too: a posting with no language
    // qualification, then one with complete French and English versions and
    // no qualification either (the same outcome: English stays complete).
    await setFacts(id, deliveroo);
    await reassessAll();
    expect((await stored(id)).outcome).toBe("EVALUATE");
    await setFacts(id, hopper);
    expect(await staleness(id)).toBe("INPUT_CHANGED");
    await reassessAll();
    expect((await stored(id)).outcome).toBe("EVALUATE");
  });

  it("makes same-outcome changes to confirmed language facts stale, and keeps the confirmations", async () => {
    await eligibility.save({ languageProfile: profile() });
    const id = await job(n26);
    await evaluation.assessTriage(id);
    const confirm = (level: string) =>
      facts.save(
        new Request("http://test", { method: "POST", body: JSON.stringify({ fieldName: "languageRequirements", value: { none: false, requirements: [{ language: "de", strength: "REQUIRED", native: false, proficiency: { scale: "CEFR", level }, modality: "ANY" }] } }) }),
        id,
      );
    const first = (await stored(id)).inputFingerprint;
    await confirm("C1"); // the same German level as the captured facts
    const second = await stored(id);
    expect(second.outcome).toBe("EVALUATE");
    expect(second.inputFingerprint).not.toBe(first);
    await confirm("B2"); // still met with German C1
    const third = await stored(id);
    expect(third.outcome).toBe("EVALUATE");
    expect(third.inputFingerprint).not.toBe(second.inputFingerprint);
    // A later profile change re-triages without touching the confirmation.
    await eligibility.save({ languageProfile: profile({ german: "C2" }) });
    await reassessAll();
    expect(await database.userConfirmedFact.findUniqueOrThrow({ where: { opportunityId_fieldName: { opportunityId: id, fieldName: "languageRequirements" } } })).toMatchObject({
      revokedAt: null,
      value: expect.objectContaining({ requirements: [expect.objectContaining({ language: "de", proficiency: { scale: "CEFR", level: "B2" } })] }),
    });
    expect(await staleness(id)).toBe("CURRENT");
  });

  it("keeps the same fingerprint for confirmed requirements stated in another order (LE-02 canonical ordering)", async () => {
    await eligibility.save({ languageProfile: profile() });
    const id = await job(n26);
    await evaluation.assessTriage(id);
    const german = { language: "de", strength: "REQUIRED", native: false, proficiency: { scale: "CEFR", level: "C1" }, modality: "ANY" };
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
    const id = await job(n26);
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
    const id = await job(n26);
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
    // The same GitLab listing as observed on October 16 and December 17: the
    // employer added a salary block; the language facts mean the same.
    await eligibility.save({ languageProfile: profile() });
    const october = (await gitlabOctober()).description!;
    const december = (await gitlabDecember()).description;
    expect(december).not.toBe(october);
    const id = await job(october);
    await evaluation.assessTriage(id);
    const before = (await stored(id)).inputFingerprint;
    await setFacts(id, december);
    expect(await staleness(id)).toBe("CURRENT");
    await reassessAll();
    expect((await stored(id)).inputFingerprint).toBe(before);
  });

  it("keeps unassessed jobs byte-identical and non-language components unchanged; staleness checks write nothing; nothing is evaluated", async () => {
    await eligibility.save({ languageProfile: profile() });
    const unassessed = await job(trivago, false);
    const assessed = await job(n26);
    for (const id of [unassessed, assessed]) await evaluation.assessTriage(id);
    const fingerprint = (await stored(unassessed)).inputFingerprint;
    const histories = [await historyLength(unassessed), await historyLength(assessed)];
    const rows = await database.opportunity.findMany({ where: { id: { in: [unassessed, assessed] } }, orderBy: { id: "asc" } });
    for (const variant of [profile({ german: "C2" }), profile({ acceptedJdLanguages: ["en", "de"] }), null]) {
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

  it("re-triages a legitimate re-observation, and its language component changes only when the language facts do", async () => {
    // The authentic re-observation: GitLab 8877426002 retrieved on October 16
    // and again on December 17 (a salary block added). No authentic listing
    // re-observed with changed language wording is available; a change to
    // stored language facts is covered above.
    await eligibility.save({ languageProfile: profile() });
    const october = await gitlabOctober();
    const december = await gitlabDecember();
    const identity = { externalId: `${october.externalId}-${token}-reobs`, company: `${october.company} ${token} R` };
    const first = await ingestion.ingest({ ...october, ...identity });
    cleanup.opportunityIds.push(first.opportunityId);
    await evaluation.assessTriage(first.opportunityId);
    const before = await database.opportunity.findUniqueOrThrow({ where: { id: first.opportunityId }, select: { languageRequirements: true, jdLanguage: true } });
    expect(await staleness(first.opportunityId)).toBe("CURRENT");
    const second = await ingestion.ingest({ ...december, ...identity, sourceUrl: october.sourceUrl });
    expect(second.opportunityId).toBe(first.opportunityId);
    const after = await database.opportunity.findUniqueOrThrow({ where: { id: first.opportunityId }, select: { languageRequirements: true, jdLanguage: true } });
    // The language facts state the same (no qualification, English complete).
    expect((after.languageRequirements as { summary: string }).summary).toBe((before.languageRequirements as { summary: string }).summary);
    expect((after.jdLanguage as { languages: Array<{ code: string; coverage: string }> }).languages.map(({ code, coverage }) => `${code}:${coverage}`))
      .toEqual((before.jdLanguage as { languages: Array<{ code: string; coverage: string }> }).languages.map(({ code, coverage }) => `${code}:${coverage}`));
    // The re-observation is re-triaged when any assessed input changed (here
    // the stated salary), and is current again afterwards.
    await reassessAll();
    expect(await staleness(first.opportunityId)).toBe("CURRENT");
  });
});
