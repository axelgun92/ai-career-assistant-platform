import {
  createCustomerSuccessDomainData,
  createCustomerSuccessEvaluator,
  createCustomerSuccessProfileContext,
  createProductionCustomerSuccessSemanticOperations,
  hardFiltersDataSchema,
  loadCustomerSuccessPreferencesFromProfile,
} from "@ai-career/customer-success";
import {
  EvaluationWorkerError,
  createEvaluationExecutor,
  createSemanticExecutor,
  executionPolicyDiscrepancies,
  type EvaluationTask,
  type EvaluationTaskRepository,
  type EvaluationRepository,
  type SemanticExecutorConfig,
  type SemanticProviderTransport,
} from "@ai-career/evaluation";
import type {
  EvidenceRecordDraft,
  PersistedEvidenceRecord,
} from "@ai-career/evidence";

function asDraftEvidence(
  records: PersistedEvidenceRecord[],
): EvidenceRecordDraft[] {
  return records.map((record) => ({
    referenceId: record.referenceId,
    criterionId: record.criterionId,
    claim: record.claim,
    sourceType: record.sourceType,
    sourceRecordId: record.sourceRecordId,
    provenanceId: record.provenanceId,
    sourceField: record.sourceField,
    sourceReference: record.sourceReference,
    sourceText: record.sourceText,
    evidenceType: record.evidenceType,
    origin: record.origin,
    evidenceLevel: record.evidenceLevel,
    collectedAt: record.collectedAt,
  }));
}

function evaluationCallBudget(
  executionMetadata: Record<string, unknown> | null,
  fallback: number,
) {
  const persisted = executionMetadata?.semanticCallBudget;
  return typeof persisted === "number" && Number.isInteger(persisted) && persisted > 0
    ? persisted
    : fallback;
}

export function createCustomerSuccessEvaluationProcessor(input: {
  evaluations: EvaluationRepository;
  tasks: EvaluationTaskRepository;
  semanticConfig: SemanticExecutorConfig;
  transport?: SemanticProviderTransport;
  // The worker's lease, renewed by every fenced write and pre-send record.
  leaseSeconds?: number;
}) {
  return {
    async process(task: EvaluationTask) {
      const evaluator = createCustomerSuccessEvaluator();
      // Every write for this task, and every provider send, is conditional on
      // this claim still owning it (November 30, 2026).
      const fence = {
        taskId: task.id,
        claimAttempt: task.attempt,
        leaseSeconds: input.leaseSeconds ?? null,
      };
      const evaluations = input.evaluations.withFence?.(fence) ?? input.evaluations;
      let snapshot = await evaluations.getEvaluationSnapshot(
        task.evaluationId,
      );
      if (!snapshot) {
        throw new EvaluationWorkerError(
          "EVALUATION_NOT_FOUND",
          "The queued evaluation no longer exists",
          false,
        );
      }
      if (snapshot.status === "COMPLETED") return;
      if (snapshot.domain !== evaluator.domain) {
        throw new EvaluationWorkerError(
          "DOMAIN_UNSUPPORTED",
          `The '${snapshot.domain}' domain is not executable by this worker`,
          false,
        );
      }
      const queuedPricingVersion =
        snapshot.executionMetadata?.pricingConfigurationVersion;
      const queuedPolicyVersion =
        snapshot.executionMetadata?.semanticExecutionPolicyVersion;
      const queuedOperations =
        snapshot.executionMetadata?.semanticOperationExecutionPolicy;
      // Policy integrity (November 30, 2026): the label and, when the
      // evaluation recorded them, every per-operation route setting must
      // match the worker's active policy, or the evaluation fails closed
      // before any provider call. Work queued under an earlier policy is
      // never executed under the new one.
      const activePolicy = input.semanticConfig.executionPolicy;
      const routeDiscrepancies =
        typeof queuedPolicyVersion === "string" &&
        queuedOperations !== undefined &&
        queuedOperations !== null &&
        activePolicy
          ? executionPolicyDiscrepancies({ queuedOperations, activePolicy })
          : [];
      if (
        typeof queuedPolicyVersion === "string" &&
        (queuedPolicyVersion !== activePolicy?.version ||
          routeDiscrepancies.length > 0)
      ) {
        throw new EvaluationWorkerError(
          "SEMANTIC_EXECUTION_POLICY_MISMATCH",
          routeDiscrepancies.length > 0
            ? `The queued evaluation execution policy does not match the worker configuration (${routeDiscrepancies.slice(0, 6).join(", ")}${routeDiscrepancies.length > 6 ? `, +${routeDiscrepancies.length - 6} more` : ""})`
            : "The queued evaluation execution policy does not match the worker configuration",
          false,
        );
      }
      if (
        typeof queuedPolicyVersion !== "string" &&
        typeof queuedPricingVersion === "string" &&
        queuedPricingVersion !== input.semanticConfig.pricing.version
      ) {
        throw new EvaluationWorkerError(
          "SEMANTIC_PRICING_CONFIGURATION_MISMATCH",
          "The queued evaluation pricing version does not match the worker configuration",
          false,
        );
      }
      let subject;
      try {
        subject = await evaluations.loadSubject({
          opportunityId: snapshot.opportunityId,
          userProfileId: snapshot.userProfileId,
          evaluationId: snapshot.id,
        });
      } catch (error) {
        // The bound listing version cannot be reconstructed (November 30,
        // 2026): fail closed, never evaluate the current listing instead.
        if (error instanceof Error && error.name === "EvaluationSubjectNotRepresentableError") {
          throw new EvaluationWorkerError(
            "EVALUATION_SUBJECT_NOT_REPRESENTABLE",
            "The evaluated listing version can no longer be reconstructed",
            false,
          );
        }
        throw error;
      }
      if (!subject?.userProfile) {
        await evaluations.finishEvaluation({
          evaluationId: snapshot.id,
          status: "FAILED",
          errorMessage: "A usable versioned user profile is required",
          domainResult: null,
          recommendation: null,
        });
        throw new EvaluationWorkerError(
          "USER_PROFILE_NOT_FOUND",
          "A usable versioned user profile is required",
          false,
        );
      }

      let profile;
      let preferences;
      try {
        profile = createCustomerSuccessProfileContext(subject.userProfile);
        preferences = loadCustomerSuccessPreferencesFromProfile(
          (subject.userProfile.data as { domainPreferences?: unknown })
            .domainPreferences,
        );
      } catch {
        await evaluations.finishEvaluation({
          evaluationId: snapshot.id,
          status: "FAILED",
          errorMessage: "The Customer Success profile configuration is invalid",
          domainResult: null,
          recommendation: null,
        });
        throw new EvaluationWorkerError(
          "CUSTOMER_SUCCESS_CONFIGURATION_INVALID",
          "The Customer Success profile configuration is invalid",
          false,
        );
      }

      const priorSemanticAttempts = await input.tasks.listSemanticOperations(
        snapshot.id,
      );
      const semanticExecutor = createSemanticExecutor({
        config: {
          ...input.semanticConfig,
          callBudget: evaluationCallBudget(
            snapshot.executionMetadata,
            input.semanticConfig.callBudget,
          ),
        },
        initialCallsUsed: priorSemanticAttempts.length,
        transport: input.transport,
        recorder: {
          record: (attempt) =>
            input.tasks.recordSemanticOperation(snapshot!.id, attempt),
          // Durable send state: each attempt is committed before its send,
          // under this claim, and its outcome written to that record.
          ...(input.tasks.beginSemanticOperation && input.tasks.finishSemanticOperation
            ? {
                begin: async (pending) => {
                  const begun = await input.tasks.beginSemanticOperation!({
                    evaluationId: snapshot!.id,
                    fence,
                    attempt: pending,
                  });
                  return {
                    attempt: begun.attempt,
                    finish: (attempt) =>
                      input.tasks.finishSemanticOperation!({
                        attemptId: begun.attemptId,
                        attempt,
                      }),
                  };
                },
              }
            : {}),
        },
      });
      const domainData = createCustomerSuccessDomainData({
        preferences,
        semanticOperations:
          createProductionCustomerSuccessSemanticOperations(semanticExecutor),
        evaluationDate: snapshot.createdAt,
      });
      domainData.userProfile = profile;
      const hardFilters = snapshot.stageResults.find(
        (stage) => stage.stageId === "hard-filters" && stage.status === "COMPLETED",
      );
      if (hardFilters?.result?.data) {
        domainData.reconstruction = hardFiltersDataSchema.parse(
          hardFilters.result.data,
        ).reconstruction;
      }
      domainData.derivedEvidence = asDraftEvidence(snapshot.evidenceRecords)
        .filter((evidence) => evidence.origin === "DERIVED");

      const executor = createEvaluationExecutor(evaluations);
      for (let pass = 0; pass <= evaluator.stages.length; pass += 1) {
        snapshot = await evaluations.getEvaluationSnapshot(task.evaluationId);
        if (!snapshot) {
          throw new EvaluationWorkerError(
            "EVALUATION_NOT_FOUND",
            "The evaluation disappeared during worker execution",
            false,
          );
        }
        if (snapshot.status === "COMPLETED") return;

        const retryableStage = snapshot.stageResults.find((result) => {
          if (result.status !== "FAILED" || !result.retryable) return false;
          const stage = evaluator.stages.find((item) => item.id === result.stageId);
          return stage !== undefined && result.attempt < stage.maxAttempts;
        });
        const terminalFailure = snapshot.stageResults.find((result) => {
          if (result.status !== "FAILED") return false;
          const stage = evaluator.stages.find((item) => item.id === result.stageId);
          return (
            !result.retryable ||
            stage === undefined ||
            result.attempt >= stage.maxAttempts
          );
        });
        if (terminalFailure) {
          throw new EvaluationWorkerError(
            terminalFailure.failureCode ?? "EVALUATION_STAGE_FAILED",
            terminalFailure.errorMessage ?? "An evaluation stage failed",
            false,
          );
        }
        const result = retryableStage
          ? await executor.retryStage({
              evaluationId: snapshot.id,
              stageId: retryableStage.stageId,
              evaluator,
              domainData,
            })
          : await executor.executeExisting({
              evaluationId: snapshot.id,
              evaluator,
              domainData,
            });
        if (result.evaluation.status === "COMPLETED") return;
      }

      snapshot = await evaluations.getEvaluationSnapshot(task.evaluationId);
      const failedStage = snapshot?.stageResults.find(
        (stage) => stage.status === "FAILED",
      );
      throw new EvaluationWorkerError(
        failedStage?.failureCode ?? "EVALUATION_FAILED",
        failedStage?.errorMessage ??
          snapshot?.errorMessage ??
          "The evaluation did not complete",
        false,
      );
    },
  };
}
