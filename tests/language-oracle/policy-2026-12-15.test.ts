// The professional language eligibility policy of December 15, 2026: the
// filter compares the applicant's language abilities with the employer's
// professional language requirements. A circumstance attached to a mandatory
// requirement (an activity, assignment, territory, frequency) never decides
// eligibility. Expected results come from the independent oracle (the
// requirement as specified, without the circumstance) and from the approved
// vocabulary categories — never from the production reader's output.
// Evidence class: independently constructed synthetic cases.
import { describe, expect, it, vi } from "vitest";
import { languageEligibility, languageFingerprintComponent } from "@ai-career/core";
import { english as englishPosting } from "../support/bilingual-postings";
import { log } from "../support/language-oracle/harness";
import { expectedOutcome } from "../support/language-oracle/evaluate";
import { all, any, cefr, has, identityOf, lang, NATIVE, normalizeSpec, posting, profile, term, type OracleProfile, type PostingSpec } from "../support/language-oracle/spec";
import { expressionOf, project, read, toProductionProfile } from "../support/language-oracle/sut";

vi.setConfig({ testTimeout: 120_000 });

const assess = (text: string, oracleProfile: OracleProfile) => {
  const facts = read(text);
  const productionProfile = toProductionProfile(oracleProfile);
  const result = languageEligibility({ jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements, profile: productionProfile });
  return {
    status: result.status,
    fingerprint: JSON.stringify(languageFingerprintComponent({ jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements, confirmed: [], profile: productionProfile })),
  };
};

// Applicants with different abilities (the outcome is profile-driven).
const profiles: OracleProfile[] = [
  profile("english-only", has("en")),
  profile("english+german-native", has("en"), has("de")),
  profile("english+german-C1", has("en"), has("de", "C1")),
  profile("english+german-B2", has("en"), has("de", "B2")),
  profile("english+german-written-C1-spoken-B1", has("en"), has("de", "B2", { written: "C1", spoken: "B1" })),
  profile("english+french", has("en"), has("fr")),
  profile("german-only", has("de")),
];

describe("[POLICY/circumstances] a mandatory requirement is evaluated as stated, whatever circumstance it names", () => {
  const requirements: Array<[string, PostingSpec]> = [
    ["German is required.", posting(lang("de"))],
    ["Fluent German is required.", posting(lang("de", "REQUIRED", { levels: [term("fluent")] }))],
    ["German at C1 level is required.", posting(lang("de", "REQUIRED", { levels: [cefr("C1")] }))],
    ["Written German at B2 level is required.", posting(lang("de", "REQUIRED", { levels: [cefr("B2")], modality: "WRITTEN" }))],
    ["English and German are required.", posting(all(lang("en"), lang("de")))],
    ["English or German is required.", posting(any(lang("en"), lang("de")))],
    ["German is preferred.", posting(lang("de", "PREFERRED"))],
    ["German is not required.", posting(lang("de", "NOT_REQUIRED"))],
  ];
  // The same requirement attached to different circumstances: activities,
  // assignments, territories, frequencies, a hypothetical, or none.
  const circumstances: Array<[string, (sentence: string) => string]> = [
    ["none", (sentence) => sentence],
    ["assignment", (sentence) => `When assigned to the DACH market, ${sentence}`],
    ["activity", (sentence) => sentence.replace(/\.$/, " when leading onboarding sessions.")],
    ["frequency", (sentence) => sentence.replace(/\.$/, " for occasional calls with partners.")],
    ["accounts", (sentence) => `If you support enterprise accounts, ${sentence}`],
    ["hypothetical", (sentence) => sentence.replace(/\.$/, " if the rollout follows the pilot.")],
  ];
  for (const [sentence, spec] of requirements) {
    it(sentence, () => {
      const mismatches: string[] = [];
      for (const oracleProfile of profiles) {
        const expected = expectedOutcome(spec, oracleProfile).status;
        const results = circumstances.map(([name, wrap]) => ({ name, ...assess(englishPosting(wrap(sentence)), oracleProfile) }));
        for (const result of results) if (result.status !== expected) mismatches.push(`${result.name} [${oracleProfile.name}]: expected ${expected}, got ${result.status}`);
        if (new Set(results.map((result) => result.fingerprint)).size !== 1) mismatches.push(`[${oracleProfile.name}] the circumstances change the fingerprint`);
      }
      log({ suite: "policy", family: "POLICY", construct: "circumstance-invariance", id: sentence, property: "outcome-and-fingerprint", mismatches });
      expect(mismatches).toEqual([]);
    });
  }
});

describe("[POLICY/vocabulary] the approved vocabulary categories, through the shared reader", () => {
  const de = (strength: "REQUIRED" | "PREFERRED" | "NOT_REQUIRED" = "REQUIRED", options: Parameters<typeof lang>[2] = {}) => posting(lang("de", strength, options));
  const cases: Array<[string, string, PostingSpec]> = [
    // Proficiency, with grammatical variations.
    ["proficiency", "Fluent German is required.", de("REQUIRED", { levels: [term("fluent")] })],
    ["proficiency", "Fluency in German is required.", de("REQUIRED", { levels: [term("fluent")] })],
    ["proficiency", "German fluency is required.", de("REQUIRED", { levels: [term("fluent")] })],
    ["proficiency", "You must be fluent in German.", de("REQUIRED", { levels: [term("fluent")] })],
    ["proficiency", "Native German is required.", de("REQUIRED", { levels: [NATIVE] })],
    ["proficiency", "Conversational German is required.", de("REQUIRED", { levels: [term("conversational")] })],
    // CEFR and minimum expressions.
    ["CEFR", "German at B2 or higher is required.", de("REQUIRED", { levels: [cefr("B2")] })],
    ["CEFR", "Minimum B2 German is required.", de("REQUIRED", { levels: [cefr("B2")] })],
    ["CEFR", "German at least B2 is required.", de("REQUIRED", { levels: [cefr("B2")] })],
    ["CEFR", "German equivalent to B2 is required.", de("REQUIRED", { levels: [cefr("B2")] })],
    ["CEFR", "German at a level no lower than B2 is required.", de("REQUIRED", { levels: [cefr("B2")] })],
    ["CEFR", "German B2+ is required.", de("REQUIRED", { levels: [cefr("B2+")] })],
    // Language ability and modality.
    ["ability", "Must speak German.", de()],
    ["ability", "Spoken German is required.", de("REQUIRED", { modality: "SPOKEN" })],
    ["ability", "Oral German is required.", de("REQUIRED", { modality: "SPOKEN" })],
    ["ability", "Written German is required.", de("REQUIRED", { modality: "WRITTEN" })],
    ["ability", "Ability to communicate in German is required.", de()],
    ["ability", "German language skills are required.", de()],
    // Mandatory wording.
    ["mandatory", "German is compulsory.", de()],
    ["mandatory", "German is a prerequisite.", de()],
    ["mandatory", "German is a minimum requirement.", de()],
    ["mandatory", "German is essential.", de()],
    ["mandatory", "German is a must.", de()],
    // Preferred wording.
    ["preferred", "German is desirable.", de("PREFERRED")],
    ["preferred", "German is advantageous.", de("PREFERRED")],
    ["preferred", "German is nice to have.", de("PREFERRED")],
    ["preferred", "German is an asset.", de("PREFERRED")],
    ["preferred", "German is beneficial.", de("PREFERRED")],
    // Negation.
    ["negation", "German is not required.", de("NOT_REQUIRED")],
    ["negation", "German is not necessary.", de("NOT_REQUIRED")],
    ["negation", "German is not mandatory.", de("NOT_REQUIRED")],
    ["negation", "There is no German requirement.", de("NOT_REQUIRED")],
    // Logical relationships.
    ["logic", "Both English and German are required.", posting(all(lang("en"), lang("de")))],
    ["logic", "Either English or German is required.", posting(any(lang("en"), lang("de")))],
    ["logic", "At least one of German, French or Spanish is required.", posting(any(lang("de"), lang("fr"), lang("es")))],
    // Qualifiers never establish a requirement on their own.
    ["qualifier-alone", "Excellent communication skills are required.", posting()],
    ["qualifier-alone", "Strong command of the product is required.", posting()],
    ["qualifier-alone", "Fluent communication with stakeholders is required.", posting()],
  ];
  it.each(cases)("[%s] %s", (category, sentence, spec) => {
    const projected = project(expressionOf(read(englishPosting(sentence))));
    const mismatches = identityOf(projected ? normalizeSpec(projected) : null) === identityOf(spec.root ? normalizeSpec(spec.root) : null) ? [] : [`${sentence}: got ${identityOf(projected ? normalizeSpec(projected) : null)}`];
    log({ suite: "policy", family: "POLICY", construct: `vocabulary-${category}`, id: sentence, property: "representation", mismatches });
    expect(mismatches).toEqual([]);
  });

  it.each([
    ["Requirements", "REQUIRED"],
    ["Qualifications", "REQUIRED"],
    ["Essential skills", "REQUIRED"],
    ["Must-haves", "REQUIRED"],
    ["What you bring", "REQUIRED"],
    ["Preferred qualifications", "PREFERRED"],
    ["Nice to have", "PREFERRED"],
  ] as const)("[heading] a short item under %s", (heading, strength) => {
    const text = `Customer Success Manager\n\nResponsibilities\nYou will own onboarding and renewals for a portfolio of customers.\n\n${heading}\n- German (C1)\n- Three years of experience`;
    const projected = project(expressionOf(read(text)));
    expect(identityOf(projected ? normalizeSpec(projected) : null)).toBe(identityOf(normalizeSpec(lang("de", strength, { levels: [cefr("C1")] }))));
  });
});
