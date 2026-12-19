import { z } from "zod";
import type { DomainEvaluatorDefinition, JsonValue } from "./contracts";
import type { SemanticOperationAttempt } from "./semantic-executor";

const requiredText = z.string().trim().min(1);

export const evaluationTaskSchema = z
  .object({
    id: z.uuid(),
    evaluationId: z.uuid(),
    status: z.enum(["PENDING", "RUNNING", "COMPLETED", "FAILED"]),
    attempt: z.number().int().nonnegative(),
    maxAttempts: z.number().int().positive(),
    availableAt: z.coerce.date(),
    claimedAt: z.coerce.date().nullable(),
    leaseExpiresAt: z.coerce.date().nullable(),
    startedAt: z.coerce.date().nullable(),
    completedAt: z.coerce.date().nullable(),
    errorCode: requiredText.nullable(),
    errorMessage: requiredText.nullable(),
    createdAt: z.coerce.date(),
    updatedAt: z.coerce.date(),
  })
  .strict();

export const semanticOperationAttemptRecordSchema = z
  .object({
    id: z.uuid(),
    evaluationId: z.uuid(),
    opportunityId: z.uuid(),
    domain: requiredText,
    sourceRecordId: z.uuid().nullable(),
    jobSource: requiredText.nullable(),
    operationId: requiredText,
    promptVersion: requiredText,
    attempt: z.number().int().positive(),
    provider: requiredText,
    model: requiredText,
    status: z.enum([
      "SUCCESS",
      "VALIDATION_FAILURE",
      "PROVIDER_FAILURE",
      "TIMEOUT",
      "IN_FLIGHT",
      "SEND_AMBIGUOUS",
    ]),
    inputTokens: z.number().int().nonnegative().nullable(),
    outputTokens: z.number().int().nonnegative().nullable(),
    cachedInputTokens: z.number().int().nonnegative().nullable(),
    reasoningTokens: z.number().int().nonnegative().nullable(),
    totalTokens: z.number().int().nonnegative().nullable(),
    estimatedCost: z.number().finite().nonnegative().nullable(),
    pricingConfigurationVersion: requiredText.nullable(),
    pricingCurrency: requiredText.nullable(),
    durationMs: z.number().int().nonnegative().nullable(),
    providerRequestId: requiredText.nullable(),
    errorCode: requiredText.nullable(),
    errorMessage: requiredText.nullable(),
    createdAt: z.coerce.date(),
  })
  .strict();

// The fencing identity of one worker claim (November 30, 2026): the task
// and its claim number (EvaluationTask.attempt, incremented by every claim).
// Every write made for a task, and every provider send, is conditional on
// the task still being RUNNING under this claim; leaseSeconds, when set,
// renews the lease with each such write.
export interface EvaluationTaskFence {
  taskId: string;
  claimAttempt: number;
  leaseSeconds: number | null;
}

// An attempt about to be sent, as recorded durably before the send.
export interface PendingSemanticOperationAttemptRecord {
  operationId: string;
  promptVersion: string;
  provider: "openai";
  model: string;
  pricingConfiguration: SemanticOperationAttempt["pricingConfiguration"];
  maximumOutputTokens: number;
  requestInputBytes: number;
  worstCaseCost: number;
}

export interface EvaluationTaskRepository {
  enqueue(input: {
    opportunityId: string;
    userProfileId: string;
    userProfileVersion: number;
    evaluator: DomainEvaluatorDefinition<unknown, unknown>;
    executionMetadata: Record<string, JsonValue>;
    maxAttempts: number;
  }): Promise<EvaluationTask>;
  claimNext(input: { leaseSeconds: number }): Promise<EvaluationTask | null>;
  // With claimAttempt, only the owning claim can complete or fail the task;
  // a superseded claim changes nothing and gets the task as it stands.
  complete(taskId: string, claimAttempt?: number): Promise<EvaluationTask>;
  fail(input: {
    taskId: string;
    code: string;
    message: string;
    retryable: boolean;
    claimAttempt?: number;
  }): Promise<EvaluationTask>;
  getByEvaluationId(evaluationId: string): Promise<EvaluationTask | null>;
  recordSemanticOperation(
    evaluationId: string,
    attempt: SemanticOperationAttempt,
  ): Promise<void>;
  // Durable send state (November 30, 2026). beginSemanticOperation commits
  // an IN_FLIGHT attempt (renewing the claim's lease) before the request is
  // sent and refuses when the claim no longer owns the task;
  // finishSemanticOperation records the outcome on that attempt only, and
  // never over a resolved charge.
  beginSemanticOperation?(input: {
    evaluationId: string;
    fence: EvaluationTaskFence;
    attempt: PendingSemanticOperationAttemptRecord;
  }): Promise<{ attemptId: string; attempt: number }>;
  finishSemanticOperation?(input: {
    attemptId: string;
    attempt: SemanticOperationAttempt;
  }): Promise<void>;
  listSemanticOperations(
    evaluationId: string,
  ): Promise<SemanticOperationAttemptRecord[]>;
}

export type EvaluationTask = z.infer<typeof evaluationTaskSchema>;
export type SemanticOperationAttemptRecord = z.infer<
  typeof semanticOperationAttemptRecordSchema
>;
