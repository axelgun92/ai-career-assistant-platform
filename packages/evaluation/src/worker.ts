import { EvaluationOwnershipLostError } from "./errors";
import type { EvaluationTask, EvaluationTaskRepository } from "./workflow-contracts";

export class EvaluationWorkerError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "EvaluationWorkerError";
  }
}

export interface EvaluationTaskProcessor {
  process(task: EvaluationTask): Promise<void>;
}

export function createEvaluationWorker(input: {
  tasks: EvaluationTaskRepository;
  processor: EvaluationTaskProcessor;
  leaseSeconds: number;
}) {
  return {
    async runOnce(): Promise<EvaluationTask | null> {
      const task = await input.tasks.claimNext({
        leaseSeconds: input.leaseSeconds,
      });
      if (!task) return null;

      // Completion and failure are conditional on this claim (task.attempt):
      // a claim superseded by a reclaim changes nothing (November 30, 2026).
      try {
        await input.processor.process(task);
        return input.tasks.complete(task.id, task.attempt);
      } catch (error) {
        const failure =
          error instanceof EvaluationWorkerError
            ? error
            : error instanceof EvaluationOwnershipLostError
              ? new EvaluationWorkerError(
                  "EVALUATION_OWNERSHIP_LOST",
                  "The evaluation task was reclaimed from this worker",
                  false,
                )
              : new EvaluationWorkerError(
                  "EVALUATION_WORKER_FAILED",
                  "Evaluation worker execution failed",
                  false,
                );
        return input.tasks.fail({
          taskId: task.id,
          code: failure.code,
          message: failure.message,
          retryable: failure.retryable,
          claimAttempt: task.attempt,
        });
      }
    },
  };
}
