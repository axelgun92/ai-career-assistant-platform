import {
  canRequestEvaluation,
  isNormalizedLifecycleState,
  opportunityLifecycleStateSchema,
  preEvaluatorTriageManualDecisionSchema,
} from "@ai-career/core";
import {
  createCustomerSuccessEvaluator,
  createCustomerSuccessProfileContext,
  loadCustomerSuccessPreferencesFromProfile,
} from "@ai-career/customer-success";
import {
  AdmissionNotConsumableError,
  PrismaDuplicateRepository,
  PrismaEvaluationQueryRepository,
  PrismaEvaluationRepository,
  PrismaEvaluationTaskRepository,
  type AdmissionTransaction,
  type DeferredEvaluationRecord,
  withDuplicateSpendLock,
} from "@ai-career/database";
import type {
  EvaluationRepository,
  EvaluationTask,
  EvaluationTaskRepository,
  SemanticExecutorConfig,
} from "@ai-career/evaluation";
import { summarizeSemanticUsage } from "@ai-career/evaluation";
import {
  readEvaluationWorkerEnvironment,
} from "@ai-career/shared";
import { z } from "zod";
import { aiConfigurationStatus } from "./ai-configuration";
import {
  getBudgetService,
  type AdmitBatchResult,
  type BatchIneligibleReason,
  type EvaluationAdmissionGate,
} from "./budget-service";
import { EvaluationApiError } from "./evaluation-errors";
import { evaluationQueueState } from "./evaluation-queue-state";
import { semanticExecutorConfigFromEnvironment } from "./semantic-execution-config";
import {
  getPreEvaluatorTriageService,
  type EvaluationTriageGate,
  type PreEvaluatorTriageView,
  type TriageTrigger,
} from "./pre-evaluator-triage-service";

const evaluationRequestSchema = z
  .object({
    domain: z.string().trim().min(1).optional(),
    userProfileId: z.uuid().optional(),
  })
  .strict();

interface EvaluationQueryRepository {
  findOpportunityForEvaluation(opportunityId: string): Promise<{
    id: string;
    domain: string | null;
    status: string;
    jobDescription: string | null;
    sourceRecords: Array<{ id: string }>;
  } | null>;
  resolveUserProfile(
    userProfileId: string | null,
    domain?: string | null,
  ): Promise<{ id: string; version: number } | null>;
  findLatestEvaluationId(input: {
    opportunityId: string;
    domain?: string | null;
  }): Promise<string | null>;
  listEvaluationHistory(input: {
    opportunityId: string;
    domain?: string | null;
  }): Promise<
    Array<{
      id: string;
      status: string;
      evaluationVersion: string;
      promptVersion: string | null;
      userProfileVersion: number | null;
      createdAt: Date;
      completedAt: Date | null;
      task: { status: string } | null;
      recommendation: { decision: string } | null;
    }>
  >;
}

export interface AdmittedTaskEnqueuer {
  enqueueAdmitted(
    input: Parameters<EvaluationTaskRepository["enqueue"]>[0] & { admissionId: string },
  ): Promise<EvaluationTask>;
  // The same work inside the bulk admission's transaction.
  enqueueAdmittedIn(
    transaction: AdmissionTransaction,
    input: Parameters<EvaluationTaskRepository["enqueue"]>[0] & { admissionId: string },
  ): Promise<EvaluationTask>;
}

export interface EvaluationServiceDependencies {
  queries: EvaluationQueryRepository;
  evaluations: EvaluationRepository;
  tasks: EvaluationTaskRepository & Partial<AdmittedTaskEnqueuer>;
  // Product admission gate: request integrity and the budget decision.
  // Optional so evaluator-level tests can run without a database.
  admissionGate?: EvaluationAdmissionGate;
  // Execution settings are needed only to queue work. Either give them
  // directly, or give a resolver that is called only when requesting or
  // resuming, so reading results never requires AI configuration.
  semanticConfig?: SemanticExecutorConfig;
  jobMaxAttempts?: number;
  resolveExecution?: () => { semanticConfig: SemanticExecutorConfig; jobMaxAttempts: number };
  now?: () => Date;
  // Duplicate-spend protection: the exact duplicate that already has (or is
  // about to have) a paid evaluation, if any, and the lock that serializes
  // that check with the admission it protects. Optional so evaluator-level
  // tests can run without a database.
  duplicates?: {
    // With a transaction, the check runs inside the bulk admission's locks.
    blockingTwin(opportunityId: string, client?: AdmissionTransaction): Promise<{ opportunityId: string; title: string | null; companyName: string | null } | null>;
    // Bulk evaluation: selected jobs that are the same listing.
    spendTwinPairsAmong?(opportunityIds: readonly string[], client?: AdmissionTransaction): Promise<Array<[string, string]>>;
  };
  duplicateSpendLock?: <T>(work: () => Promise<T>) => Promise<T>;
  // Product-only deterministic gate before admission. Optional for isolated
  // evaluator tests; production always supplies it.
  triageGate?: EvaluationTriageGate;
}

// The public evaluation JSON omits stored error messages and provider request
// IDs; they can hold internal or provider detail. Codes remain.
function publicStage<Stage extends { errorMessage?: unknown }>(stage: Stage) {
  const { errorMessage: _errorMessage, ...rest } = stage;
  return rest;
}

function publicOperation<Operation extends { errorMessage?: unknown; providerRequestId?: unknown }>(
  operation: Operation,
) {
  const { errorMessage: _errorMessage, providerRequestId: _providerRequestId, ...rest } = operation;
  return rest;
}

function validateCustomerSuccessProfile(
  subject: Awaited<ReturnType<EvaluationRepository["loadSubject"]>>,
) {
  if (!subject?.userProfile) {
    throw new EvaluationApiError(
      "USER_PROFILE_NOT_FOUND",
      "A usable versioned user profile is required",
      422,
    );
  }
  try {
    createCustomerSuccessProfileContext(subject.userProfile);
    loadCustomerSuccessPreferencesFromProfile(
      (subject.userProfile.data as { domainPreferences?: unknown })
        .domainPreferences,
    );
  } catch {
    throw new EvaluationApiError(
      "CUSTOMER_SUCCESS_CONFIGURATION_INVALID",
      "The selected profile does not contain valid Customer Success preferences",
      422,
    );
  }
}

export function createEvaluationService(
  dependencies: EvaluationServiceDependencies,
) {
  const gate = dependencies.admissionGate;
  const triageGate = dependencies.triageGate;
  const now = dependencies.now ?? (() => new Date());

  function execution() {
    if (dependencies.resolveExecution) return dependencies.resolveExecution();
    if (!dependencies.semanticConfig || dependencies.jobMaxAttempts === undefined) {
      throw new Error("Evaluation execution settings are not configured");
    }
    return { semanticConfig: dependencies.semanticConfig, jobMaxAttempts: dependencies.jobMaxAttempts };
  }

  async function loadEvaluableOpportunity(opportunityId: string) {
    const opportunity =
      await dependencies.queries.findOpportunityForEvaluation(opportunityId);
    if (!opportunity) {
      throw new EvaluationApiError(
        "OPPORTUNITY_NOT_FOUND",
        "Opportunity not found",
        404,
      );
    }
    const lifecycle = opportunityLifecycleStateSchema.safeParse(opportunity.status);
    if (!lifecycle.success || !isNormalizedLifecycleState(lifecycle.data)) {
      throw new EvaluationApiError(
        "OPPORTUNITY_NOT_NORMALIZED",
        "Only a normalized opportunity can be evaluated",
        409,
      );
    }
    if (!canRequestEvaluation(lifecycle.data)) {
      throw new EvaluationApiError(
        "OPPORTUNITY_NOT_EVALUABLE",
        "Restore the opportunity before reevaluating it",
        409,
      );
    }
    if (!opportunity.jobDescription && opportunity.sourceRecords.length === 0) {
      throw new EvaluationApiError(
        "NORMALIZED_SOURCE_CONTENT_MISSING",
        "The opportunity has no normalized job description or raw source content",
        422,
      );
    }
    return opportunity;
  }

  // Server-side duplicate guard: never enqueue a second paid evaluation
  // while one is still queued or running for this opportunity. With the
  // admission gate this is re-checked under its lock, which also closes the
  // check-then-enqueue race.
  async function assertNoActiveEvaluation(opportunityId: string) {
    const [latest] = await dependencies.queries.listEvaluationHistory({ opportunityId });
    const latestTaskStatus = latest?.task?.status ?? latest?.status;
    if (latestTaskStatus === "PENDING" || latestTaskStatus === "RUNNING") {
      throw alreadyActive();
    }
  }

  const alreadyActive = () =>
    new EvaluationApiError(
      "EVALUATION_ALREADY_ACTIVE",
      "An evaluation is already queued or running for this opportunity",
      409,
    );
  const deferralNotOpen = () =>
    new EvaluationApiError(
      "DEFERRAL_NOT_OPEN",
      "This deferred evaluation was already resumed or cancelled",
      409,
    );

  // What every admitted evaluation is created with (the single path and
  // bulk evaluation alike): the evaluator, the pinned profile version, the
  // execution metadata and the job's attempts.
  function enqueueInputFor(input: { opportunityId: string; profile: { id: string; version: number } }) {
    const { semanticConfig, jobMaxAttempts } = execution();
    return {
      opportunityId: input.opportunityId,
      userProfileId: input.profile.id,
      userProfileVersion: input.profile.version,
      evaluator: createCustomerSuccessEvaluator(),
      executionMetadata: {
        provider: "openai",
        model: semanticConfig.model,
        maxOutputTokens: semanticConfig.maxOutputTokens,
        semanticCallBudget: semanticConfig.callBudget,
        pricingConfigurationVersion:
          semanticConfig.pricing.version,
        semanticExecutionPolicyVersion:
          semanticConfig.executionPolicy?.version ?? null,
        semanticOperationExecutionPolicy:
          semanticConfig.executionPolicy?.operations ?? null,
      },
      maxAttempts: jobMaxAttempts,
    };
  }

  const ineligibleReasonOf: Record<string, BatchIneligibleReason> = {
    OPPORTUNITY_NOT_FOUND: "NOT_FOUND",
    OPPORTUNITY_NOT_NORMALIZED: "NOT_NORMALIZED",
    OPPORTUNITY_NOT_EVALUABLE: "NOT_EVALUABLE",
    NORMALIZED_SOURCE_CONTENT_MISSING: "SOURCE_CONTENT_MISSING",
    USER_PROFILE_NOT_FOUND: "PROFILE_UNUSABLE",
    CUSTOMER_SUCCESS_CONFIGURATION_INVALID: "PROFILE_UNUSABLE",
  };

  // The final eligibility recheck under the admission lock (November 30,
  // 2026), for single and bulk admission alike. The opportunity row, and its
  // triage assessment, are share-locked on the admission transaction, so no
  // dismissal, listing change or triage decision can commit before the
  // admission does; then the job must still be evaluable and its triage the
  // same EVALUATE assessment the checks read, still current for its inputs.
  async function finalRecheck(
    transaction: AdmissionTransaction,
    opportunityId: string,
    triage: PreEvaluatorTriageView | null,
    profile: { id: string; version: number },
  ): Promise<BatchIneligibleReason | null> {
    const locked = await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "Opportunity" WHERE "id" = ${opportunityId}::uuid FOR SHARE`;
    if (locked.length === 0) return "NOT_FOUND";
    try {
      await loadEvaluableOpportunity(opportunityId);
    } catch (error) {
      const reason = error instanceof EvaluationApiError ? ineligibleReasonOf[error.code] : undefined;
      if (reason) return reason;
      throw error;
    }
    if (!triageGate || !triage) return null;
    const stored = await transaction.$queryRaw<Array<{ id: string; assessedAt: Date }>>`
      SELECT "id", "assessedAt" FROM "PreEvaluatorTriage" WHERE "opportunityId" = ${opportunityId}::uuid FOR SHARE`;
    const row = stored[0];
    if (!row || row.id !== triage.id || row.assessedAt.getTime() !== triage.assessedAt.getTime()) return "TRIAGE_CHANGED";
    const current = await triageGate.get(opportunityId);
    if (!current || current.outcome !== "EVALUATE") return "TRIAGE_CHANGED";
    if (triageGate.staleness) {
      const staleness = await triageGate.staleness({ opportunityId, domain: "customer-success", profile });
      if (staleness !== "CURRENT") return "TRIAGE_CHANGED";
    }
    return null;
  }

  function executionBasis() {
    const { semanticConfig } = execution();
    return {
      callBudget: semanticConfig.callBudget,
      maxOutputTokens: semanticConfig.maxOutputTokens,
      operationMaximums: Object.values(semanticConfig.executionPolicy?.operations ?? {}).map(
        (operation) => operation.maximumOutputTokens,
      ),
    };
  }

  // Every new request and every deferred resume ends here, so the
  // duplicate-spend check covers both (Core TDD §33: recheck duplicate state
  // before release). Under the lock, the check and the admission, evaluation
  // or deferral it allows are one serialized step.
  async function admitAndEnqueue(input: {
    opportunityId: string;
    domain: string;
    profile: { id: string; version: number };
    resumeDeferralId?: string;
    triage?: PreEvaluatorTriageView | null;
  }) {
    const duplicates = dependencies.duplicates;
    if (!duplicates) return admitAndEnqueueChecked(input);
    const guarded = async () => {
      const twin = await duplicates.blockingTwin(input.opportunityId);
      if (twin) {
        throw new EvaluationApiError(
          "DUPLICATE_LISTING_ALREADY_EVALUATED",
          "This listing is a duplicate of an opportunity that already has an evaluation or a pending request. Open that opportunity, or mark the two as different jobs to evaluate this one.",
          409,
          { duplicateOfOpportunityId: twin.opportunityId, title: twin.title, companyName: twin.companyName },
        );
      }
      return admitAndEnqueueChecked(input);
    };
    return dependencies.duplicateSpendLock ? dependencies.duplicateSpendLock(guarded) : guarded();
  }

  async function admitAndEnqueueChecked(input: {
    triage?: PreEvaluatorTriageView | null;
    opportunityId: string;
    domain: string;
    profile: { id: string; version: number };
    resumeDeferralId?: string;
  }) {
    const { semanticConfig } = execution();
    const enqueueInput = enqueueInputFor(input);
    const queued = (task: { id: string; evaluationId: string; status: string }) => ({
      outcome: "QUEUED" as const,
      opportunityId: input.opportunityId,
      evaluationId: task.evaluationId,
      taskId: task.id,
      domain: input.domain,
      status: task.status,
    });

    if (!gate) return queued(await dependencies.tasks.enqueue(enqueueInput));
    const enqueueAdmitted = dependencies.tasks.enqueueAdmitted?.bind(dependencies.tasks);
    if (!enqueueAdmitted) {
      throw new Error("The admission gate requires a task repository with enqueueAdmitted");
    }

    const { triage, ...admission } = input;
    const admitted = await gate.admit({
      ...admission,
      execution: executionBasis(),
      recheck: (transaction) => finalRecheck(transaction, input.opportunityId, triage ?? null, input.profile),
    });
    switch (admitted.outcome) {
      case "ACTIVE":
        throw alreadyActive();
      case "RECHECK_FAILED":
        throw admitted.reason === "TRIAGE_CHANGED"
          ? new EvaluationApiError(
              "TRIAGE_CHANGED",
              "This job's pre-evaluator triage changed while the request was being checked; review it and request the evaluation again",
              409,
            )
          : new EvaluationApiError(
              "OPPORTUNITY_NOT_EVALUABLE",
              "This job can no longer be evaluated; it changed while the request was being checked",
              409,
            );
      case "DEFERRAL_EXISTS":
        throw new EvaluationApiError(
          "DEFERRED_REQUEST_EXISTS",
          "This opportunity already has a deferred evaluation request; resume or cancel it",
          409,
        );
      case "DEFERRAL_NOT_OPEN":
        throw deferralNotOpen();
      case "DEFERRED":
      case "STILL_DEFERRED":
        return {
          outcome: "DEFERRED" as const,
          opportunityId: input.opportunityId,
          domain: input.domain,
          deferredEvaluationId: admitted.deferral.id,
          // AI_BUDGET_LIMIT (monthly dollar budget) or USAGE_LIMIT_REACHED
          // (a throughput limit): an operational deferral, never a result.
          reason: admitted.deferral.reasonCode,
          resumed: admitted.outcome === "STILL_DEFERRED",
          userProfileVersion: admitted.deferral.userProfileVersion,
          budget: admitted.budget,
        };
      case "ADMITTED":
        break;
    }
    // The user's per-evaluation call allowance can only lower the deployment
    // maximum; it is persisted on the evaluation like the maximum always was.
    const semanticCallBudget = Math.min(
      semanticConfig.callBudget,
      admitted.evaluationCallLimit ?? semanticConfig.callBudget,
    );
    const admittedInput = {
      ...enqueueInput,
      executionMetadata: { ...enqueueInput.executionMetadata, semanticCallBudget },
    };
    try {
      return queued(await enqueueAdmitted({ ...admittedInput, admissionId: admitted.admissionId }));
    } catch (error) {
      // Nothing was created; release the admission (and return a resumed
      // request to the backlog) so the user can simply try again.
      await gate.abandon(admitted.admissionId);
      if (error instanceof AdmissionNotConsumableError) {
        throw new EvaluationApiError(
          "ADMISSION_EXPIRED",
          "The evaluation took too long to start; please try again",
          409,
        );
      }
      throw error;
    }
  }

  async function resumeDeferredRequest(deferral: DeferredEvaluationRecord) {
    await loadEvaluableOpportunity(deferral.opportunityId);
    await assertNoActiveEvaluation(deferral.opportunityId);
    // A deferred request keeps the profile version it was requested with.
    const unavailable = () =>
      new EvaluationApiError(
        "DEFERRED_PROFILE_UNAVAILABLE",
        "The profile version this request was made with no longer exists; cancel it and request a new evaluation",
        422,
      );
    if (!deferral.userProfileId) throw unavailable();
    const subject = await dependencies.evaluations.loadSubject({
      opportunityId: deferral.opportunityId,
      userProfileId: deferral.userProfileId,
    });
    if (!subject?.userProfile) throw unavailable();
    validateCustomerSuccessProfile(subject);
    let assessed: PreEvaluatorTriageView | null = null;
    if (triageGate) {
      const triage = await triageGate.assess({
        opportunityId: deferral.opportunityId,
        domain: deferral.domain,
        profile: {
          id: deferral.userProfileId,
          version: deferral.userProfileVersion ?? subject.userProfile.version,
        },
      });
      if (triage.outcome !== "EVALUATE") {
        return {
          outcome: triage.outcome,
          opportunityId: deferral.opportunityId,
          domain: deferral.domain,
          triage,
        } as const;
      }
      assessed = triage;
    }
    return admitAndEnqueue({
      triage: assessed,
      opportunityId: deferral.opportunityId,
      domain: deferral.domain,
      profile: {
        id: deferral.userProfileId,
        version: deferral.userProfileVersion ?? subject.userProfile.version,
      },
      resumeDeferralId: deferral.id,
    });
  }

  async function findDeferral(idValue: string) {
    const id = z.uuid().safeParse(idValue);
    const deferral = id.success && gate ? await gate.getDeferral(id.data) : null;
    if (!deferral) {
      throw new EvaluationApiError(
        "DEFERRED_EVALUATION_NOT_FOUND",
        "Deferred evaluation not found",
        404,
      );
    }
    return deferral;
  }

  return {
    async requestEvaluation(opportunityIdValue: string, body: unknown) {
      const opportunityId = z.uuid().parse(opportunityIdValue);
      const request = evaluationRequestSchema.parse(body ?? {});
      const opportunity = await loadEvaluableOpportunity(opportunityId);

      const domain = request.domain ?? opportunity.domain;
      if (domain !== "customer-success") {
        throw new EvaluationApiError(
          "DOMAIN_UNSUPPORTED",
          domain
            ? `The '${domain}' domain is not executable`
            : "An executable opportunity domain is required",
          422,
        );
      }
      if (request.domain && opportunity.domain && request.domain !== opportunity.domain) {
        throw new EvaluationApiError(
          "DOMAIN_MISMATCH",
          "The requested domain does not match the normalized opportunity",
          409,
        );
      }

      await assertNoActiveEvaluation(opportunityId);

      // An open deferred request is resumed rather than duplicated, with the
      // profile version it was originally requested with.
      const open = gate ? await gate.findOpenDeferral(opportunityId) : null;
      if (open) {
        if (request.userProfileId && request.userProfileId !== open.userProfileId) {
          throw new EvaluationApiError(
            "DEFERRED_REQUEST_EXISTS",
            "This opportunity already has a deferred evaluation request with another profile version; resume or cancel it",
            409,
          );
        }
        return resumeDeferredRequest(open);
      }

      const profile = await dependencies.queries.resolveUserProfile(
        request.userProfileId ?? null,
        domain,
      );
      if (!profile) {
        throw new EvaluationApiError(
          "USER_PROFILE_NOT_FOUND",
          "A usable versioned user profile is required",
          422,
        );
      }
      const subject = await dependencies.evaluations.loadSubject({
        opportunityId,
        userProfileId: profile.id,
      });
      validateCustomerSuccessProfile(subject);

      let assessed: PreEvaluatorTriageView | null = null;
      if (triageGate) {
        const triage = await triageGate.assess({ opportunityId, domain, profile });
        if (triage.outcome !== "EVALUATE") {
          return {
            outcome: triage.outcome,
            opportunityId,
            domain,
            triage,
          } as const;
        }
        assessed = triage;
      }

      return admitAndEnqueue({ opportunityId, domain, profile, triage: assessed });
    },

    // Bulk evaluation (November 26, 2026): several jobs requested together,
    // all or nothing. Each job gets the checks the individual request makes
    // (lifecycle, normalized content, domain, the active profile and its
    // Customer Success preferences, the triage gate), then one transaction
    // under the duplicate-spend and admission locks rechecks active,
    // completed and deferred work and duplicate spend, checks the whole
    // batch against every enabled limit and, for a submit, admits and queues
    // every job. Unlike the individual request, a job whose latest
    // evaluation completed, or with an open deferred request, is refused
    // (re-evaluate or resume it on its own page). No provider call is made.
    async requestEvaluationBatch(
      opportunityIds: readonly string[],
      options: { mode: "PREFLIGHT" | "SUBMIT"; beforeCommit?: () => Promise<void> },
    ): Promise<AdmitBatchResult> {
      if (!gate?.admitBatch) throw new Error("Bulk evaluation requires the admission gate");
      const enqueueIn = dependencies.tasks.enqueueAdmittedIn?.bind(dependencies.tasks);
      if (!enqueueIn) throw new Error("Bulk evaluation requires a task repository with enqueueAdmittedIn");
      const { semanticConfig } = execution();
      const domain = "customer-success";
      const profile = await dependencies.queries.resolveUserProfile(null, domain);
      if (!profile) {
        throw new EvaluationApiError("USER_PROFILE_NOT_FOUND", "A usable versioned user profile is required", 422);
      }

      const ineligible: Array<{ opportunityId: string; reason: BatchIneligibleReason }> = [];
      const reasonOf = ineligibleReasonOf;
      const assessedTriage = new Map<string, PreEvaluatorTriageView>();
      for (const opportunityId of opportunityIds) {
        try {
          const opportunity = await loadEvaluableOpportunity(opportunityId);
          if (opportunity.domain !== domain) {
            ineligible.push({ opportunityId, reason: "DOMAIN_UNSUPPORTED" });
            continue;
          }
          const subject = await dependencies.evaluations.loadSubject({ opportunityId, userProfileId: profile.id });
          validateCustomerSuccessProfile(subject);
          if (triageGate) {
            // The same gate call the individual request makes before
            // admission (a manual decision is kept).
            const triage = await triageGate.assess({ opportunityId, domain, profile });
            if (triage.outcome !== "EVALUATE") {
              ineligible.push({ opportunityId, reason: triage.outcome === "REJECT" ? "TRIAGE_REJECTED" : "TRIAGE_NEEDS_REVIEW" });
            } else {
              assessedTriage.set(opportunityId, triage);
            }
          }
        } catch (error) {
          const reason = error instanceof EvaluationApiError ? reasonOf[error.code] : undefined;
          if (!reason) throw error;
          ineligible.push({ opportunityId, reason });
        }
      }
      if (ineligible.length) return { outcome: "INELIGIBLE", items: ineligible };

      const duplicates = dependencies.duplicates;
      return gate.admitBatch({
        opportunityIds,
        mode: options.mode,
        execution: executionBasis(),
        // Duplicate spend, on the batch's transaction: a selected job whose
        // exact duplicate already has an evaluation or a pending request
        // (the individual rule, unchanged), and selected jobs that are the
        // same listing.
        check: async (transaction, ids) => {
          const found: Array<{ opportunityId: string; reason: BatchIneligibleReason }> = [];
          // The final triage and eligibility recheck of every job, under the
          // locks (November 30, 2026).
          for (const opportunityId of ids) {
            const reason = await finalRecheck(transaction, opportunityId, assessedTriage.get(opportunityId) ?? null, profile);
            if (reason) found.push({ opportunityId, reason });
          }
          if (!duplicates) return found;
          for (const opportunityId of ids) {
            if (await duplicates.blockingTwin(opportunityId, transaction)) found.push({ opportunityId, reason: "DUPLICATE_OF_EVALUATED" });
          }
          for (const pair of (await duplicates.spendTwinPairsAmong?.(ids, transaction)) ?? []) {
            for (const opportunityId of pair) found.push({ opportunityId, reason: "SAME_LISTING_SELECTED" });
          }
          return found;
        },
        enqueue: (transaction, item) => {
          const input = enqueueInputFor({ opportunityId: item.opportunityId, profile });
          // The user's per-evaluation call allowance can only lower the
          // deployment maximum, exactly as for a single admission.
          const semanticCallBudget = Math.min(semanticConfig.callBudget, item.evaluationCallLimit ?? semanticConfig.callBudget);
          return enqueueIn(transaction, {
            ...input,
            executionMetadata: { ...input.executionMetadata, semanticCallBudget },
            admissionId: item.admissionId,
          });
        },
        ...(options.beforeCommit ? { beforeCommit: options.beforeCommit } : {}),
      });
    },

    async decideTriage(opportunityIdValue: string, body: unknown) {
      const opportunityId = z.uuid().parse(opportunityIdValue);
      const parsed = z
        .object({ decision: preEvaluatorTriageManualDecisionSchema })
        .strict()
        .parse(body);
      if (!triageGate) {
        throw new EvaluationApiError(
          "TRIAGE_NOT_FOUND",
          "Pre-evaluator triage is unavailable",
          404,
        );
      }
      const triage = await triageGate.decide({
        opportunityId,
        decision: parsed.decision,
      });
      if (!triage) {
        throw new EvaluationApiError(
          "TRIAGE_NOT_OPEN",
          "This pre-evaluator review was already resolved or is not open",
          409,
        );
      }
      if (parsed.decision === "REJECT") {
        return { outcome: "REJECT" as const, opportunityId, triage };
      }
      if (!triage.userProfileId) {
        throw new EvaluationApiError(
          "TRIAGE_PROFILE_UNAVAILABLE",
          "The profile version used for triage is no longer available",
          422,
        );
      }
      return this.requestEvaluation(opportunityId, {
        userProfileId: triage.userProfileId,
      });
    },

    // Pre-evaluator triage only, for a job just saved: the same profile
    // resolution and the same deterministic triage gate requestEvaluation
    // runs, without admission, budget reservation, queueing or any provider
    // call. With no active profile nothing is triaged and no outcome is
    // invented; the job stays saved.
    async assessTriage(opportunityIdValue: string, options: { trigger?: TriageTrigger; onlyIfStale?: boolean } = {}): Promise<TriageAssessment> {
      const opportunityId = z.uuid().parse(opportunityIdValue);
      if (!triageGate) return { status: "UNAVAILABLE", reason: "TRIAGE_UNAVAILABLE" };
      const opportunity = await loadEvaluableOpportunity(opportunityId);
      const domain = opportunity.domain;
      if (domain !== "customer-success") return { status: "UNAVAILABLE", reason: "DOMAIN_UNSUPPORTED" };
      const profile = await dependencies.queries.resolveUserProfile(null, domain);
      if (!profile) return { status: "NO_PROFILE" };
      const subject = await dependencies.evaluations.loadSubject({ opportunityId, userProfileId: profile.id });
      try {
        validateCustomerSuccessProfile(subject);
      } catch (error) {
        if (error instanceof EvaluationApiError && error.code === "USER_PROFILE_NOT_FOUND") return { status: "NO_PROFILE" };
        if (error instanceof EvaluationApiError) return { status: "UNAVAILABLE", reason: error.code };
        throw error;
      }
      // Reassessment (November 25, 2026): only when a material input changed
      // (facts, confirmed facts, the profile, eligibility or the rules).
      if (options.onlyIfStale && triageGate.staleness) {
        const staleness = await triageGate.staleness({ opportunityId, domain, profile });
        if (staleness === "CURRENT") {
          const current = await triageGate.get(opportunityId);
          if (current) return { status: "ASSESSED", triage: current, unchanged: true };
        }
        const trigger = options.trigger ?? (staleness === "PROFILE_CHANGED" ? "PROFILE_CHANGED" : staleness === null ? "INITIAL" : "INPUT_CHANGED");
        return { status: "ASSESSED", triage: await triageGate.assess({ opportunityId, domain, profile, trigger }) };
      }
      return { status: "ASSESSED", triage: await triageGate.assess({ opportunityId, domain, profile, ...(options.trigger ? { trigger: options.trigger } : {}) }) };
    },

    async getTriage(opportunityIdValue: string) {
      const opportunityId = z.uuid().parse(opportunityIdValue);
      return triageGate ? triageGate.get(opportunityId) : null;
    },

    async resumeDeferred(deferredIdValue: string) {
      const deferral = await findDeferral(deferredIdValue);
      if (deferral.status !== "DEFERRED") throw deferralNotOpen();
      return resumeDeferredRequest(deferral);
    },

    async cancelDeferred(deferredIdValue: string) {
      const deferral = await findDeferral(deferredIdValue);
      if (!(await gate!.cancelDeferral(deferral.id))) throw deferralNotOpen();
      return { deferredEvaluationId: deferral.id, status: "CANCELLED" as const };
    },

    async getOpenDeferral(opportunityId: string) {
      return gate ? gate.findOpenDeferral(opportunityId) : null;
    },

    // Whether any evaluation exists for the opportunity (November 25, 2026):
    // the opportunity page renders its unevaluated state from this instead
    // of requesting an evaluation the API would answer 404 for. Never
    // creates or requests an evaluation.
    async hasEvaluation(opportunityIdValue: string): Promise<boolean> {
      const opportunityId = z.uuid().parse(opportunityIdValue);
      const opportunity = await dependencies.queries.findOpportunityForEvaluation(opportunityId);
      if (!opportunity) return false;
      const history = await dependencies.queries.listEvaluationHistory({ opportunityId, domain: opportunity.domain });
      return history.length > 0;
    },

    async getLatestEvaluation(
      opportunityIdValue: string,
      requestedEvaluationIdValue?: string | null,
    ) {
      const opportunityId = z.uuid().parse(opportunityIdValue);
      const requestedEvaluationId = requestedEvaluationIdValue
        ? z.uuid().parse(requestedEvaluationIdValue)
        : null;
      const opportunity =
        await dependencies.queries.findOpportunityForEvaluation(opportunityId);
      if (!opportunity) {
        throw new EvaluationApiError(
          "OPPORTUNITY_NOT_FOUND",
          "Opportunity not found",
          404,
        );
      }
      const history = await dependencies.queries.listEvaluationHistory({
        opportunityId,
        domain: opportunity.domain,
      });
      const evaluationId = requestedEvaluationId ?? history[0]?.id ?? null;
      if (!evaluationId) {
        throw new EvaluationApiError(
          "EVALUATION_NOT_FOUND",
          "No evaluation exists for this opportunity",
          404,
        );
      }
      if (!history.some((item) => item.id === evaluationId)) {
        throw new EvaluationApiError(
          "EVALUATION_NOT_FOUND",
          "The requested evaluation does not exist for this opportunity",
          404,
        );
      }
      const [evaluation, task, operations] = await Promise.all([
        dependencies.evaluations.getEvaluationSnapshot(evaluationId),
        dependencies.tasks.getByEvaluationId(evaluationId),
        dependencies.tasks.listSemanticOperations(evaluationId),
      ]);
      if (!evaluation || !task) {
        throw new EvaluationApiError(
          "EVALUATION_STATE_INCOMPLETE",
          "The evaluation state could not be loaded",
          500,
        );
      }
      return {
        opportunityId,
        evaluationId,
        isLatest: history[0]?.id === evaluationId,
        domain: evaluation.domain,
        status: task.status,
        evaluationStatus: evaluation.status,
        queueState: evaluationQueueState(task, now()),
        task: {
          id: task.id,
          status: task.status,
          attempt: task.attempt,
          maxAttempts: task.maxAttempts,
          errorCode: task.errorCode,
        },
        versions: {
          evaluation: evaluation.evaluationVersion,
          domain: evaluation.domainVersion,
          rules: evaluation.ruleVersion,
          prompt: evaluation.promptVersion,
          userProfile: evaluation.userProfileVersion,
        },
        startedAt: evaluation.startedAt,
        completedAt: evaluation.completedAt,
        stages: evaluation.stageResults.map(publicStage),
        evidence: evaluation.evidenceRecords,
        contradictions: evaluation.contradictions,
        result: evaluation.domainResult,
        recommendation: evaluation.recommendation,
        operations: operations.map(publicOperation),
        usage: summarizeSemanticUsage(operations),
        // The budget held before the run (when a budget was configured), for
        // showing reserved vs actual cost. Usage and cost are unaffected.
        reservation: gate ? await gate.reservationForEvaluation(evaluationId) : null,
        history: history.map((item, index) => ({
          evaluationId: item.id,
          isLatest: index === 0,
          status: item.task?.status ?? item.status,
          evaluationStatus: item.status,
          decision: item.recommendation?.decision ?? null,
          evaluationVersion: item.evaluationVersion,
          promptVersion: item.promptVersion,
          userProfileVersion: item.userProfileVersion,
          createdAt: item.createdAt,
          completedAt: item.completedAt,
        })),
      };
    },
  };
}

export type EvaluationService = ReturnType<typeof createEvaluationService>;

// The outcome of triaging a saved job (assessTriage): triaged, not triaged
// for want of an active profile, or not available (with a safe code).
export type TriageAssessment =
  // unchanged: the stored assessment still matched its inputs, so it was
  // kept (a reassessment only when something material changed).
  | { status: "ASSESSED"; triage: PreEvaluatorTriageView; unchanged?: boolean }
  | { status: "NO_PROFILE" }
  | { status: "UNAVAILABLE"; reason: string };

let evaluationService: EvaluationService | undefined;
let executionSettings: { semanticConfig: SemanticExecutorConfig; jobMaxAttempts: number } | undefined;

// Resolved on first request/resume and cached for the process. Reading
// results never needs it. A missing or placeholder key is reported as
// PRODUCTION_CONFIGURATION_MISSING before anything is written.
function resolveProductionExecution() {
  if (executionSettings) return executionSettings;
  const notConfigured = () =>
    new EvaluationApiError(
      "PRODUCTION_CONFIGURATION_MISSING",
      "AI evaluation is not configured. Set OPENAI_API_KEY and the AI settings, then restart the app.",
      503,
    );
  if (aiConfigurationStatus().state !== "configured") throw notConfigured();
  try {
    executionSettings = {
      semanticConfig: semanticExecutorConfigFromEnvironment(),
      jobMaxAttempts: readEvaluationWorkerEnvironment().EVALUATION_JOB_MAX_ATTEMPTS,
    };
  } catch {
    throw notConfigured();
  }
  return executionSettings;
}

export function getEvaluationService(): EvaluationService {
  evaluationService ??= createEvaluationService({
    queries: new PrismaEvaluationQueryRepository(),
    evaluations: new PrismaEvaluationRepository(),
    tasks: new PrismaEvaluationTaskRepository(),
    resolveExecution: resolveProductionExecution,
    admissionGate: getBudgetService().gate,
    duplicates: new PrismaDuplicateRepository(),
    duplicateSpendLock: (work) => withDuplicateSpendLock(work),
    triageGate: getPreEvaluatorTriageService().gate,
  });
  return evaluationService;
}
