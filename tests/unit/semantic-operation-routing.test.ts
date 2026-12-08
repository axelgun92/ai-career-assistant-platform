import {
  createCustomerSuccessEvaluator,
  customerSuccessOrganizationalMaturityPromptVersion,
  customerSuccessSemanticOperationIds,
  type CustomerSuccessSemanticOperationId,
} from "@ai-career/customer-success";
import {
  StageExecutionError,
  createSemanticExecutor,
  defineSemanticExecutionPolicy,
  type SemanticOperationAttempt,
  type SemanticOperationExecutionPolicy,
} from "@ai-career/evaluation";
import {
  customerSuccessProductionSemanticPolicyVersion,
  readSemanticEnvironment,
} from "@ai-career/shared";
import { semanticExecutorConfigFromEnvironment } from "../../apps/web/src/server/semantic-execution-config";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  testLunaSemanticPricing,
  testSemanticPricing,
} from "../fixtures/semantic-pricing";

const operationSchema = z.object({ ok: z.boolean() }).strict();

const productionGpt56LunaOperationIds = [
  "customer-success.job-evaluation",
  "customer-success.organizational-maturity",
  "customer-success.alex-fit",
  "customer-success.opportunity-priority",
] as const satisfies readonly CustomerSuccessSemanticOperationId[];

const productionGpt6LunaOperationIds = [
  "customer-success.company-alignment",
  "customer-success.burnout-risk",
] as const satisfies readonly CustomerSuccessSemanticOperationId[];

// Policy v5 (November 30, 2026): JD Reconstruction and Resume Match
// (including Effective Seniority) run on GPT-6.1 Terra.
const productionGpt61TerraOperationIds = [
  "customer-success.jd-reconstruction",
  "customer-success.resume-match",
] as const satisfies readonly CustomerSuccessSemanticOperationId[];

const productionTerraOperationIds = [
  // The no-history Ghost Job Risk branch is deterministic (no provider
  // call). Its dormant evidence-backed semantic branch keeps the default
  // route.
  "customer-success.ghost-job-risk",
] as const satisfies readonly CustomerSuccessSemanticOperationId[];

function operation(operationId: string) {
  return {
    operationId,
    promptVersion: "test-prompt-v1",
    schema: operationSchema,
    systemRules: "Rules",
    domainInstructions: "Instructions",
    userConfiguration: {},
    trustedContext: {},
  };
}

function route(
  model: string,
  pricingVersion: string,
  overrides: Partial<SemanticOperationExecutionPolicy> = {},
): SemanticOperationExecutionPolicy {
  return {
    provider: "openai",
    model,
    pricingVersion,
    reasoningEffort: "medium",
    maximumOutputTokens: 900,
    timeoutMs: 5_000,
    semanticRetryLimit: 0,
    ...overrides,
  };
}

function routedConfig(input: {
  operations: Record<string, SemanticOperationExecutionPolicy>;
  callBudget?: number;
}) {
  return {
    apiKey: "test-key-not-a-secret",
    model: testSemanticPricing.model,
    maxOutputTokens: 900,
    retryLimit: 0,
    callBudget: input.callBudget ?? 10,
    timeoutMs: 5_000,
    pricing: testSemanticPricing,
    executionPolicy: defineSemanticExecutionPolicy({
      version: "test-mixed-policy-v1",
      operations: input.operations,
    }),
    pricingConfigurations: [testSemanticPricing, testLunaSemanticPricing],
  };
}

function productionEnvironment(overrides: Record<string, string> = {}) {
  return readSemanticEnvironment({
    OPENAI_API_KEY: "test-key-not-a-secret",
    AI_MODEL: "gpt-5.6-terra",
    AI_MAX_OUTPUT_TOKENS: "12000",
    AI_RETRY_LIMIT: "1",
    AI_CALL_BUDGET: "16",
    AI_REQUEST_TIMEOUT_MS: "120000",
    ...overrides,
  });
}

describe("per-semantic-operation execution routing", () => {
  it("uses the complete approved production Customer Success model map", () => {
    const config = semanticExecutorConfigFromEnvironment(
      productionEnvironment(),
    );

    expect(config.executionPolicy?.version).toBe(
      customerSuccessProductionSemanticPolicyVersion,
    );
    expect(customerSuccessProductionSemanticPolicyVersion).toBe(
      "customer-success-semantic-policy-v5-terra61-luna-gpt6",
    );
    for (const operationId of productionGpt61TerraOperationIds) {
      expect(config.executionPolicy?.operations[operationId]).toEqual({
        provider: "openai",
        model: "gpt-6.1-terra",
        pricingVersion: "openai-gpt-6.1-terra-standard-2026-11-29",
        reasoningEffort: "medium",
        maximumOutputTokens: 12_000,
        timeoutMs: operationId === "customer-success.resume-match" ? 240_000 : 120_000,
        semanticRetryLimit: 1,
      });
    }
    expect(
      config.pricingConfigurations?.find(
        (pricing) => pricing.model === "gpt-6.1-terra",
      ),
    ).toEqual({
      provider: "openai",
      model: "gpt-6.1-terra",
      version: "openai-gpt-6.1-terra-standard-2026-11-29",
      currency: "USD",
      inputCostPerMillionTokens: 1,
      cachedInputCostPerMillionTokens: 0.05,
      outputCostPerMillionTokens: 5,
      cacheWriteCostPerMillionTokens: 1.25,
      longContextThresholdTokens: 272_000,
      longContextInputMultiplier: 2,
      longContextOutputMultiplier: 1.5,
      effectiveFrom: new Date("2026-11-29T00:00:00.000Z"),
      effectiveTo: null,
    });
    // No active provider-calling operation uses GPT-5.6 Terra.
    expect(
      Object.entries(config.executionPolicy?.operations ?? {})
        .filter(([, route]) => route.model === "gpt-5.6-terra")
        .map(([operationId]) => operationId),
    ).toEqual(["customer-success.ghost-job-risk"]);
    expect(Object.keys(config.executionPolicy?.operations ?? {})).toEqual(
      customerSuccessSemanticOperationIds,
    );
    for (const operationId of productionGpt56LunaOperationIds) {
      expect(config.executionPolicy?.operations[operationId]).toEqual({
        provider: "openai",
        model: "gpt-5.6-luna",
        pricingVersion: "openai-gpt-5.6-luna-standard-2026-11-30",
        reasoningEffort: "medium",
        maximumOutputTokens: 12_000,
        timeoutMs: 120_000,
        semanticRetryLimit: 1,
      });
    }
    for (const operationId of productionGpt6LunaOperationIds) {
      expect(config.executionPolicy?.operations[operationId]).toEqual({
        provider: "openai",
        model: "gpt-6-luna",
        pricingVersion: "openai-gpt-6-luna-standard-2026-11-30",
        reasoningEffort: "medium",
        maximumOutputTokens: 12_000,
        timeoutMs: 120_000,
        semanticRetryLimit: 1,
      });
    }
    for (const operationId of productionTerraOperationIds) {
      expect(config.executionPolicy?.operations[operationId]).toEqual({
        provider: "openai",
        model: "gpt-5.6-terra",
        pricingVersion: "openai-gpt-5.6-terra-standard-2026-07-30",
        reasoningEffort: "medium",
        maximumOutputTokens: 12_000,
        timeoutMs: 120_000,
        semanticRetryLimit: 1,
      });
    }
    expect(
      config.pricingConfigurations?.find(
        (pricing) => pricing.model === "gpt-5.6-luna",
      ),
    ).toMatchObject({
      provider: "openai",
      version: "openai-gpt-5.6-luna-standard-2026-11-30",
      inputCostPerMillionTokens: 0.2,
      cachedInputCostPerMillionTokens: 0.02,
      cacheWriteCostPerMillionTokens: 0.25,
      outputCostPerMillionTokens: 1.2,
      effectiveFrom: new Date("2026-11-30T00:00:00.000Z"),
    });
    expect(
      config.pricingConfigurations?.find(
        (pricing) => pricing.model === "gpt-6-luna",
      ),
    ).toMatchObject({
      provider: "openai",
      version: "openai-gpt-6-luna-standard-2026-11-30",
      inputCostPerMillionTokens: 0.1,
      cachedInputCostPerMillionTokens: 0.01,
      cacheWriteCostPerMillionTokens: 0.125,
      outputCostPerMillionTokens: 0.5,
      effectiveFrom: new Date("2026-11-30T00:00:00.000Z"),
    });
    // The earlier Luna versions are not active pricing.
    expect(config.pricingConfigurations?.map((pricing) => pricing.version)).not.toContain(
      "openai-gpt-5.6-luna-standard-2026-08-26",
    );
    expect(config.pricingConfigurations?.map((pricing) => pricing.version)).not.toContain(
      "openai-gpt-6-luna-standard-2026-09-22",
    );
  });

  it("uses the versioned Organizational Maturity local-impact prompt", () => {
    expect(customerSuccessOrganizationalMaturityPromptVersion).toBe(
      "cs-organizational-maturity-v8",
    );
    expect(
      createCustomerSuccessEvaluator().stages.find(
        (stage) => stage.id === "organizational-maturity",
      )?.promptVersion,
    ).toBe("cs-organizational-maturity-v8");
  });

  it.each([
    ...productionGpt56LunaOperationIds.map(
      (operationId) =>
        [
          operationId,
          "gpt-5.6-luna",
          "openai-gpt-5.6-luna-standard-2026-11-30",
          0.000782,
        ] as const,
    ),
    ...productionGpt6LunaOperationIds.map(
      (operationId) =>
        [
          operationId,
          "gpt-6-luna",
          "openai-gpt-6-luna-standard-2026-11-30",
          0.000341,
        ] as const,
    ),
    // 900 uncached input at $1, 100 cached at $0.05 and 500 output at $5
    // per million tokens.
    ...productionGpt61TerraOperationIds.map(
      (operationId) =>
        [
          operationId,
          "gpt-6.1-terra",
          "openai-gpt-6.1-terra-standard-2026-11-29",
          0.003405,
        ] as const,
    ),
  ])(
    "records production %s retries only on its selected route and pricing",
    async (operationId, expectedModel, expectedPricingVersion, expectedCost) => {
      const attempts: SemanticOperationAttempt[] = [];
      const models: string[] = [];
      const config = semanticExecutorConfigFromEnvironment(
        productionEnvironment(),
      );
      const executor = createSemanticExecutor({
        config,
        transport: {
          async execute(request) {
            models.push(request.model);
            return {
              outputText: models.length === 1 ? "{}" : '{"ok":true}',
              providerRequestId: `req-${models.length}`,
              usage: {
                inputTokens: 1_000,
                cachedInputTokens: 100,
                reasoningTokens: 50,
                outputTokens: 500,
                totalTokens: 1_500,
              },
            };
          },
        },
        recorder: {
          async record(attempt) {
            attempts.push(attempt);
          },
        },
      });

      await expect(executor.execute(operation(operationId))).resolves.toEqual({
        ok: true,
      });
      expect(models).toEqual([expectedModel, expectedModel]);
      expect(attempts).toHaveLength(2);
      expect(
        attempts.every(
          (attempt) =>
            attempt.model === expectedModel &&
            attempt.pricingConfiguration.version ===
              expectedPricingVersion &&
            attempt.estimatedCost === expectedCost,
        ),
      ).toBe(true);
      expect(executor.usage()).toEqual({ callsUsed: 2, callBudget: 16 });
    },
  );

  it("allows one operation to be explicitly routed to Luna", async () => {
    const config = semanticExecutorConfigFromEnvironment(
      productionEnvironment({
        AI_OPERATION_EXECUTION_OVERRIDES_JSON: JSON.stringify({
          "customer-success.resume-match": {
            model: "gpt-5.6-luna",
            pricingVersion: "openai-gpt-5.6-luna-standard-2026-11-30",
            reasoningEffort: "high",
            maximumOutputTokens: 4_000,
            timeoutMs: 45_000,
            semanticRetryLimit: 0,
          },
        }),
      }),
    );
    const attempts: SemanticOperationAttempt[] = [];
    const requests: Array<{
      model: string;
      reasoningEffort: string;
      maximumOutputTokens: number;
    }> = [];
    const executor = createSemanticExecutor({
      config,
      transport: {
        async execute(request) {
          requests.push({
            model: request.model,
            reasoningEffort: request.reasoningEffort,
            maximumOutputTokens: request.maxOutputTokens,
          });
          return {
            outputText: '{"ok":true}',
            providerRequestId: "req-luna",
            usage: {
              inputTokens: 1_000,
              cachedInputTokens: 100,
              reasoningTokens: 50,
              outputTokens: 500,
              totalTokens: 1_500,
            },
          };
        },
      },
      recorder: { async record(attempt) { attempts.push(attempt); } },
    });

    await expect(
      executor.execute(operation("customer-success.resume-match")),
    ).resolves.toEqual({ ok: true });
    expect(requests).toEqual([
      {
        model: "gpt-5.6-luna",
        reasoningEffort: "high",
        maximumOutputTokens: 4_000,
      },
    ]);
    expect(attempts[0]).toMatchObject({
      model: "gpt-5.6-luna",
      pricingConfiguration: {
        model: "gpt-5.6-luna",
        version: "openai-gpt-5.6-luna-standard-2026-11-30",
      },
      estimatedCost: 0.000782,
    });
  });

  it("uses the selected Terra and Luna pricing for each attempt", async () => {
    const attempts: SemanticOperationAttempt[] = [];
    const executor = createSemanticExecutor({
      config: routedConfig({
        operations: {
          terra: route(testSemanticPricing.model, testSemanticPricing.version),
          luna: route(testLunaSemanticPricing.model, testLunaSemanticPricing.version),
        },
      }),
      transport: {
        async execute() {
          return {
            outputText: '{"ok":true}',
            providerRequestId: null,
            usage: {
              inputTokens: 1_000,
              cachedInputTokens: 100,
              reasoningTokens: 50,
              outputTokens: 500,
              totalTokens: 1_500,
            },
          };
        },
      },
      recorder: { async record(attempt) { attempts.push(attempt); } },
    });

    await executor.execute(operation("terra"));
    await executor.execute(operation("luna"));

    expect(attempts.map((attempt) => ({
      model: attempt.model,
      pricingVersion: attempt.pricingConfiguration.version,
      estimatedCost: attempt.estimatedCost,
    }))).toEqual([
      {
        model: "gpt-5.6-terra",
        pricingVersion: testSemanticPricing.version,
        estimatedCost: 0.00782,
      },
      {
        model: "gpt-5.6-luna",
        pricingVersion: testLunaSemanticPricing.version,
        estimatedCost: 0.000782,
      },
    ]);
  });

  it.each(["validation", "provider"] as const)(
    "never falls back from Luna to Terra after a Luna %s failure",
    async (failureKind) => {
      const models: string[] = [];
      const executor = createSemanticExecutor({
        config: routedConfig({
          operations: {
            luna: route(testLunaSemanticPricing.model, testLunaSemanticPricing.version),
          },
        }),
        transport: {
          async execute(request) {
            models.push(request.model);
            if (failureKind === "provider") throw new Error("provider unavailable");
            return {
              outputText: "{}",
              providerRequestId: null,
              usage: {
                inputTokens: null,
                cachedInputTokens: null,
                reasoningTokens: null,
                outputTokens: null,
                totalTokens: null,
              },
            };
          },
        },
        recorder: { async record() {} },
      });

      await expect(executor.execute(operation("luna"))).rejects.toBeInstanceOf(
        StageExecutionError,
      );
      expect(models).toEqual(["gpt-5.6-luna"]);
    },
  );

  it.each(["validation", "provider"] as const)(
    "never falls back from Terra to Luna after a Terra %s failure",
    async (failureKind) => {
      const models: string[] = [];
      const executor = createSemanticExecutor({
        config: routedConfig({
          operations: {
            terra: route(
              testSemanticPricing.model,
              testSemanticPricing.version,
            ),
          },
        }),
        transport: {
          async execute(request) {
            models.push(request.model);
            if (failureKind === "provider") {
              throw new Error("provider unavailable");
            }
            return {
              outputText: "{}",
              providerRequestId: null,
              usage: {
                inputTokens: null,
                cachedInputTokens: null,
                reasoningTokens: null,
                outputTokens: null,
                totalTokens: null,
              },
            };
          },
        },
        recorder: { async record() {} },
      });

      await expect(executor.execute(operation("terra"))).rejects.toBeInstanceOf(
        StageExecutionError,
      );
      expect(models).toEqual(["gpt-5.6-terra"]);
    },
  );

  it("fails before a provider request when route pricing is missing or mismatched", () => {
    let providerCalls = 0;
    const config = routedConfig({
      operations: {
        luna: route(testLunaSemanticPricing.model, "missing-pricing-version"),
      },
    });

    expect(() =>
      createSemanticExecutor({
        config,
        transport: {
          async execute() {
            providerCalls += 1;
            throw new Error("must not run");
          },
        },
        recorder: { async record() {} },
      }),
    ).toThrowError(
      expect.objectContaining({ code: "SEMANTIC_EXECUTION_POLICY_INVALID" }),
    );
    expect(providerCalls).toBe(0);
  });

  it("keeps retries and the shared evaluation call budget bounded across models", async () => {
    const models: string[] = [];
    const executor = createSemanticExecutor({
      config: routedConfig({
        callBudget: 2,
        operations: {
          luna: route(testLunaSemanticPricing.model, testLunaSemanticPricing.version, {
            semanticRetryLimit: 1,
          }),
          terra: route(testSemanticPricing.model, testSemanticPricing.version),
        },
      }),
      transport: {
        async execute(request) {
          models.push(request.model);
          return {
            outputText: models.length === 1 ? "{}" : '{"ok":true}',
            providerRequestId: null,
            usage: {
              inputTokens: 1,
              cachedInputTokens: 0,
              reasoningTokens: 0,
              outputTokens: 1,
              totalTokens: 2,
            },
          };
        },
      },
      recorder: { async record() {} },
    });

    await expect(executor.execute(operation("luna"))).resolves.toEqual({ ok: true });
    await expect(executor.execute(operation("terra"))).rejects.toMatchObject({
      code: "SEMANTIC_CALL_BUDGET_EXHAUSTED",
      retryable: false,
    });
    expect(models).toEqual(["gpt-5.6-luna", "gpt-5.6-luna"]);
    expect(executor.usage()).toEqual({ callsUsed: 2, callBudget: 2 });
  });
});
