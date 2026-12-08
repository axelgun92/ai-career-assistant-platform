import { describe, expect, it } from "vitest";
import { extractExplicitCustomerSuccessFacts } from "../../domains/customer-success/src/extraction/explicit-facts";

// Explicit job-level country restrictions (November 30, 2026; cs-rules-v1.3):
// recognized from the listing's text, or from the version-bound normalized
// residency facts; genuine uncertainty and conflicts stay Unknown (no
// restriction); headquarters, offices, company-wide remote policies and
// prior remote experience are never a restriction on the candidate.

function context(input: { location?: string | null; residencyRequirement?: string | null; residencyRegions?: string[]; provenance?: unknown[] } = {}) {
  return {
    opportunity: {
      id: "opportunity",
      location: input.location ?? null,
      jobDescription: "",
      salaryText: null,
      salaryMin: null,
      salaryMax: null,
      currency: null,
      residencyRequirement: input.residencyRequirement ?? null,
      residencyRegions: input.residencyRegions ?? [],
      sourceType: "MANUAL",
    },
    rawSources: [],
    provenance: input.provenance ?? [],
    domainData: {},
  } as never;
}

const restrictions = (text: string, input: Parameters<typeof context>[0] = {}) =>
  extractExplicitCustomerSuccessFacts(context(input), text).location.countryRestrictions;

describe("explicit country restrictions", () => {
  it.each([
    ["Full-time, remote within the United States.", ["United States"]],
    ["This is a US-remote role.", ["United States"]],
    ["Location: Remote (US)", ["United States"]],
    ["This role is remote within the United States and you will own onboarding for SMB customers.", ["United States"]],
    ["Open to candidates located in the UK or Ireland.", ["United Kingdom", "Ireland"]],
    ["You must live in Germany.", ["Germany"]],
    ["Applicants must reside in the United States.", ["United States"]],
  ])("recognizes %s", (text, expected) => {
    expect(restrictions(text)).toEqual(expected);
  });

  it("reads the location field too", () => {
    expect(restrictions("", { location: "Remote - Canada" })).toEqual(["Canada"]);
  });

  it.each([
    "We are headquartered in San Francisco with offices in London.",
    "Remote, with an optional office in Austin.",
    "We are a remote-first company with team members across 12 countries.",
    "You have 2+ years of experience in a remote role in the US.",
    "Our team is fully remote across Europe.",
    "Serve customers in the United States and Canada remotely.",
    "Remote.",
  ])("establishes no restriction from %s", (text) => {
    expect(restrictions(text)).toEqual([]);
  });
});

describe("normalized residency facts", () => {
  it("are used when the text states no restriction, citing the residency evidence", () => {
    const facts = extractExplicitCustomerSuccessFacts(context({ residencyRequirement: "US_REQUIRED", residencyRegions: ["US"] }), "Remote.");
    expect(facts.location.countryRestrictions).toEqual(["United States"]);
    expect(facts.location.evidenceReferences).toContain("residency-normalized-1");
    expect(restrictions("Remote.", { residencyRequirement: "NON_US", residencyRegions: ["ES", "PT"] })).toEqual(["Spain", "Portugal"]);
    expect(restrictions("Remote.", { residencyRequirement: "US_REQUIRED", residencyRegions: ["US-CA"] })).toEqual(["United States"]);
  });

  it("leave a non-country region Unknown", () => {
    expect(restrictions("Remote.", { residencyRequirement: "NON_US", residencyRegions: ["EU"] })).toEqual([]);
    expect(restrictions("Remote.", { residencyRequirement: "NON_US", residencyRegions: ["WORLDWIDE"] })).toEqual([]);
  });

  it("conflicting with the text leave the restriction Unknown", () => {
    expect(restrictions("Remote within Canada.", { residencyRequirement: "US_REQUIRED", residencyRegions: ["US"] })).toEqual([]);
    expect(restrictions("Remote within the United States.", { residencyRequirement: "US_REQUIRED", residencyRegions: ["US"] })).toEqual(["United States"]);
  });
});
