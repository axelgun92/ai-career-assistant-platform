import { z } from "zod";

const requiredText = z.string().trim().min(1);

export const semanticPricingConfigurationSchema = z
  .object({
    provider: requiredText,
    model: requiredText,
    version: requiredText,
    currency: requiredText.regex(/^[A-Z]{3}$/),
    inputCostPerMillionTokens: z.number().finite().nonnegative(),
    cachedInputCostPerMillionTokens: z.number().finite().nonnegative(),
    outputCostPerMillionTokens: z.number().finite().nonnegative(),
    // The price of input tokens the provider reports as prompt-cache writes
    // (November 30, 2026). Caching is automatic, so writes are billed without
    // any request option. Null or absent: writes cost the standard input price
    // (configurations without a separate write price).
    cacheWriteCostPerMillionTokens: z.number().finite().nonnegative().nullable().optional(),
    longContextThresholdTokens: z.number().int().positive().nullable(),
    longContextInputMultiplier: z.number().finite().positive(),
    longContextOutputMultiplier: z.number().finite().positive(),
    effectiveFrom: z.coerce.date(),
    effectiveTo: z.coerce.date().nullable(),
  })
  .strict();

export interface SemanticTokenUsage {
  inputTokens: number | null;
  outputTokens: number | null;
  cachedInputTokens: number | null;
  // Input tokens reported as prompt-cache writes (a part of inputTokens,
  // disjoint from cachedInputTokens). Absent or null: none reported.
  cacheWriteInputTokens?: number | null;
  reasoningTokens: number | null;
  totalTokens: number | null;
}

export function estimateSemanticOperationCost(input: {
  usage: SemanticTokenUsage;
  pricing: SemanticPricingConfiguration;
}): number | null {
  const { inputTokens, outputTokens, cachedInputTokens } = input.usage;
  const cacheWriteInputTokens = input.usage.cacheWriteInputTokens ?? 0;
  if (
    inputTokens === null ||
    outputTokens === null ||
    cachedInputTokens === null ||
    cachedInputTokens + cacheWriteInputTokens > inputTokens
  ) {
    return null;
  }

  const longContext =
    input.pricing.longContextThresholdTokens !== null &&
    inputTokens > input.pricing.longContextThresholdTokens;
  const inputMultiplier = longContext
    ? input.pricing.longContextInputMultiplier
    : 1;
  const outputMultiplier = longContext
    ? input.pricing.longContextOutputMultiplier
    : 1;
  const uncachedInputTokens = inputTokens - cachedInputTokens - cacheWriteInputTokens;
  const cacheWriteCost =
    input.pricing.cacheWriteCostPerMillionTokens ?? input.pricing.inputCostPerMillionTokens;
  const cost =
    (uncachedInputTokens / 1_000_000) *
      input.pricing.inputCostPerMillionTokens *
      inputMultiplier +
    (cacheWriteInputTokens / 1_000_000) * cacheWriteCost * inputMultiplier +
    (cachedInputTokens / 1_000_000) *
      input.pricing.cachedInputCostPerMillionTokens *
      inputMultiplier +
    (outputTokens / 1_000_000) *
      input.pricing.outputCostPerMillionTokens *
      outputMultiplier;

  return Number(cost.toFixed(12));
}

function completeTokenTotal(
  attempts: SemanticUsageSummaryAttempt[],
  field: keyof SemanticTokenUsage,
): number | null {
  if (
    attempts.length === 0 ||
    attempts.some((attempt) => attempt[field] === null)
  ) {
    return null;
  }
  return attempts.reduce(
    (total, attempt) => total + (attempt[field] as number),
    0,
  );
}

export interface SemanticUsageSummaryAttempt extends SemanticTokenUsage {
  estimatedCost: number | null;
  pricingConfigurationVersion: string | null;
  pricingCurrency: string | null;
}

export function summarizeSemanticUsage(
  attempts: SemanticUsageSummaryAttempt[],
) {
  const versions = [
    ...new Set(
      attempts.flatMap((attempt) =>
        attempt.pricingConfigurationVersion
          ? [attempt.pricingConfigurationVersion]
          : [],
      ),
    ),
  ];
  const currencies = [
    ...new Set(
      attempts.flatMap((attempt) =>
        attempt.pricingCurrency ? [attempt.pricingCurrency] : [],
      ),
    ),
  ];
  const completeCost =
    attempts.length > 0 &&
    attempts.every((attempt) => attempt.estimatedCost !== null) &&
    currencies.length === 1;

  return {
    attemptCount: attempts.length,
    inputTokens: completeTokenTotal(attempts, "inputTokens"),
    outputTokens: completeTokenTotal(attempts, "outputTokens"),
    cachedInputTokens: completeTokenTotal(attempts, "cachedInputTokens"),
    reasoningTokens: completeTokenTotal(attempts, "reasoningTokens"),
    totalTokens: completeTokenTotal(attempts, "totalTokens"),
    estimatedCost: completeCost
      ? Number(
          attempts
            .reduce(
              (total, attempt) => total + (attempt.estimatedCost as number),
              0,
            )
            .toFixed(12),
        )
      : null,
    currency: completeCost ? currencies[0]! : null,
    pricingConfigurationVersions: versions,
  };
}

export type SemanticPricingConfiguration = z.infer<
  typeof semanticPricingConfigurationSchema
>;

// Fixed allowance for request framing beyond the measured request text.
const requestFramingTokenAllowance = 1_024;

// The most an attempt can cost before its usage is known (November 30, 2026):
// every request byte counted as an input token at the higher of the input and
// cache-write prices (no token is shorter than one byte), plus a framing
// allowance, and the route's full output maximum, with long-context pricing
// whenever that input bound exceeds the threshold. Used to hold budget for, and to resolve, attempts whose charge
// was never reported.
export function worstCaseSemanticOperationCost(input: {
  maximumOutputTokens: number;
  requestInputBytes: number;
  pricing: SemanticPricingConfiguration;
}): number {
  const inputTokens = input.requestInputBytes + requestFramingTokenAllowance;
  const writesCostMore =
    (input.pricing.cacheWriteCostPerMillionTokens ?? 0) > input.pricing.inputCostPerMillionTokens;
  return estimateSemanticOperationCost({
    usage: {
      inputTokens,
      outputTokens: input.maximumOutputTokens,
      cachedInputTokens: 0,
      cacheWriteInputTokens: writesCostMore ? inputTokens : 0,
      reasoningTokens: null,
      totalTokens: null,
    },
    pricing: input.pricing,
  }) as number;
}
