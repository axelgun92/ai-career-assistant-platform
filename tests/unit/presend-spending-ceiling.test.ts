import { presendSpendingCeiling } from "@ai-career/core";
import {
  SpendingCeilingReachedError,
  createSemanticExecutor,
  type SemanticProviderTransport,
} from "@ai-career/evaluation";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { evaluationFailure } from "../../apps/web/src/components/evaluation/evaluation-failure";
import { testSemanticPricing } from "../fixtures/semantic-pricing";

// Pre-send spending ceiling (December 1, 2026): the pure exposure decision
// and the executor's mapping of a refusal to a non-retryable stage failure.

const base = {
  amount: 3,
  knownSpent: 0,
  otherHeld: 0,
  uncoveredUnresolvedWorstCase: 0,
  ownUnresolvedWorstCase: 0,
  ownUnboundedAttempts: 0,
  requestWorstCase: 0,
  requestCurrencyMatches: true,
};

describe("presendSpendingCeiling", () => {
  it("adds every exposure component once and allows exactly the amount", () => {
    const decision = presendSpendingCeiling({
      ...base,
      knownSpent: 1,
      otherHeld: 0.5,
      uncoveredUnresolvedWorstCase: 0.25,
      ownUnresolvedWorstCase: 0.2,
      requestWorstCase: 1.05,
    });
    expect(decision).toEqual({ allowed: true, projected: 3, remainingAfter: 0 });
  });

  it("refuses a request whose worst case would cross the amount", () => {
    expect(presendSpendingCeiling({ ...base, knownSpent: 2.9, requestWorstCase: 0.100001 })).toEqual({
      allowed: false,
      reason: "CEILING_REACHED",
      projected: 3.000001,
      amount: 3,
    });
  });

  it("is not tied to any particular authorization amount", () => {
    expect(presendSpendingCeiling({ ...base, amount: 50, knownSpent: 49, requestWorstCase: 0.5 }).allowed).toBe(true);
    expect(presendSpendingCeiling({ ...base, amount: 0, requestWorstCase: 0.000001 }).allowed).toBe(false);
  });

  it("fails closed on an unbounded own charge, another currency or an invalid worst case", () => {
    expect(presendSpendingCeiling({ ...base, ownUnboundedAttempts: 1 })).toMatchObject({ allowed: false, reason: "UNBOUNDED_CHARGE" });
    expect(presendSpendingCeiling({ ...base, requestCurrencyMatches: false })).toMatchObject({ allowed: false, reason: "CURRENCY_MISMATCH" });
    expect(presendSpendingCeiling({ ...base, requestWorstCase: Number.NaN })).toMatchObject({ allowed: false });
    expect(presendSpendingCeiling({ ...base, requestWorstCase: -1 })).toMatchObject({ allowed: false });
  });
});

describe("executor mapping", () => {
  const operation = {
    operationId: "test.operation",
    promptVersion: "test-v1",
    schema: z.object({ ok: z.boolean() }).strict(),
    systemRules: "Rules",
    domainInstructions: "Instructions",
    userConfiguration: {},
    trustedContext: {},
  };
  const config = {
    apiKey: "test-key-not-a-secret",
    model: testSemanticPricing.model,
    maxOutputTokens: 900,
    retryLimit: 2,
    callBudget: 10,
    timeoutMs: 5_000,
    pricing: testSemanticPricing,
  };

  it.each([
    ["CEILING_REACHED", "AI_BUDGET_CEILING_REACHED"],
    ["UNBOUNDED_CHARGE", "AI_BUDGET_UNBOUNDED_CHARGE"],
    ["CURRENCY_MISMATCH", "AI_BUDGET_CURRENCY_MISMATCH"],
  ] as const)("a %s refusal sends nothing, counts no call and fails non-retryable as %s", async (reason, code) => {
    let sends = 0;
    const transport: SemanticProviderTransport = {
      async execute() {
        sends += 1;
        return { outputText: '{"ok":true}', providerRequestId: "req", usage: { inputTokens: 1, outputTokens: 1, cachedInputTokens: 0, reasoningTokens: 0, totalTokens: 2 } };
      },
    };
    const executor = createSemanticExecutor({
      config,
      transport,
      recorder: {
        async record() {},
        async begin() {
          throw new SpendingCeilingReachedError(reason, { projected: 3.01, amount: 3, currency: "USD" });
        },
      },
    });
    await expect(executor.execute(operation)).rejects.toMatchObject({ code, retryable: false });
    expect(sends).toBe(0);
    expect(executor.usage().callsUsed).toBe(0);
    // A user-facing explanation exists for each code.
    expect(evaluationFailure(code).message).not.toBe("The evaluation stopped before it could produce a validated result.");
  });
});
