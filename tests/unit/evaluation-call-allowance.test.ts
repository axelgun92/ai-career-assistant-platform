// The per-evaluation AI call allowance (December 1, 2026): a normal Customer
// Success evaluation sends eight provider calls. Ghost Job Risk is
// deterministic Unknown and the Final Recommendation is deterministic, so the
// Budget page's minimum is eight, not the nine operation IDs.
import { describe, expect, it } from "vitest";
import { customerSuccessProviderCallingOperationIds, customerSuccessSemanticOperationIds } from "@ai-career/customer-success";
import { createBudgetService, evaluationCallLimitBounds } from "../../apps/web/src/server/budget-service";

describe("evaluation call allowance", () => {
  it("counts the eight provider-calling operations, not Ghost Job Risk", () => {
    expect(customerSuccessSemanticOperationIds).toHaveLength(9);
    expect(customerSuccessProviderCallingOperationIds).toHaveLength(8);
    expect(customerSuccessProviderCallingOperationIds).not.toContain("customer-success.ghost-job-risk");
    expect(evaluationCallLimitBounds(8)).toEqual({ minimum: 8, maximum: 8 });
    expect(evaluationCallLimitBounds(16)).toEqual({ minimum: 8, maximum: 16 });
  });

  it("a system maximum of eight accepts an allowance of eight (it refused every value before)", async () => {
    const saved: unknown[] = [];
    const service = createBudgetService({
      budgets: {
        saveSettings: async (settings: unknown) => { saved.push(settings); },
      } as never,
      admissions: {} as never,
      deferrals: {} as never,
      pricingCurrencies: () => ["USD"],
      callLimitBounds: () => evaluationCallLimitBounds(8),
    } as never);
    // (The status read after saving is not under test; its error is ignored.)
    const save = (evaluationCallLimit: number) =>
      service
        .updateSettings({ amount: 5, currency: "USD", timeZone: "UTC", reservePerEvaluation: 1, enforced: true, evaluationCallLimit })
        .catch((error: { issues?: unknown }) => error.issues ?? null);
    expect(await save(7)).toEqual([{ path: "evaluationCallLimit", message: "A normal evaluation needs at least 8 AI calls" }]);
    expect(await save(9)).toEqual([{ path: "evaluationCallLimit", message: "The AI call allowance cannot exceed the system maximum of 8" }]);
    await save(8);
    expect(saved).toHaveLength(1);
  });
});
