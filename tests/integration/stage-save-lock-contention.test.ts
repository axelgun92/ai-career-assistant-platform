import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  automaticDismissalSkip,
  PrismaEvaluationRepository,
  PrismaOpportunityLifecycleRepository,
} from "@ai-career/database";
import { createEvaluationWorker } from "@ai-career/evaluation";
import { createCustomerSuccessEvaluationProcessor } from "../../apps/web/src/server/customer-success-evaluation-processor";
import { withOpportunityLifecycleSync } from "../../apps/web/src/server/opportunity-lifecycle-sync";
import { createCustomerSuccessFixtureTransport } from "../fixtures/customer-success";
import {
  captureOpportunity,
  createCleanup,
  createHarness,
  createProfile,
  database,
  semanticConfig,
  tasks,
} from "../support/budget-integration";

// Defect B (December 1, 2026): a stage save inserts its evidence rows, each
// taking a key-share lock on the opportunity (the foreign key). A concurrent
// FOR UPDATE on that opportunity blocked the save for as long as it was held,
// and the wait counted against the save's 5-second transaction limit. The
// writer locks (capture attach, stored-evidence correction, lifecycle and
// application actions, triage routing) now take FOR NO KEY UPDATE: they still
// exclude each other, and never block a running evaluation's save.

const cleanup = createCleanup();
beforeEach(() => cleanup.before());
afterEach(() => cleanup.after());
afterAll(() => database.$disconnect());

async function runningStage() {
  const profile = await createProfile(cleanup);
  const opportunityId = await captureOpportunity(cleanup);
  const { service } = createHarness({ now: new Date() });
  const accepted = await service.requestEvaluation(opportunityId, { userProfileId: profile.id });
  const task = (await tasks.claimNext({ leaseSeconds: 300 }))!;
  const repository = new PrismaEvaluationRepository().withFence({ taskId: task.id, claimAttempt: task.attempt, leaseSeconds: 300 });
  const stage = await repository.beginStage({ evaluationId: accepted.evaluationId, stageId: "hard-filters", maxAttempts: 2 });
  const source = await database.sourceRecord.findFirstOrThrow({ where: { opportunityId } });
  const provenance = await database.fieldProvenance.findFirstOrThrow({ where: { opportunityId } });
  const save = () =>
    repository.completeStage({
      evaluationId: accepted.evaluationId,
      opportunityId,
      stageResultId: stage.id,
      stageId: "hard-filters",
      output: {
        classification: null,
        data: {},
        findings: [],
        strengths: [],
        concerns: [],
        unknowns: [],
        confidence: "CONFIRMED",
        completeness: "COMPLETE",
        evidence: Array.from({ length: 40 }, (_, index) => ({
          referenceId: `ev-${index}`,
          criterionId: "c",
          claim: `Claim ${index}`,
          sourceType: "MANUAL",
          sourceRecordId: index % 2 ? source.id : null,
          provenanceId: index % 3 === 0 ? provenance.id : null,
          sourceField: "jobDescription",
          sourceReference: "x",
          sourceText: "text",
          evidenceType: "requirement",
          origin: "EXPLICIT",
          evidenceLevel: "CONFIRMED",
          collectedAt: null,
        })),
        contradictions: [],
      } as never,
    });
  return { opportunityId, save };
}

// Runs `lock` in a transaction held open for holdMs while the stage is saved;
// returns how long the save took.
async function saveWhileHeld(lock: (transaction: Parameters<Parameters<typeof database.$transaction>[0]>[0], opportunityId: string) => Promise<unknown>, holdMs = 3_000) {
  const { opportunityId, save } = await runningStage();
  let locked!: () => void;
  const lockTaken = new Promise<void>((resolve) => {
    locked = resolve;
  });
  const holder = database.$transaction(async (transaction) => {
    await lock(transaction, opportunityId);
    locked();
    await new Promise((resolve) => setTimeout(resolve, holdMs));
  }, { timeout: holdMs + 5_000 });
  await lockTaken;
  const started = performance.now();
  await save();
  const elapsed = performance.now() - started;
  await holder;
  return elapsed;
}

describe("a stage save is not blocked by opportunity writers", () => {
  it("while triage routing holds its opportunity lock", async () => {
    expect(await saveWhileHeld((transaction, id) => automaticDismissalSkip(transaction as never, id))).toBeLessThan(1_500);
  });

  it("while a writer holds FOR NO KEY UPDATE (capture attach, stored-evidence correction, lifecycle and application actions)", async () => {
    expect(
      await saveWhileHeld((transaction, id) => transaction.$queryRaw`SELECT 1 FROM "Opportunity" WHERE "id" = ${id}::uuid FOR NO KEY UPDATE`),
    ).toBeLessThan(1_500);
  });

  it("is still blocked by FOR UPDATE (kept only for permanent deletion, which refuses while evaluation work is open)", async () => {
    expect(
      await saveWhileHeld((transaction, id) => transaction.$queryRaw`SELECT 1 FROM "Opportunity" WHERE "id" = ${id}::uuid FOR UPDATE`, 2_000),
    ).toBeGreaterThan(1_500);
  });

  it("keeps opportunity writers mutually exclusive", async () => {
    const opportunityId = await captureOpportunity(cleanup);
    let released!: () => void;
    const holding = new Promise<void>((resolve) => {
      released = resolve;
    });
    const first = database.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT 1 FROM "Opportunity" WHERE "id" = ${opportunityId}::uuid FOR NO KEY UPDATE`;
      released();
      await new Promise((resolve) => setTimeout(resolve, 1_500));
    }, { timeout: 8_000 });
    await holding;
    const started = performance.now();
    await database.$transaction((transaction) => automaticDismissalSkip(transaction as never, opportunityId), { timeout: 8_000 });
    expect(performance.now() - started).toBeGreaterThan(1_000);
    await first;
  });
});

describe("representative bulk processing under concurrent writer activity", () => {
  it("completes two evaluations while both opportunities are repeatedly write-locked", async () => {
    const profile = await createProfile(cleanup);
    const { service } = createHarness({ now: new Date() });
    const opportunityIds = [await captureOpportunity(cleanup), await captureOpportunity(cleanup)];
    for (const opportunityId of opportunityIds) await service.requestEvaluation(opportunityId, { userProfileId: profile.id });
    // Writer activity: each opportunity is locked for 1.5 s, repeatedly, as a
    // capture, correction or lifecycle action would.
    let writing = true;
    const writers = opportunityIds.map(async (opportunityId) => {
      while (writing) {
        await database.$transaction(async (transaction) => {
          await transaction.$queryRaw`SELECT 1 FROM "Opportunity" WHERE "id" = ${opportunityId}::uuid FOR NO KEY UPDATE`;
          await new Promise((resolve) => setTimeout(resolve, 1_500));
        }, { timeout: 8_000 });
      }
    });
    const worker = createEvaluationWorker({
      tasks,
      leaseSeconds: 300,
      processor: withOpportunityLifecycleSync(
        createCustomerSuccessEvaluationProcessor({
          evaluations: new PrismaEvaluationRepository(),
          tasks,
          semanticConfig,
          transport: createCustomerSuccessFixtureTransport(),
          leaseSeconds: 300,
        }),
        new PrismaOpportunityLifecycleRepository(),
      ),
    });
    try {
      const first = await worker.runOnce();
      const second = await worker.runOnce();
      expect([first?.status, second?.status]).toEqual(["COMPLETED", "COMPLETED"]);
    } finally {
      writing = false;
      await Promise.all(writers);
    }
    const evaluations = await database.evaluation.findMany({ where: { opportunityId: { in: opportunityIds } }, include: { evidenceRecords: true } });
    expect(evaluations.map((evaluation) => evaluation.status)).toEqual(["COMPLETED", "COMPLETED"]);
    // Evidence stays scoped to its own opportunity.
    for (const evaluation of evaluations) {
      expect(evaluation.evidenceRecords.every((record) => record.opportunityId === evaluation.opportunityId)).toBe(true);
    }
  }, 120_000);
});
