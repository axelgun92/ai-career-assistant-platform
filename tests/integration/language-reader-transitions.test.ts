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
import { bilingual, counterparts, english } from "../support/bilingual-postings";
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
    ["equivalent wording", english("German at B1 level or above is required."), english("You will need German at a minimum of B1.")],
    ["reordered equivalent clauses", english("English is required. German is a plus."), english("German is a plus. English is required.")],
    ["reordered equivalent counterpart clauses", bilingual("Written German at C1 level and spoken German at B2 level are required.", counterparts[0]!, "Allemand écrit niveau C1 obligatoire. Allemand oral niveau B2 obligatoire."), bilingual("Written German at C1 level and spoken German at B2 level are required.", counterparts[0]!, "Allemand oral niveau B2 obligatoire. Allemand écrit niveau C1 obligatoire.")],
    ["text naming no language", english("German is a plus."), `${english("German is a plus.")}\n\nAbout us\nWe have offices in Berlin, Paris and Madrid.`],
    ["product languages", english("German is a plus."), `${english("German is a plus.")}\n\nAbout us\nOur platform is available in Spanish, Italian and Portuguese.`],
    ["benefits classes", english("German is a plus."), `${english("German is a plus.")}\n\nPerks\n- Free Dutch language classes`],
    // Policy of December 15, 2026: the circumstance is not an input (formerly
    // INPUT_CHANGED).
    ["the circumstance of a requirement DACH → Swiss", english("If you are assigned to DACH accounts, German is required."), english("If you are assigned to Swiss accounts, German is required.")],
    ["a circumstance added to a requirement", english("German is required."), english("German is required when leading onboarding sessions.")],
  ])("%s", async (_name, before, after) => {
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(await transition(before, after)).toMatchObject({ state: "CURRENT" });
  });
});

describe("reader /5: material changes with an unchanged outcome are INPUT_CHANGED", () => {
  const frenchPortion = (sentence: string) => `${english("English is required.")}\n\nÀ propos de l'équipe\nNotre équipe de succès client accompagne les entreprises de taille intermédiaire dans toute l'Europe. Vous travaillerez avec les équipes commerciales et produit sur les plans de compte. ${sentence}`;
  it.each([
    ["preferred → optional", [{ code: "en" }], english("German is a plus."), english("German is optional.")],
    ["counterpart DIFFERS → UNRESOLVED at an unchanged REVIEW", [{ code: "en" }, { code: "de", level: "C1" }], bilingual("German at C1 level is required.", counterparts[0]!, "Allemand niveau B2 obligatoire."), bilingual("German at C1 level is required.", counterparts[0]!, "Allemand correct obligatoire.")],
    ["an uninterpreted mention of one language → another", [{ code: "en" }], frenchPortion("La maîtrise de l'allemand est un atout."), frenchPortion("La maîtrise de l'espagnol est un atout.")],
    ["written C1 → spoken C1", [{ code: "en" }, { code: "de", level: "B2" }], english("Written German at C1 level is required."), english("Spoken German at C1 level is required.")],
  ] as const)("%s", async (_name, languages, before, after) => {
    await eligibility.save({ languageProfile: profile([...languages]) });
    const result = await transition(before, after);
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(result).toMatchObject({ state: "INPUT_CHANGED", afterReassessment: "CURRENT" });
    expect(result.outcomeAfter).toBe(result.outcomeBefore);
    await eligibility.save({ languageProfile: nativeEnglish });
  });
});

// P8 corrections (after Codex's focused independent P8 verification).
describe("P8 corrections through the production service", () => {
  const frame = readLanguageFacts({ description: bilingual("German is required.", counterparts[0]!, "Allemand obligatoire."), observedAt: null });
  const leaf = (language: string, level?: "B2" | "C1") => ({
    type: "LANGUAGE", language, strength: "REQUIRED", basis: "EXPLICIT",
    proficiency: level ? { stated: level, source: "SCALE", scale: "CEFR", level, term: null, context: null, minimum: false, axis: null, mapping: "APPROXIMATE" } : { stated: null, source: "UNSPECIFIED", scale: null, level: null, term: null, context: null, minimum: false, axis: null, mapping: "UNSPECIFIED" },
    modality: "ANY", condition: null, evidenceIds: [],
  });
  const group = (type: "ALL_OF" | "ANY_OF", ...children: unknown[]) => ({ type, children, evidenceIds: [] });
  const withExpressions = (expression: unknown, counterpart: unknown) => ({
    jdLanguage: frame.jdLanguage,
    languageRequirements: { ...frame.languageRequirements, expression, uninterpreted: frame.languageRequirements.uninterpreted.map((entry) => (entry.counterpartOf ? { ...entry, expression: counterpart } : entry)) },
  });

  it("repeated clauses: equivalent orderings reach one assessment behind one fingerprint (correction 1)", async () => {
    await eligibility.save({ languageProfile: profile([{ code: "en" }, { code: "fr", level: "C1" }]) });
    const counterpart = group("ALL_OF", group("ANY_OF", leaf("de", "C1"), leaf("fr")), group("ANY_OF", leaf("de", "B2"), leaf("es")));
    const frenchFirst = withExpressions(group("ALL_OF", group("ANY_OF", leaf("de", "B2"), leaf("fr")), group("ANY_OF", leaf("de", "B2"), leaf("es"))), counterpart);
    const spanishFirst = withExpressions(group("ALL_OF", group("ANY_OF", leaf("es"), leaf("de", "B2")), group("ANY_OF", leaf("fr"), leaf("de", "B2"))), counterpart);
    const id = await jobWithFacts("Repeated clauses.", frenchFirst);
    await evaluation.assessTriage(id);
    const before = await stored(id);
    expect(before.outcome).toBe("REJECT");
    await database.opportunity.update({ where: { id }, data: { languageRequirements: spanishFirst.languageRequirements as object } });
    const history = await historyLength(id);
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(await staleness(id)).toBe("CURRENT");
    expect(await historyLength(id)).toBe(history);
    // A fresh assessment of the other ordering agrees.
    const other = await jobWithFacts("Repeated clauses, other ordering.", spanishFirst);
    await evaluation.assessTriage(other);
    expect((await stored(other)).outcome).toBe("REJECT");
    expect((await stored(other)).fingerprint).toBe(before.fingerprint);
    await eligibility.save({ languageProfile: nativeEnglish });
  });

  it("only a French version accepted: the English version is not read, and eligibility and staleness agree (correction 6)", async () => {
    await eligibility.save({ languageProfile: profile([{ code: "fr" }], ["fr"]) });
    const french = counterparts[0]!;
    // The English requirement changes; the French version, the one this
    // profile reads, does not: CURRENT, and never rejected on the English version.
    const unread = await transition(bilingual("Fluent German is required.", french, ""), bilingual("Fluent Spanish is required.", french, ""));
    expect(unread).toMatchObject({ state: "CURRENT" });
    expect(unread.outcomeBefore).not.toBe("REJECT");
    // A mention in the French version is read: INPUT_CHANGED, then Review.
    const read = await transition(bilingual("Fluent German is required.", french, ""), bilingual("Fluent German is required.", french, "Allemand courant souhaité."));
    expect(read).toMatchObject({ state: "INPUT_CHANGED", afterReassessment: "CURRENT", outcomeAfter: "NEEDS_REVIEW" });
    await eligibility.save({ languageProfile: nativeEnglish });
  });

  it("a conditional mandatory requirement the applicant cannot meet is rejected before evaluation (policy of December 15, 2026)", async () => {
    for (const sentence of ["If assigned to the DACH region, fluent German is required.", "German is required when leading onboarding sessions.", "German is required for occasional calls with partners."]) {
      const id = await job(english(sentence));
      await evaluation.assessTriage(id);
      const triaged = await stored(id);
      expect(triaged.outcome, sentence).toBe("REJECT");
      expect(JSON.stringify(triaged), sentence).toContain("language-requirement-unmet");
      // The applicant with German passes the same requirement.
      await eligibility.save({ languageProfile: profile([{ code: "en" }, { code: "de" }]) });
      await evaluation.assessTriage(id);
      expect((await stored(id)).outcome, sentence).not.toBe("REJECT");
      await eligibility.save({ languageProfile: nativeEnglish });
    }
    expect(await database.evaluation.count({ where: { opportunityId: { in: cleanup.opportunityIds } } })).toBe(0);
  });

  it("a company's working language in a counterpart stays CURRENT (correction 5)", async () => {
    await eligibility.save({ languageProfile: profile([{ code: "en" }, { code: "de" }]) });
    const french = counterparts[0]!;
    const plain = bilingual("German is required.", french, "Allemand obligatoire.");
    expect(await transition(plain, `${plain}\n\nÀ propos de l'entreprise\nLa langue de travail de notre entreprise est l'allemand.`)).toMatchObject({ state: "CURRENT" });
    await eligibility.save({ languageProfile: nativeEnglish });
  });
});

describe("stored reader /4 facts: scoped reassessment, both directions (§J.3)", () => {
  const pin = JSON.parse(gunzipSync(readFileSync("tests/fixtures/language-oracle/legacy-pin-e21a711.json.gz")).toString("utf8")) as {
    entries: Array<{ key: string; jdLanguage: unknown; languageRequirements: { reader: string; uninterpreted?: Array<{ counterpartOf: string | null }>; expression: unknown } }>;
  };
  const entry = (key: string) => pin.entries.find((item) => item.key === key)!;
  const withoutCounterpart = pin.entries.find((item) => item.languageRequirements.expression && !(item.languageRequirements.uninterpreted ?? []).some((part) => part.counterpartOf))!;

  // A job triaged before the restructuring, then read now.
  async function storedBefore(key: { jdLanguage: unknown; languageRequirements: unknown }, languages: Array<{ code: string; native?: boolean; level?: string }>) {
    await eligibility.save({ languageProfile: profile(languages) });
    const id = await jobWithFacts("Stored before the restructuring.", key);
    legacy.storedBeforeRestructuring = true;
    try {
      await evaluation.assessTriage(id);
    } finally {
      legacy.storedBeforeRestructuring = false;
    }
    return id;
  }

  it.each([
    ["unchanged comparison stays CURRENT", "bilingual:BIL.equivalent.required.fr", [{ code: "en" }]],
    ["unchanged comparison stays CURRENT", "bilingual:BIL.equivalent.fluent.de", [{ code: "en" }]],
  ] as const)("%s: %s", async (_name, key, languages) => {
    expect(entry(key).languageRequirements.reader).toBe("language-requirements/4");
    const id = await storedBefore(entry(key), [...languages]);
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(await staleness(id)).toBe("CURRENT");
  });

  it.each([
    ["a changed comparison (IMMATERIAL → UNRESOLVED) at an unchanged outcome becomes INPUT_CHANGED once", "bilingual:BIL.unresolved.vague-level.fr", [{ code: "en" }, { code: "de" }]],
    ["a changed comparison (IMMATERIAL → UNRESOLVED) at an unchanged outcome becomes INPUT_CHANGED once", "bilingual:BIL.unresolved.alternative-in-group.fr", [{ code: "en" }]],
  ] as const)("%s: %s", async (_name, key, languages) => {
    const id = await storedBefore(entry(key), [...languages]);
    const before = await stored(id);
    const history = await historyLength(id);
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(await staleness(id)).toBe("INPUT_CHANGED");
    expect(await historyLength(id)).toBe(history);
    await reassessAll();
    const after = await stored(id);
    expect(after.outcome).toBe(before.outcome);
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
