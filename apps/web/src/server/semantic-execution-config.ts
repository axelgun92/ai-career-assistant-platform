import {
  customerSuccessProviderCallingOperationIds,
  customerSuccessSemanticOperationIds,
  type CustomerSuccessSemanticOperationId,
} from "@ai-career/customer-success";
import {
  defineSemanticExecutionPolicy,
  semanticOperationExecutionPolicySchema,
  validateSemanticExecutionPolicyPricing,
  type SemanticExecutorConfig,
  type SemanticOperationExecutionPolicy,
} from "@ai-career/evaluation";
import {
  readSemanticEnvironment,
  gpt56LunaPricingConfiguration,
  gpt61TerraPricingConfiguration,
  gpt6LunaPricingConfiguration,
  semanticPricingConfigurationsFromEnvironment,
  semanticPricingFromEnvironment,
  type SemanticEnvironment,
} from "@ai-career/shared";
import { z } from "zod";

const operationOverrideSchema = semanticOperationExecutionPolicySchema.partial();
const operationOverridesSchema = z.record(
  z.string().trim().min(1),
  operationOverrideSchema,
);

const approvedProductionOperationOverrides: Partial<
  Record<
    CustomerSuccessSemanticOperationId,
    Partial<SemanticOperationExecutionPolicy>
  >
> = {
  // Policy v5 (November 30, 2026): JD Reconstruction and Resume Match
  // (including Effective Seniority) run on GPT-6.1 Terra. The route model
  // and pricing are selected here; per-operation timeouts are resolved below.
  "customer-success.jd-reconstruction": {
    model: gpt61TerraPricingConfiguration.model,
    pricingVersion: gpt61TerraPricingConfiguration.version,
  },
  "customer-success.resume-match": {
    model: gpt61TerraPricingConfiguration.model,
    pricingVersion: gpt61TerraPricingConfiguration.version,
  },
  "customer-success.job-evaluation": {
    model: gpt56LunaPricingConfiguration.model,
    pricingVersion: gpt56LunaPricingConfiguration.version,
  },
  "customer-success.company-alignment": {
    model: gpt6LunaPricingConfiguration.model,
    pricingVersion: gpt6LunaPricingConfiguration.version,
  },
  "customer-success.organizational-maturity": {
    model: gpt56LunaPricingConfiguration.model,
    pricingVersion: gpt56LunaPricingConfiguration.version,
  },
  "customer-success.alex-fit": {
    model: gpt56LunaPricingConfiguration.model,
    pricingVersion: gpt56LunaPricingConfiguration.version,
  },
  "customer-success.burnout-risk": {
    model: gpt6LunaPricingConfiguration.model,
    pricingVersion: gpt6LunaPricingConfiguration.version,
  },
  "customer-success.opportunity-priority": {
    model: gpt56LunaPricingConfiguration.model,
    pricingVersion: gpt56LunaPricingConfiguration.version,
  },
};

function readOperationOverrides(value: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error("AI operation execution overrides must be valid JSON");
  }
  const overrides = operationOverridesSchema.parse(parsed);
  const knownOperations = new Set<string>(customerSuccessSemanticOperationIds);
  if (Object.keys(overrides).some((operationId) => !knownOperations.has(operationId))) {
    throw new Error("AI operation execution overrides contain an unknown operation");
  }
  return overrides;
}

export function semanticExecutorConfigFromEnvironment(
  environment: SemanticEnvironment = readSemanticEnvironment(),
): SemanticExecutorConfig {
  const pricing = semanticPricingFromEnvironment(environment);
  const pricingConfigurations =
    semanticPricingConfigurationsFromEnvironment(environment);
  const overrides = readOperationOverrides(
    environment.AI_OPERATION_EXECUTION_OVERRIDES_JSON,
  );
  const defaultRoute: SemanticOperationExecutionPolicy = {
    provider: "openai",
    model: environment.AI_MODEL,
    pricingVersion: environment.AI_PRICING_VERSION,
    reasoningEffort: environment.AI_DEFAULT_REASONING_EFFORT,
    maximumOutputTokens: environment.AI_MAX_OUTPUT_TOKENS,
    timeoutMs: environment.AI_REQUEST_TIMEOUT_MS,
    semanticRetryLimit: environment.AI_RETRY_LIMIT,
  };
  const executionPolicy = defineSemanticExecutionPolicy({
    version: environment.AI_EXECUTION_POLICY_VERSION,
    operations: Object.fromEntries(
      customerSuccessSemanticOperationIds.map((operationId) => [
        operationId,
        {
          ...defaultRoute,
          ...approvedProductionOperationOverrides[operationId],
          // Resume Match repeatedly reached the previous deadline before headers
          // (December 3, 2026). Other operations and explicit overrides retain
          // their configured deadlines.
          ...(operationId === "customer-success.resume-match" &&
            (overrides[operationId]?.model ??
              approvedProductionOperationOverrides[operationId]?.model) === gpt61TerraPricingConfiguration.model
            ? { timeoutMs: 240_000 }
            : {}),
          ...overrides[operationId],
        },
      ]),
    ),
  });
  validateSemanticExecutionPolicyPricing({
    policy: executionPolicy,
    pricingConfigurations,
  });

  return {
    apiKey: environment.OPENAI_API_KEY,
    model: environment.AI_MODEL,
    maxOutputTokens: environment.AI_MAX_OUTPUT_TOKENS,
    retryLimit: environment.AI_RETRY_LIMIT,
    callBudget: environment.AI_CALL_BUDGET,
    timeoutMs: environment.AI_REQUEST_TIMEOUT_MS,
    pricing,
    executionPolicy,
    pricingConfigurations,
  };
}

// The effective routing of a configuration, as the doctor and the worker's
// startup line report it (December 1, 2026): each provider-calling operation
// grouped under the model it actually runs on, then the deterministic stages.
// The default route (AI_MODEL) is reported separately; it serves only an
// operation without an approved route of its own, and no provider-calling
// operation uses it under policy v5.
export function describeEffectiveRouting(config: SemanticExecutorConfig) {
  const byModel = new Map<string, string[]>();
  for (const [operationId, route] of Object.entries(config.executionPolicy?.operations ?? {})) {
    if (!(customerSuccessProviderCallingOperationIds as readonly string[]).includes(operationId)) continue;
    const name = operationId.replace(/^customer-success\./, "");
    byModel.set(route.model, [...(byModel.get(route.model) ?? []), name]);
  }
  const routes = [...byModel.entries()].map(([model, operations]) => `${model}: ${operations.join(", ")}`).join("; ");
  const defaultUsed = byModel.has(config.model);
  return {
    policyVersion: config.executionPolicy?.version ?? "unversioned",
    routes,
    deterministic: "ghost-job-risk, final-recommendation",
    defaultRoute: `${config.model}${defaultUsed ? "" : " (used by no provider-calling operation)"}`,
    providerCalls: customerSuccessProviderCallingOperationIds.length,
  };
}

// How long the worker's lease must be (December 1, 2026). The lease is
// renewed by every fenced write and by the durable record made before each
// provider request (C4), so it needs to outlast the longest stretch without
// one: a single provider request, bounded by its timeout, plus the
// conversion and persistence around it. It does not need to cover a whole
// evaluation. The margin covers that processing and database latency.
export const workerLeaseProcessingMarginSeconds = 60;
export function minimumWorkerLeaseSeconds(config: SemanticExecutorConfig) {
  const timeouts = Object.values(config.executionPolicy?.operations ?? {}).map((route) => route.timeoutMs);
  const longestRequestMs = Math.max(config.timeoutMs, ...timeouts);
  return Math.ceil(longestRequestMs / 1000) + workerLeaseProcessingMarginSeconds;
}
