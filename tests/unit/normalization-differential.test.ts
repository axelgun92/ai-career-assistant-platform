// The real-corpus differential classifies every change (December 8, 2026).
import { describe, expect, it } from "vitest";
import { compareRecords, validateIntended, type DifferentialRecord } from "../../apps/web/src/server/normalization-differential";

const record = (id: string, output: unknown, triage: DifferentialRecord["triage"] = null, source = "greenhouse"): DifferentialRecord => ({
  id,
  evidence: "real",
  source,
  output,
  triage,
});

describe("normalization differential", () => {
  it("classifies a change matching a cited decision as INTENDED and anything else as UNINTENDED", () => {
    const before = [record("a", { opportunity: { location: "Paris", remoteStatus: "UNKNOWN" } }, { outcome: "NEEDS_REVIEW", reasons: ["x"] })];
    const after = [record("a", { opportunity: { location: "Paris", remoteStatus: "REMOTE", jdLanguage: { status: "ASSESSED" } } }, { outcome: "REJECT", reasons: ["language-jd-unsupported", "x"] })];
    const report = compareRecords(before, after, [
      { reference: "cell:*.*.jdLanguage.REAL_SINGLE_LANGUAGE", description: "new field", fieldPrefix: "opportunity.jdLanguage" },
      { reference: "R1", description: "language reason", fieldPrefix: "triage" },
    ]);
    expect(report.changes.map((change) => [change.path, change.classification])).toEqual([
      ["opportunity.remoteStatus", "UNINTENDED"],
      ["opportunity.jdLanguage", "INTENDED"],
      ["triage.outcome", "INTENDED"],
      ["triage.reasons", "INTENDED"],
    ]);
    expect(report.unintended).toBe(1);
  });

  it("scopes an intended change to its listed sources", () => {
    const report = compareRecords([record("a", { v: 1 }, null, "lever")], [record("a", { v: 2 }, null, "lever")], [
      { reference: "S5", description: "Ashby secondary locations", fieldPrefix: "v", sources: ["ashby"] },
    ]);
    expect(report.unintended).toBe(1);
  });

  it("reports records that disappeared", () => {
    expect(compareRecords([record("a", 1)], [], []).missingAfter).toEqual(["a"]);
  });

  it("requires every intended change to cite a defect, decision or cell", () => {
    expect(validateIntended([{ reference: "because", description: "x", fieldPrefix: "a" }])[0]).toMatch(/not a defect, decision or cell id/);
    expect(validateIntended([{ reference: "D6", description: "geography", fieldPrefix: "triage" }])).toEqual([]);
  });
});
