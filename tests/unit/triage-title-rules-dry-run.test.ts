import { describe, expect, it } from "vitest";
import { formatTitleRuleDryRun, titleRuleChange } from "../../apps/web/src/server/triage-title-rules-dry-run";

// The read-only report of the November 30, 2026 title-rule change.
describe("title-rule dry run", () => {
  const reason = (code: string, disposition: "REJECT" | "NEEDS_REVIEW") => ({ code, fields: ["title"], disposition, message: "m" });

  it("reports a job whose title-related reasons change and ignores other reason changes", () => {
    const row = titleRuleChange({
      opportunityId: "o-1",
      title: "Customer Success Manager — Senior Living",
      stored: { outcome: "REJECT", reasons: [reason("seniority-above-mid-level", "REJECT")] },
      next: { outcome: "EVALUATE", reasons: [] },
    });
    expect(row).toMatchObject({ storedOutcome: "REJECT", newOutcome: "EVALUATE", storedTitleReasons: ["seniority-above-mid-level:REJECT"], newTitleReasons: [] });
    expect(
      titleRuleChange({
        opportunityId: "o-2",
        title: "Customer Success Manager",
        stored: { outcome: "NEEDS_REVIEW", reasons: [reason("salary-us-review", "NEEDS_REVIEW")] },
        next: { outcome: "EVALUATE", reasons: [] },
      }),
    ).toBeNull();
    expect(formatTitleRuleDryRun([row!], 2)).toContain("2 dismissed job(s) with a stored triage assessment scanned; 1 would have different title-related reasons");
  });
});
