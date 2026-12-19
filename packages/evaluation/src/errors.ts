export class StageExecutionError extends Error {
  readonly code: string;
  readonly retryable: boolean;

  constructor(input: { code: string; message: string; retryable: boolean }) {
    super(input.message);
    this.name = "StageExecutionError";
    this.code = input.code;
    this.retryable = input.retryable;
  }
}

export class StructuredOutputValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StructuredOutputValidationError";
  }
}

// The worker no longer owns the task it is executing (November 30, 2026):
// its claim was superseded (the task was reclaimed after its lease expired)
// or the task finished. Nothing is written and no provider request is sent
// under a lost claim; the worker stops this task.
export class EvaluationOwnershipLostError extends Error {
  constructor(readonly taskId: string) {
    super("The evaluation task is no longer owned by this worker claim");
    this.name = "EvaluationOwnershipLostError";
  }
}

// The pre-send spending ceiling refused a provider request (December 1,
// 2026): sending it could take the month's exposure past the enforced budget
// amount, or its charge could not be bounded. Nothing was recorded or sent.
export class SpendingCeilingReachedError extends Error {
  constructor(
    readonly reason: "CEILING_REACHED" | "UNBOUNDED_CHARGE" | "CURRENCY_MISMATCH",
    readonly detail: { projected: number | null; amount: number; currency: string },
  ) {
    super(
      reason === "CEILING_REACHED"
        ? `Sending the next AI request could exceed the ${detail.currency} ${detail.amount} monthly budget (worst-case exposure ${detail.currency} ${detail.projected}); it was not sent`
        : reason === "UNBOUNDED_CHARGE"
          ? "An earlier AI request of this evaluation has a charge that cannot be bounded; no further request is sent until it is resolved"
          : `The next AI request is not priced in the budget currency (${detail.currency}); it was not sent`,
    );
    this.name = "SpendingCeilingReachedError";
  }
}
