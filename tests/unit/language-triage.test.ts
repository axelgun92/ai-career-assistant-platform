// Language reasons in Customer Success pre-evaluator triage (Language
// Eligibility Plan §3.6, §6; WP-L3). Synthetic opportunities otherwise
// evaluated; the language facts are read from posting text by the
// production readers. Both switch states; compatible never bypasses the
// other requirements; no profile or unassessed facts add nothing.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { languageProfileSchema, type LanguageProfile } from "@ai-career/core";
import { defineCustomerSuccessPreferences, customerSuccessTriageRulesVersion, languageReasons, triageCustomerSuccessOpportunity } from "@ai-career/customer-success";
import { readLanguageFacts } from "@ai-career/normalization";
import { suggestedConfirmableFields } from "../../apps/web/src/components/confirmed-facts/suggested-fields";
import { reasonInfo } from "../../apps/web/src/server/needs-review-diagnostic";

const preferences = defineCustomerSuccessPreferences({
  salary: { currency: "USD", passMinimum: 60_000, reviewMinimum: 55_000, substantiallyLowerCostCountries: [] },
  location: { allowedCountries: [], disallowedCountries: [], allowUnitedStatesOnlyRoles: true },
  travel: { allowInfrequentCompanyEvents: true, allowExceptionalCustomerVisits: true, recurringCustomerOnsiteResult: "FAIL", fieldTravelResult: "FAIL" },
  workArrangement: { allowed: ["REMOTE", "HYBRID"], unknownResult: "UNKNOWN" },
  roleFamilies: { continuingClassifications: ["CORE_CS", "CS_ADJACENT"] },
});
type Opportunity = Parameters<typeof triageCustomerSuccessOpportunity>[0]["opportunity"];
const base: Opportunity = {
  title: "Customer Success Manager", seniority: null, seniorityLabel: null, employmentType: "FULL_TIME",
  evidence: { peopleManagement: null, peopleManagementAmbiguous: null, fullTimeSchedule: null },
  salaryMin: 70_000, salaryMax: 85_000, currency: "USD", compensationBasis: "BASE", compensationTiers: [],
  residencyRequirement: "US_REQUIRED", residencyRegions: ["US"], remoteStatus: "REMOTE", workArrangements: ["REMOTE"],
  location: "Remote - United States", workAuthorizationRequirement: null, workAuthorizationRegions: [], visaSponsorship: null,
  relocationSupport: null, employerOfRecordRegions: [],
};
const alex: LanguageProfile = languageProfileSchema.parse({
  schemaVersion: 2,
  acceptedJdLanguages: ["en"],
  languages: [{ code: "en", native: true, proficiency: null }],
  rejectUnsupportedJdLanguage: true,
  rejectUnmetMandatory: true,
});
const switchesOff: LanguageProfile = { ...alex, rejectUnsupportedJdLanguage: false, rejectUnmetMandatory: false };
const eligibility = { authorizedRegions: ["US"], citizenshipRegions: ["US"] };

const BASE = `About the role
You will own onboarding, adoption and retention for a portfolio of mid-market customers, run quarterly business reviews and partner with Sales on expansion.

Requirements
At least three years of experience in B2B SaaS customer success.`;
const french = readFileSync("tests/fixtures/real-evidence/language/wttj-fr-93cde265.txt", "utf8");
const triage = (text: string, profile: LanguageProfile | null, opportunity: Partial<Opportunity> = {}) => {
  const facts = readLanguageFacts({ description: text, observedAt: null });
  return triageCustomerSuccessOpportunity({
    opportunity: { ...base, ...opportunity },
    preferences,
    eligibility,
    language: { jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements, profile },
  });
};

describe("language reasons in triage, both switch states", () => {
  const cases: Array<[string, string, "EVALUATE" | "NEEDS_REVIEW" | "REJECT", "EVALUATE" | "NEEDS_REVIEW" | "REJECT"]> = [
    ["English JD, no requirements", BASE, "EVALUATE", "EVALUATE"],
    ["French-only JD (real)", french, "REJECT", "NEEDS_REVIEW"],
    ["Fluent German required", `${BASE}\nFluent German required.`, "REJECT", "NEEDS_REVIEW"],
    ["English and German required", `${BASE}\nEnglish and German are required.`, "REJECT", "NEEDS_REVIEW"],
    ["German preferred", `${BASE}\nGerman is preferred.`, "EVALUATE", "EVALUATE"],
    ["English or German required", `${BASE}\nEnglish or German is required.`, "EVALUATE", "EVALUATE"],
    ["Ambiguous mandatory requirement", `${BASE}\nKnowledge of German may be required.`, "NEEDS_REVIEW", "NEEDS_REVIEW"],
    // Policy of December 15, 2026: a conditional requirement is evaluated as
    // stated (reject, or review with the reject switch off).
    ["Conditional requirement, unmet", `${BASE}\nIf assigned to the DACH region, fluent German is required.`, "REJECT", "NEEDS_REVIEW"],
  ];
  it.each(cases)("%s", (_name, text, on, off) => {
    expect(triage(text, alex).outcome).toBe(on);
    expect(triage(text, switchesOff).outcome).toBe(off);
  });

  it("names the field, the language and the disposition in each reason", () => {
    const reasons = triage(`${BASE}\nFluent German required.`, alex).reasons;
    expect(reasons).toEqual([
      expect.objectContaining({ code: "language-requirement-unmet", fields: ["languageRequirements"], disposition: "REJECT", message: expect.stringContaining("German") }),
    ]);
    expect(triage(french, alex).reasons.map((reason) => reason.code)).toEqual(["language-jd-unsupported"]);
  });

  it("adds nothing without a profile or without assessed facts, and compatible never bypasses other requirements", () => {
    expect(triage(french, null)).toEqual({ outcome: "EVALUATE", reasons: [] });
    expect(triageCustomerSuccessOpportunity({ opportunity: base, preferences, eligibility, language: { jdLanguage: {}, languageRequirements: {}, profile: alex } })).toEqual({ outcome: "EVALUATE", reasons: [] });
    expect(triageCustomerSuccessOpportunity({ opportunity: base, preferences, eligibility })).toEqual({ outcome: "EVALUATE", reasons: [] });
    expect(languageReasons(null)).toEqual([]);
    const held = triage(BASE, alex, { residencyRequirement: null, residencyRegions: [], location: "Austin, TX" });
    expect(held.outcome).toBe("NEEDS_REVIEW");
    expect(held.reasons.some((reason) => reason.code.startsWith("language-"))).toBe(false);
    // A language REJECT joins the other reasons; it never hides them.
    const both = triage(`${BASE}\nFluent German required.`, alex, { residencyRequirement: null, residencyRegions: [], location: "Austin, TX" });
    expect(both.outcome).toBe("REJECT");
    expect(both.reasons.map((reason) => reason.code)).toEqual(expect.arrayContaining(["residency-unknown", "language-requirement-unmet"]));
  });

  it("leaves the Customer Success rules version unchanged", () => {
    expect(customerSuccessTriageRulesVersion).toBe("cs-triage-2026-11-30");
  });

  it("maps language reasons to the language family and the confirmable language fields", () => {
    expect(reasonInfo("language-requirement-ambiguous")).toEqual({ family: "language", kind: "PRESENT_UNDECIDED" });
    expect(reasonInfo("language-detection-uncertain").family).toBe("language");
    expect(suggestedConfirmableFields(["language-requirement-condition-unresolved"])).toEqual(["languageRequirements"]);
  });
});
