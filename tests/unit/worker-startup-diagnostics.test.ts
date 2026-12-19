// Evaluation worker startup diagnostics (December 1, 2026).
// - The lease warning compared the lease with a whole evaluation (call
//   budget × request timeout, e.g. 960 s). Since C4 the lease is renewed
//   before every provider request and by every fenced write, so the lease
//   only has to outlast one request plus its processing.
// - The startup line printed the default model (gpt-5.6-terra), which no
//   provider-calling operation uses under policy v5; it now reports the
//   effective routing the doctor reports.
import { describe, expect, it } from "vitest";
import { readSemanticEnvironment } from "@ai-career/shared";
import {
  describeEffectiveRouting,
  minimumWorkerLeaseSeconds,
  semanticExecutorConfigFromEnvironment,
  workerLeaseProcessingMarginSeconds,
} from "../../apps/web/src/server/semantic-execution-config";
import { workerLeaseWarning } from "../../apps/web/src/server/worker-lease";

const config = (overrides: Record<string, string> = {}) =>
  semanticExecutorConfigFromEnvironment(readSemanticEnvironment({
    OPENAI_API_KEY: "not-a-real-key",
    AI_MODEL: "gpt-5.6-terra",
    AI_MAX_OUTPUT_TOKENS: "12000",
    AI_RETRY_LIMIT: "1",
    AI_CALL_BUDGET: "8",
    AI_REQUEST_TIMEOUT_MS: "120000",
    ...overrides,
  }));

describe("worker lease check", () => {
  it("fits a 240 s Resume Match deadline plus the processing margin in the existing 300 s lease", () => {
    expect(minimumWorkerLeaseSeconds(config())).toBe(240 + workerLeaseProcessingMarginSeconds);
    expect(workerLeaseWarning(300, config())).toBeNull();
    expect(workerLeaseWarning(299, config())).toContain("at least 300");
    expect(workerLeaseWarning(300, config({ AI_CALL_BUDGET: "16" }))).toBeNull();
  });

  it("warns when one provider request plus processing could outlast the lease", () => {
    const warning = workerLeaseWarning(150, config({
      AI_OPERATION_EXECUTION_OVERRIDES_JSON: JSON.stringify({ "customer-success.resume-match": { timeoutMs: 120_000 } }),
    }));
    expect(warning).toContain("shorter than one provider request plus processing (180s");
    expect(warning).toContain("EVALUATION_JOB_LEASE_SECONDS to at least 180");
    expect(warning).not.toMatch(/worst-case run|960/);
    expect(workerLeaseWarning(300, config({ AI_REQUEST_TIMEOUT_MS: "300000" }))).toContain("at least 360");
  });
});

describe("effective routing", () => {
  it("reports each provider-calling operation under its model, the deterministic stages, and the unused default route", () => {
    const routing = describeEffectiveRouting(config());
    expect(routing.policyVersion).toBe("customer-success-semantic-policy-v5-terra61-luna-gpt6");
    expect(routing.routes).toBe(
      "gpt-6.1-terra: jd-reconstruction, resume-match; gpt-5.6-luna: job-evaluation, organizational-maturity, alex-fit, opportunity-priority; gpt-6-luna: company-alignment, burnout-risk",
    );
    expect(routing.routes).not.toContain("ghost-job-risk");
    expect(routing.deterministic).toBe("ghost-job-risk, final-recommendation");
    expect(routing.providerCalls).toBe(8);
    expect(routing.defaultRoute).toBe("gpt-5.6-terra (used by no provider-calling operation)");
  });

  it("does not mark the default route unused when an override routes an operation to it", () => {
    const routing = describeEffectiveRouting(config({
      AI_OPERATION_EXECUTION_OVERRIDES_JSON: JSON.stringify({ "customer-success.alex-fit": { model: "gpt-5.6-terra", pricingVersion: "openai-gpt-5.6-terra-standard-2026-07-30" } }),
    }));
    expect(routing.defaultRoute).toBe("gpt-5.6-terra");
    expect(routing.routes).toContain("gpt-5.6-terra: alex-fit");
  });
});
