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
    // Notes (company working language, geography) are inputs of the LE-01
    // counterpart comparison, as {kind, language} only.
    const noted = canonicalLanguageRequirementFacts(read(`${duties} You will support our German customers.`).languageRequirements) as { notes: string[] };
    expect(noted.notes.map((note) => JSON.parse(note))).toEqual([{ kind: "NATIONALITY_OR_GEOGRAPHY", language: "de" }]);
    expect(requirements).toContain('"strength":"REQUIRED"');
    expect(requirements).toContain('"level":"B1"');
  });

  it("is null for unassessed facts and no profile", () => {
    expect(canonicalJdLanguageFacts({})).toBeNull();
    expect(canonicalLanguageRequirementFacts({})).toBeNull();
    expect(canonicalLanguageProfile(null)).toBeNull();
  });
});
