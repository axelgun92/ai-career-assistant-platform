// LE-02 (December 9, 2026): the canonical projections of the assessed-
// language fingerprint component (Language Eligibility Plan rev 2.1 §3.6).
// What the language decision reads is in (notes only as {kind, language});
// evidence text, excerpts, evidence ids, character counts, raw shares and
// confidence figures and meaningless order are out. The production service is tested on the test
// database in tests/integration/language-fingerprint.test.ts.
import { describe, expect, it } from "vitest";
import {
  canonicalJdLanguageFacts,
  canonicalLanguageProfile,
  canonicalLanguageRequirementFacts,
  languageEligibilityRulesVersion,
  languageFingerprintComponent,
  languageProfileSchema,
  type LanguageProfile,
} from "@ai-career/core";
import { readLanguageFacts } from "@ai-career/normalization";

const duties = "Own onboarding, adoption and renewals for a portfolio of mid-market SaaS customers and run quarterly business reviews with their executives.";
const read = (description: string) => readLanguageFacts({ description, observedAt: null });
const profile = (german: string): LanguageProfile =>
  languageProfileSchema.parse({
    schemaVersion: 2,
    acceptedJdLanguages: ["en"],
    languages: [
      { code: "en", native: true, proficiency: null },
      { code: "de", native: false, proficiency: { scale: "CEFR", level: german, stated: null } },
    ],
    rejectUnsupportedJdLanguage: true,
    rejectUnmetMandatory: true,
  });
const component = (description: string, languageProfile: LanguageProfile | null, confirmed: Array<{ fieldName: string; value: unknown }> = []) => {
  const facts = read(description);
  return languageFingerprintComponent({ jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements, confirmed, profile: languageProfile });
};

describe("the assessed-language fingerprint component", () => {
  it("is {rules, facts, confirmed, profile} with the language rules version", () => {
    const value = component(`${duties} German at B1 level or above is required.`, profile("B2"));
    expect(Object.keys(value).sort()).toEqual(["confirmed", "facts", "profile", "rules"]);
    expect(value.rules).toBe(languageEligibilityRulesVersion);
  });

  it("differs for a same-outcome profile change (German B2 → C1)", () => {
    const text = `${duties} German at B1 level or above is required.`;
    expect(component(text, profile("B2"))).not.toEqual(component(text, profile("C1")));
  });

  it("differs for a same-outcome change to the assessed requirement and to a confirmation", () => {
    expect(component(`${duties} German at B1 level or above is required.`, profile("B2"))).not.toEqual(component(`${duties} German at A2 level or above is required.`, profile("B2")));
    const confirmation = (level: string) => [{ fieldName: "languageRequirements", value: { none: false, requirements: [{ language: "de", strength: "REQUIRED", native: false, proficiency: { scale: "CEFR", level }, modality: "ANY" }] } }];
    const text = `${duties} German at B1 level or above is required.`;
    expect(component(text, profile("B2"), confirmation("B1"))).not.toEqual(component(text, profile("B2")));
    expect(component(text, profile("B2"), confirmation("B1"))).not.toEqual(component(text, profile("B2"), confirmation("B2")));
  });

  it("is the same for incidental edits and reordering that change no decision input", () => {
    const base = component(`${duties} German at B1 level or above is required.`, profile("B2"));
    expect(component(`${duties} You will also lead onboarding webinars. German at B1 level or above is required.`, profile("B2"))).toEqual(base);
    expect(component(`German at B1 level or above is required. ${duties}`, profile("B2"))).toEqual(base);
    const reordered = languageProfileSchema.parse({ ...profile("B2"), languages: [...profile("B2").languages].reverse() });
    expect(component(`${duties} German at B1 level or above is required.`, reordered)).toEqual(base);
  });

  it("keeps decision inputs and drops evidence, counts, shares and confidence", () => {
    const facts = read(`${duties} German at B1 level or above is required.`);
    const jd = canonicalJdLanguageFacts(facts.jdLanguage)!;
    expect(Object.keys(jd).sort()).toEqual(["detector", "languages", "materialScripts", "state", "structuredDisagreement", "structuredPostingLanguage"]);
    expect(jd.languages[0]).toEqual({ code: "en", coverage: "COMPLETE", alternatives: expect.any(Array) });
    const requirements = JSON.stringify(canonicalLanguageRequirementFacts(facts.languageRequirements));
    for (const volatile of ['"evidence"', '"evidenceIds"', '"evidenceId"', '"text"']) expect(requirements).not.toContain(volatile);
    // Reader /5 (§J.3 revision 3): notes and interpreted mentions are read by
    // no decision, so they are not inputs; a nationality mention changes
    // nothing.
    const noted = canonicalLanguageRequirementFacts(read(`${duties} You will support our German customers.`).languageRequirements);
    expect(JSON.stringify(noted)).not.toContain("NATIONALITY_OR_GEOGRAPHY");
    expect(canonicalLanguageRequirementFacts(read(`${duties} You will support our German customers. German at B1 level or above is required.`).languageRequirements)).toEqual(canonicalLanguageRequirementFacts(facts.languageRequirements));
    expect(requirements).toContain('"s":"REQUIRED"');
    expect(requirements).toContain("SCALE:CEFR:B1");
  });

  // LE-02 canonical ordering (December 9, independently reproduced): two
  // simultaneous confirmed requirements in either order are the same input.
  const requirement = (language: string, level: string, modality = "ANY", strength = "REQUIRED") => ({ language, strength, native: false, proficiency: { scale: "CEFR", level }, modality });
  const confirmed = (requirements: unknown[]) => [{ fieldName: "languageRequirements", value: { none: false, requirements } }];
  const text = `${duties} German at B1 level or above is required.`;

  it("is the same for every semantically equivalent permutation", () => {
    const base = component(text, profile("B2"), confirmed([requirement("de", "B1"), requirement("fr", "B2")]));
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(component(text, profile("B2"), confirmed([requirement("fr", "B2"), requirement("de", "B1")]))).toEqual(base);
    const jd = (versions: string[]) => [{ fieldName: "jdLanguages", value: { completeVersions: versions } }];
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(component(text, profile("B2"), jd(["en", "fr"]))).toEqual(component(text, profile("B2"), jd(["fr", "en"])));
    // A confirmed expression: group children in any order, nested groups too.
    const leaf = (language: string) => ({ type: "LANGUAGE", language, strength: "REQUIRED", basis: "EXPLICIT", proficiency: { stated: null, source: "UNSPECIFIED", scale: null, level: null, term: null, context: null, minimum: false, axis: null, mapping: "UNSPECIFIED" }, modality: "ANY", condition: null, evidenceIds: ["confirmed"] });
    const expression = (outer: unknown[]) => [{ fieldName: "languageRequirements", value: { none: false, requirements: [], expression: { type: "ALL_OF", evidenceIds: [], children: outer } } }];
    const nested = (a: string, b: string) => ({ type: "ANY_OF", evidenceIds: [], children: [leaf(a), leaf(b)] });
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(component(text, profile("B2"), expression([leaf("en"), nested("de", "fr")]))).toEqual(component(text, profile("B2"), expression([nested("fr", "de"), leaf("en")])));
    // Captured expressions and accepted languages in another order.
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(component(`${duties} English and either German or French are required.`, profile("B2"))).toEqual(component(`${duties} English and either French or German are required.`, profile("B2")));
    const accepted = (order: string[]) => languageProfileSchema.parse({ ...profile("B2"), acceptedJdLanguages: order });
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(component(text, accepted(["en", "fr"]))).toEqual(component(text, accepted(["fr", "en"])));
  });

  it("differs for every meaningful change, even one that keeps the outcome", () => {
    const base = component(text, profile("B2"), confirmed([requirement("de", "B1"), requirement("fr", "B2")]));
    for (const changed of [
      confirmed([requirement("de", "A2"), requirement("fr", "B2")]), // proficiency
      confirmed([requirement("de", "B1"), requirement("es", "B2")]), // language
      confirmed([requirement("de", "B1"), requirement("fr", "B2", "ANY", "PREFERRED")]), // strength
      confirmed([requirement("de", "B1", "WRITTEN"), requirement("fr", "B2")]), // modality
      confirmed([requirement("de", "B1")]), // one requirement removed
    ]) {
      // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
      expect(component(text, profile("B2"), changed)).not.toEqual(base);
    }
    // A captured condition, logical relationship, or level term.
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(component(`${duties} English and either German or French are required.`, profile("B2"))).not.toEqual(component(`${duties} English, German and French are required.`, profile("B2")));
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    // Policy of December 15, 2026: a condition attached to a mandatory requirement never decides eligibility, so it is not an input: the same requirement, the same fingerprint.
    expect(component(`${duties} German is required.`, profile("B2"))).toEqual(component(`${duties} If assigned to DACH accounts, German is required.`, profile("B2")));
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(component(`${duties} Fluent German is required.`, profile("B2"))).not.toEqual(component(`${duties} Conversational German is required.`, profile("B2")));
  });

  it("does not churn when only the employer's wording of the same level changes", () => {
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(component(`${duties} Fluent German is required.`, profile("B2"))).toEqual(component(`${duties} Fluency in German is required.`, profile("B2")));
  });

  it("is null for unassessed facts and no profile", () => {
    expect(canonicalJdLanguageFacts({})).toBeNull();
    expect(canonicalLanguageRequirementFacts({})).toBeNull();
    expect(canonicalLanguageProfile(null)).toBeNull();
  });
});
