// The 25-item mixed-language Mode B batch (Amendment L7; Language
// Eligibility Plan §8.1; WP-L4), on the isolated test database: one
// results-page capture of 25 jobs (real French and Russian postings, an
// unsupported script, an unrecognized language, a bilingual posting, foreign
// boilerplate, requirement cases, plain English) read by the production
// acquisition through a fixture browser, handed to the real evaluation
// request and triage routing. Every job is processed in one pass with one page
// read each; incompatible jobs are rejected and dismissed automatically with
// no click; nothing reaches a site or a provider.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createRetrievalIngestionService, createTitlePolicy, languageProfileSchema } from "@ai-career/core";
import { customerSuccessDefaultTitlePolicy, customerSuccessDiscoveryConfiguration } from "@ai-career/customer-success";
import {
  PrismaEvaluationQueryRepository,
  PrismaEvaluationRepository,
  PrismaEvaluationTaskRepository,
  PrismaManualOpportunityRepository,
  PrismaPageCaptureRepository,
  PrismaPreEvaluatorTriageRepository,
  PrismaTriageRoutingRepository,
  PrismaUserEligibilityRepository,
} from "@ai-career/database";
import type { BrowserDriver } from "@ai-career/discovery";
import { createRetrievedOpportunityNormalizer } from "@ai-career/normalization";
import { createBudgetService } from "../../apps/web/src/server/budget-service";
import { createEvaluationService } from "../../apps/web/src/server/evaluation-service";
import { createPageCaptureService } from "../../apps/web/src/server/page-capture";
import { createPageCaptureAcquisition, evaluationHandoff } from "../../apps/web/src/server/page-capture-acquisition";
import { createPreEvaluatorTriageService } from "../../apps/web/src/server/pre-evaluator-triage-service";
import { createTriageRouting } from "../../apps/web/src/server/triage-routing";
import { createCleanup, createProfile, database, semanticConfig } from "../support/budget-integration";
import { collectFixture } from "../support/adapter-fixture-harness";
import { testSiteJobPage } from "../support/page-capture-pages";

const clock = { now: new Date("2026-12-08T09:00:00.000Z") };
const cleanup = createCleanup();
const run = randomUUID().slice(0, 8);
const triageService = createPreEvaluatorTriageService({ repository: new PrismaPreEvaluatorTriageRepository(), now: () => clock.now });
const evaluation = createEvaluationService({
  queries: new PrismaEvaluationQueryRepository(),
  evaluations: new PrismaEvaluationRepository(),
  tasks: new PrismaEvaluationTaskRepository(),
  semanticConfig,
  jobMaxAttempts: 1,
  admissionGate: createBudgetService({ now: () => clock.now, pricingCurrencies: () => ["USD"] }).gate,
  triageGate: triageService.gate,
});
const ingestion = createRetrievalIngestionService({ repository: new PrismaManualOpportunityRepository(), normalizer: createRetrievedOpportunityNormalizer() });
const eligibility = new PrismaUserEligibilityRepository();

// ---------------------------------------------------------------- postings
const english = (extra = "") =>
  `<p>About the role</p><p>You will own onboarding, adoption and renewals for a portfolio of mid-market SaaS customers and run quarterly business reviews. This is a fully remote role. Applicants must reside in the United States.</p><p>Requirements</p><p>At least three years of experience in B2B SaaS customer success.${extra ? ` ${extra}` : ""}</p>`;
const paragraphs = (text: string) => text.split(/\n\s*\n/).map((part) => `<p>${part.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`).join("");
const real = (name: string) => paragraphs(readFileSync(`tests/fixtures/real-evidence/language/${name}`, "utf8"));
const constructed = JSON.parse(readFileSync("tests/fixtures/synthetic/language/constructed.json", "utf8")) as Record<string, string>;
const unsupported = JSON.parse(readFileSync("tests/fixtures/synthetic/language/unsupported.json", "utf8")) as Record<string, string>;
type Expected = { outcome: "EVALUATE" | "NEEDS_REVIEW" | "REJECT"; language: string[] };
const batch: Array<{ name: string; html: () => Promise<string> | string; expected: Expected }> = [
  ...["wttj-fr-1c491864.txt", "wttj-fr-84d432df.txt", "wttj-fr-8793a9f3.txt", "wttj-fr-93cde265.txt", "wttj-fr-a84a569f.txt"].map((file, index) => ({
    name: `french-${index + 1}`, html: () => real(file), expected: { outcome: "REJECT" as const, language: ["language-jd-unsupported"] },
  })),
  {
    name: "russian",
    html: async () => (await collectFixture("workable")).find((listing) => /[а-я]{5}/i.test(listing.description ?? ""))!.description!,
    expected: { outcome: "REJECT", language: ["language-jd-unsupported"] },
  },
  { name: "marathi", html: () => paragraphs(unsupported.mar!), expected: { outcome: "REJECT", language: ["language-jd-unsupported"] } },
  { name: "basque", html: () => paragraphs(unsupported.eus!), expected: { outcome: "NEEDS_REVIEW", language: ["language-jd-unrecognized"] } },
  { name: "bilingual", html: () => paragraphs(`${constructed.en_short_real}\n\n${constructed.fr_short_translation}`), expected: { outcome: "EVALUATE", language: [] } },
  { name: "boilerplate", html: () => `${english()}${paragraphs(constructed.de_eeo!)}`, expected: { outcome: "EVALUATE", language: [] } },
  { name: "german-required", html: () => english("Fluent German required."), expected: { outcome: "REJECT", language: ["language-requirement-unmet"] } },
  { name: "english-and-german", html: () => english("English and German are required."), expected: { outcome: "REJECT", language: ["language-requirement-unmet"] } },
  { name: "dach-duty", html: () => english("Must speak German to support assigned DACH customers."), expected: { outcome: "REJECT", language: ["language-requirement-unmet"] } },
  { name: "german-preferred", html: () => english("German is preferred."), expected: { outcome: "EVALUATE", language: [] } },
  { name: "dutch-plus", html: () => english("Dutch is a plus."), expected: { outcome: "EVALUATE", language: [] } },
  { name: "english-or-german", html: () => english("English or German is required."), expected: { outcome: "EVALUATE", language: [] } },
  // Policy of December 15, 2026: a conditional mandatory requirement is
  // evaluated as stated (formerly Needs Review, condition unresolved).
  { name: "dach-conditional", html: () => english("If assigned to the DACH region, fluent German is required."), expected: { outcome: "REJECT", language: ["language-requirement-unmet"] } },
  { name: "hedged", html: () => english("Knowledge of German may be required."), expected: { outcome: "NEEDS_REVIEW", language: ["language-requirement-ambiguous"] } },
  ...Array.from({ length: 7 }, (_, index) => ({ name: `english-${index + 1}`, html: () => english(`Reference ${index + 1}.`), expected: { outcome: "EVALUATE" as const, language: [] } })),
];

// ---------------------------------------------------------------- wiring
const jobUrl = (name: string) => `https://jobs.e2e.invalid/jobs/${name}-${run}`;
const company = (name: string) => `Batch ${name} ${run}`;
const pages = new Map<string, string>();
const navigations: string[] = [];
const driver: BrowserDriver = {
  async navigate(url) {
    navigations.push(url);
    const name = url.slice("https://jobs.e2e.invalid/jobs/".length, -(run.length + 1));
    return {
      status: 200, finalUrl: url, cookieNames: [],
      html: testSiteJobPage({ id: `${name}-${run}`, title: "Customer Success Manager", company: company(name), description: pages.get(name)!, salary: { min: 85_000, max: 100_000, currency: "USD" } }),
    };
  },
  close: async () => undefined,
};
const repository = new PrismaPageCaptureRepository();
const routing = new PrismaTriageRoutingRepository();
const policy = createTitlePolicy(customerSuccessDefaultTitlePolicy);
const intake = createPageCaptureService({ repository, enabledSites: () => ({ cards: ["e2e-results"], details: ["e2e-results"] }), now: () => clock.now });
const acquisition = createPageCaptureAcquisition({
  repository,
  ingestion,
  handoff: evaluationHandoff(evaluation),
  discovery: customerSuccessDiscoveryConfiguration,
  detailSites: () => ["e2e-results"],
  browser: { launch: async () => driver },
  route: createTriageRouting({
    triageOutcome: async (id) => (await evaluation.getTriage(id))?.outcome ?? null,
    title: async (id) => (await database.opportunity.findUnique({ where: { id } }))?.title ?? null,
    titlePolicy: async () => policy,
    dismiss: (input) => routing.dismissAutomatically(input),
  }),
  now: () => clock.now,
  sleep: async () => undefined,
});

let pairing: { id: string; label: string; tokenHint: string; createdAt: Date; lastUsedAt: Date | null; revokedAt: Date | null };
let activeBefore: { userProfileId: string } | null = null;
let eligibilityBefore: Awaited<ReturnType<typeof eligibility.get>> = null;
let sessionId: string | null = null;

beforeAll(async () => {
  await cleanup.before();
  for (const item of batch) pages.set(item.name, await item.html());
  activeBefore = await database.activeUserProfile.findUnique({ where: { domain: "customer-success" }, select: { userProfileId: true } });
  eligibilityBefore = await eligibility.get();
  const profile = await createProfile(cleanup);
  await database.activeUserProfile.upsert({ where: { domain: "customer-success" }, create: { domain: "customer-success", userProfileId: profile.id }, update: { userProfileId: profile.id } });
  await eligibility.save({
    authorizedRegions: ["US"],
    citizenshipRegions: ["US"],
    languageProfile: languageProfileSchema.parse({
      schemaVersion: 2, acceptedJdLanguages: ["en"], languages: [{ code: "en", native: true, proficiency: null }],
      rejectUnsupportedJdLanguage: true, rejectUnmetMandatory: true,
    }),
  });
  pairing = await database.extensionPairing.create({ data: { label: `Language batch ${run}`, tokenHash: randomUUID(), tokenHint: "test" } });
});

afterEach(() => undefined);

afterAll(async () => {
  const urls = batch.map((item) => jobUrl(item.name));
  const opportunityIds = (await database.opportunity.findMany({ where: { company: { name: { contains: run } } }, select: { id: true } })).map((row) => row.id);
  await database.pageCaptureItem.deleteMany({ where: { sourceUrl: { in: urls } } });
  if (sessionId) await database.pageCaptureSession.deleteMany({ where: { id: sessionId } });
  for (;;) {
    const leaves = await database.sourceRecord.findMany({ where: { opportunityId: { in: opportunityIds }, laterObservations: { none: {} } }, select: { id: true } });
    if (!leaves.length) break;
    await database.sourceRecord.deleteMany({ where: { id: { in: leaves.map((leaf) => leaf.id) } } });
  }
  cleanup.opportunityIds.push(...opportunityIds);
  if (activeBefore) await database.activeUserProfile.update({ where: { domain: "customer-success" }, data: { userProfileId: activeBefore.userProfileId } });
  await cleanup.after();
  if (!activeBefore) await database.activeUserProfile.deleteMany({ where: { domain: "customer-success" } });
  if (eligibilityBefore) {
    await eligibility.save({ authorizedRegions: eligibilityBefore.authorizedRegions, citizenshipRegions: eligibilityBefore.citizenshipRegions, languageProfile: eligibilityBefore.languageProfile });
  } else await database.userEligibility.deleteMany({ where: { id: "user" } });
  await database.extensionPairing.deleteMany({ where: { id: pairing.id } });
  await database.$disconnect();
});

describe("a 25-item mixed-language Mode B batch", () => {
  it("processes every job in one pass, rejects and dismisses the incompatible ones automatically, and calls no provider", { timeout: 120_000 }, async () => {
    expect(batch).toHaveLength(25);
    const staged = await intake.capture({
      schemaVersion: 1, kind: "page-capture", batchId: randomUUID(), site: "e2e-results", pageUrl: "https://jobs.e2e.invalid/search", pageTitle: "Results",
      capturedAt: clock.now.toISOString(), extensionVersion: "0.4.0", counts: { loaded: 25, skippedUnloaded: 0, overCap: 0 },
      cards: batch.map((item) => ({ url: jobUrl(item.name), title: "Customer Success Manager", siteJobId: `${item.name}-${run}`, company: company(item.name), location: "Remote" })),
    }, pairing);
    sessionId = staged.sessionId ?? null;
    expect(staged.counts).toMatchObject({ queued: 25 });

    await acquisition.runOnce();
    const items = await database.pageCaptureItem.findMany({ where: { sourceUrl: { in: batch.map((item) => jobUrl(item.name)) } } });
    // coverage: *.*.eligibility:language.MODE_B_BATCH
    expect(items).toHaveLength(25);
    expect(items.filter((item) => item.status !== "INGESTED" || !item.opportunityId).map((item) => `${item.sourceUrl} ${item.status} ${item.lastReason}`)).toEqual([]);
    // One page read per job: the language work adds no request.
    expect(navigations).toHaveLength(25);
    expect(new Set(navigations).size).toBe(25);

    const counts = { EVALUATE: 0, NEEDS_REVIEW: 0, REJECT: 0 };
    for (const entry of batch) {
      const item = items.find((row) => row.sourceUrl === jobUrl(entry.name))!;
      const opportunityId = item.opportunityId!;
      const triage = await database.preEvaluatorTriage.findUniqueOrThrow({ where: { opportunityId } });
      const codes = (triage.reasons as Array<{ code: string }>).map((reason) => reason.code);
      expect(triage.outcome, entry.name).toBe(entry.expected.outcome);
      expect(codes.filter((code) => code.startsWith("language-")), entry.name).toEqual(entry.expected.language);
      counts[entry.expected.outcome] += 1;
      const opportunity = await database.opportunity.findUniqueOrThrow({ where: { id: opportunityId }, select: { status: true } });
      const admissions = await database.evaluationAdmission.count({ where: { opportunityId } });
      if (entry.expected.outcome === "REJECT") {
        // Rejected with no click: never admitted, moved to Dismissed, kept.
        expect(item.handoffOutcome, entry.name).toBe("REJECT");
        // coverage: *.*.eligibility:language.REJECT_NOT_ADMITTED
        expect(admissions, entry.name).toBe(0);
        // coverage: *.*.eligibility:language.REJECT_RETAINED
        expect(opportunity.status, entry.name).toBe("REJECTED_BY_USER");
        expect(await routing.automaticDismissal(opportunityId), entry.name).toMatchObject({ reason: "TRIAGE_REJECT" });
      } else if (entry.expected.outcome === "NEEDS_REVIEW") {
        expect(admissions, entry.name).toBe(0);
        expect(opportunity.status, entry.name).not.toBe("REJECTED_BY_USER");
      } else {
        expect(item.handoffOutcome, entry.name).toBe("QUEUED");
        expect(admissions, entry.name).toBe(1);
      }
    }
    // 12 / 2 / 11 since the policy of December 15, 2026 (the conditional item
    // rejects); 12 / 3 / 10 before.
    expect(counts).toEqual({ EVALUATE: 12, NEEDS_REVIEW: 2, REJECT: 11 });
    // No provider: no semantic operation was attempted for any job.
    const ids = items.map((item) => item.opportunityId!);
    expect(await database.semanticOperationAttempt.count({ where: { evaluation: { opportunityId: { in: ids } } } })).toBe(0);
  });
});
