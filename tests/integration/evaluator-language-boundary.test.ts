// Frozen evaluator boundary with populated language data (December 9, 2026;
// the populated-profile check left open by the independent verification).
// The same opportunity and versioned user profile are evaluated twice through
// the production evaluation executor and the seven-stage Customer Success
// evaluator with deterministic fixture operations (no provider, no paid
// call): once with no language data at all, once with assessed language facts
// (including a German requirement), a populated language profile and a
// confirmed language fact. The evaluator subject, every stage operation's
// input, the executed stages and the recorded evaluation, domain, rule and
// prompt versions must be byte-identical: language data never reaches the
// evaluator (Language Eligibility Plan §10).
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createCustomerSuccessDomainData, createCustomerSuccessEvaluator } from "@ai-career/customer-success";
import { createManualOpportunityService, languageProfileSchema } from "@ai-career/core";
import { getDatabaseClient, PrismaEvaluationRepository, PrismaManualOpportunityRepository, PrismaUserEligibilityRepository } from "@ai-career/database";
import { createEvaluationExecutor } from "@ai-career/evaluation";
import { createManualOpportunityNormalizer, readLanguageFacts } from "@ai-career/normalization";
import { createCustomerSuccessFixtureOperations, customerSuccessTestPreferences } from "../fixtures/customer-success";

const database = getDatabaseClient();
const eligibility = new PrismaUserEligibilityRepository();
const evaluations = new PrismaEvaluationRepository();
const opportunityIds: string[] = [];
const userProfileIds: string[] = [];
let eligibilityBefore: Awaited<ReturnType<typeof eligibility.get>> = null;

afterAll(async () => {
  for (const id of opportunityIds) {
    const opportunity = await database.opportunity.findUnique({ where: { id }, select: { companyId: true } });
    await database.evaluation.deleteMany({ where: { opportunityId: id } });
    await database.sourceRecord.deleteMany({ where: { opportunityId: id } });
    await database.opportunity.deleteMany({ where: { id } });
    if (opportunity?.companyId) await database.company.deleteMany({ where: { id: opportunity.companyId } });
  }
  await database.userProfile.deleteMany({ where: { id: { in: userProfileIds } } });
  if (eligibilityBefore) {
    await eligibility.save({ authorizedRegions: eligibilityBefore.authorizedRegions, citizenshipRegions: eligibilityBefore.citizenshipRegions, languageProfile: eligibilityBefore.languageProfile });
  } else await database.userEligibility.deleteMany({ where: { id: "user" } });
  await database.$disconnect();
});

const rawText = [
  "This is a remote United States-only role working PST hours.",
  "Own customer adoption, success plans, retention, and business reviews.",
  "Collaborate with Product to share customer feedback.",
  "Use product analytics and collaborate with engineering on API integrations.",
  "We provide a subscription workflow platform to mid-market business customers.",
  "Join a team of six CSMs reporting to the VP of Customer Success.",
  "Coordinate escalations with Support, which owns technical resolution.",
  "3+ years of Customer Success experience required.",
  "Fluent German is required to support our DACH accounts.",
  "Salesforce experience preferred.",
].join("\n");

// Identifiers and timestamps vary by run; everything else must match.
function canonical(value: unknown): string {
  const ids = new Map<string, string>();
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return JSON.stringify(value, (key, item) => {
    if (["createdAt", "updatedAt", "startedAt", "completedAt", "finishedAt"].includes(key)) return "<timestamp>";
    if (typeof item === "string" && uuid.test(item)) {
      if (!ids.has(item)) ids.set(item, `<id-${ids.size + 1}>`);
      return ids.get(item);
    }
    return item;
  });
}

async function evaluateOnce(opportunityId: string, userProfileId: string) {
  const fixture = createCustomerSuccessFixtureOperations({ scenario: "misleading-title" });
  // Every stage operation's input, in call order.
  const calls: Array<{ operation: string; input: string }> = [];
  const recorded = Object.fromEntries(
    Object.entries(fixture.semanticOperations).map(([operation, fn]) => [
      operation,
      async (...args: unknown[]) => {
        calls.push({ operation, input: canonical(args) });
        return (fn as (...values: unknown[]) => unknown)(...args);
      },
    ]),
  ) as typeof fixture.semanticOperations;
  const subject = canonical(await evaluations.loadSubject({ opportunityId, userProfileId }));
  const result = await createEvaluationExecutor(evaluations).execute({
    opportunityId,
    userProfileId,
    evaluator: createCustomerSuccessEvaluator(),
    domainData: createCustomerSuccessDomainData({ preferences: customerSuccessTestPreferences, semanticOperations: recorded }),
    executionMetadata: { trigger: "evaluator-language-boundary" },
  });
  const persisted = await database.evaluation.findUniqueOrThrow({
    where: { id: result.evaluation.id },
    include: { stageResults: { orderBy: { position: "asc" } } },
  });
  return {
    subject,
    calls,
    versions: { evaluationVersion: persisted.evaluationVersion, domainVersion: persisted.domainVersion, ruleVersion: persisted.ruleVersion, promptVersion: persisted.promptVersion, userProfileVersion: persisted.userProfileVersion, status: persisted.status },
    stages: persisted.stageResults.map((stage) => ({ stageId: stage.stageId, status: stage.status, result: canonical(stage.result) })),
  };
}

describe("populated language data never reaches the frozen evaluator", () => {
  it("keeps the subject, every stage input, the stages and the versions byte-identical", async () => {
    eligibilityBefore = await eligibility.get();
    const token = randomUUID().slice(0, 8);
    const manualService = createManualOpportunityService({
      repository: new PrismaManualOpportunityRepository(),
      normalizer: createManualOpportunityNormalizer(),
      clock: () => new Date("2026-12-09T12:00:00.000Z"),
    });
    const detail = await manualService.submit({ domain: "customer-success", title: "Customer Support Manager", company: `Boundary ${token}`, location: "United States", compensationText: "$70,000-$90,000", rawText });
    opportunityIds.push(detail.opportunity.id);
    const id = detail.opportunity.id;
    const profile = await database.userProfile.create({
      data: {
        label: `Language boundary ${token}`, version: 3,
        careerGoals: [{ id: "career-1", statement: "Build a strategic SaaS career." }],
        experience: [{ id: "experience-1", statement: "Owned customer onboarding, adoption, and retention.", relationship: "DIRECT" }],
        skills: [{ id: "skill-1", statement: "Customer education and enablement" }],
        transferableSkills: [{ id: "transfer-1", statement: "Process documentation" }],
        workPreferences: [{ id: "work-1", statement: "Prefers strategic, asynchronous work." }],
      },
    });
    userProfileIds.push(profile.id);

    // 1. No language data: facts {} and no language profile.
    await database.opportunity.update({ where: { id }, data: { jdLanguage: {}, languageRequirements: {} } });
    await eligibility.save({ authorizedRegions: ["US"], citizenshipRegions: ["US"], languageProfile: null });
    const without = await evaluateOnce(id, profile.id);

    // 2. Populated: assessed facts (with the German requirement), a language
    // profile with several languages, and a confirmed language fact.
    const facts = readLanguageFacts({ description: rawText, observedAt: null });
    expect(facts.languageRequirements).toMatchObject({ status: "ASSESSED", summary: "STATED" });
    await database.opportunity.update({ where: { id }, data: { jdLanguage: facts.jdLanguage as object, languageRequirements: facts.languageRequirements as object } });
    await eligibility.save({
      languageProfile: languageProfileSchema.parse({
        schemaVersion: 2,
        acceptedJdLanguages: ["en", "de"],
        languages: [
          { code: "en", native: true, proficiency: null },
          { code: "de", native: false, proficiency: { scale: "CEFR", level: "B2", stated: null } },
          { code: "fr", native: false, proficiency: { scale: "CEFR", level: "A2", stated: null } },
        ],
        rejectUnsupportedJdLanguage: true,
        rejectUnmetMandatory: false,
      }),
    });
    await database.userConfirmedFact.create({
      data: { opportunityId: id, fieldName: "jdLanguages", value: { completeVersions: ["en"] }, confirmedAt: new Date("2026-12-09T12:00:00.000Z") },
    });
    const populated = await evaluateOnce(id, profile.id);

    // coverage: *.*.eligibility:language.EVALUATOR_SUBJECT_UNCHANGED
    expect(populated.subject).toBe(without.subject);
    expect(populated.subject).not.toContain("jdLanguage");
    expect(populated.subject).not.toContain("languageRequirements");
    expect(populated.subject).not.toContain("languageProfile");
    // Every stage operation saw exactly the same input.
    expect(populated.calls.map((call) => call.operation)).toEqual(without.calls.map((call) => call.operation));
    expect(populated.calls.length).toBeGreaterThan(0);
    for (const [index, call] of populated.calls.entries()) expect(call.input, call.operation).toBe(without.calls[index]!.input);
    expect(populated.calls.some((call) => call.input.includes("languageProfile") || call.input.includes("jdLanguage"))).toBe(false);
    // The same stages, results and recorded versions.
    expect(populated.versions).toEqual(without.versions);
    expect(populated.stages).toEqual(without.stages);
    expect(populated.stages.map((stage) => stage.stageId)).toEqual(["hard-filters", "job-evaluation", "company-alignment", "organizational-maturity", "alex-fit", "burnout-risk", "resume-match", "opportunity-priority", "ghost-job-risk"]);
  }, 120_000);
});
