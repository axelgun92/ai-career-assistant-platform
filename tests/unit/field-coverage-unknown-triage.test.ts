// WP2 Phase 0 (Codex WP2 review of 7e8df70, pilot check): an Unknown
// normalization outcome never becomes a definitive triage outcome. Unknown
// decision-critical facts go to Needs Review under the existing rules; an
// Unknown fact triage does not decide on passes to evaluation. This checks
// the existing rules only; it adds no triage trigger.
import { describe, expect, it } from "vitest";
import { triageCustomerSuccessOpportunity } from "@ai-career/customer-success";
import { customerSuccessTestPreferences } from "../fixtures/customer-success";

type OpportunityInput = Parameters<typeof triageCustomerSuccessOpportunity>[0]["opportunity"];
const compatible: OpportunityInput = {
  title: "Customer Success Manager", seniority: null, seniorityLabel: null, employmentType: "FULL_TIME",
  evidence: { peopleManagement: null, fullTimeSchedule: null },
  salaryMin: 70_000, salaryMax: 85_000, currency: "USD", compensationBasis: "BASE",
  residencyRequirement: "US_REQUIRED", residencyRegions: ["US"], remoteStatus: "REMOTE", workArrangements: ["REMOTE"],
  location: "Remote - United States", workAuthorizationRequirement: null, workAuthorizationRegions: [], visaSponsorship: null,
  relocationSupport: null, employerOfRecordRegions: [],
};
const assess = (unknown: Partial<OpportunityInput>) =>
  triageCustomerSuccessOpportunity({ opportunity: { ...compatible, ...unknown }, preferences: customerSuccessTestPreferences, eligibility: { authorizedRegions: ["US"], citizenshipRegions: ["US"] } });

// Decision-critical facts: Unknown goes to Needs Review with its reason.
const reviewed: Array<[string, Partial<OpportunityInput>, string]> = [
  ["employment type", { employmentType: null }, "employment-type-unknown"],
  ["salary", { salaryMin: null, salaryMax: null }, "salary-unknown-salary"],
  ["salary currency", { currency: null }, "salary-unknown-currency"],
  ["residency", { residencyRequirement: null, residencyRegions: [] }, "residency-unknown"],
  ["work arrangement", { remoteStatus: null, workArrangements: [] }, "work-arrangement-unknown"],
];
// Facts triage does not decide on: Unknown passes to evaluation.
const passed: Array<[string, Partial<OpportunityInput>]> = [
  ["title (the title policy applies at discovery)", { title: null }],
  ["compensation basis of a range already above the floor", { compensationBasis: null }],
  ["location text (residency decides geography)", { location: null }],
];

describe("Unknown normalization outcomes in triage", () => {
  it("the reference opportunity is evaluated", () => {
    expect(assess({}).outcome).toBe("EVALUATE");
  });
  it.each(reviewed)("Unknown %s goes to Needs Review, never Reject", (_name, unknown, code) => {
    const result = assess(unknown);
    expect(result.outcome).toBe("NEEDS_REVIEW");
    expect(result.reasons.map((reason) => reason.code)).toContain(code);
    expect(result.reasons.every((reason) => reason.disposition === "NEEDS_REVIEW")).toBe(true);
  });
  it.each(passed)("Unknown %s is not a definitive outcome", (_name, unknown) => {
    expect(assess(unknown).outcome).toBe("EVALUATE");
  });
  it("every field Unknown at once is Needs Review, not Reject", () => {
    const result = assess(Object.assign({}, ...reviewed.map(([, unknown]) => unknown), ...passed.map(([, unknown]) => unknown)));
    expect(result.outcome).toBe("NEEDS_REVIEW");
    expect(result.reasons.some((reason) => reason.disposition === "REJECT")).toBe(false);
  });
});
