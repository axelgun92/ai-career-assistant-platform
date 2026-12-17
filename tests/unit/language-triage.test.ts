// Language reasons in Customer Success pre-evaluator triage (Language
// Eligibility Plan §3.6, §6; WP-L3). Opportunities otherwise evaluated; the
// language facts are read by the production readers from authentic postings
// (approved December 17, 2026; tests/fixtures/real-evidence/language/postings)
// and a real French Welcome to the Jungle posting. Both switch states; compatible never bypasses the
// other requirements; no profile or unassessed facts add nothing.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { languageProfileSchema, type LanguageProfile } from "@ai-career/core";
import { defineCustomerSuccessPreferences, customerSuccessTriageRulesVersion, languageReasons, triageCustomerSuccessOpportunity } from "@ai-career/customer-success";
import { readLanguageFacts } from "@ai-career/normalization";
import { suggestedConfirmableFields } from "../../apps/web/src/components/confirmed-facts/suggested-fields";
import { reasonInfo } from "../../apps/web/src/server/needs-review-diagnostic";
import { collectPosting, postingById } from "../support/authentic-postings";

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

// Deliveroo (no language qualification), GitLab (Fluent French), N26 (German
// and English), HelloFresh (German a bonus), Adyen (English required, Japanese
// or Mandarin a strong plus), Contentful (German-speaking role, German listed
// as nice to have), GitLab (Portuguese required for Brazil-focused roles).
const postings: Record<string, string> = {};
beforeAll(async () => {
  for (const id of ["8463517", "8937803002", "8200510", "8102697", "8241913", "8197219", "8971670002"]) postings[id] = (await collectPosting(postingById(id))).description;
});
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
    ["English JD, no language qualification (Deliveroo 8463517)", "8463517", "EVALUATE", "EVALUATE"],
    ["French-only JD (real)", "french", "REJECT", "NEEDS_REVIEW"],
    ["Fluent French required (GitLab 8937803002)", "8937803002", "REJECT", "NEEDS_REVIEW"],
    ["German and English required (N26 8200510)", "8200510", "REJECT", "NEEDS_REVIEW"],
    ["German a bonus (HelloFresh 8102697)", "8102697", "EVALUATE", "EVALUATE"],
    ["English required, other languages a strong plus (Adyen 8241913)", "8241913", "EVALUATE", "EVALUATE"],
    // December 17, 2026: ability vocabulary alone ("German-speaking") is not
    // a qualification; the "Nice To Have" fluent German preference decides.
    ["German-speaking role intro, fluent German a nice-to-have (Contentful 8197219)", "8197219", "EVALUATE", "EVALUATE"],
    // Policy of December 15, 2026: a requirement stated for some assignments
    // is evaluated as stated (reject, or review with the reject switch off).
    ["Portuguese required for Brazil-focused roles (GitLab 8971670002)", "8971670002", "REJECT", "NEEDS_REVIEW"],
  ];
  const textOf = (key: string) => (key === "french" ? french : postings[key]!);
  it.each(cases)("%s", (_name, key, on, off) => {
    expect(triage(textOf(key), alex).outcome).toBe(on);
    expect(triage(textOf(key), switchesOff).outcome).toBe(off);
  });

  it("names the field, the language and the disposition in each reason", () => {
    const reasons = triage(postings["8937803002"]!, alex).reasons;
    expect(reasons).toEqual([
      expect.objectContaining({ code: "language-requirement-unmet", fields: ["languageRequirements"], disposition: "REJECT", message: expect.stringContaining("French") }),
    ]);
    expect(triage(french, alex).reasons.map((reason) => reason.code)).toEqual(["language-jd-unsupported"]);
  });

  it("adds nothing without a profile or without assessed facts, and compatible never bypasses other requirements", () => {
    expect(triage(french, null)).toEqual({ outcome: "EVALUATE", reasons: [] });
    expect(triageCustomerSuccessOpportunity({ opportunity: base, preferences, eligibility, language: { jdLanguage: {}, languageRequirements: {}, profile: alex } })).toEqual({ outcome: "EVALUATE", reasons: [] });
    expect(triageCustomerSuccessOpportunity({ opportunity: base, preferences, eligibility })).toEqual({ outcome: "EVALUATE", reasons: [] });
    expect(languageReasons(null)).toEqual([]);
    const held = triage(postings["8463517"]!, alex, { residencyRequirement: null, residencyRegions: [], location: "Austin, TX" });
    expect(held.outcome).toBe("NEEDS_REVIEW");
    expect(held.reasons.some((reason) => reason.code.startsWith("language-"))).toBe(false);
    // A language REJECT joins the other reasons; it never hides them.
    const both = triage(postings["8937803002"]!, alex, { residencyRequirement: null, residencyRegions: [], location: "Austin, TX" });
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
