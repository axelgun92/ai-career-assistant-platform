import { z } from "zod";

// The active Customer Success execution policy (November 30, 2026): v5
// routes JD Reconstruction and Resume Match to GPT-6.1 Terra; every Luna
// assignment and every other route setting is unchanged from v4.
export const customerSuccessProductionSemanticPolicyVersion =
  "customer-success-semantic-policy-v5-terra61-luna-gpt6";

// Earlier production policies, kept so evaluations recorded under them stay
// identifiable. A queued evaluation carrying one of them is never executed
// under the active policy: the worker fails it closed.
export const customerSuccessHistoricalSemanticPolicyVersions = [
  "customer-success-semantic-policy-v4-final-terra-luna-gpt6",
] as const;

const postgresConnectionString = z.string().min(1).refine(
  (value) => {
    try {
      const protocol = new URL(value).protocol;
      return protocol === "postgresql:" || protocol === "postgres:";
    } catch {
      return false;
    }
  },
  { message: "DATABASE_URL must be a PostgreSQL connection string" },
);

export const serverEnvironmentSchema = z.object({
  DATABASE_URL: postgresConnectionString,
});

export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema>;

export function readServerEnvironment(
  environment: NodeJS.ProcessEnv = process.env,
): ServerEnvironment {
  return serverEnvironmentSchema.parse(environment);
}

export const semanticEnvironmentSchema = z.object({
  OPENAI_API_KEY: z.string().trim().min(1),
  AI_MODEL: z.string().trim().min(1),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().max(100_000),
  AI_RETRY_LIMIT: z.coerce.number().int().min(0).max(5),
  AI_CALL_BUDGET: z.coerce.number().int().positive().max(100),
  AI_REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1_000)
    .max(600_000),
  AI_DEFAULT_REASONING_EFFORT: z
    .enum(["none", "low", "medium", "high", "xhigh", "max"])
    .default("medium"),
  AI_EXECUTION_POLICY_VERSION: z
    .string()
    .trim()
    .min(1)
    .default(customerSuccessProductionSemanticPolicyVersion),
  AI_OPERATION_EXECUTION_OVERRIDES_JSON: z.string().default("{}"),
  AI_PRICING_PROVIDER: z.string().trim().min(1).default("openai"),
  AI_PRICING_MODEL: z.string().trim().min(1).default("gpt-5.6-terra"),
  AI_PRICING_VERSION: z
    .string()
    .trim()
    .min(1)
    .default("openai-gpt-5.6-terra-standard-2026-07-30"),
  AI_PRICING_CURRENCY: z
    .string()
    .trim()
    .regex(/^[A-Z]{3}$/)
    .default("USD"),
  AI_INPUT_COST_PER_MILLION_TOKENS: z.coerce.number().nonnegative().default(2),
  AI_CACHED_INPUT_COST_PER_MILLION_TOKENS: z.coerce
    .number()
    .nonnegative()
    .default(0.2),
  AI_OUTPUT_COST_PER_MILLION_TOKENS: z.coerce
    .number()
    .nonnegative()
    .default(12),
  // The default route's prompt-cache write price, when it has one (November
  // 30, 2026). Unset: writes cost the standard input price.
  AI_CACHE_WRITE_COST_PER_MILLION_TOKENS: z.coerce.number().nonnegative().optional(),
  AI_LONG_CONTEXT_THRESHOLD_TOKENS: z.coerce
    .number()
    .int()
    .positive()
    .default(272_000),
  AI_LONG_CONTEXT_INPUT_MULTIPLIER: z.coerce
    .number()
    .positive()
    .default(2),
  AI_LONG_CONTEXT_OUTPUT_MULTIPLIER: z.coerce
    .number()
    .positive()
    .default(1.5),
  AI_PRICING_EFFECTIVE_FROM: z
    .string()
    .datetime({ offset: true })
    .default("2026-07-30T00:00:00.000Z"),
}).superRefine((value, context) => {
  if (value.AI_PRICING_PROVIDER !== "openai") {
    context.addIssue({
      code: "custom",
      path: ["AI_PRICING_PROVIDER"],
      message: "The configured semantic provider is openai",
    });
  }
  if (value.AI_PRICING_MODEL !== value.AI_MODEL) {
    context.addIssue({
      code: "custom",
      path: ["AI_PRICING_MODEL"],
      message: "AI_PRICING_MODEL must match AI_MODEL",
    });
  }
});

export const evaluationWorkerEnvironmentSchema = z.object({
  EVALUATION_JOB_MAX_ATTEMPTS: z.coerce.number().int().positive().max(10),
  EVALUATION_JOB_LEASE_SECONDS: z.coerce.number().int().min(30).max(3_600),
  EVALUATION_WORKER_POLL_MS: z.coerce.number().int().min(100).max(60_000),
});

export type SemanticEnvironment = z.infer<typeof semanticEnvironmentSchema>;
export type EvaluationWorkerEnvironment = z.infer<
  typeof evaluationWorkerEnvironmentSchema
>;

export function readSemanticEnvironment(
  environment: NodeJS.ProcessEnv = process.env,
): SemanticEnvironment {
  return semanticEnvironmentSchema.parse(environment);
}

export function semanticPricingFromEnvironment(
  environment: SemanticEnvironment,
) {
  return {
    provider: environment.AI_PRICING_PROVIDER,
    model: environment.AI_PRICING_MODEL,
    version: environment.AI_PRICING_VERSION,
    currency: environment.AI_PRICING_CURRENCY,
    inputCostPerMillionTokens:
      environment.AI_INPUT_COST_PER_MILLION_TOKENS,
    cachedInputCostPerMillionTokens:
      environment.AI_CACHED_INPUT_COST_PER_MILLION_TOKENS,
    outputCostPerMillionTokens:
      environment.AI_OUTPUT_COST_PER_MILLION_TOKENS,
    cacheWriteCostPerMillionTokens:
      environment.AI_CACHE_WRITE_COST_PER_MILLION_TOKENS ?? null,
    longContextThresholdTokens:
      environment.AI_LONG_CONTEXT_THRESHOLD_TOKENS,
    longContextInputMultiplier:
      environment.AI_LONG_CONTEXT_INPUT_MULTIPLIER,
    longContextOutputMultiplier:
      environment.AI_LONG_CONTEXT_OUTPUT_MULTIPLIER,
    effectiveFrom: new Date(environment.AI_PRICING_EFFECTIVE_FROM),
    effectiveTo: null,
  };
}

// Luna standard pricing as first configured (no separate cache-write price):
// kept for history only. Attempts recorded under these versions keep them;
// nothing new is priced with them.
export const historicalGpt56LunaPricingConfiguration = {
  provider: "openai",
  model: "gpt-5.6-luna",
  version: "openai-gpt-5.6-luna-standard-2026-08-26",
  currency: "USD",
  inputCostPerMillionTokens: 0.2,
  cachedInputCostPerMillionTokens: 0.02,
  outputCostPerMillionTokens: 1.2,
  longContextThresholdTokens: 272_000,
  longContextInputMultiplier: 2,
  longContextOutputMultiplier: 1.5,
  effectiveFrom: new Date("2026-08-26T00:00:00.000Z"),
  effectiveTo: null,
} as const;

export const historicalGpt6LunaPricingConfiguration = {
  provider: "openai",
  model: "gpt-6-luna",
  version: "openai-gpt-6-luna-standard-2026-09-22",
  currency: "USD",
  inputCostPerMillionTokens: 0.1,
  cachedInputCostPerMillionTokens: 0.01,
  outputCostPerMillionTokens: 0.5,
  longContextThresholdTokens: 272_000,
  longContextInputMultiplier: 2,
  longContextOutputMultiplier: 1.5,
  effectiveFrom: new Date("2026-09-22T00:00:00.000Z"),
  effectiveTo: null,
} as const;

// Active Luna standard pricing (November 30, 2026): the same input, cached
// input and output prices, plus the verified prompt-cache write price (1.25×
// the uncached input price, per OpenAI's model documentation). A new version,
// so the earlier pricing records keep their meaning.
export const gpt56LunaPricingConfiguration = {
  ...historicalGpt56LunaPricingConfiguration,
  version: "openai-gpt-5.6-luna-standard-2026-11-30",
  cacheWriteCostPerMillionTokens: 0.25,
  effectiveFrom: new Date("2026-11-30T00:00:00.000Z"),
} as const;

export const gpt6LunaPricingConfiguration = {
  ...historicalGpt6LunaPricingConfiguration,
  version: "openai-gpt-6-luna-standard-2026-11-30",
  cacheWriteCostPerMillionTokens: 0.125,
  effectiveFrom: new Date("2026-11-30T00:00:00.000Z"),
} as const;

// GPT-6.1 Terra standard pricing (November 30, 2026), as verified in the
// independent benchmark configuration of November 29, 2026 under the
// production naming convention, including its $1.25 prompt-cache write
// price: caching is automatic, so the provider can bill writes (reported as
// input_tokens_details.cache_write_tokens) without any request option.
export const gpt61TerraPricingConfiguration = {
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
} as const;

const builtInPricingConfigurations = [
  gpt56LunaPricingConfiguration,
  gpt6LunaPricingConfiguration,
  gpt61TerraPricingConfiguration,
] as const;

// The environment's default-route pricing plus every built-in configuration.
// A built-in entry with the same provider, model and version as the
// environment's is listed once only when every price matches it exactly;
// otherwise both are kept and the pricing validation refuses the duplicate,
// so a conflicting price can never be used silently.
export function semanticPricingConfigurationsFromEnvironment(
  environment: SemanticEnvironment,
) {
  const configured = semanticPricingFromEnvironment(environment);
  const samePricing = (builtIn: (typeof builtInPricingConfigurations)[number]) =>
    builtIn.provider === configured.provider &&
    builtIn.model === configured.model &&
    builtIn.version === configured.version &&
    builtIn.currency === configured.currency &&
    builtIn.inputCostPerMillionTokens === configured.inputCostPerMillionTokens &&
    builtIn.cachedInputCostPerMillionTokens === configured.cachedInputCostPerMillionTokens &&
    builtIn.outputCostPerMillionTokens === configured.outputCostPerMillionTokens &&
    ("cacheWriteCostPerMillionTokens" in builtIn ? builtIn.cacheWriteCostPerMillionTokens : null) ===
      configured.cacheWriteCostPerMillionTokens &&
    builtIn.longContextThresholdTokens === configured.longContextThresholdTokens &&
    builtIn.longContextInputMultiplier === configured.longContextInputMultiplier &&
    builtIn.longContextOutputMultiplier === configured.longContextOutputMultiplier &&
    builtIn.effectiveFrom.getTime() === configured.effectiveFrom.getTime();
  return [
    configured,
    ...builtInPricingConfigurations.filter((builtIn) => !samePricing(builtIn)),
  ];
}

export function readEvaluationWorkerEnvironment(
  environment: NodeJS.ProcessEnv = process.env,
): EvaluationWorkerEnvironment {
  return evaluationWorkerEnvironmentSchema.parse(environment);
}

// The retrieval worker (feature 11). Every setting is optional.
// RETRIEVAL_BROWSER_EXECUTABLE (feature 14) is the Chromium or Chrome binary
// for browser-assisted sources (LinkedIn); without it they cannot run.
export const retrievalWorkerEnvironmentSchema = z.object({
  RETRIEVAL_WORKER_POLL_MS: z.coerce.number().int().min(1_000).max(3_600_000).default(60_000),
  RETRIEVAL_USER_AGENT: z.string().trim().min(1).max(200).optional(),
  RETRIEVAL_BROWSER_EXECUTABLE: z.string().trim().min(1).max(500).optional(),
});

export type RetrievalWorkerEnvironment = z.infer<typeof retrievalWorkerEnvironmentSchema>;

export function readRetrievalWorkerEnvironment(
  environment: NodeJS.ProcessEnv = process.env,
): RetrievalWorkerEnvironment {
  return retrievalWorkerEnvironmentSchema.parse(environment);
}
