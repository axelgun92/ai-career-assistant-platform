import {
  EvaluationOwnershipLostError,
  evaluationTaskSchema,
  semanticOperationAttemptRecordSchema,
  type DomainEvaluatorDefinition,
  type EvaluationTaskFence,
  type EvaluationTaskRepository,
  type JsonValue,
  type PendingSemanticOperationAttemptRecord,
  type SemanticOperationAttempt,
  SemanticOperationPersistenceError,
  SpendingCeilingReachedError,
} from "@ai-career/evaluation";
import { Prisma } from "../generated/prisma/client";
import { randomUUID } from "node:crypto";
import { getDatabaseClient } from "./client";
import { originatingVersion } from "./manual-opportunity-repository";
import { PrismaBudgetRepository } from "./budget-repository";
import { PrismaEvaluationAdmissionRepository, takeAdmissionLock } from "./evaluation-admission-repository";
import {
  AcceptanceSpendGuardError,
  acceptanceSpendGuardSwitch,
  guardLocalAcceptanceSpend,
} from "./live-acceptance-spend-guard";

function asInputJson(value: JsonValue | unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function persistenceCategory(error: unknown) {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : null;
  if (code === "P2002") return "UNIQUE_CONSTRAINT" as const;
  if (code === "P2003") return "FOREIGN_KEY_CONSTRAINT" as const;
  if (code === "P2011") return "NULL_CONSTRAINT" as const;
  if (code === "P2000") return "VALUE_CONSTRAINT" as const;
  if (code === "P2028") return "TRANSACTION_FAILURE" as const;
  if (code?.startsWith("P1")) return "DATABASE_UNAVAILABLE" as const;
  return "UNKNOWN_DATABASE_ERROR" as const;
}

export interface EnqueueEvaluationInput {
  opportunityId: string;
  userProfileId: string;
  userProfileVersion: number;
  evaluator: DomainEvaluatorDefinition<unknown, unknown>;
  executionMetadata: Record<string, JsonValue>;
  maxAttempts: number;
}

export class AdmissionNotConsumableError extends Error {
  constructor(readonly admissionId: string) {
    super("The evaluation admission was already used or abandoned");
    this.name = "AdmissionNotConsumableError";
  }
}

async function createEvaluationAndTask(
  transaction: Prisma.TransactionClient,
  input: EnqueueEvaluationInput,
) {
  const version = await originatingVersion(transaction, input.opportunityId);
  const evaluation = await transaction.evaluation.create({
    data: {
      opportunityId: input.opportunityId,
      // Bound to the version being evaluated (Core TDD §51, v1.15).
      sourceRecordId: version?.currentId ?? null,
      userProfileId: input.userProfileId,
      domain: input.evaluator.domain,
      evaluationVersion: input.evaluator.evaluationVersion,
      domainVersion: input.evaluator.domainVersion,
      ruleVersion: input.evaluator.ruleVersion,
      promptVersion: input.evaluator.promptVersion,
      userProfileVersion: input.userProfileVersion,
      executionMetadata: asInputJson(input.executionMetadata),
      stageResults: {
        create: input.evaluator.stages.map((stage, position) => ({
          stageId: stage.id,
          position,
          stageVersion: stage.version,
          ruleVersion: stage.ruleVersion,
          promptVersion: stage.promptVersion,
        })),
      },
    },
    select: { id: true },
  });
  return transaction.evaluationTask.create({
    data: {
      evaluationId: evaluation.id,
      maxAttempts: input.maxAttempts,
      availableAt: new Date(),
    },
  });
}

// Locks the task row and confirms the claim still owns it (November 30,
// 2026): RUNNING under the same claim number for this evaluation. Renews the
// claim's lease when leaseSeconds is set. Throws EvaluationOwnershipLostError
// otherwise, so the caller's transaction writes nothing.
export async function lockOwnedTask(
  transaction: Prisma.TransactionClient,
  input: { fence: EvaluationTaskFence; evaluationId?: string; now?: Date },
) {
  const rows = await transaction.$queryRaw<Array<{ id: string; evaluationId: string }>>(Prisma.sql`
    SELECT "id", "evaluationId"
    FROM "EvaluationTask"
    WHERE "id" = ${input.fence.taskId}::uuid
      AND "attempt" = ${input.fence.claimAttempt}
      AND "status" = 'RUNNING'
    FOR UPDATE
  `);
  const owned = rows[0];
  if (!owned || (input.evaluationId !== undefined && owned.evaluationId !== input.evaluationId)) {
    throw new EvaluationOwnershipLostError(input.fence.taskId);
  }
  if (input.fence.leaseSeconds !== null) {
    const now = input.now ?? new Date();
    await transaction.evaluationTask.update({
      where: { id: owned.id },
      data: { leaseExpiresAt: new Date(now.getTime() + input.fence.leaseSeconds * 1_000) },
    });
  }
  return owned;
}

// Attempts recorded before their send whose outcome was never written
// become SEND_AMBIGUOUS (November 30, 2026): the request may have been
// processed and billed, so it is never sent again automatically. Returns how
// many were converted.
async function markInFlightAttemptsAmbiguous(
  transaction: Prisma.TransactionClient,
  evaluationId: string,
) {
  const converted = await transaction.semanticOperationAttempt.updateMany({
    where: { evaluationId, status: "IN_FLIGHT" },
    data: {
      status: "SEND_AMBIGUOUS",
      errorCode: "PROVIDER_SEND_UNCONFIRMED",
      errorMessage: "No provider response was recorded for this sent request; whether it was processed is unknown",
    },
  });
  return converted.count;
}

// A task's terminal failure ends its evaluation the same way, in the same
// transaction (November 30, 2026): running stages and a queued or running
// evaluation become FAILED with the task's reason. A completed evaluation
// is never changed.
async function failEvaluationWithTask(
  transaction: Prisma.TransactionClient,
  input: { evaluationId: string; code: string; message: string; now: Date },
) {
  await transaction.stageResult.updateMany({
    where: { evaluationId: input.evaluationId, status: "RUNNING" },
    data: {
      status: "FAILED",
      retryable: false,
      failureCode: input.code,
      errorMessage: input.message,
      completedAt: input.now,
    },
  });
  await transaction.evaluation.updateMany({
    where: { id: input.evaluationId, status: { in: ["PENDING", "RUNNING"] } },
    data: { status: "FAILED", errorMessage: input.message, completedAt: input.now },
  });
}

// The pricing row an attempt is recorded against, created when first used;
// a stored row with the same identity but other prices is refused.
async function pricingRecordId(
  transaction: Prisma.TransactionClient,
  pricing: SemanticOperationAttempt["pricingConfiguration"],
) {
  await transaction.$executeRaw(Prisma.sql`
    INSERT INTO "AiModelPricingConfiguration" (
      "id",
      "provider",
      "model",
      "version",
      "currency",
      "inputCostPerMillionTokens",
      "cachedInputCostPerMillionTokens",
      "outputCostPerMillionTokens",
      "cacheWriteCostPerMillionTokens",
      "longContextThresholdTokens",
      "longContextInputMultiplier",
      "longContextOutputMultiplier",
      "effectiveFrom",
      "effectiveTo"
    ) VALUES (
      ${randomUUID()}::uuid,
      ${pricing.provider},
      ${pricing.model},
      ${pricing.version},
      ${pricing.currency},
      ${pricing.inputCostPerMillionTokens}::numeric,
      ${pricing.cachedInputCostPerMillionTokens}::numeric,
      ${pricing.outputCostPerMillionTokens}::numeric,
      ${pricing.cacheWriteCostPerMillionTokens ?? null}::numeric,
      ${pricing.longContextThresholdTokens}::integer,
      ${pricing.longContextInputMultiplier}::numeric,
      ${pricing.longContextOutputMultiplier}::numeric,
      ${pricing.effectiveFrom.toISOString()}::timestamptz,
      ${pricing.effectiveTo?.toISOString() ?? null}::timestamptz
    )
    ON CONFLICT ("provider", "model", "version") DO NOTHING
  `);
  const pricingRecords = await transaction.$queryRaw<
    Array<{ id: string; matches: boolean }>
  >(Prisma.sql`
    SELECT (
      "currency" = ${pricing.currency}
      AND "inputCostPerMillionTokens" =
        ${pricing.inputCostPerMillionTokens}::numeric
      AND "cachedInputCostPerMillionTokens" =
        ${pricing.cachedInputCostPerMillionTokens}::numeric
      AND "outputCostPerMillionTokens" =
        ${pricing.outputCostPerMillionTokens}::numeric
      AND "cacheWriteCostPerMillionTokens" IS NOT DISTINCT FROM
        ${pricing.cacheWriteCostPerMillionTokens ?? null}::numeric
      AND "longContextThresholdTokens" IS NOT DISTINCT FROM
        ${pricing.longContextThresholdTokens}::integer
      AND "longContextInputMultiplier" =
        ${pricing.longContextInputMultiplier}::numeric
      AND "longContextOutputMultiplier" =
        ${pricing.longContextOutputMultiplier}::numeric
      AND "effectiveFrom" =
        ${pricing.effectiveFrom.toISOString()}::timestamptz
      AND "effectiveTo" IS NOT DISTINCT FROM
        ${pricing.effectiveTo?.toISOString() ?? null}::timestamptz
    ) AS "matches", "id"::text
    FROM "AiModelPricingConfiguration"
    WHERE "provider" = ${pricing.provider}
      AND "model" = ${pricing.model}
      AND "version" = ${pricing.version}
  `);
  const pricingRecord = pricingRecords[0];
  if (!pricingRecord || pricingRecord.matches !== true) {
    throw new SemanticOperationPersistenceError("PRICING_CONFIGURATION_MISMATCH");
  }
  return pricingRecord.id;
}

// What every attempt row records about its evaluation.
async function attemptContext(transaction: Prisma.TransactionClient, evaluationId: string) {
  const evaluation = await transaction.evaluation.findUniqueOrThrow({
    where: { id: evaluationId },
    select: {
      opportunityId: true,
      domain: true,
      sourceRecordId: true,
      sourceRecord: { select: { source: true } },
      opportunity: {
        select: {
          source: true,
          sourceRecords: {
            // The first source record by (createdAt, id), as originatingVersion.
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: { id: true, source: true },
            take: 1,
          },
        },
      },
    },
  });
  return {
    opportunityId: evaluation.opportunityId,
    domain: evaluation.domain,
    // The version this evaluation is bound to; an evaluation from before the
    // binding evaluated the first source record.
    sourceRecordId: evaluation.sourceRecordId ?? evaluation.opportunity.sourceRecords[0]?.id ?? null,
    jobSource:
      evaluation.sourceRecord?.source ??
      evaluation.opportunity.sourceRecords[0]?.source ??
      evaluation.opportunity.source,
  };
}

async function nextAttemptNumber(transaction: Prisma.TransactionClient, evaluationId: string, operationId: string) {
  const latest = await transaction.semanticOperationAttempt.aggregate({
    where: { evaluationId, operationId },
    _max: { attempt: true },
  });
  return (latest._max.attempt ?? 0) + 1;
}

export class PrismaEvaluationTaskRepository implements EvaluationTaskRepository {
  private readonly database = getDatabaseClient();
  private readonly budgets = new PrismaBudgetRepository();

  async enqueue(input: EnqueueEvaluationInput) {
    const task = await this.database.$transaction((transaction) =>
      createEvaluationAndTask(transaction, input),
    );
    return evaluationTaskSchema.parse(task);
  }

  // Product request path only. Creates exactly what enqueue() creates and, in
  // the same transaction, consumes one live EvaluationAdmission. If the
  // admission was already consumed or abandoned, the transaction rolls back,
  // so an abandoned admission can never produce an Evaluation.
  async enqueueAdmitted(input: EnqueueEvaluationInput & { admissionId: string }) {
    const task = await this.database.$transaction((transaction) => this.enqueueAdmittedIn(transaction, input));
    return evaluationTaskSchema.parse(task);
  }

  // The same work inside a caller's transaction (November 26, 2026): bulk
  // admission creates every evaluation and task, and consumes every
  // admission, in the one transaction that admitted them, so the whole batch
  // commits or rolls back together. Identical to enqueueAdmitted otherwise
  // (the same evaluation, bound to the same listing version).
  async enqueueAdmittedIn(transaction: Prisma.TransactionClient, input: EnqueueEvaluationInput & { admissionId: string }) {
    const created = await createEvaluationAndTask(transaction, input);
    const consumed = await transaction.evaluationAdmission.updateMany({
      where: { id: input.admissionId, evaluationId: null, abandonedAt: null },
      data: { evaluationId: created.evaluationId, attachedAt: new Date() },
    });
    if (consumed.count !== 1) throw new AdmissionNotConsumableError(input.admissionId);
    return evaluationTaskSchema.parse(created);
  }

  // Operator cancellation only, before the first claim. Use admission's
  // lock order, then the exact row claimNext locks. The winner either
  // commits a terminal task or a claim; the loser cannot do both.
  async cancelUnclaimed(input: { evaluationId: string; actor: string; reason: string }) {
    const actor = input.actor.trim();
    const reason = input.reason.trim();
    if (!actor || actor.length > 80 || !reason || reason.length > 240 ||
      /[\p{Cc}\p{Zl}\p{Zp}]/u.test(actor + reason)) {
      throw new Error("Cancellation requires a short, single-line actor and reason");
    }
    const code = "EVALUATION_CANCELLED_BEFORE_CLAIM";
    const message = `Cancelled before claim by ${actor}: ${reason}`;

    return new PrismaEvaluationAdmissionRepository().withAdmissionLock(async (transaction) => {
      const [locked] = await transaction.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "EvaluationTask"
        WHERE "evaluationId" = ${input.evaluationId}::uuid
        FOR UPDATE
      `;
      if (!locked) return { outcome: "TASK_NOT_FOUND" as const };
      const task = await transaction.evaluationTask.findUniqueOrThrow({ where: { id: locked.id } });
      if (task.status === "FAILED" && task.errorCode === code) {
        return { outcome: "ALREADY_CANCELLED" as const, taskId: task.id };
      }
      if (task.status !== "PENDING" || task.attempt !== 0 || task.claimedAt ||
        task.leaseExpiresAt || task.startedAt || task.completedAt) {
        return { outcome: "NOT_ELIGIBLE" as const, taskId: task.id };
      }

      const now = new Date();
      const updated = await transaction.evaluation.updateMany({
        where: {
          id: task.evaluationId,
          status: "PENDING",
          startedAt: null,
          completedAt: null,
          admission: { is: { attachedAt: { not: null }, abandonedAt: null } },
          semanticOperations: { none: {} },
          stageResults: { none: { status: { not: "PENDING" } } },
          recommendation: { is: null },
        },
        data: { status: "FAILED", completedAt: now, errorMessage: message },
      });
      if (updated.count !== 1) return { outcome: "NOT_ELIGIBLE" as const, taskId: task.id };

      // FAILED is the existing terminal non-success status. The task code,
      // actor and reason distinguish cancellation from execution failure.
      // A terminal task with zero attempts no longer holds budget. Keep
      // the original immutable admission and reservation as history.
      await transaction.evaluationTask.update({
        where: { id: task.id },
        data: { status: "FAILED", completedAt: now, errorCode: code, errorMessage: message },
      });
      return { outcome: "CANCELLED" as const, taskId: task.id };
    });
  }

  // Claims the oldest runnable task: a queued one, or a running one whose
  // lease expired (a reclaim). A reclaim first turns the interrupted claim's
  // unconfirmed sends into SEND_AMBIGUOUS (November 30, 2026); an evaluation
  // with any of them is never resumed (that would send again): it fails, with
  // its task, as PROVIDER_SEND_AMBIGUOUS, and the next candidate is tried.
  // Otherwise its interrupted stages become retryable and it is claimed under
  // a new claim number, which fences the interrupted claim out.
  async claimNext(input: { leaseSeconds: number }) {
    const claimTime = new Date();
    return this.database.$transaction(async (transaction) => {
      for (let candidateIndex = 0; candidateIndex < 25; candidateIndex += 1) {
        const candidates = await transaction.$queryRaw<Array<{ id: string }>>(
          Prisma.sql`
            SELECT "id"
            FROM "EvaluationTask"
            WHERE "attempt" < "maxAttempts"
              AND (
                ("status" = 'PENDING' AND "availableAt" <= ${claimTime})
                OR ("status" = 'RUNNING' AND "leaseExpiresAt" < ${claimTime})
              )
            ORDER BY "createdAt" ASC
            FOR UPDATE SKIP LOCKED
            LIMIT 1
          `,
        );
        const candidate = candidates[0];
        if (!candidate) return null;
        const existing = await transaction.evaluationTask.findUniqueOrThrow({
          where: { id: candidate.id },
        });

        const ambiguous = await markInFlightAttemptsAmbiguous(transaction, existing.evaluationId);
        if (ambiguous > 0) {
          const message =
            "A provider request was sent but no response was recorded before the worker stopped; it is not sent again. Resolve its charge with pnpm evaluator:resolve-attempt.";
          await failEvaluationWithTask(transaction, {
            evaluationId: existing.evaluationId,
            code: "PROVIDER_SEND_AMBIGUOUS",
            message,
            now: claimTime,
          });
          await transaction.evaluationTask.update({
            where: { id: existing.id },
            data: {
              status: "FAILED",
              completedAt: claimTime,
              leaseExpiresAt: null,
              errorCode: "PROVIDER_SEND_AMBIGUOUS",
              errorMessage: message,
            },
          });
          continue;
        }

        const interruptedStages = await transaction.stageResult.updateMany({
          where: { evaluationId: existing.evaluationId, status: "RUNNING" },
          data: {
            status: "FAILED",
            retryable: true,
            failureCode: "WORKER_INTERRUPTED",
            errorMessage: "Worker execution ended before the stage completed",
            completedAt: claimTime,
          },
        });
        if (interruptedStages.count > 0) {
          await transaction.evaluation.update({
            where: { id: existing.evaluationId },
            data: {
              status: "PENDING",
              errorMessage: "Worker execution was interrupted and reclaimed",
              completedAt: null,
            },
          });
        }

        const now = claimTime;
        const leaseExpiresAt = new Date(now.getTime() + input.leaseSeconds * 1_000);
        const claimed = await transaction.evaluationTask.update({
          where: { id: existing.id },
          data: {
            status: "RUNNING",
            attempt: { increment: 1 },
            claimedAt: now,
            leaseExpiresAt,
            startedAt: existing.startedAt ?? now,
            completedAt: null,
            errorCode: null,
            errorMessage: null,
          },
        });
        return evaluationTaskSchema.parse(claimed);
      }
      return null;
    });
  }

  // Worker-owned recovery for tasks orphaned on their final attempt: RUNNING,
  // lease expired, and no attempts left, so claimNext can never pick them up
  // again. They become FAILED (EVALUATION_LEASE_EXPIRED) with their running
  // stages and evaluation. Only the evaluation worker that holds the
  // single-worker lock calls this, and only while it has no task in flight,
  // so it can never fail a run that is still executing. claimNext, complete
  // and fail are unchanged.
  async failExpiredExhaustedTasks(now: Date = new Date()): Promise<string[]> {
    return this.database.$transaction(async (transaction) => {
      const orphaned = await transaction.$queryRaw<Array<{ id: string; evaluationId: string }>>(
        Prisma.sql`
          SELECT "id", "evaluationId"
          FROM "EvaluationTask"
          WHERE "status" = 'RUNNING'
            AND "leaseExpiresAt" < ${now}
            AND "attempt" >= "maxAttempts"
          FOR UPDATE SKIP LOCKED
        `,
      );
      for (const task of orphaned) {
        // Unconfirmed sends of the expired claim stay accounted as
        // ambiguous (November 30, 2026).
        await markInFlightAttemptsAmbiguous(transaction, task.evaluationId);
        await transaction.stageResult.updateMany({
          where: { evaluationId: task.evaluationId, status: "RUNNING" },
          data: {
            status: "FAILED",
            retryable: false,
            failureCode: "WORKER_INTERRUPTED",
            errorMessage: "Worker execution ended before the stage completed",
            completedAt: now,
          },
        });
        await transaction.evaluation.updateMany({
          where: { id: task.evaluationId, status: { in: ["PENDING", "RUNNING"] } },
          data: {
            status: "FAILED",
            errorMessage: "The evaluation worker lease expired after the final attempt",
            completedAt: now,
          },
        });
        await transaction.evaluationTask.updateMany({
          where: { id: task.id, status: "RUNNING", leaseExpiresAt: { lt: now } },
          data: {
            status: "FAILED",
            completedAt: now,
            leaseExpiresAt: null,
            errorCode: "EVALUATION_LEASE_EXPIRED",
            errorMessage: "The evaluation worker lease expired after the final attempt",
          },
        });
      }
      return orphaned.map((task) => task.evaluationId);
    });
  }

  // Read-only queue figures for operational checks (pnpm doctor).
  async queueSnapshot(now: Date = new Date()) {
    return readQueueSnapshot(this.database, now);
  }

  // With claimAttempt, only the claim that owns the task completes it; a
  // superseded claim changes nothing (November 30, 2026).
  async complete(taskId: string, claimAttempt?: number) {
    const completedAt = new Date();
    const updated = await this.database.evaluationTask.updateMany({
      where: {
        id: taskId,
        ...(claimAttempt === undefined ? {} : { attempt: claimAttempt, status: "RUNNING" as const }),
      },
      data: {
        status: "COMPLETED",
        completedAt,
        leaseExpiresAt: null,
        errorCode: null,
        errorMessage: null,
      },
    });
    const task = await this.database.evaluationTask.findUniqueOrThrow({ where: { id: taskId } });
    if (updated.count === 0 && claimAttempt === undefined) throw new Error("Evaluation task does not exist");
    return evaluationTaskSchema.parse(task);
  }

  // A retryable failure with attempts left requeues the task, unless the
  // failed claim left an unconfirmed send (that would be sent again). Any
  // other failure is terminal for the task and, in the same transaction, its
  // evaluation (November 30, 2026: the task and evaluation can no longer
  // disagree). With claimAttempt, a superseded claim changes nothing.
  async fail(input: {
    taskId: string;
    code: string;
    message: string;
    retryable: boolean;
    claimAttempt?: number;
  }) {
    const task = await this.database.$transaction(async (transaction) => {
      await transaction.$queryRaw(Prisma.sql`
        SELECT "id" FROM "EvaluationTask" WHERE "id" = ${input.taskId}::uuid FOR UPDATE
      `);
      const current = await transaction.evaluationTask.findUniqueOrThrow({
        where: { id: input.taskId },
      });
      if (
        input.claimAttempt !== undefined &&
        (current.attempt !== input.claimAttempt || current.status !== "RUNNING")
      ) {
        return current;
      }
      const now = new Date();
      const ambiguous = await markInFlightAttemptsAmbiguous(transaction, current.evaluationId);
      const retry = input.retryable && current.attempt < current.maxAttempts && ambiguous === 0;
      if (retry) {
        return transaction.evaluationTask.update({
          where: { id: input.taskId },
          data: {
            status: "PENDING",
            availableAt: now,
            claimedAt: null,
            leaseExpiresAt: null,
            errorCode: input.code,
            errorMessage: input.message,
          },
        });
      }
      await failEvaluationWithTask(transaction, {
        evaluationId: current.evaluationId,
        code: input.code,
        message: input.message,
        now,
      });
      return transaction.evaluationTask.update({
        where: { id: input.taskId },
        data: {
          status: "FAILED",
          completedAt: now,
          leaseExpiresAt: null,
          errorCode: input.code,
          errorMessage: input.message,
        },
      });
    });
    return evaluationTaskSchema.parse(task);
  }

  async getByEvaluationId(evaluationId: string) {
    const task = await this.database.evaluationTask.findUnique({
      where: { evaluationId },
    });
    return task ? evaluationTaskSchema.parse(task) : null;
  }

  // One finished attempt, written after its call (recorders without durable
  // send state; the worker uses begin/finish below).
  async recordSemanticOperation(
    evaluationId: string,
    attempt: SemanticOperationAttempt,
  ) {
    try {
      await this.database.$transaction(async (transaction) => {
        const context = await attemptContext(transaction, evaluationId);
        const pricingConfigurationId = await pricingRecordId(transaction, attempt.pricingConfiguration);
        await transaction.semanticOperationAttempt.create({
          data: {
            evaluationId,
            ...context,
            operationId: attempt.operationId,
            promptVersion: attempt.promptVersion,
            attempt: await nextAttemptNumber(transaction, evaluationId, attempt.operationId),
            provider: attempt.provider,
            model: attempt.model,
            status: attempt.status,
            inputTokens: attempt.usage.inputTokens,
            outputTokens: attempt.usage.outputTokens,
            cachedInputTokens: attempt.usage.cachedInputTokens,
            cacheWriteInputTokens: attempt.usage.cacheWriteInputTokens ?? null,
            reasoningTokens: attempt.usage.reasoningTokens,
            totalTokens: attempt.usage.totalTokens,
            estimatedCost: attempt.estimatedCost,
            pricingConfigurationId,
            durationMs: attempt.durationMs,
            providerRequestId: attempt.providerRequestId,
            errorCode: attempt.errorCode,
            errorMessage: attempt.errorMessage,
          },
        });
      });
    } catch (error) {
      if (error instanceof SemanticOperationPersistenceError) throw error;
      throw new SemanticOperationPersistenceError(persistenceCategory(error));
    }
  }

  // Durable send state (November 30, 2026). Commits the attempt IN_FLIGHT
  // before its request is sent, in one transaction with the ownership check
  // and lease renewal of the claim sending it: a superseded claim gets
  // EvaluationOwnershipLostError and nothing is written or sent.
  async beginSemanticOperation(input: {
    evaluationId: string;
    fence: EvaluationTaskFence;
    attempt: PendingSemanticOperationAttemptRecord;
  }) {
    const localAcceptanceGuard = process.env[acceptanceSpendGuardSwitch] === "1";
    try {
      return await this.database.$transaction(async (transaction) => {
        const now = new Date();
        // Pre-send spending ceiling (December 1, 2026): under the admission
        // lock (taken before the task row lock, the order admission uses),
        // the request is sent only if its worst case keeps the month's
        // exposure within the enforced budget. A refusal writes nothing.
        await takeAdmissionLock(transaction);
        await lockOwnedTask(transaction, { fence: input.fence, evaluationId: input.evaluationId, now });
        if (localAcceptanceGuard) {
          await guardLocalAcceptanceSpend(transaction, input.attempt);
        }
        const ceiling = await this.budgets.presendCeiling({
          evaluationId: input.evaluationId,
          requestWorstCase: input.attempt.worstCaseCost,
          requestCurrency: input.attempt.pricingConfiguration.currency,
          now,
          transaction,
        });
        if (ceiling && !ceiling.allowed) {
          throw new SpendingCeilingReachedError(ceiling.reason, {
            projected: ceiling.projected,
            amount: ceiling.amount,
            currency: ceiling.currency,
          });
        }
        const context = await attemptContext(transaction, input.evaluationId);
        const pricingConfigurationId = await pricingRecordId(transaction, input.attempt.pricingConfiguration);
        const attempt = await nextAttemptNumber(transaction, input.evaluationId, input.attempt.operationId);
        const created = await transaction.semanticOperationAttempt.create({
          data: {
            evaluationId: input.evaluationId,
            ...context,
            operationId: input.attempt.operationId,
            promptVersion: input.attempt.promptVersion,
            attempt,
            provider: input.attempt.provider,
            model: input.attempt.model,
            status: "IN_FLIGHT",
            pricingConfigurationId,
            durationMs: null,
            claimAttempt: input.fence.claimAttempt,
            sentAt: now,
            maximumOutputTokens: input.attempt.maximumOutputTokens,
            requestInputBytes: input.attempt.requestInputBytes,
            worstCaseCost: input.attempt.worstCaseCost,
          },
          select: { id: true },
        });
        return { attemptId: created.id, attempt };
      }, {
        maxWait: 15_000,
        timeout: 30_000,
        ...(localAcceptanceGuard
          ? { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }
          : {}),
      });
    } catch (error) {
      if (error instanceof AcceptanceSpendGuardError) {
        console.warn("[local-acceptance]", error.message);
      }
      if (error instanceof EvaluationOwnershipLostError) throw error;
      if (error instanceof SpendingCeilingReachedError) throw error;
      if (error instanceof SemanticOperationPersistenceError) throw error;
      throw new SemanticOperationPersistenceError(persistenceCategory(error));
    }
  }

  // Records an attempt's outcome on its own pre-send record. A late response
  // for a claim that lost the task still records what the provider reported
  // for that attempt (accurate accounting); it never changes stage or
  // evaluation results. An attempt whose charge was already resolved is
  // never overwritten.
  async finishSemanticOperation(input: { attemptId: string; attempt: SemanticOperationAttempt }) {
    try {
      await this.database.semanticOperationAttempt.updateMany({
        where: { id: input.attemptId, status: { in: ["IN_FLIGHT", "SEND_AMBIGUOUS"] }, resolution: null },
        data: {
          status: input.attempt.status,
          inputTokens: input.attempt.usage.inputTokens,
          outputTokens: input.attempt.usage.outputTokens,
          cachedInputTokens: input.attempt.usage.cachedInputTokens,
          cacheWriteInputTokens: input.attempt.usage.cacheWriteInputTokens ?? null,
          reasoningTokens: input.attempt.usage.reasoningTokens,
          totalTokens: input.attempt.usage.totalTokens,
          estimatedCost: input.attempt.estimatedCost,
          durationMs: input.attempt.durationMs,
          providerRequestId: input.attempt.providerRequestId,
          errorCode: input.attempt.errorCode,
          errorMessage: input.attempt.errorMessage,
        },
      });
    } catch (error) {
      throw new SemanticOperationPersistenceError(persistenceCategory(error));
    }
  }

  async listSemanticOperations(evaluationId: string) {
    const records = await this.database.semanticOperationAttempt.findMany({
      where: { evaluationId },
      orderBy: [{ createdAt: "asc" }, { attempt: "asc" }],
      include: { pricingConfiguration: true },
    });
    return records.map((record) =>
      semanticOperationAttemptRecordSchema.parse({
        id: record.id,
        evaluationId: record.evaluationId,
        opportunityId: record.opportunityId,
        domain: record.domain,
        sourceRecordId: record.sourceRecordId,
        jobSource: record.jobSource,
        operationId: record.operationId,
        promptVersion: record.promptVersion,
        attempt: record.attempt,
        provider: record.provider,
        model: record.model,
        status: record.status,
        inputTokens: record.inputTokens,
        outputTokens: record.outputTokens,
        cachedInputTokens: record.cachedInputTokens,
        reasoningTokens: record.reasoningTokens,
        totalTokens: record.totalTokens,
        estimatedCost: record.estimatedCost?.toNumber() ?? null,
        pricingConfigurationVersion:
          record.pricingConfiguration?.version ?? null,
        pricingCurrency: record.pricingConfiguration?.currency ?? null,
        durationMs: record.durationMs,
        providerRequestId: record.providerRequestId,
        errorCode: record.errorCode,
        errorMessage: record.errorMessage,
        createdAt: record.createdAt,
      }),
    );
  }
}

export interface QueueSnapshot {
  pending: number;
  oldestPendingAt: Date | null;
  running: number;
  // RUNNING with an expired lease and attempts left: claimNext reclaims them.
  expiredReclaimable: number;
  // RUNNING with an expired lease and no attempts left: worker recovery fails them.
  expiredExhausted: number;
  // Queued or running work by the execution-policy label it was queued with
  // (null for evaluations queued before policies were recorded), so a
  // deployment can see work that the new policy will fail closed.
  activePolicyVersions: Array<{ version: string | null; count: number }>;
}

// One read-only SELECT; usable with any client that supports $queryRaw.
export async function readQueueSnapshot(
  client: { $queryRaw: ReturnType<typeof getDatabaseClient>["$queryRaw"] },
  now: Date = new Date(),
): Promise<QueueSnapshot> {
  const [row] = await client.$queryRaw<QueueSnapshot[]>(Prisma.sql`
    SELECT
      COUNT(*) FILTER (WHERE "status" = 'PENDING')::int AS "pending",
      MIN("createdAt") FILTER (WHERE "status" = 'PENDING') AS "oldestPendingAt",
      COUNT(*) FILTER (WHERE "status" = 'RUNNING')::int AS "running",
      COUNT(*) FILTER (WHERE "status" = 'RUNNING' AND "leaseExpiresAt" < ${now} AND "attempt" < "maxAttempts")::int AS "expiredReclaimable",
      COUNT(*) FILTER (WHERE "status" = 'RUNNING' AND "leaseExpiresAt" < ${now} AND "attempt" >= "maxAttempts")::int AS "expiredExhausted"
    FROM "EvaluationTask"
  `);
  const versions = await client.$queryRaw<Array<{ version: string | null; count: number }>>(Prisma.sql`
    SELECT e."executionMetadata"->>'semanticExecutionPolicyVersion' AS "version", COUNT(*)::int AS "count"
    FROM "EvaluationTask" t
    JOIN "Evaluation" e ON e."id" = t."evaluationId"
    WHERE t."status" IN ('PENDING', 'RUNNING')
    GROUP BY 1
    ORDER BY 1 NULLS FIRST
  `);
  return {
    pending: row?.pending ?? 0,
    oldestPendingAt: row?.oldestPendingAt ?? null,
    running: row?.running ?? 0,
    expiredReclaimable: row?.expiredReclaimable ?? 0,
    expiredExhausted: row?.expiredExhausted ?? 0,
    activePolicyVersions: versions.map((item) => ({ version: item.version, count: Number(item.count) })),
  };
}
