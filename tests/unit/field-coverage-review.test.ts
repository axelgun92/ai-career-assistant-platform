// WP2 Phase 0 (Codex WP2 review of 8a844ae): a comparison that needs REVIEW
// passes only with a complete approval of that exact cell's expected and
// observed values. The values here are diagnostic controls, not evidence.
import { describe, expect, it } from "vitest";
import { difference, reviewApprovalProblem, reviewedProblem } from "../support/field-coverage";

const expected = "Paris, Île-de-France, Toulouse, Occitanie";
const observed = "Paris, Occitanie, Toulouse, Île-de-France";
const cell = "welcome-to-the-jungle.EXT_A.location";
const found = difference("location", observed, expected);
const approval = { expected, observed, reviewer: "Alex", date: "2026-12-20", reason: "Diagnostic control: the posting lists the two regions in this order." };
const outcome = (record: unknown, at = cell, want: unknown = expected, got: unknown = observed) =>
  reviewedProblem(at, difference("location", got, want), { [cell]: record }, want, got);

describe("manual review approvals", () => {
  it("the control comparison needs review", () => {
    expect(found).toMatch(/^REVIEW: /);
  });
  it("fails without an approval, and passes with a complete approval of the exact values", () => {
    expect(reviewedProblem(cell, found, {}, expected, observed)).toMatch(/no recorded review approval/);
    expect(outcome(approval)).toBeNull();
  });
  it("rejects an approval holding only the observed value (Codex, 8a844ae)", () => {
    expect(outcome({ observed })).toMatch(/lacks expected/);
  });
  it("rejects an approval missing its reviewer, date or reason, or with an invalid one", () => {
    for (const part of ["expected", "observed", "reviewer", "date", "reason"] as const) {
      const { [part]: _omitted, ...partial } = approval;
      expect(outcome(partial), part).toMatch(new RegExp(`lacks ${part}`));
    }
    expect(outcome({ ...approval, reviewer: " " })).toMatch(/no reviewer/);
    expect(outcome({ ...approval, date: "20 December 2026" })).toMatch(/no valid date/);
    expect(outcome({ ...approval, reason: "ok" })).toMatch(/no reason/);
  });
  it("voids the approval when the expected association changes (Codex, 8a844ae)", () => {
    const changed = "Toulouse, Île-de-France, Paris, Occitanie";
    expect(difference("location", observed, changed)).toMatch(/^REVIEW: /);
    expect(outcome(approval, cell, changed, observed)).toMatch(/another expected value/);
  });
  it("voids the approval when the observed value changes", () => {
    const changed = "Occitanie, Paris, Île-de-France, Toulouse";
    expect(difference("location", changed, expected)).toMatch(/^REVIEW: /);
    expect(outcome(approval, cell, expected, changed)).toMatch(/another observed value/);
  });
  it("never carries an approval over to another specimen or field", () => {
    expect(outcome(approval, "welcome-to-the-jungle.EXT_B.location")).toMatch(/no recorded review approval/);
    expect(outcome(approval, "welcome-to-the-jungle.EXT_A.timeZoneRequirements")).toMatch(/no recorded review approval/);
  });
  it("never turns a mismatch into a pass", () => {
    const mismatch = difference("location", "Paris (On-site), Toulouse (Hybrid)", "Paris (Hybrid), Toulouse (On-site)");
    expect(reviewedProblem(cell, mismatch, { [cell]: { ...approval, expected: "Paris (Hybrid), Toulouse (On-site)", observed: "Paris (On-site), Toulouse (Hybrid)" } }, "Paris (Hybrid), Toulouse (On-site)", "Paris (On-site), Toulouse (Hybrid)")).toMatch(/^MISMATCH: /);
    expect(reviewApprovalProblem(approval, expected, observed)).toBeNull();
  });
});
