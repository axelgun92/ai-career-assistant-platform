import {
  EvaluationOwnershipLostError,
  StageExecutionError,
  createOpenAiResponsesTransport,
  createSemanticExecutor,
  defineSemanticExecutionPolicy,
  estimateSemanticOperationCost,
  executionPolicyDiscrepancies,
  worstCaseSemanticOperationCost,
  type SemanticOperationAttempt,
  type SemanticProviderTransport,
} from "@ai-career/evaluation";
import {
  gpt56LunaPricingConfiguration,
  gpt61TerraPricingConfiguration,
  gpt6LunaPricingConfiguration,
  historicalGpt56LunaPricingConfiguration,
  historicalGpt6LunaPricingConfiguration,
  readSemanticEnvironment,
  semanticPricingConfigurationsFromEnvironment,
} from "@ai-career/shared";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { testSemanticPricing } from "../fixtures/semantic-pricing";

// Durable send state in the semantic executor (November 30, 2026): every
// send is preceded by a committed record, an unconfirmed send is ambiguous
// and never retried, and a lost claim stops without sending.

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

const usage = { inputTokens: 100, outputTokens: 10, cachedInputTokens: 0, reasoningTokens: 0, totalTokens: 110 };

function recorderLog() {
  const events: string[] = [];
  const finished: SemanticOperationAttempt[] = [];
  let next = 0;
  return {
    events,
    finished,
    recorder: {
      async record() {
        throw new Error("record is not used with begin");
      },
      async begin() {
        next += 1;
        const id = next;
        events.push(`begin ${id}`);
        return {
          attempt: id,
          async finish(attempt: SemanticOperationAttempt) {
            events.push(`finish ${id} ${attempt.status}`);
            finished.push(attempt);
          },
        };
      },
    },
  };
}

function transport(behaviours: Array<"ok" | "timeout" | "network" | "invalid">): {
  transport: SemanticProviderTransport;
  sends: () => number;
  events: string[];
} {
  let sends = 0;
  const events: string[] = [];
  return {
    events,
    sends: () => sends,
    transport: {
      async execute() {
        sends += 1;
        events.push(`send ${sends}`);
        const behaviour = behaviours[sends - 1] ?? "ok";
        if (behaviour === "timeout") {
          const error = new Error("aborted");
          error.name = "AbortError";
          throw error;
        }
        if (behaviour === "network") throw new TypeError("fetch failed");
        return { outputText: behaviour === "invalid" ? "{}" : '{"ok":true}', providerRequestId: `req-${sends}`, usage };
      },
    },
  };
}

describe("semantic executor send state", () => {
  it("records each attempt before its send and finishes the same record", async () => {
    const log = recorderLog();
    const provider = transport(["invalid", "ok"]);
    const executor = createSemanticExecutor({
      config,
      recorder: log.recorder,
      transport: {
        async execute(request) {
          log.events.push("send");
          return provider.transport.execute(request);
        },
      },
    });
    await expect(executor.execute(operation)).resolves.toEqual({ ok: true });
    expect(log.events).toEqual([
      "begin 1",
      "send",
      "finish 1 VALIDATION_FAILURE",
      "begin 2",
      "send",
      "finish 2 SUCCESS",
    ]);
  });

  it.each(["timeout", "network"] as const)("a %s after the send is ambiguous and never retried", async (failure) => {
    const log = recorderLog();
    const provider = transport([failure, "ok", "ok"]);
    const executor = createSemanticExecutor({ config, recorder: log.recorder, transport: provider.transport });
    const error = await executor.execute(operation).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(StageExecutionError);
    expect(error).toMatchObject({ code: "PROVIDER_SEND_AMBIGUOUS", retryable: false });
    expect(provider.sends()).toBe(1);
    expect(log.finished).toHaveLength(1);
    expect(log.finished[0]).toMatchObject({
      status: "SEND_AMBIGUOUS",
      errorCode: failure === "timeout" ? "PROVIDER_TIMEOUT" : "PROVIDER_REQUEST_FAILED",
      estimatedCost: null,
    });
    expect(executor.usage().callsUsed).toBe(1);
  });

  it("sends nothing when the pre-send record cannot be written (NOT_SENT)", async () => {
    const provider = transport(["ok"]);
    const executor = createSemanticExecutor({
      config,
      transport: provider.transport,
      recorder: {
        async record() {},
        async begin() {
          throw new Error("database unavailable");
        },
      },
    });
    await expect(executor.execute(operation)).rejects.toMatchObject({
      code: "OPERATION_PRESEND_PERSISTENCE_UNKNOWN_DATABASE_ERROR",
      retryable: false,
    });
    expect(provider.sends()).toBe(0);
    expect(executor.usage().callsUsed).toBe(0);
  });

  it("stops without sending when the claim no longer owns the task", async () => {
    const provider = transport(["ok"]);
    const executor = createSemanticExecutor({
      config,
      transport: provider.transport,
      recorder: {
        async record() {},
        async begin() {
          throw new EvaluationOwnershipLostError("task-1");
        },
      },
    });
    await expect(executor.execute(operation)).rejects.toBeInstanceOf(EvaluationOwnershipLostError);
    expect(provider.sends()).toBe(0);
  });

  it("passes each attempt's possible-charge bounds to the pre-send record", async () => {
    const pending: unknown[] = [];
    const executor = createSemanticExecutor({
      config,
      transport: transport(["ok"]).transport,
      recorder: {
        async record() {},
        async begin(attempt) {
          pending.push(attempt);
          return { attempt: 1, finish: async () => {} };
        },
      },
    });
    await executor.execute(operation);
    expect(pending).toHaveLength(1);
    const record = pending[0] as { maximumOutputTokens: number; requestInputBytes: number; worstCaseCost: number };
    expect(record.maximumOutputTokens).toBe(900);
    expect(record.requestInputBytes).toBeGreaterThan(100);
    expect(record.worstCaseCost).toBe(
      worstCaseSemanticOperationCost({ maximumOutputTokens: 900, requestInputBytes: record.requestInputBytes, pricing: testSemanticPricing }),
    );
  });
});

describe("worst-case attempt cost", () => {
  it("counts every request byte as input at the higher of the input and cache-write prices, plus a framing allowance, and the full output maximum", () => {
    // (10,000 + 1,024) input tokens at the $1.25 cache-write price and
    // 12,000 output at $5 per million.
    expect(
      worstCaseSemanticOperationCost({ maximumOutputTokens: 12_000, requestInputBytes: 10_000, pricing: gpt61TerraPricingConfiguration }),
    ).toBeCloseTo(0.01378 + 0.06, 9);
    // Without a separate write price, the input price.
    expect(
      worstCaseSemanticOperationCost({
        maximumOutputTokens: 12_000,
        requestInputBytes: 10_000,
        pricing: { ...gpt61TerraPricingConfiguration, cacheWriteCostPerMillionTokens: null },
      }),
    ).toBeCloseTo(0.011024 + 0.06, 9);
  });

  it("applies long-context pricing when the input bound exceeds the threshold", () => {
    const cost = worstCaseSemanticOperationCost({
      maximumOutputTokens: 1_000,
      requestInputBytes: 300_000,
      pricing: gpt61TerraPricingConfiguration,
    });
    expect(cost).toBeCloseTo((301_024 / 1_000_000) * 1.25 * 2 + (1_000 / 1_000_000) * 5 * 1.5, 9);
  });
});

// Prompt-cache writes (November 30, 2026): caching is automatic, so the
// provider can bill writes without any request option.
describe("prompt-cache write pricing", () => {
  const usage = { inputTokens: 10_000, outputTokens: 500, cachedInputTokens: 1_000, reasoningTokens: 0, totalTokens: 10_500 };

  it("bills reported cache writes at the cache-write price and the rest of the input at the input price", () => {
    // 5,000 uncached at $1, 1,000 cached at $0.05, 4,000 written at $1.25 and
    // 500 output at $5 per million.
    expect(estimateSemanticOperationCost({ usage: { ...usage, cacheWriteInputTokens: 4_000 }, pricing: gpt61TerraPricingConfiguration }))
      .toBeCloseTo(0.005 + 0.00005 + 0.005 + 0.0025, 12);
    // No writes reported: unchanged.
    expect(estimateSemanticOperationCost({ usage, pricing: gpt61TerraPricingConfiguration })).toBeCloseTo(0.009 + 0.00005 + 0.0025, 12);
    // A configuration without a write price bills writes as input.
    expect(estimateSemanticOperationCost({ usage: { ...usage, cacheWriteInputTokens: 4_000 }, pricing: testSemanticPricing }))
      .toBe(estimateSemanticOperationCost({ usage, pricing: testSemanticPricing }));
  });

  it.each([
    // [pricing, input, cached input, cache write, output] per million tokens
    ["GPT-6.1 Terra", gpt61TerraPricingConfiguration, 1, 0.05, 1.25, 5],
    ["GPT-5.6 Luna", gpt56LunaPricingConfiguration, 0.2, 0.02, 0.25, 1.2],
    ["GPT-6 Luna", gpt6LunaPricingConfiguration, 0.1, 0.01, 0.125, 0.5],
  ] as const)("bills %s cache writes at its verified write price, in cost and in the worst case", (_name, pricing, input, cached, write, output) => {
    expect(estimateSemanticOperationCost({ usage: { ...usage, cacheWriteInputTokens: 4_000 }, pricing }))
      .toBeCloseTo((5_000 * input + 1_000 * cached + 4_000 * write + 500 * output) / 1_000_000, 12);
    // Worst case: every request byte (plus 1,024 framing tokens) at the write price.
    expect(worstCaseSemanticOperationCost({ maximumOutputTokens: 12_000, requestInputBytes: 10_000, pricing }))
      .toBeCloseTo((11_024 * write + 12_000 * output) / 1_000_000, 12);
    expect(write).toBeCloseTo(input * 1.25, 12);
  });

  it("keeps the earlier Luna pricing versions unchanged for history", () => {
    expect(historicalGpt56LunaPricingConfiguration).toMatchObject({ version: "openai-gpt-5.6-luna-standard-2026-08-26", inputCostPerMillionTokens: 0.2 });
    expect(historicalGpt6LunaPricingConfiguration).toMatchObject({ version: "openai-gpt-6-luna-standard-2026-09-22", inputCostPerMillionTokens: 0.1 });
    expect("cacheWriteCostPerMillionTokens" in historicalGpt56LunaPricingConfiguration).toBe(false);
    expect("cacheWriteCostPerMillionTokens" in historicalGpt6LunaPricingConfiguration).toBe(false);
  });

  it("leaves the cost Unknown when cached and written tokens exceed the input", () => {
    expect(estimateSemanticOperationCost({ usage: { ...usage, cacheWriteInputTokens: 9_500 }, pricing: gpt61TerraPricingConfiguration })).toBeNull();
  });

  it("reads input_tokens_details.cache_write_tokens from the provider response", async () => {
    const transport = createOpenAiResponsesTransport(async () =>
      new Response(
        JSON.stringify({
          status: "completed",
          output: [{ type: "message", content: [{ type: "output_text", text: '{"ok":true}' }] }],
          usage: {
            input_tokens: 10_000,
            output_tokens: 500,
            total_tokens: 10_500,
            input_tokens_details: { cached_tokens: 1_000, cache_write_tokens: 4_000 },
            output_tokens_details: { reasoning_tokens: 0 },
          },
        }),
        { status: 200 },
      ),
    );
    const response = await transport.execute({
      apiKey: "test-key-not-a-secret",
      model: "gpt-6.1-terra",
      maxOutputTokens: 900,
      reasoningEffort: "medium",
      operationId: "test.operation",
      instructions: "i",
      input: "{}",
      schemaName: "s",
      jsonSchema: {},
      signal: new AbortController().signal,
    });
    expect(response.usage).toMatchObject({ cachedInputTokens: 1_000, cacheWriteInputTokens: 4_000 });
  });
});

describe("execution-policy discrepancies", () => {
  const route = {
    provider: "openai" as const,
    model: "gpt-6.1-terra",
    pricingVersion: "openai-gpt-6.1-terra-standard-2026-11-29",
    reasoningEffort: "medium" as const,
    maximumOutputTokens: 12_000,
    timeoutMs: 120_000,
    semanticRetryLimit: 1,
  };
  const activePolicy = defineSemanticExecutionPolicy({ version: "v5", operations: { a: route, b: route } });

  it("is empty for identical routes", () => {
    expect(executionPolicyDiscrepancies({ queuedOperations: { a: route, b: route }, activePolicy })).toEqual([]);
  });

  it("names every differing field and every operation present on one side only", () => {
    expect(
      executionPolicyDiscrepancies({
        queuedOperations: { a: { ...route, reasoningEffort: "high", timeoutMs: 60_000, semanticRetryLimit: 0 }, c: route },
        activePolicy,
      }),
    ).toEqual(["a.reasoningEffort", "a.timeoutMs", "a.semanticRetryLimit", "b", "c"]);
    expect(
      executionPolicyDiscrepancies({ queuedOperations: { a: { ...route, model: "gpt-5.6-terra", maximumOutputTokens: 8_000 }, b: route }, activePolicy }),
    ).toEqual(["a.model", "a.maximumOutputTokens"]);
  });

  it("treats unreadable queued routes as a discrepancy", () => {
    expect(executionPolicyDiscrepancies({ queuedOperations: "not routes", activePolicy })).toEqual(["operations"]);
  });
});

describe("built-in pricing configurations", () => {
  const base = {
    OPENAI_API_KEY: "test-key-not-a-secret",
    AI_MAX_OUTPUT_TOKENS: "12000",
    AI_RETRY_LIMIT: "1",
    AI_CALL_BUDGET: "16",
    AI_REQUEST_TIMEOUT_MS: "120000",
  };

  it("lists GPT-6.1 Terra once, beside the historical GPT-5.6 Terra default", () => {
    const configurations = semanticPricingConfigurationsFromEnvironment(readSemanticEnvironment({ ...base, AI_MODEL: "gpt-5.6-terra" }));
    expect(configurations.map((item) => item.version)).toEqual([
      "openai-gpt-5.6-terra-standard-2026-07-30",
      "openai-gpt-5.6-luna-standard-2026-11-30",
      "openai-gpt-6-luna-standard-2026-11-30",
      "openai-gpt-6.1-terra-standard-2026-11-29",
    ]);
  });

  it("does not duplicate a built-in entry the environment configures identically, and keeps a conflicting one for refusal", () => {
    const identical = readSemanticEnvironment({
      ...base,
      AI_MODEL: "gpt-6.1-terra",
      AI_PRICING_MODEL: "gpt-6.1-terra",
      AI_PRICING_VERSION: "openai-gpt-6.1-terra-standard-2026-11-29",
      AI_INPUT_COST_PER_MILLION_TOKENS: "1",
      AI_CACHED_INPUT_COST_PER_MILLION_TOKENS: "0.05",
      AI_OUTPUT_COST_PER_MILLION_TOKENS: "5",
      AI_CACHE_WRITE_COST_PER_MILLION_TOKENS: "1.25",
      AI_PRICING_EFFECTIVE_FROM: "2026-11-29T00:00:00.000Z",
    });
    expect(semanticPricingConfigurationsFromEnvironment(identical).filter((item) => item.model === "gpt-6.1-terra")).toHaveLength(1);
    const conflicting = readSemanticEnvironment({
      ...base,
      AI_MODEL: "gpt-6.1-terra",
      AI_PRICING_MODEL: "gpt-6.1-terra",
      AI_PRICING_VERSION: "openai-gpt-6.1-terra-standard-2026-11-29",
      AI_OUTPUT_COST_PER_MILLION_TOKENS: "4",
    });
    expect(semanticPricingConfigurationsFromEnvironment(conflicting).filter((item) => item.model === "gpt-6.1-terra")).toHaveLength(2);
  });
});
