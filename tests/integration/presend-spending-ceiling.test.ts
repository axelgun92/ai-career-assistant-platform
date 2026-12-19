import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  PrismaBudgetRepository,
  PrismaEvaluationQueryRepository,
  PrismaEvaluationRepository,
  PrismaOpportunityLifecycleRepository,
} from "@ai-career/database";
import {
  SpendingCeilingReachedError,
  createEvaluationWorker,
  type SemanticProviderTransport,
} from "@ai-career/evaluation";
import { budgetPeriod } from "@ai-career/core";
import { createBudgetService } from "../../apps/web/src/server/budget-service";
import { createCustomerSuccessEvaluationProcessor } from "../../apps/web/src/server/customer-success-evaluation-processor";
import { createEvaluationService } from "../../apps/web/src/server/evaluation-service";
import { withOpportunityLifecycleSync } from "../../apps/web/src/server/opportunity-lifecycle-sync";
import { evaluationFailure } from "../../apps/web/src/components/evaluation/evaluation-failure";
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

// Pre-send spending ceiling (December 1, 2026). Before every provider
// request, under the admission lock, the request is sent only when the
// month's exposure with this request at its worst case stays within the
// enforced budget amount. Isolated test database, deterministic in-process
// transport; no provider is ever called.

const cleanup = createCleanup();
const budget = createBudgetService({ now: () => new Date(), pricingCurrencies: () => ["USD"] });
const service = createEvaluationService({
  queries: new PrismaEvaluationQueryRepository(),
  evaluations: new PrismaEvaluationRepository(),
  tasks,
  semanticConfig,
  jobMaxAttempts: 3,
  admissionGate: budget.gate,
});
const budgets = new PrismaBudgetRepository();
const terraPricing = semanticConfig.pricingConfigurations!.find((item) => item.model === "gpt-6.1-terra")!;

beforeEach(() => cleanup.before());
afterEach(() => cleanup.after());
afterAll(() => database.$disconnect());

function worker(transport: SemanticProviderTransport) {
  return createEvaluationWorker({
    tasks,
    leaseSeconds: 60,
    processor: withOpportunityLifecycleSync(
      createCustomerSuccessEvaluationProcessor({
        evaluations: new PrismaEvaluationRepository(),
        tasks,
        semanticConfig,
        transport,
        leaseSeconds: 60,
      }),
      new PrismaOpportunityLifecycleRepository(),
    ),
  });
}

function countingTransport(beforeSend?: (operationId: string, sendNumber: number) => Promise<void>) {
  const fixture = createCustomerSuccessFixtureTransport();
  const sends: string[] = [];
  const transport: SemanticProviderTransport = {
    async execute(request) {
      sends.push(request.operationId);
      await beforeSend?.(request.operationId, sends.length);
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

function pending(worstCaseCost: number, pricingConfiguration = terraPricing) {
  return {
    operationId: "customer-success.jd-reconstruction",
    promptVersion: "cs-jd-reconstruction-v7",
    provider: "openai" as const,
    model: "gpt-6.1-terra",
    pricingConfiguration,
    maximumOutputTokens: 12_000,
    requestInputBytes: 10_000,
    worstCaseCost,
  };
}

async function claim(evaluationId: string) {
  const claimed = await tasks.claimNext({ leaseSeconds: 60 });
  expect(claimed?.evaluationId).toBe(evaluationId);
  return { taskId: claimed!.id, claimAttempt: claimed!.attempt, leaseSeconds: 60 };
}

async function heldFor(evaluationId: string) {
  const ledger = await budgets.periodLedger({ period: budgetPeriod(new Date(), "UTC"), currency: "USD" });
  return ledger.holds.find((hold) => hold.evaluationId === evaluationId) ?? null;
}

describe("worker path", () => {
  it("refuses the first send when its worst case exceeds the budget although the reservation was admitted", async () => {
    // Admission fits (reservation 0.01 of 0.05); one request's worst case
    // does not.
    await setBudget({ amount: 0.05, reservePerEvaluation: 0.01 });
    const { evaluationId } = await requestEvaluation();
    const { transport, sends } = countingTransport();
    const task = await worker(transport).runOnce();
    expect(sends).toEqual([]);
    expect(task).toMatchObject({ status: "FAILED", errorCode: "AI_BUDGET_CEILING_REACHED" });
    expect(await database.semanticOperationAttempt.count({ where: { evaluationId } })).toBe(0);
    const evaluation = await database.evaluation.findUniqueOrThrow({
      where: { id: evaluationId },
      include: { stageResults: true },
    });
    expect(evaluation.status).toBe("FAILED");
    expect(evaluation.stageResults.find((stage) => stage.status === "FAILED")).toMatchObject({
      retryable: false,
      failureCode: "AI_BUDGET_CEILING_REACHED",
    });
    // Nothing was sent, so nothing stays held and nothing is retried.
    expect(await heldFor(evaluationId)).toBeNull();
    expect(await worker(transport).runOnce()).toBeNull();
    expect(sends).toEqual([]);
    expect(evaluationFailure("AI_BUDGET_CEILING_REACHED").message).toMatch(/budget/);
  });

  it("stops a running evaluation before the request that would cross a lowered ceiling; every sent request is recorded", async () => {
    await setBudget({ amount: 10, reservePerEvaluation: 0.5 });
    const { evaluationId } = await requestEvaluation();
    const { transport, sends } = countingTransport(async (_operationId, sendNumber) => {
      // The user lowers the budget while the evaluation runs.
      if (sendNumber === 3) await setBudget({ amount: 0.0001, reservePerEvaluation: 0.5 });
    });
    const task = await worker(transport).runOnce();
    expect(task).toMatchObject({ status: "FAILED", errorCode: "AI_BUDGET_CEILING_REACHED" });
    expect(sends).toHaveLength(3);
    const rows = await database.semanticOperationAttempt.findMany({ where: { evaluationId } });
    expect(rows).toHaveLength(3);
    expect(rows.every((row) => row.status === "SUCCESS")).toBe(true);
  });

  it("does not apply a ceiling when the budget is not enforced or not set", async () => {
    await setBudget({ amount: 0.0001, reservePerEvaluation: 0, enforced: false });
    const { transport } = countingTransport();
    await requestEvaluation();
    expect((await worker(transport).runOnce())?.status).toBe("COMPLETED");
    await database.budgetSetting.deleteMany({ where: { id: "global" } });
    await requestEvaluation();
    expect((await worker(transport).runOnce())?.status).toBe("COMPLETED");
  });
});

describe("exposure accounting (beginSemanticOperation)", () => {
  it("replaces its own reservation by its requests instead of adding both", async () => {
    await setBudget({ amount: 1, reservePerEvaluation: 0.9 });
    const { evaluationId } = await requestEvaluation();
    const fence = await claim(evaluationId);
    // 0.9 reserved + 0.2 worst case would exceed 1; the reservation is this
    // request's forecast, so only 0.2 counts.
    await expect(tasks.beginSemanticOperation({ evaluationId, fence, attempt: pending(0.2) })).resolves.toMatchObject({ attempt: 1 });
  });

  it("counts other evaluations' holds, allowing exactly the boundary and refusing just above it", async () => {
    await setBudget({ amount: 1, reservePerEvaluation: 0.05 });
    const first = await requestEvaluation();
    await requestEvaluation();
    const fence = await claim(first.evaluationId);
    // The other evaluation holds 0.05: 0.05 + 0.07 = 0.12.
    await setBudget({ amount: 0.119999, reservePerEvaluation: 0.05 });
    const refused = tasks.beginSemanticOperation({ evaluationId: first.evaluationId, fence, attempt: pending(0.07) });
    await expect(refused).rejects.toBeInstanceOf(SpendingCeilingReachedError);
    await expect(refused).rejects.toMatchObject({ reason: "CEILING_REACHED", detail: { projected: 0.12, amount: 0.119999, currency: "USD" } });
    expect(await database.semanticOperationAttempt.count({ where: { evaluationId: first.evaluationId } })).toBe(0);
    await setBudget({ amount: 0.12, reservePerEvaluation: 0.05 });
    await expect(tasks.beginSemanticOperation({ evaluationId: first.evaluationId, fence, attempt: pending(0.07) })).resolves.toMatchObject({ attempt: 1 });
  });

  it("counts its own unresolved worst cases once, and confirmed spend once", async () => {
    await setBudget({ amount: 0.2, reservePerEvaluation: 0.01 });
    const { evaluationId } = await requestEvaluation();
    const fence = await claim(evaluationId);
    const first = await tasks.beginSemanticOperation({ evaluationId, fence, attempt: pending(0.07) });
    // IN_FLIGHT 0.07 + next 0.14 = 0.21 > 0.2.
    await expect(tasks.beginSemanticOperation({ evaluationId, fence, attempt: pending(0.14) })).rejects.toMatchObject({
      reason: "CEILING_REACHED",
      detail: { projected: 0.21 },
    });
    // Confirmed at 0.05: the worst case is replaced by the known cost.
    await tasks.finishSemanticOperation({
      attemptId: first.attemptId,
      attempt: {
        ...pending(0.07),
        attempt: first.attempt,
        status: "SUCCESS",
        usage: { inputTokens: 1, outputTokens: 1, cachedInputTokens: 0, reasoningTokens: 0, totalTokens: 2 },
        estimatedCost: 0.05,
        durationMs: 5,
        providerRequestId: "req",
        errorCode: null,
        errorMessage: null,
      },
    });
    await expect(tasks.beginSemanticOperation({ evaluationId, fence, attempt: pending(0.14) })).resolves.toMatchObject({ attempt: 2 });
    await expect(tasks.beginSemanticOperation({ evaluationId, fence, attempt: pending(0.02) })).rejects.toMatchObject({
      detail: { projected: 0.21 },
    });
  });

  it("does not count spend from an earlier budget period", async () => {
    await setBudget({ amount: 0.2, reservePerEvaluation: 0.01 });
    const { evaluationId } = await requestEvaluation();
    const fence = await claim(evaluationId);
    const earlier = await tasks.beginSemanticOperation({ evaluationId, fence, attempt: pending(0.07) });
    await tasks.finishSemanticOperation({
      attemptId: earlier.attemptId,
      attempt: {
        ...pending(0.07),
        attempt: earlier.attempt,
        status: "SUCCESS",
        usage: { inputTokens: 1, outputTokens: 1, cachedInputTokens: 0, reasoningTokens: 0, totalTokens: 2 },
        estimatedCost: 0.15,
        durationMs: 5,
        providerRequestId: "req",
        errorCode: null,
        errorMessage: null,
      },
    });
    await expect(tasks.beginSemanticOperation({ evaluationId, fence, attempt: pending(0.07) })).rejects.toBeInstanceOf(SpendingCeilingReachedError);
    const start = budgetPeriod(new Date(), "UTC").start;
    await database.semanticOperationAttempt.update({
      where: { id: earlier.attemptId },
      data: { createdAt: new Date(start.getTime() - 86_400_000) },
    });
    await expect(tasks.beginSemanticOperation({ evaluationId, fence, attempt: pending(0.07) })).resolves.toMatchObject({ attempt: 2 });
  });

  it("fails closed on its own unbounded unresolved charge and on a request in another currency", async () => {
    await setBudget({ amount: 10, reservePerEvaluation: 0.01 });
    const { evaluationId } = await requestEvaluation();
    const fence = await claim(evaluationId);
    await expect(
      tasks.beginSemanticOperation({ evaluationId, fence, attempt: pending(0.07, { ...terraPricing, currency: "EUR" }) }),
    ).rejects.toMatchObject({ reason: "CURRENCY_MISMATCH" });
    const first = await tasks.beginSemanticOperation({ evaluationId, fence, attempt: pending(0.07) });
    // A pre-migration-32 style attempt: no worst case recorded.
    await database.semanticOperationAttempt.update({ where: { id: first.attemptId }, data: { worstCaseCost: null } });
    await expect(tasks.beginSemanticOperation({ evaluationId, fence, attempt: pending(0.07) })).rejects.toMatchObject({
      reason: "UNBOUNDED_CHARGE",
    });
    expect(await database.semanticOperationAttempt.count({ where: { evaluationId } })).toBe(1);
  });

  it("serializes concurrent sends of two evaluations so they cannot both pass a ceiling that fits only one", async () => {
    await setBudget({ amount: 1, reservePerEvaluation: 0.01 });
    const one = await requestEvaluation();
    const two = await requestEvaluation();
    const fenceOne = await claim(one.evaluationId);
    const fenceTwo = await claim(two.evaluationId);
    // Either order: 0.01 (other's reservation) + 0.07 = 0.08 fits; the
    // second then sees the first's 0.07 in flight: 0.07 + 0.07 = 0.14 > 0.1.
    await setBudget({ amount: 0.1, reservePerEvaluation: 0.01 });
    const results = await Promise.allSettled([
      tasks.beginSemanticOperation({ evaluationId: one.evaluationId, fence: fenceOne, attempt: pending(0.07) }),
      tasks.beginSemanticOperation({ evaluationId: two.evaluationId, fence: fenceTwo, attempt: pending(0.07) }),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toBeInstanceOf(SpendingCeilingReachedError);
    expect(
      await database.semanticOperationAttempt.count({ where: { evaluationId: { in: [one.evaluationId, two.evaluationId] } } }),
    ).toBe(1);
  });
});
