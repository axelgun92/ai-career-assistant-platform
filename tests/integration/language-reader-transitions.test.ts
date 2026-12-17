// Reader /5 production-service transitions (P8; LANGUAGE_READER_VERIFICATION_
// DESIGN.md §I.2, §J.3 revision 3), through the production triage service
// and repository on the isolated test database:
// - CURRENT for equivalent wording, reordered equivalent clauses and
//   genuinely incidental evidence;
// - INPUT_CHANGED for material semantic changes with an unchanged outcome
//   (preferred → optional, a counterpart DIFFERS →
//   UNRESOLVED, an uninterpreted mention of one language → another, written
//   → spoken);
// - scoped legacy invalidation for stored reader /4 facts, exact in both
//   directions, with the named controls: an unchanged comparison stays
//   CURRENT; a changed comparison with an unchanged outcome becomes
//   INPUT_CHANGED once and CURRENT again after re-triage; facts without a
//   counterpart stay CURRENT;
// - no writes during a staleness read; nothing evaluated.
// Every description and stored fact set comes from authentic postings
// (approved December 17, 2026; tests/fixtures/real-evidence/language/postings
// and the authentic legacy pin): only applicant profiles vary, and the P8
// clause-ordering check alone uses hand-built requirement trees (no
// job-description text) inside an authentic posting's facts. Transitions with
// no authentic pair (a counterpart statement changing between two readings,
// written → spoken, a counterpart's company working language) are not
// covered here.
// A triage stored before the restructuring is reproduced exactly: its
// language component is the frozen e21a711 component (the restructured
// component without its `reassessment` addition, byte for byte; see
// tests/unit/language-consumers.test.ts and the legacy pin).
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { languageProfileSchema, type LanguageProfile } from "@ai-career/core";
import {
  PrismaEvaluationQueryRepository,
  PrismaEvaluationRepository,
  PrismaEvaluationTaskRepository,
  PrismaPreEvaluatorTriageRepository,
  PrismaUserEligibilityRepository,
} from "@ai-career/database";
import { readLanguageFacts } from "@ai-career/normalization";
import { collectFixture } from "../support/adapter-fixture-harness";
import { collectPosting, postingById } from "../support/authentic-postings";
import { createBudgetService } from "../../apps/web/src/server/budget-service";
import { createEvaluationService } from "../../apps/web/src/server/evaluation-service";
import { createPreEvaluatorTriageService } from "../../apps/web/src/server/pre-evaluator-triage-service";
import { reassessStaleTriage } from "../../apps/web/src/server/triage-reassessment";
import { createCleanup, createProfile, database, semanticConfig } from "../support/budget-integration";

const legacy = vi.hoisted(() => ({ storedBeforeRestructuring: false }));
vi.mock("@ai-career/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@ai-career/core")>();
  return {
    ...actual,
    languageFingerprintComponent: (input: Parameters<typeof actual.languageFingerprintComponent>[0]) => {
      const component = actual.languageFingerprintComponent(input) as Record<string, unknown>;
      if (!legacy.storedBeforeRestructuring) return component;
      const { reassessment: _reassessment, ...frozen } = component;
      return frozen;
    },
  };
});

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
const eligibility = new PrismaUserEligibilityRepository();
const cleanup = createCleanup();
const token = `Lrt${randomUUID().slice(0, 8)}`;
let activeBefore: { userProfileId: string } | null = null;
let eligibilityBefore: Awaited<ReturnType<typeof eligibility.get>> = null;
let profileId = "";

const profile = (languages: Array<{ code: string; native?: boolean; level?: string }>, acceptedJdLanguages = ["en"]): LanguageProfile =>
  languageProfileSchema.parse({
    schemaVersion: 2,
    acceptedJdLanguages,
    languages: languages.map((entry) => ({ code: entry.code, native: entry.native ?? !entry.level, proficiency: entry.level ? { scale: "CEFR", level: entry.level, stated: null } : null })),
    rejectUnsupportedJdLanguage: true,
    rejectUnmetMandatory: true,
  });
const nativeEnglish = profile([{ code: "en" }]);

beforeAll(async () => {
  await cleanup.before();
  activeBefore = await database.activeUserProfile.findUnique({ where: { domain: "customer-success" }, select: { userProfileId: true } });
  eligibilityBefore = await eligibility.get();
  const created = await createProfile(cleanup, `Language transitions ${token}`);
  profileId = created.id;
  await database.activeUserProfile.upsert({ where: { domain: "customer-success" }, create: { domain: "customer-success", userProfileId: created.id }, update: { userProfileId: created.id } });
  await eligibility.save({ authorizedRegions: ["US"], citizenshipRegions: ["US"], languageProfile: nativeEnglish });
});

afterAll(async () => {
  if (activeBefore) await database.activeUserProfile.update({ where: { domain: "customer-success" }, data: { userProfileId: activeBefore.userProfileId } });
  else await database.activeUserProfile.deleteMany({ where: { domain: "customer-success" } });
  if (eligibilityBefore) {
    await eligibility.save({ authorizedRegions: eligibilityBefore.authorizedRegions, citizenshipRegions: eligibilityBefore.citizenshipRegions, languageProfile: eligibilityBefore.languageProfile });
  } else await database.userEligibility.deleteMany({ where: { id: "user" } });
  await cleanup.after();
  await database.$disconnect();
});

async function jobWithFacts(description: string, facts: { jdLanguage: unknown; languageRequirements: unknown }) {
  const company = await database.company.create({ data: { name: `Lrtco ${token} ${randomUUID().slice(0, 4)}` } });
  const opportunity = await database.opportunity.create({
    data: {
      domain: "customer-success", status: "NORMALIZED", companyId: company.id, title: "Customer Success Manager",
      location: "Remote - United States", remoteStatus: "REMOTE", workArrangements: ["REMOTE"], employmentType: "FULL_TIME",
      residencyRequirement: "US_REQUIRED", residencyRegions: ["US"], compensationBasis: "BASE", salaryMin: 70_000, salaryMax: 85_000, currency: "USD",
      jobDescription: description, jdLanguage: facts.jdLanguage as object, languageRequirements: facts.languageRequirements as object,
    },
  });
  cleanup.opportunityIds.push(opportunity.id);
  return opportunity.id;
}
const job = (description: string) => jobWithFacts(description, readLanguageFacts({ description, observedAt: null }));
async function setFacts(id: string, description: string) {
  const facts = readLanguageFacts({ description, observedAt: null });
  await database.opportunity.update({ where: { id }, data: { jdLanguage: facts.jdLanguage as object, languageRequirements: facts.languageRequirements as object } });
}
const text = async (id: string) => (await collectPosting(postingById(id))).description;
const gitlabOctober = async () => (await collectFixture("greenhouse")).find((listing) => listing.externalId === "8877426002")!.description!;
const stored = async (id: string) => (await triageRepository.get(id))!;
const staleness = (id: string) => triageService.gate.staleness!({ opportunityId: id, domain: "customer-success", profile: { id: profileId, version: 1 } });
const reassessAll = () => reassessStaleTriage({ assess: (opportunityId) => evaluation.assessTriage(opportunityId, { onlyIfStale: true }) });
const historyLength = async (id: string) => (await triageRepository.history(id)).length;

// A transition from `before` to `after`: the stored assessment, then the
// staleness after the facts change (the read writes nothing), then the
// re-triaged outcome.
async function transition(before: string, after: string) {
  const id = await job(before);
  await evaluation.assessTriage(id);
  const first = await stored(id);
  await setFacts(id, after);
  const history = await historyLength(id);
  const state = await staleness(id);
  expect(await historyLength(id)).toBe(history);
  await reassessAll();
  const second = await stored(id);
  return { state, outcomeBefore: first.outcome, outcomeAfter: second.outcome, afterReassessment: await staleness(id) };
}

describe("reader /5: equivalent and incidental changes stay CURRENT", () => {
  it.each([
    ["the same requirement stated in two Celonis postings (German native or fluent, and English)", () => text("8040046003"), () => text("8039943003")],
    ["the same requirement stated in two other Celonis postings (German fluent, and English)", () => text("8042632003"), () => text("8208041003")],
    ["the same GitLab listing re-observed with a salary block added", gitlabOctober, () => text("8877426002")],
    ["no qualification → a German market reference", () => text("8463517"), () => text("8860219002")],
    ["no qualification → a German language-learning benefit", () => text("8463517"), () => text("8334134")],
    ["no qualification → a Polish market reference", () => text("8463517"), () => text("8442091")],
  ])("%s", async (_name, before, after) => {
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(await transition(await before(), await after())).toMatchObject({ state: "CURRENT" });
  });
});

describe("reader /5: material changes with an unchanged outcome are INPUT_CHANGED", () => {
  it.each([
    ["German preferred → Spanish preferred", [{ code: "en" }], ["en"], "8102697", "8395768"],
    ["German at C1 required → German professional working proficiency required", [{ code: "en" }, { code: "de" }], ["en"], "8937853002", "8161390"],
    ["an uninterpreted statement in one accepted language → another", [{ code: "en" }, { code: "fr" }, { code: "nl" }], ["en", "fr", "nl"], "8382795", "8428914"],
  ] as const)("%s", async (_name, languages, accepted, before, after) => {
    await eligibility.save({ languageProfile: profile([...languages], [...accepted]) });
    const result = await transition(await text(before), await text(after));
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(result).toMatchObject({ state: "INPUT_CHANGED", afterReassessment: "CURRENT" });
    expect(result.outcomeAfter).toBe(result.outcomeBefore);
    await eligibility.save({ languageProfile: nativeEnglish });
  });
});

// P8 corrections (after Codex's focused independent P8 verification).
describe("P8 corrections through the production service", () => {
  const leaf = (language: string, level?: "B2" | "C1") => ({
    type: "LANGUAGE", language, strength: "REQUIRED", basis: "EXPLICIT",
    proficiency: level ? { stated: level, source: "SCALE", scale: "CEFR", level, term: null, context: null, minimum: false, axis: null, mapping: "APPROXIMATE" } : { stated: null, source: "UNSPECIFIED", scale: null, level: null, term: null, context: null, minimum: false, axis: null, mapping: "UNSPECIFIED" },
    modality: "ANY", condition: null, evidenceIds: [],
  });
  const group = (type: "ALL_OF" | "ANY_OF", ...children: unknown[]) => ({ type, children, evidenceIds: [] });

  it("repeated clauses: equivalent orderings reach one assessment behind one fingerprint (correction 1)", async () => {
    // The facts of Hopper's complete French and English posting, with
    // hand-built requirement trees in both versions (no job-description text).
    const description = await text("17199b64");
    const frame = readLanguageFacts({ description, observedAt: null });
    const withExpressions = (expression: unknown, counterpart: unknown) => ({
      jdLanguage: frame.jdLanguage,
      languageRequirements: { ...frame.languageRequirements, expression, uninterpreted: frame.languageRequirements.uninterpreted.map((entry) => (entry.counterpartOf ? { ...entry, expression: counterpart } : entry)) },
    });
    await eligibility.save({ languageProfile: profile([{ code: "en" }, { code: "fr", level: "C1" }]) });
    const counterpart = group("ALL_OF", group("ANY_OF", leaf("de", "C1"), leaf("fr")), group("ANY_OF", leaf("de", "B2"), leaf("es")));
    const frenchFirst = withExpressions(group("ALL_OF", group("ANY_OF", leaf("de", "B2"), leaf("fr")), group("ANY_OF", leaf("de", "B2"), leaf("es"))), counterpart);
    const spanishFirst = withExpressions(group("ALL_OF", group("ANY_OF", leaf("es"), leaf("de", "B2")), group("ANY_OF", leaf("fr"), leaf("de", "B2"))), counterpart);
    const id = await jobWithFacts(description, frenchFirst);
    await evaluation.assessTriage(id);
    const before = await stored(id);
    expect(before.outcome).toBe("REJECT");
    await database.opportunity.update({ where: { id }, data: { languageRequirements: spanishFirst.languageRequirements as object } });
    const history = await historyLength(id);
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(await staleness(id)).toBe("CURRENT");
    expect(await historyLength(id)).toBe(history);
    // A fresh assessment of the other ordering agrees.
    const other = await jobWithFacts(description, spanishFirst);
    await evaluation.assessTriage(other);
    expect((await stored(other)).outcome).toBe("REJECT");
    expect((await stored(other)).fingerprint).toBe(before.fingerprint);
    await eligibility.save({ languageProfile: nativeEnglish });
  });

  it("only a French version accepted: the English version is not read, and eligibility and staleness agree (correction 6)", async () => {
    await eligibility.save({ languageProfile: profile([{ code: "fr" }], ["fr"]) });
    // Hopper's bilingual postings: one with no language statement in either
    // version, one whose French version states French and English. The French
    // version, the one this profile reads, gains a statement: INPUT_CHANGED,
    // then Review (never rejected on the English version).
    const read = await transition(await text("8b3a31e4"), await text("17199b64"));
    expect(read.outcomeBefore).not.toBe("REJECT");
    expect(read).toMatchObject({ state: "INPUT_CHANGED", afterReassessment: "CURRENT", outcomeAfter: "NEEDS_REVIEW" });
    await eligibility.save({ languageProfile: nativeEnglish });
  });

  it("a requirement stated for some assignments is evaluated as stated before evaluation (policy of December 15, 2026)", async () => {
    for (const [id, languages] of [["8971670002", [{ code: "en" }, { code: "pt" }]], ["8961873002", [{ code: "en" }, { code: "es" }]]] as const) {
      const job_ = await job(await text(id));
      await evaluation.assessTriage(job_);
      const codes = (triaged: Awaited<ReturnType<typeof stored>>) => (triaged.reasons as Array<{ code: string }>).map((reason) => reason.code);
      const triaged = await stored(job_);
      expect(triaged.outcome, id).toBe("REJECT");
      expect(codes(triaged), id).toContain("language-requirement-unmet");
      // The applicant with the stated language passes the same requirement.
      await eligibility.save({ languageProfile: profile([...languages]) });
      await evaluation.assessTriage(job_);
      expect(codes(await stored(job_)), id).not.toContain("language-requirement-unmet");
      await eligibility.save({ languageProfile: nativeEnglish });
    }
    expect(await database.evaluation.count({ where: { opportunityId: { in: cleanup.opportunityIds } } })).toBe(0);
  });
});

describe("stored reader /4 facts: scoped reassessment, both directions (§J.3)", () => {
  const pin = JSON.parse(gunzipSync(readFileSync("tests/fixtures/language-oracle/legacy-pin-e21a711.json.gz")).toString("utf8")) as {
    entries: Array<{ key: string; jdLanguage: unknown; languageRequirements: { reader: string; uninterpreted?: Array<{ counterpartOf: string | null }>; expression: unknown }; assessments: Record<string, { status: string }> }>;
  };
  const entry = (key: string) => pin.entries.find((item) => item.key === key)!;
  const withoutCounterpart = pin.entries.find((item) => item.languageRequirements.expression && !(item.languageRequirements.uninterpreted ?? []).some((part) => part.counterpartOf))!;

  // A job triaged before the restructuring, then read now.
  async function storedBefore(key: { jdLanguage: unknown; languageRequirements: unknown }, languages: Array<{ code: string; native?: boolean; level?: string }>) {
    await eligibility.save({ languageProfile: profile(languages) });
    const id = await jobWithFacts(await gitlabOctober(), key);
    legacy.storedBeforeRestructuring = true;
    try {
      await evaluation.assessTriage(id);
    } finally {
      legacy.storedBeforeRestructuring = false;
    }
    return id;
  }

  it.each([
    ["unchanged comparison stays CURRENT", "authentic:ashby:8b3a31e4-634a-46f8-a0f4-6e9722565088", [{ code: "en" }]],
    ["unchanged comparison stays CURRENT", "authentic:ashby:17199b64-cd35-48ab-868b-d18e38eef08b", [{ code: "en" }]],
  ] as const)("%s: %s", async (_name, key, languages) => {
    expect(entry(key).languageRequirements.reader).toBe("language-requirements/4");
    const id = await storedBefore(entry(key), [...languages]);
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(await staleness(id)).toBe("CURRENT");
  });

  it("a changed assessment of a stored comparison becomes INPUT_CHANGED once (Hopper 17199b64, applicant without English)", async () => {
    // The French version states the requirement differently: the e21a711
    // assessment sent the unmet French and English requirement to Review; the
    // current one rejects it (the pin records both). The triage stored before
    // the restructuring carries the frozen fingerprint component.
    const key = "authentic:ashby:17199b64-cd35-48ab-868b-d18e38eef08b";
    const id = await storedBefore(entry(key), [{ code: "fr" }]);
    const before = await stored(id);
    const history = await historyLength(id);
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(await staleness(id)).toBe("INPUT_CHANGED");
    expect(await historyLength(id)).toBe(history);
    await reassessAll();
    const after = await stored(id);
    expect(entry(key)).toMatchObject({ assessments: { "no-english": { status: "REVIEW" } } });
    expect(after.outcome).toBe("REJECT");
    expect(after.inputFingerprint).not.toBe(before.inputFingerprint);
    expect(await staleness(id)).toBe("CURRENT");
    // The stored facts themselves were never rewritten.
    expect((await database.opportunity.findUniqueOrThrow({ where: { id } })).languageRequirements).toEqual(entry(key).languageRequirements);
  });

  it("stored facts without a complete counterpart stay CURRENT", async () => {
    for (const languages of [[{ code: "en" }], [{ code: "fr" }], [{ code: "en" }, { code: "de", level: "C1" }]]) {
      const id = await storedBefore(withoutCounterpart, languages);
      // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
      expect(await staleness(id), JSON.stringify(languages)).toBe("CURRENT");
    }
  });

  it("nothing is evaluated", async () => {
    expect(await database.evaluation.count({ where: { opportunityId: { in: cleanup.opportunityIds } } })).toBe(0);
  });
});
