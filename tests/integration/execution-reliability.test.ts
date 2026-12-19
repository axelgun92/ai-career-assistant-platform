import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  PrismaAttemptResolutionRepository,
  PrismaBudgetRepository,
  PrismaEvaluationQueryRepository,
  PrismaEvaluationRepository,
  PrismaOpportunityLifecycleRepository,
} from "@ai-career/database";
import {
  EvaluationOwnershipLostError,
  createEvaluationWorker,
  type SemanticProviderTransport,
} from "@ai-career/evaluation";
import { budgetPeriod } from "@ai-career/core";
import { createBudgetService } from "../../apps/web/src/server/budget-service";
import { createCustomerSuccessEvaluationProcessor } from "../../apps/web/src/server/customer-success-evaluation-processor";
import { createEvaluationService } from "../../apps/web/src/server/evaluation-service";
import { withOpportunityLifecycleSync } from "../../apps/web/src/server/opportunity-lifecycle-sync";
import { createCustomerSuccessFixtureTransport } from "../fixtures/customer-success";
import {
  captureOpportunity,
  createCleanup,
  createProfile,
  database,
  semanticConfig,
  setBudget,
  tasks,
} from "../support/budget-integration";

// Execution reliability (November 30, 2026; C3 and C4 of the consolidated
// evaluator corrections): durable pre-send attempt records, ambiguous sends
// that are never resent, claim fencing, consistent terminal states, full
// execution-policy verification and audited resolution of unreported
// charges. Everything runs against the isolated test database with a
// deterministic in-process transport; no provider is ever called.

const cleanup = createCleanup();
const clock = { now: new Date("2026-11-30T12:00:00.000Z") };
const budget = createBudgetService({ now: () => clock.now, pricingCurrencies: () => ["USD"] });
const service = createEvaluationService({
  queries: new PrismaEvaluationQueryRepository(),
  evaluations: new PrismaEvaluationRepository(),
  tasks,
  semanticConfig,
  jobMaxAttempts: 3,
  admissionGate: budget.gate,
});
const budgets = new PrismaBudgetRepository();
const resolutions = new PrismaAttemptResolutionRepository();

beforeEach(async () => {
  clock.now = new Date("2026-11-30T12:00:00.000Z");
  await cleanup.before();
});
afterEach(() => cleanup.after());
afterAll(() => database.$disconnect());

function worker(transport: SemanticProviderTransport, config = semanticConfig) {
  return createEvaluationWorker({
    tasks,
    leaseSeconds: 60,
    processor: withOpportunityLifecycleSync(
      createCustomerSuccessEvaluationProcessor({
        evaluations: new PrismaEvaluationRepository(),
        tasks,
        semanticConfig: config,
        transport,
        leaseSeconds: 60,
      }),
      new PrismaOpportunityLifecycleRepository(),
    ),
  });
}

// The fixture transport, with every request counted and an optional
// behaviour for one operation's n-th send.
function countingTransport(input: {
  on?: (operationId: string, send: number) => "timeout" | "network" | "http500" | "hang" | null;
  beforeSend?: (operationId: string) => Promise<void>;
  hang?: Promise<void>;
} = {}) {
  const fixture = createCustomerSuccessFixtureTransport();
  const sends: string[] = [];
  const transport: SemanticProviderTransport = {
    async execute(request) {
      sends.push(request.operationId);
      await input.beforeSend?.(request.operationId);
      const count = sends.filter((item) => item === request.operationId).length;
      const behaviour = input.on?.(request.operationId, count) ?? null;
      if (behaviour === "timeout") {
        const error = new Error("The operation was aborted");
        error.name = "AbortError";
        throw error;
      }
      if (behaviour === "network") throw new TypeError("fetch failed");
      if (behaviour === "http500") {
        // A confirmed HTTP response through the real transport's error type.
        const { createOpenAiResponsesTransport } = await import("@ai-career/evaluation");
        return createOpenAiResponsesTransport(async () =>
          new Response(JSON.stringify({ error: { code: "server_error" } }), { status: 500 }),
        ).execute(request);
      }
      if (behaviour === "hang") await input.hang;
      return fixture.execute(request);
    },
  };
  return { transport, sends };
}

async function requestEvaluation() {
  const profile = await createProfile(cleanup);
  const opportunityId = await captureOpportunity(cleanup);
  const accepted = await service.requestEvaluation(opportunityId, { userProfileId: profile.id });
  return { opportunityId, evaluationId: accepted.evaluationId };
}

async function attempts(evaluationId: string) {
  return database.semanticOperationAttempt.findMany({
    where: { evaluationId },
    orderBy: [{ createdAt: "asc" }, { attempt: "asc" }],
  });
}

async function states(evaluationId: string) {
  const evaluation = await database.evaluation.findUniqueOrThrow({
    where: { id: evaluationId },
    include: { task: true, stageResults: { orderBy: { position: "asc" } } },
  });
  return evaluation;
}

describe("durable pre-send attempt records", () => {
  it("commits each attempt IN_FLIGHT before its request is sent, then records its outcome on the same row", async () => {
    const { evaluationId } = await requestEvaluation();
    const seenBeforeSend: Array<{ operationId: string; inFlight: number }> = [];
    const { transport, sends } = countingTransport({
      beforeSend: async (operationId) => {
        seenBeforeSend.push({
          operationId,
          inFlight: await database.semanticOperationAttempt.count({
            where: { evaluationId, operationId, status: "IN_FLIGHT" },
          }),
        });
      },
    });
    const task = await worker(transport).runOnce();
    expect(task?.status).toBe("COMPLETED");
    // Every request was preceded by its committed IN_FLIGHT record.
    expect(seenBeforeSend.length).toBe(sends.length);
    expect(seenBeforeSend.every((item) => item.inFlight === 1)).toBe(true);
    const rows = await attempts(evaluationId);
    expect(rows).toHaveLength(sends.length);
    expect(rows.every((row) => row.status === "SUCCESS" && row.durationMs !== null && row.sentAt !== null)).toBe(true);
    expect(rows.every((row) => row.claimAttempt === task!.attempt && row.worstCaseCost !== null && row.maximumOutputTokens === 12_000)).toBe(true);
    // The approved v5 routing is what was recorded.
    const byOperation = Object.fromEntries(rows.map((row) => [row.operationId, row.model]));
    expect(byOperation["customer-success.jd-reconstruction"]).toBe("gpt-6.1-terra");
    expect(byOperation["customer-success.resume-match"]).toBe("gpt-6.1-terra");
    expect(byOperation["customer-success.job-evaluation"]).toBe("gpt-5.6-luna");
    expect(byOperation["customer-success.company-alignment"]).toBe("gpt-6-luna");
    expect(byOperation["customer-success.burnout-risk"]).toBe("gpt-6-luna");
    expect(Object.values(byOperation)).not.toContain("gpt-5.6-terra");
    // Each attempt is priced by its active pricing version, which stores its
    // verified prompt-cache write price (November 30, 2026).
    const pricing = await database.aiModelPricingConfiguration.findMany({
      where: { id: { in: rows.map((row) => row.pricingConfigurationId!) } },
    });
    expect(Object.fromEntries(pricing.map((row) => [row.version, row.cacheWriteCostPerMillionTokens?.toNumber() ?? null]))).toEqual({
      "openai-gpt-6.1-terra-standard-2026-11-29": 1.25,
      "openai-gpt-5.6-luna-standard-2026-11-30": 0.25,
      "openai-gpt-6-luna-standard-2026-11-30": 0.125,
    });
  });
});

describe("ambiguous sends are never resent", () => {
  it.each(["timeout", "network"] as const)(
    "a %s after the send is SEND_AMBIGUOUS: no in-call retry, no stage retry, no task retry",
    async (failure) => {
      const { evaluationId } = await requestEvaluation();
      const { transport, sends } = countingTransport({
        on: (operationId) => (operationId === "customer-success.job-evaluation" ? failure : null),
      });
      const task = await worker(transport).runOnce();
      expect(task?.status).toBe("FAILED");
      expect(task?.errorCode).toBe("PROVIDER_SEND_AMBIGUOUS");
      expect(sends.filter((item) => item === "customer-success.job-evaluation")).toHaveLength(1);
      const rows = await attempts(evaluationId);
      expect(rows).toHaveLength(sends.length);
      const ambiguous = rows.filter((row) => row.status === "SEND_AMBIGUOUS");
      expect(ambiguous).toHaveLength(1);
      expect(ambiguous[0]).toMatchObject({
        operationId: "customer-success.job-evaluation",
        errorCode: failure === "timeout" ? "PROVIDER_TIMEOUT" : "PROVIDER_REQUEST_FAILED",
        estimatedCost: null,
      });
      const state = await states(evaluationId);
      expect(state.status).toBe("FAILED");
      expect(state.task?.status).toBe("FAILED");
      expect(state.stageResults.find((stage) => stage.stageId === "job-evaluation")).toMatchObject({
        status: "FAILED",
        retryable: false,
        failureCode: "PROVIDER_SEND_AMBIGUOUS",
      });
      // Nothing is left to claim and nothing is sent again.
      expect(await worker(transport).runOnce()).toBeNull();
      expect(sends.filter((item) => item === "customer-success.job-evaluation")).toHaveLength(1);
    },
  );

  it("keeps the in-call retry of a confirmed retryable HTTP response, each send durably recorded", async () => {
    const { evaluationId } = await requestEvaluation();
    const { transport, sends } = countingTransport({
      on: (operationId, send) => (operationId === "customer-success.job-evaluation" && send === 1 ? "http500" : null),
    });
    const task = await worker(transport).runOnce();
    expect(task?.status).toBe("COMPLETED");
    const rows = (await attempts(evaluationId)).filter((row) => row.operationId === "customer-success.job-evaluation");
    expect(sends.filter((item) => item === "customer-success.job-evaluation")).toHaveLength(2);
    expect(rows.map((row) => [row.attempt, row.status, row.errorCode])).toEqual([
      [1, "PROVIDER_FAILURE", "PROVIDER_HTTP_500"],
      [2, "SUCCESS", null],
    ]);
  });
});

describe("interrupted execution and reclaim (D5)", () => {
  it("a reclaim never resends an interrupted request: sends equal attempt rows and the evaluation fails as ambiguous", async () => {
    const { evaluationId } = await requestEvaluation();
    // The first worker dies during its first provider call: its request was
    // sent (the IN_FLIGHT record is committed) and never answered.
    let release!: () => void;
    const hang = new Promise<void>((resolve) => {
      release = resolve;
    });
    const first = countingTransport({ on: (operationId) => (operationId === "customer-success.jd-reconstruction" ? "hang" : null), hang });
    const running = worker(first.transport).runOnce();
    await expect.poll(() => database.semanticOperationAttempt.count({ where: { evaluationId, status: "IN_FLIGHT" } })).toBe(1);
    // Its lease expires; a second worker reclaims the task.
    await database.evaluationTask.update({ where: { evaluationId }, data: { leaseExpiresAt: new Date(Date.now() - 1_000) } });
    const second = countingTransport();
    expect(await worker(second.transport).runOnce()).toBeNull();
    expect(second.sends).toEqual([]);
    const state = await states(evaluationId);
    expect(state.status).toBe("FAILED");
    expect(state.task).toMatchObject({ status: "FAILED", errorCode: "PROVIDER_SEND_AMBIGUOUS", attempt: 1 });
    expect((await attempts(evaluationId)).map((row) => row.status)).toEqual(["SEND_AMBIGUOUS"]);
    // The first worker's late response records its own usage only; it can
    // neither write the stage nor change the failed task or evaluation.
    release();
    const late = await running;
    expect(late?.status).toBe("FAILED");
    expect(late?.errorCode).toBe("PROVIDER_SEND_AMBIGUOUS");
    const rows = await attempts(evaluationId);
    expect(rows).toHaveLength(first.sends.length + second.sends.length);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: "SUCCESS", claimAttempt: 1 });
    expect(rows[0]!.outputTokens).not.toBeNull();
    const after = await states(evaluationId);
    expect(after.status).toBe("FAILED");
    expect(after.task?.errorCode).toBe("PROVIDER_SEND_AMBIGUOUS");
    expect(after.stageResults.find((stage) => stage.stageId === "hard-filters")?.status).toBe("FAILED");
  });

  it("a superseded claim can neither send nor write", async () => {
    const { evaluationId } = await requestEvaluation();
    const claimed = await tasks.claimNext({ leaseSeconds: 60 });
    expect(claimed?.evaluationId).toBe(evaluationId);
    await database.evaluationTask.update({ where: { id: claimed!.id }, data: { leaseExpiresAt: new Date(Date.now() - 1_000) } });
    const reclaimed = await tasks.claimNext({ leaseSeconds: 60 });
    expect(reclaimed?.attempt).toBe(claimed!.attempt + 1);
    const staleFence = { taskId: claimed!.id, claimAttempt: claimed!.attempt, leaseSeconds: 60 };
    await expect(
      tasks.beginSemanticOperation({
        evaluationId,
        fence: staleFence,
        attempt: {
          operationId: "customer-success.jd-reconstruction",
          promptVersion: "cs-jd-reconstruction-v7",
          provider: "openai",
          model: "gpt-6.1-terra",
          pricingConfiguration: semanticConfig.pricingConfigurations!.find((item) => item.model === "gpt-6.1-terra")!,
          maximumOutputTokens: 12_000,
          requestInputBytes: 10_000,
          worstCaseCost: 0.07,
        },
      }),
    ).rejects.toBeInstanceOf(EvaluationOwnershipLostError);
    expect(await attempts(evaluationId)).toEqual([]);
    const stale = new PrismaEvaluationRepository().withFence(staleFence);
    await expect(stale.markEvaluationRunning(evaluationId)).rejects.toBeInstanceOf(EvaluationOwnershipLostError);
    await expect(
      stale.finishEvaluation({ evaluationId, status: "FAILED", errorMessage: "stale", domainResult: null, recommendation: null }),
    ).rejects.toBeInstanceOf(EvaluationOwnershipLostError);
    // A stale completion or failure changes nothing.
    expect((await tasks.complete(claimed!.id, claimed!.attempt)).status).toBe("RUNNING");
    expect((await tasks.fail({ taskId: claimed!.id, code: "X", message: "stale", retryable: false, claimAttempt: claimed!.attempt })).status).toBe("RUNNING");
    expect((await states(evaluationId)).status).toBe("PENDING");
    // The current claim still owns it and renews its lease with each write.
    const current = new PrismaEvaluationRepository().withFence({ taskId: reclaimed!.id, claimAttempt: reclaimed!.attempt, leaseSeconds: 600 });
    await current.markEvaluationRunning(evaluationId);
    const renewed = await database.evaluationTask.findUniqueOrThrow({ where: { id: reclaimed!.id } });
    expect(renewed.leaseExpiresAt!.getTime()).toBeGreaterThan(Date.now() + 500_000);
  });

  it("the final-attempt lease recovery keeps unconfirmed sends ambiguous and fails task and evaluation together", async () => {
    const { evaluationId } = await requestEvaluation();
    const claimed = await tasks.claimNext({ leaseSeconds: 60 });
    await database.evaluationTask.update({ where: { id: claimed!.id }, data: { maxAttempts: claimed!.attempt } });
    await tasks.beginSemanticOperation({
      evaluationId,
      fence: { taskId: claimed!.id, claimAttempt: claimed!.attempt, leaseSeconds: 60 },
      attempt: {
        operationId: "customer-success.jd-reconstruction",
        promptVersion: "cs-jd-reconstruction-v7",
        provider: "openai",
        model: "gpt-6.1-terra",
        pricingConfiguration: semanticConfig.pricingConfigurations!.find((item) => item.model === "gpt-6.1-terra")!,
        maximumOutputTokens: 12_000,
        requestInputBytes: 10_000,
        worstCaseCost: 0.07,
      },
    });
    await database.evaluationTask.update({ where: { id: claimed!.id }, data: { leaseExpiresAt: new Date(Date.now() - 1_000) } });
    expect(await tasks.failExpiredExhaustedTasks()).toEqual([evaluationId]);
    const state = await states(evaluationId);
    expect(state.status).toBe("FAILED");
    expect(state.task?.status).toBe("FAILED");
    expect((await attempts(evaluationId)).map((row) => row.status)).toEqual(["SEND_AMBIGUOUS"]);
  });
});

describe("consistent terminal states and execution-policy integrity (D3)", () => {
  it("a terminal task failure fails its evaluation in the same transaction", async () => {
    const { evaluationId } = await requestEvaluation();
    const claimed = await tasks.claimNext({ leaseSeconds: 60 });
    await tasks.fail({ taskId: claimed!.id, code: "SOME_TERMINAL_FAILURE", message: "Terminal", retryable: false, claimAttempt: claimed!.attempt });
    const state = await states(evaluationId);
    expect(state.task?.status).toBe("FAILED");
    expect(state.status).toBe("FAILED");
    expect(state.errorMessage).toBe("Terminal");
  });

  it.each([
    ["the policy label", (metadata: Record<string, unknown>) => ({ ...metadata, semanticExecutionPolicyVersion: "customer-success-semantic-policy-v4-final-terra-luna-gpt6" })],
    ["a route model", (metadata: Record<string, unknown>) => routeChange(metadata, "customer-success.resume-match", { model: "gpt-5.6-terra", pricingVersion: "openai-gpt-5.6-terra-standard-2026-07-30" })],
    ["a reasoning effort", (metadata: Record<string, unknown>) => routeChange(metadata, "customer-success.alex-fit", { reasoningEffort: "high" })],
    ["an output maximum", (metadata: Record<string, unknown>) => routeChange(metadata, "customer-success.job-evaluation", { maximumOutputTokens: 8_000 })],
    ["the old Resume Match timeout", (metadata: Record<string, unknown>) => routeChange(metadata, "customer-success.resume-match", { timeoutMs: 120_000 })],
    ["a retry limit", (metadata: Record<string, unknown>) => routeChange(metadata, "customer-success.company-alignment", { semanticRetryLimit: 0 })],
  ])("queued work whose %s differs from the worker's policy fails closed before any send", async (_label, change) => {
    await setBudget({ amount: 10, reservePerEvaluation: 0.5 });
    const { evaluationId } = await requestEvaluation();
    const evaluation = await database.evaluation.findUniqueOrThrow({ where: { id: evaluationId } });
    await database.evaluation.update({
      where: { id: evaluationId },
      data: { executionMetadata: change(evaluation.executionMetadata as Record<string, unknown>) as never },
    });
    const { transport, sends } = countingTransport();
    const task = await worker(transport).runOnce();
    expect(sends).toEqual([]);
    expect(task).toMatchObject({ status: "FAILED", errorCode: "SEMANTIC_EXECUTION_POLICY_MISMATCH" });
    const state = await states(evaluationId);
    expect(state.status).toBe("FAILED");
    // Its reservation is released (no attempts, task finished).
    const ledger = await budgets.periodLedger({ period: budgetPeriod(clock.now, "UTC"), currency: "USD" });
    expect(ledger.holds.filter((hold) => hold.evaluationId === evaluationId)).toEqual([]);
  });
});

function routeChange(metadata: Record<string, unknown>, operationId: string, change: Record<string, unknown>) {
  const operations = metadata.semanticOperationExecutionPolicy as Record<string, Record<string, unknown>>;
  return {
    ...metadata,
    semanticOperationExecutionPolicy: { ...operations, [operationId]: { ...operations[operationId], ...change } },
  };
}

describe("audited resolution of unreported charges", () => {
  async function ambiguousEvaluation() {
    await setBudget({ amount: 10, reservePerEvaluation: 0.01 });
    const { evaluationId } = await requestEvaluation();
    const { transport } = countingTransport({
      on: (operationId) => (operationId === "customer-success.job-evaluation" ? "timeout" : null),
    });
    await worker(transport).runOnce();
    const ambiguous = (await attempts(evaluationId)).find((row) => row.status === "SEND_AMBIGUOUS")!;
    return { evaluationId, ambiguous };
  }

  // Attempts are stamped with the database's real time, so the ledger is
  // read for the real current period, not the admission clock's (December 1,
  // 2026: the pinned November 30 clock read an empty period after midnight).
  const attemptPeriod = () => budgetPeriod(new Date(), "UTC");

  async function holdFor(evaluationId: string) {
    const ledger = await budgets.periodLedger({ period: attemptPeriod(), currency: "USD" });
    return ledger.holds.find((hold) => hold.evaluationId === evaluationId) ?? null;
  }

  it("holds at least the worst case until resolved, then counts the resolved cost and releases the hold", async () => {
    const { evaluationId, ambiguous } = await ambiguousEvaluation();
    const worstCase = ambiguous.worstCaseCost!.toNumber();
    expect(worstCase).toBeGreaterThan(0.01);
    const held = await holdFor(evaluationId);
    // The larger of the reservation's remainder and the worst case, once.
    expect(held?.hold.remaining).toBeCloseTo(worstCase, 6);
    expect((await resolutions.listUnresolved()).map((item) => item.id)).toContain(ambiguous.id);
    // Known spend is compared as a change, since the shared test database
    // can hold other spend in the same period.
    const before = await budgets.periodLedger({ period: attemptPeriod(), currency: "USD" });

    const refused = await resolutions.resolve({ attemptId: ambiguous.id, resolution: "BILLED_REPORTED", actor: "operator", note: "dashboard" });
    expect(refused.ok).toBe(false);
    const resolved = await resolutions.resolve({
      attemptId: ambiguous.id,
      resolution: "BILLED_REPORTED",
      cost: 0.0012,
      outputTokens: 400,
      actor: "operator",
      note: "Provider usage dashboard, request on 2026-11-30",
    });
    expect(resolved).toMatchObject({ ok: true, cost: 0.0012, outputTokens: 400, previous: { cost: null, resolution: null } });
    expect(await holdFor(evaluationId)).toBeNull();
    const ledger = await budgets.periodLedger({ period: attemptPeriod(), currency: "USD" });
    expect(ledger.knownSpent - before.knownSpent).toBeCloseTo(0.0012, 9);
    expect((await resolutions.listUnresolved()).map((item) => item.id)).not.toContain(ambiguous.id);

    // A late provider response never overwrites the resolution.
    await tasks.finishSemanticOperation({
      attemptId: ambiguous.id,
      attempt: {
        operationId: ambiguous.operationId,
        promptVersion: ambiguous.promptVersion,
        attempt: ambiguous.attempt,
        provider: "openai",
        model: ambiguous.model,
        status: "SUCCESS",
        usage: { inputTokens: 1, outputTokens: 1, cachedInputTokens: 0, reasoningTokens: 0, totalTokens: 2 },
        estimatedCost: 0.000001,
        pricingConfiguration: semanticConfig.pricingConfigurations!.find((item) => item.model === ambiguous.model)!,
        durationMs: 5,
        providerRequestId: "late",
        errorCode: null,
        errorMessage: null,
      },
    });
    const after = await database.semanticOperationAttempt.findUniqueOrThrow({ where: { id: ambiguous.id } });
    expect(after).toMatchObject({ status: "SEND_AMBIGUOUS", resolution: "BILLED_REPORTED", outputTokens: 400 });
    expect(after.estimatedCost?.toNumber()).toBe(0.0012);

    // A correction needs the flag and keeps the full audit history.
    expect((await resolutions.resolve({ attemptId: ambiguous.id, resolution: "NOT_BILLED", actor: "operator", note: "x" })).ok).toBe(false);
    const corrected = await resolutions.resolve({
      attemptId: ambiguous.id,
      resolution: "BILLED_WORST_CASE",
      actor: "operator",
      note: "Dashboard figure could not be matched; accepting the worst case",
      correction: true,
    });
    expect(corrected).toMatchObject({ ok: true, previous: { cost: 0.0012, outputTokens: 400, resolution: "BILLED_REPORTED" } });
    const history = await resolutions.history(ambiguous.id);
    expect(history.map((entry) => entry.resolution)).toEqual(["BILLED_REPORTED", "BILLED_WORST_CASE"]);
    expect(history[1]!.cost.toNumber()).toBeCloseTo(worstCase, 9);
  });

  it("NOT_BILLED needs a note and resolving one attempt keeps the hold for another unresolved one", async () => {
    const { evaluationId, ambiguous } = await ambiguousEvaluation();
    // A second unreported attempt on the same evaluation (a response
    // without usage), recorded through the production recorder.
    await tasks.recordSemanticOperation(evaluationId, {
      operationId: "customer-success.company-alignment",
      promptVersion: "test",
      attempt: 1,
      provider: "openai",
      model: "gpt-6-luna",
      status: "PROVIDER_FAILURE",
      usage: { inputTokens: null, outputTokens: null, cachedInputTokens: null, reasoningTokens: null, totalTokens: null },
      estimatedCost: null,
      pricingConfiguration: semanticConfig.pricingConfigurations!.find((item) => item.model === "gpt-6-luna")!,
      durationMs: 10,
      providerRequestId: null,
      errorCode: "PROVIDER_HTTP_500",
      errorMessage: "unavailable",
    });
    expect((await resolutions.resolve({ attemptId: ambiguous.id, resolution: "NOT_BILLED", actor: "operator", note: " " })).ok).toBe(false);
    expect(
      (await resolutions.resolve({ attemptId: ambiguous.id, resolution: "NOT_BILLED", actor: "operator", note: "No matching request in the provider dashboard" })).ok,
    ).toBe(true);
    expect(await holdFor(evaluationId)).not.toBeNull();
    const other = (await resolutions.listUnresolved()).find((item) => item.evaluationId === evaluationId)!;
    expect(other.operationId).toBe("customer-success.company-alignment");
    expect((await resolutions.resolve({ attemptId: other.id, resolution: "BILLED_WORST_CASE", actor: "operator", note: "no worst case" })).ok).toBe(false);
    expect(
      (await resolutions.resolve({ attemptId: other.id, resolution: "NOT_BILLED", actor: "operator", note: "HTTP 500, not billed per dashboard" })).ok,
    ).toBe(true);
    expect(await holdFor(evaluationId)).toBeNull();
  });

  it("an IN_FLIGHT attempt cannot be resolved", async () => {
    const { evaluationId } = await requestEvaluation();
    const claimed = await tasks.claimNext({ leaseSeconds: 60 });
    const begun = await tasks.beginSemanticOperation({
      evaluationId,
      fence: { taskId: claimed!.id, claimAttempt: claimed!.attempt, leaseSeconds: 60 },
      attempt: {
        operationId: "customer-success.jd-reconstruction",
        promptVersion: "cs-jd-reconstruction-v7",
        provider: "openai",
        model: "gpt-6.1-terra",
        pricingConfiguration: semanticConfig.pricingConfigurations!.find((item) => item.model === "gpt-6.1-terra")!,
        maximumOutputTokens: 12_000,
        requestInputBytes: 10_000,
        worstCaseCost: 0.07,
      },
    });
    const result = await resolutions.resolve({ attemptId: begun.attemptId, resolution: "NOT_BILLED", actor: "operator", note: "n" });
    expect(result.ok).toBe(false);
  });
});
