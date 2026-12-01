// LinkedIn evidence correction on the test database (November 28, 2026):
// the read-only audit (pnpm normalization:field-audit), the historical
// correction's dry run, its two separate mutating modes (pnpm
// normalization:reapply --apply / --request-refresh), and the field-aware
// LinkedIn evidence status in selective refresh. LinkedIn records are
// captured from the real Salesforce public page through the production
// capture mapping and ingestion, then made to look as an earlier reader and
// normalizer left them. Other sources' records (Greenhouse, a Welcome to the
// Jungle browser-extension capture, a manual entry) must stay byte for byte.
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { promisify } from "node:util";
import { JSDOM } from "jsdom";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  createManualOpportunityService,
  createRetrievalIngestionService,
  extensionCaptureSchema,
  extensionCaptureSchemaVersion,
  linkedinEvidenceRevision,
  type RawOpportunity,
} from "@ai-career/core";
import { customerSuccessDiscoveryConfiguration } from "@ai-career/customer-success";
import { PrismaEvaluationRepository, PrismaManualOpportunityRepository, PrismaPageCaptureRepository } from "@ai-career/database";
import { createManualOpportunityNormalizer, createRetrievedOpportunityNormalizer, linkedInEvidenceDiagnostics } from "@ai-career/normalization";
import { buildCaptureEnvelope } from "../../apps/extension/src/envelope";
import { capturedListing } from "../../apps/web/src/server/extension-capture";
import { readJobPage } from "../../apps/web/src/server/page-capture-acquisition";
import fixture from "../fixtures/real-captures/linkedin-nov28-salesforce.json";
import { collectFixture } from "../support/adapter-fixture-harness";
import { createCleanup, createProfile, database } from "../support/budget-integration";

const repository = new PrismaManualOpportunityRepository();
const ingestion = createRetrievalIngestionService({ repository, normalizer: createRetrievedOpportunityNormalizer(linkedInEvidenceDiagnostics) });
const manual = createManualOpportunityService({ repository, normalizer: createManualOpportunityNormalizer() });
const pageCapture = new PrismaPageCaptureRepository();
const cleanup = createCleanup();
const execFileAsync = promisify(execFile);
const tsx = path.resolve("node_modules/.bin/tsx");
const databaseName = new URL(process.env.DATABASE_URL!).pathname.slice(1);
const pairingId = "00000000-0000-4000-8000-00000000a11c";
let activeBefore: string | null = null;

const run = (cli: string, args: string[]) =>
  execFileAsync(tsx, [path.resolve(`apps/web/src/server/${cli}`), ...args], { env: { ...process.env }, timeout: 300_000, maxBuffer: 20 * 1024 * 1024 }).then(
    ({ stdout, stderr }) => ({ code: 0, stdout, stderr }),
    (error: { code: number; stdout: string; stderr: string }) => ({ code: error.code, stdout: error.stdout, stderr: error.stderr }),
  );
const reapply = (args: string[]) => run("normalization-reapply-cli.ts", ["--database", databaseName, "--source", "linkedin", ...args]);
const audit = (args: string[] = []) => run("normalization-field-audit-cli.ts", ["--database", databaseName, ...args]);
const count = (stdout: string, label: RegExp) => Number(label.exec(stdout)?.[1] ?? NaN);
const correctableCount = (stdout: string) => count(stdout, /Correctable from stored evidence: (\d+)/);
const unavailableCount = (stdout: string) => count(stdout, /evidence never stored \(refresh\): (\d+)/);

// ---------------------------------------------------------------- records

const salaryPassage = /<p>[^<]*typical base salary range[\s\S]*?<\/p>/i;
function salesforcePage(company: string, options: { withoutSalary?: boolean } = {}) {
  let html = fixture.html.replace(/Salesforce/g, company);
  if (options.withoutSalary) {
    html = html.replace(/\$\d{3},\d{3}\s*-\s*\$\d{3},\d{3}[^<.]*/g, "a range shared by your recruiter");
  }
  return html;
}

async function linkedIn(options: { withoutSalary?: boolean; stale?: boolean; forget?: Array<"salary" | "arrangement" | "employment"> } = {}) {
  const jobId = `44${Math.floor(Math.random() * 1e8).toString().padStart(8, "0")}`;
  const url = `https://www.linkedin.com/jobs/view/${jobId}`;
  const company = `Evidenceco ${randomUUID().slice(0, 8)}`;
  const window = new JSDOM(salesforcePage(company, options), { url, runScripts: "outside-only" }).window;
  let raw: RawOpportunity;
  try {
    const extraction = { ...readJobPage(window.document)!, pageUrl: url };
    const built = buildCaptureEnvelope(extraction, "page", { extensionVersion: "0.3.0", capturedAt: new Date() });
    if (!built.ok) throw new Error(built.problems.join("; "));
    raw = capturedListing(extensionCaptureSchema.parse(built.envelope), { pairingId, domain: customerSuccessDiscoveryConfiguration.domain, receivedAt: new Date(), method: "single" }).raw;
  } finally {
    window.close();
  }
  const result = await ingestion.ingest(raw);
  const opportunityId = result.opportunityId!;
  cleanup.opportunityIds.push(opportunityId);
  if (options.stale) {
    // Read before the LinkedIn evidence revision.
    await database.$executeRaw`UPDATE "SourceRecord" SET "sourceMetadata" = "sourceMetadata" #- '{capture,linkedinEvidence}' WHERE "opportunityId" = ${opportunityId}::uuid`;
  }
  // As the earlier normalizer left it: the forgotten facts Unknown.
  const forget = new Set(options.forget ?? []);
  if (forget.size) {
    await database.opportunity.update({
      where: { id: opportunityId },
      data: {
        ...(forget.has("salary") ? { salaryMin: null, salaryMax: null, currency: null, compensationBasis: null, compensationTiers: [], salaryText: null } : {}),
        ...(forget.has("arrangement") ? { remoteStatus: null, workArrangements: [] } : {}),
        ...(forget.has("employment") ? { employmentType: null } : {}),
      },
    });
  }
  return { opportunityId, externalId: `linkedin:${jobId}`, url, jobId };
}

async function greenhouse() {
  const [listing] = await collectFixture("greenhouse");
  const raw = { ...listing!, externalId: `${listing!.externalId}-${randomUUID().slice(0, 8)}` };
  const result = await createRetrievalIngestionService({ repository, normalizer: createRetrievedOpportunityNormalizer() }).ingest(raw);
  cleanup.opportunityIds.push(result.opportunityId!);
  return result.opportunityId!;
}

async function wttjCapture() {
  const url = `https://www.welcometothejungle.com/en/companies/acme-${randomUUID().slice(0, 6)}/jobs/customer-success-manager_paris`;
  const envelope = extensionCaptureSchema.parse({
    schemaVersion: extensionCaptureSchemaVersion,
    pageUrl: url,
    extractor: "structured-data",
    capturedAt: new Date().toISOString(),
    extensionVersion: "0.3.0",
    fields: {
      title: "Customer Success Manager",
      description: "This role is hybrid, two days a week in our Paris office. Salary €50,000 - €60,000 per year. Full-time.",
      company: `Acme ${randomUUID().slice(0, 6)}`,
      location: "Paris, France",
    },
    readerRevision: 2,
  });
  const { raw } = capturedListing(envelope, { pairingId, domain: customerSuccessDiscoveryConfiguration.domain, receivedAt: new Date(), method: "single" });
  const result = await ingestion.ingest(raw);
  cleanup.opportunityIds.push(result.opportunityId!);
  return { opportunityId: result.opportunityId!, externalId: raw.externalId!, url };
}

async function manualEntry() {
  const detail = await manual.submit({
    title: "Customer Success Manager",
    company: `Manualco ${randomUUID().slice(0, 8)}`,
    location: "Remote - United States",
    compensationText: "$72,000-$88,000",
    domain: "customer-success",
    rawText: "Customer Success Manager. Full-time. Remote. Salary $72,000-$88,000.",
  });
  cleanup.opportunityIds.push(detail.opportunity.id);
  return detail.opportunity.id;
}

// Every stored row of the given opportunities, for byte-for-byte checks.
async function snapshot(ids: readonly string[]) {
  const where = { opportunityId: { in: [...ids] } };
  return JSON.stringify({
    opportunities: await database.opportunity.findMany({ where: { id: { in: [...ids] } }, orderBy: { id: "asc" } }),
    provenance: await database.fieldProvenance.findMany({ where, orderBy: [{ opportunityId: "asc" }, { createdAt: "asc" }, { id: "asc" }] }),
    sources: await database.sourceRecord.findMany({ where, orderBy: { id: "asc" } }),
    triage: await database.preEvaluatorTriage.findMany({ where, orderBy: { id: "asc" } }),
    confirmed: await database.userConfirmedFact.findMany({ where, orderBy: { id: "asc" } }),
    applications: await database.application.findMany({ where, orderBy: { id: "asc" } }),
    duplicates: await database.duplicateReference.findMany({ where: { OR: [{ opportunityId: { in: [...ids] } }, { relatedOpportunityId: { in: [...ids] } }] }, orderBy: { id: "asc" } }),
  });
}
async function tableCounts() {
  return {
    opportunities: await database.opportunity.count(),
    provenance: await database.fieldProvenance.count(),
    sources: await database.sourceRecord.count(),
    items: await database.pageCaptureItem.count(),
    queued: await database.pageCaptureItem.count({ where: { status: "QUEUED" } }),
    triage: await database.preEvaluatorTriage.count(),
    triageHistory: await database.preEvaluatorTriageHistory.count(),
    confirmed: await database.userConfirmedFact.count(),
    applications: await database.application.count(),
    duplicates: await database.duplicateReference.count(),
    evaluations: await database.evaluation.count(),
    attempts: await database.semanticOperationAttempt.count(),
  };
}

beforeAll(async () => {
  activeBefore = (await database.activeUserProfile.findUnique({ where: { domain: "customer-success" } }))?.userProfileId ?? null;
});
beforeEach(async () => {
  await cleanup.before();
  const profile = await createProfile(cleanup, `Evidence ${randomUUID().slice(0, 8)}`);
  await database.activeUserProfile.upsert({ where: { domain: "customer-success" }, create: { domain: "customer-success", userProfileId: profile.id }, update: { userProfileId: profile.id } });
});
afterEach(async () => {
  if (activeBefore) await database.activeUserProfile.update({ where: { domain: "customer-success" }, data: { userProfileId: activeBefore } });
  else await database.activeUserProfile.deleteMany({ where: { domain: "customer-success" } });
  const externalIds = (await database.sourceRecord.findMany({ where: { opportunityId: { in: cleanup.opportunityIds } }, select: { externalId: true } })).map((row) => row.externalId).filter((id): id is string => Boolean(id));
  await database.pageCaptureItem.deleteMany({ where: { externalId: { in: externalIds } } });
  await cleanup.after();
});
afterAll(() => database.$disconnect());

// ---------------------------------------------------------------- tests

describe("a fresh capture through production ingestion", () => {
  it("stores the Salesforce facts, the evidence revision and the evidence rows, and the evaluator never receives the evidence rows", async () => {
    const record = await linkedIn();
    const stored = await database.opportunity.findUniqueOrThrow({ where: { id: record.opportunityId } });
    expect(stored).toMatchObject({ remoteStatus: "HYBRID", employmentType: "FULL_TIME", currency: "USD", compensationBasis: "BASE" });
    expect([Number(stored.salaryMin), Number(stored.salaryMax)]).toEqual([123_100, 227_000]);
    expect((stored.compensationTiers as unknown[]).length).toBe(2);
    const version = await database.sourceRecord.findFirstOrThrow({ where: { opportunityId: record.opportunityId } });
    expect(version.rawEmploymentType).toBe("Full-time");
    expect((version.sourceMetadata as { capture: { linkedinEvidence?: number } }).capture.linkedinEvidence).toBe(linkedinEvidenceRevision);
    const evidence = await database.fieldProvenance.findMany({ where: { opportunityId: record.opportunityId, fieldName: { startsWith: "evidence." } } });
    expect(evidence.map((row) => row.normalizedValue)).toContain("NOT_REMOTE");
    const subject = await new PrismaEvaluationRepository().loadSubject({ opportunityId: record.opportunityId, userProfileId: null });
    const provenance = (subject as { provenance?: Array<{ fieldName: string }> } | null)?.provenance ?? [];
    expect(provenance.length).toBeGreaterThan(0);
    expect(provenance.some((row) => row.fieldName.startsWith("evidence."))).toBe(false);
  }, 120_000);
});

describe("the commands' guards", () => {
  it("normalization:reapply requires --source linkedin and the database DATABASE_URL names", async () => {
    const missing = await run("normalization-reapply-cli.ts", ["--database", databaseName]);
    expect(missing.code).toBe(1);
    expect(missing.stderr).toContain("--source linkedin is required");
    const other = await run("normalization-reapply-cli.ts", ["--database", databaseName, "--source", "greenhouse"]);
    expect(other.code).toBe(1);
    expect(other.stderr).toContain("covers LinkedIn only");
    const wrong = await run("normalization-reapply-cli.ts", ["--database", "ai_career_assistant_acceptance", "--source", "linkedin"]);
    expect(wrong.code).toBe(1);
    expect(`${wrong.stdout}${wrong.stderr}`).not.toContain("postgresql://");
  }, 120_000);
});

describe("audit and dry run: read-only, field-aware, LinkedIn only", () => {
  it("report each LinkedIn record's status and reasons and write nothing, not even a refresh request", async () => {
    const stored = await linkedIn({ stale: true, forget: ["salary", "arrangement"] });
    const noSalary = await linkedIn({ stale: true, withoutSalary: true });
    const current = await linkedIn({ withoutSalary: true });
    const noEmployment = await linkedIn({ stale: true, forget: ["employment"] });
    await database.sourceRecord.updateMany({ where: { opportunityId: noEmployment.opportunityId }, data: { rawEmploymentType: null } });
    const others = [await greenhouse(), (await wttjCapture()).opportunityId, await manualEntry()];
    const ids = [stored.opportunityId, noSalary.opportunityId, current.opportunityId, noEmployment.opportunityId, ...others];
    const before = { counts: await tableCounts(), rows: await snapshot(ids) };

    const report = await audit();
    expect(report.code).toBe(0);
    const line = (id: string) => report.stdout.split("\n").find((entry) => entry.startsWith(id)) ?? "";
    expect(line(stored.opportunityId)).toContain("STALE_STORED");
    expect(line(stored.opportunityId)).toContain("RECOVERABLE:salary");
    expect(line(stored.opportunityId)).toContain("RECOVERABLE:workArrangement");
    expect(line(noSalary.opportunityId)).toContain("STALE_UNAVAILABLE");
    expect(line(noSalary.opportunityId)).toContain("EVIDENCE_NOT_STORED:salary");
    expect(line(current.opportunityId)).toContain("CURRENT");
    expect(line(current.opportunityId)).toContain("GENUINELY_ABSENT:salary");
    expect(line(noEmployment.opportunityId)).toContain("EVIDENCE_NOT_STORED:employmentType");
    for (const id of others) expect(report.stdout).not.toContain(id);
    // Other sources are only counted, with nothing correctable.
    for (const entry of report.stdout.split("\n").filter((text) => /^\s{2}(?!linkedin)\S+: /.test(text))) {
      expect(entry).toMatch(/: \d+ \/ 0 \/ 0 \/ 0 \/ 0 \/ \d+$/);
    }
    expect(report.stdout).not.toContain("postgresql://");
    expect(report.stdout).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);

    const dry = await reapply(["--list"]);
    expect(dry.code).toBe(0);
    expect(dry.stdout).toContain("Nothing was changed.");
    expect(dry.stdout).toMatch(/To correct from stored evidence: add --apply --expect \d+/);
    expect(dry.stdout).toMatch(/--request-refresh --expect \d+/);
    expect(await tableCounts()).toEqual(before.counts);
    expect(await snapshot(ids)).toBe(before.rows);
  }, 300_000);
});

describe("--apply: stored-evidence corrections", () => {
  it("corrects exactly the dry run's records (guarded, resumable, idempotent), reassesses triage, and touches nothing else", async () => {
    const first = await linkedIn({ stale: true, forget: ["salary", "arrangement"] });
    const second = await linkedIn({ stale: true, forget: ["arrangement", "employment"] });
    const mixed = await linkedIn({ stale: true, forget: ["arrangement"] });
    // Mixed source: another listing's evidence owns the saved salary.
    const other = await database.sourceRecord.create({
      data: {
        opportunityId: mixed.opportunityId, source: "greenhouse", sourceType: "ATS", externalId: `gh-${randomUUID().slice(0, 8)}`,
        sourceUrl: "https://boards.greenhouse.io/x/jobs/1", rawTitle: "Customer Success Manager", rawDescription: "Salary $100,000 - $120,000.",
        discoveredAt: new Date(), lastObservedAt: new Date(),
      },
    });
    await database.opportunity.update({ where: { id: mixed.opportunityId }, data: { salaryMin: 100_000, salaryMax: 120_000 } });
    await database.fieldProvenance.updateMany({ where: { opportunityId: mixed.opportunityId, fieldName: { in: ["salaryMin", "salaryMax", "currency", "compensationBasis", "compensationTiers", "salaryText"] }, supersededAt: null }, data: { sourceRecordId: other.id } });
    // User-confirmed fact, application history and a duplicate decision.
    await database.userConfirmedFact.create({ data: { opportunityId: first.opportunityId, fieldName: "workArrangements", value: ["HYBRID"], confirmedAt: new Date() } });
    await database.application.create({ data: { opportunityId: first.opportunityId, stage: "PLANNED" } });
    await database.duplicateReference.create({ data: { opportunityId: second.opportunityId, relatedOpportunityId: first.opportunityId, decision: "PROBABLE_MATCH" } });
    const others = [await greenhouse(), (await wttjCapture()).opportunityId, await manualEntry()];
    const otherRows = await snapshot(others);
    const keep = async () => ({
      confirmed: await database.userConfirmedFact.findMany({ where: { opportunityId: first.opportunityId } }),
      application: await database.application.findMany({ where: { opportunityId: first.opportunityId } }),
      duplicates: await database.duplicateReference.findMany({ where: { opportunityId: second.opportunityId } }),
      statuses: await database.opportunity.findMany({ where: { id: { in: [first.opportunityId, second.opportunityId, mixed.opportunityId] } }, select: { id: true, status: true }, orderBy: { id: "asc" } }),
    });
    const kept = await keep();
    const triageBefore = await database.preEvaluatorTriageHistory.count({ where: { opportunityId: first.opportunityId } });
    const evaluationsBefore = { evaluations: await database.evaluation.count(), attempts: await database.semanticOperationAttempt.count(), opportunities: await database.opportunity.count() };

    const dry = await reapply([]);
    const correctable = correctableCount(dry.stdout);
    expect(correctable).toBeGreaterThanOrEqual(3);
    // A wrong count is refused, and nothing changes.
    const wrong = await reapply(["--apply", "--expect", String(correctable + 1)]);
    expect(wrong.code).toBe(1);
    expect(wrong.stderr).toContain("Refused");
    expect(await database.opportunity.findUnique({ where: { id: first.opportunityId }, select: { remoteStatus: true } })).toEqual({ remoteStatus: null });

    // Interrupted after one record, then resumed.
    const partial = await reapply(["--apply", "--expect", String(correctable), "--limit", "1"]);
    expect(partial.code).toBe(0);
    expect(partial.stdout).toContain("Corrected 1;");
    const rest = await reapply([]);
    expect(correctableCount(rest.stdout)).toBe(correctable - 1);
    const applied = await reapply(["--apply", "--expect", String(correctable - 1)]);
    expect(applied.code).toBe(0);
    expect(applied.stdout).toMatch(/failed 0\./);

    const facts = (id: string) => database.opportunity.findUniqueOrThrow({ where: { id }, select: { remoteStatus: true, salaryMin: true, salaryMax: true, currency: true, employmentType: true, compensationTiers: true } });
    expect(await facts(first.opportunityId)).toMatchObject({ remoteStatus: "HYBRID", currency: "USD", employmentType: "FULL_TIME" });
    expect(Number((await facts(first.opportunityId)).salaryMin)).toBe(123_100);
    expect(Number((await facts(first.opportunityId)).salaryMax)).toBe(227_000);
    expect(await facts(second.opportunityId)).toMatchObject({ remoteStatus: "HYBRID", employmentType: "FULL_TIME" });
    // The mixed record: the arrangement corrected, the other listing's salary kept.
    const mixedFacts = await facts(mixed.opportunityId);
    expect(mixedFacts.remoteStatus).toBe("HYBRID");
    expect([Number(mixedFacts.salaryMin), Number(mixedFacts.salaryMax)]).toEqual([100_000, 120_000]);
    // Recorded on the version, with old provenance superseded.
    const version = await database.sourceRecord.findFirstOrThrow({ where: { opportunityId: first.opportunityId, source: "browser-extension" } });
    expect((version.sourceMetadata as { normalizationCorrections?: Array<{ by?: string }> }).normalizationCorrections?.at(-1)?.by).toBe("normalization:reapply");
    // Triage reassessed through the established path.
    expect(await database.preEvaluatorTriageHistory.count({ where: { opportunityId: first.opportunityId } })).toBeGreaterThan(triageBefore);
    // Untouched: confirmed facts, application, duplicate decision, lifecycle,
    // other sources; no evaluation, provider attempt, deletion.
    expect(await keep()).toEqual(kept);
    expect(await snapshot(others)).toBe(otherRows);
    expect({ evaluations: await database.evaluation.count(), attempts: await database.semanticOperationAttempt.count(), opportunities: await database.opportunity.count() }).toEqual(evaluationsBefore);

    // Idempotent: nothing left to correct, and a rerun changes nothing.
    const ids = [first.opportunityId, second.opportunityId, mixed.opportunityId, ...others];
    const after = await snapshot(ids);
    const again = await reapply([]);
    expect(correctableCount(again.stdout)).toBe(0);
    const rerun = await reapply(["--apply", "--expect", "0"]);
    expect(rerun.code).toBe(0);
    expect(await snapshot(ids)).toBe(after);
  }, 600_000);
});

describe("--request-refresh and the field-aware selective refresh", () => {
  it("queues only LinkedIn records whose evidence was never stored, once; separate from --apply", async () => {
    const recoverable = await linkedIn({ stale: true, forget: ["arrangement"] });
    const noSalary = await linkedIn({ stale: true, withoutSalary: true });
    const current = await linkedIn({ withoutSalary: true });
    const wttj = await wttjCapture();
    const before = await tableCounts();

    const dry = await reapply([]);
    const unavailable = unavailableCount(dry.stdout);
    expect(unavailable).toBeGreaterThanOrEqual(1);
    expect((await reapply(["--request-refresh", "--expect", String(unavailable + 1)])).code).toBe(1);
    expect((await reapply(["--request-refresh", "--apply", "--expect", String(unavailable)])).code).toBe(1);
    expect(await tableCounts()).toEqual(before);

    const queued = await reapply(["--request-refresh", "--expect", String(unavailable)]);
    expect(queued.code).toBe(0);
    const item = (externalId: string) => database.pageCaptureItem.findUnique({ where: { externalId } });
    expect(await item(noSalary.externalId)).toMatchObject({ status: "QUEUED", lastReason: "REFRESH:0", opportunityId: noSalary.opportunityId, site: "linkedin" });
    expect(await item(recoverable.externalId)).toBeNull();
    expect(await item(current.externalId)).toBeNull();
    expect(await item(wttj.externalId)).toBeNull();
    // No correction was made by the refresh request.
    expect(await database.opportunity.findUnique({ where: { id: recoverable.opportunityId }, select: { remoteStatus: true } })).toEqual({ remoteStatus: null });
    // A repeat queues nothing new.
    const repeat = await reapply(["--request-refresh", "--expect", String(unavailable)]);
    expect(repeat.stdout).toMatch(/Queued 0; already queued \d+/);
  }, 300_000);

  it("a save that sees the jobs again refreshes only a stale LinkedIn read with an unresolved field, never after the current revision, never another site", async () => {
    const stale = await linkedIn({ stale: true, withoutSalary: true });
    const resolvable = await linkedIn({ stale: true });
    const current = await linkedIn({ withoutSalary: true });
    const wttj = await wttjCapture();
    const policy = { minReaderRevision: 1, incompleteRefreshAfterHours: 24, maxIncompleteRefreshes: 3, staleAfterDays: 14 };
    const stage = async (site: string, cards: Array<{ externalId: string; url: string }>) =>
      pageCapture.stageBatch({
        site,
        host: site === "linkedin" ? "www.linkedin.com" : "www.welcometothejungle.com",
        batchId: randomUUID(),
        pairingId,
        resultsPageUrl: site === "linkedin" ? "https://www.linkedin.com/jobs/search/?keywords=csm" : "https://www.welcometothejungle.com/en/jobs",
        receivedAt: new Date(),
        detailsAvailable: true,
        cards: cards.map((card) => ({ externalId: card.externalId, sourceUrl: card.url, siteJobId: null, title: "Customer Success Manager", company: null, location: null, postedText: null })),
        refresh: { policy, siteStopped: false },
      });
    const outcomes = await stage("linkedin", [stale, resolvable, current].map((record) => ({ externalId: record.externalId, url: record.url })));
    const outcome = (externalId: string) => outcomes.find((result) => result.externalId === externalId)?.outcome;
    expect(outcome(stale.externalId)).toBe("REFRESHING");
    expect(outcome(resolvable.externalId)).toBe("ALREADY_SAVED");
    expect(outcome(current.externalId)).toBe("ALREADY_SAVED");
    const otherSite = await stage("welcome-to-the-jungle", [{ externalId: wttj.externalId, url: wttj.url }]);
    expect(otherSite[0]?.outcome).toBe("ALREADY_SAVED");

    // The refresh read writes the current revision: the field still absent
    // never refreshes it again.
    await database.pageCaptureItem.updateMany({ where: { externalId: stale.externalId }, data: { status: "INGESTED", lastReason: "REFRESHED:UNCHANGED:0" } });
    await database.$executeRaw`UPDATE "SourceRecord" SET "sourceMetadata" = jsonb_set("sourceMetadata", '{lastRead}', ${JSON.stringify({ at: new Date().toISOString(), readerRevision: 2, readQuality: "COMPLETE", linkedinEvidence: linkedinEvidenceRevision })}::jsonb) WHERE "opportunityId" = ${stale.opportunityId}::uuid`;
    const later = await stage("linkedin", [{ externalId: stale.externalId, url: stale.url }]);
    expect(later[0]?.outcome).toBe("ALREADY_SAVED");
  }, 300_000);
});
