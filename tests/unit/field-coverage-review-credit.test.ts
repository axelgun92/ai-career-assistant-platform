// WP2 Phase 0 (Codex WP2 review of 7fc82ba): the coverage writer credits a
// cell by manual review only when the current replay's observed value is the
// one approved. A changed observed value, a changed expected value, an
// incomplete approval or an unknown replay leaves the cell uncredited. The
// approval and replay values here are diagnostic controls, not evidence.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { difference } from "../support/field-coverage";
import { describeCell, expectationsFile } from "../support/field-coverage-writer";

type Expectations = Parameters<typeof describeCell>[2];
const base = JSON.parse(readFileSync(expectationsFile, "utf8")) as Expectations;
const cell = "greenhouse.API.location";
const expected = base.items["greenhouse.API"]!.expected.location as string;
// Parts of one alternative reordered: the comparator cannot tell this from a
// moved association, so it needs review.
const observed = "Remote, Canada; Remote, United Kingdom; United States, Remote";
const approval = { expected, observed, reviewer: "Alex", date: "2026-12-20", reason: "Diagnostic control: the order of the parts is the posting's own." };
const withReview = (record: unknown, item: Partial<Record<string, unknown>> = {}): Expectations => {
  const copy = structuredClone(base);
  copy.reviews = { [cell]: record as never };
  Object.assign(copy.items["greenhouse.API"]!.expected, item);
  return copy;
};
const replay = (value: unknown) => (at: string) => (at === cell ? { value } : undefined);
const status = (expectations: Expectations, replayed?: (at: string) => { value: unknown } | undefined) => describeCell("greenhouse.API", "location", expectations, replayed);

describe("reviewed coverage credit in the coverage writer", () => {
  it("the control comparison needs review, and the cell is RT without a review", () => {
    expect(difference("location", observed, expected)).toMatch(/^REVIEW: /);
    expect(status(base).status).toBe("RT");
  });
  it("credits a valid approval of the current replay's exact values", () => {
    const result = status(withReview(approval), replay(observed));
    expect(result.status).toBe("RT");
    expect(result.limitation).toMatch(/Equivalence confirmed by manual review/);
  });
  it("does not credit an approval after the observed value changed (Codex, 7fc82ba)", () => {
    const changed = "Remote, Canada; United Kingdom, Remote; Remote, United States";
    expect(difference("location", changed, expected)).toMatch(/^REVIEW: /);
    const result = status(withReview(approval), replay(changed));
    expect(result.status).toBe("UV");
    expect(result.limitation).toMatch(/not verified against the current replay/);
  });
  it("does not credit an approval after the expected value changed", () => {
    const changedExpected = "Remote, Canada; United Kingdom, Remote; Remote, United States";
    expect(status(withReview(approval, { location: changedExpected }), replay(observed)).status).toBe("UV");
  });
  it("does not credit a reviewed cell whose current observed value cannot be verified", () => {
    expect(status(withReview(approval)).status).toBe("UV");
    expect(status(withReview(approval), () => undefined).status).toBe("UV");
  });
  it("does not credit an incomplete approval, or one for a comparison that no longer needs review", () => {
    expect(status(withReview({ observed }), replay(observed)).status).toBe("UV");
    expect(status(withReview({ ...approval, reviewer: "" }), replay(observed)).status).toBe("UV");
    expect(status(withReview({ ...approval, observed: expected }), replay(expected)).status).toBe("UV");
  });
});
