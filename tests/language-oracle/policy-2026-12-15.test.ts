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

// Product-owner decisions of December 16, 2026.
describe("[POLICY/2026-12-16] C1+, no condition exemption, and conditional clauses beside requirements", () => {
  const withC2 = [...profiles, profile("english+german-C2", has("en"), has("de", "C2"))];
  const outcomes = (text: string, spec: PostingSpec) =>
    withC2.flatMap((oracleProfile) => {
      const expected = expectedOutcome(spec, oracleProfile).status;
      const actual = assess(text, oracleProfile).status;
      return actual === expected ? [] : [`[${oracleProfile.name}] expected ${expected}, got ${actual}`];
    });

  it("C1+ means C1 or higher: C1, C2 and native meet it; B2 does not", () => {
    const spec = posting(lang("de", "REQUIRED", { levels: [cefr("C1")] }));
    const mismatches: string[] = [];
    for (const sentence of ["German C1+ is required.", "German at C1+ level is required when supporting DACH accounts.", "Minimum C1+ German is required."]) {
      const projected = project(expressionOf(read(englishPosting(sentence))));
      if (identityOf(projected ? normalizeSpec(projected) : null) !== identityOf(normalizeSpec(spec.root!))) mismatches.push(`${sentence}: representation`);
      mismatches.push(...outcomes(englishPosting(sentence), spec).map((item) => `${sentence} ${item}`));
    }
    const byProfile = Object.fromEntries(withC2.map((oracleProfile) => [oracleProfile.name, assess(englishPosting("German C1+ is required."), oracleProfile).status]));
    log({ suite: "policy", family: "POLICY", construct: "cefr-plus", id: "C1+", property: "outcome", mismatches });
    expect(mismatches).toEqual([]);
    expect(byProfile).toMatchObject({ "english+german-C1": "COMPATIBLE", "english+german-C2": "COMPATIBLE", "english+german-native": "COMPATIBLE", "english+german-B2": "REJECT", "english-only": "REJECT" });
  });

  it("no condition exempts a mandatory requirement: a stored or confirmed NEVER changes neither the outcome nor the fingerprint", () => {
    const facts = read(englishPosting("German is required when assigned to DACH accounts."));
    const plain = read(englishPosting("German is required."));
    const withApplicability = (applicability: "NEVER" | "ALWAYS") => {
      const copy = structuredClone(facts);
      const visit = (node: { type: string; condition?: { sourceApplicability: string } | null; children?: unknown[] }) => {
        if (node.type === "LANGUAGE" && node.condition) node.condition.sourceApplicability = applicability;
        for (const child of (node.children ?? []) as Array<typeof node>) visit(child);
      };
      visit(expressionOf(copy) as never);
      return copy;
    };
    const mismatches: string[] = [];
    for (const oracleProfile of profiles) {
      const productionProfile = toProductionProfile(oracleProfile);
      const evaluate = (input: typeof facts) => ({
        status: languageEligibility({ jdLanguage: input.jdLanguage, languageRequirements: input.languageRequirements, profile: productionProfile }).status,
        fingerprint: JSON.stringify(languageFingerprintComponent({ jdLanguage: input.jdLanguage, languageRequirements: input.languageRequirements, confirmed: [], profile: productionProfile })),
      });
      const expected = evaluate(plain);
      for (const variant of [facts, withApplicability("NEVER"), withApplicability("ALWAYS")]) {
        const actual = evaluate(variant);
        if (actual.status !== expected.status) mismatches.push(`[${oracleProfile.name}] status ${actual.status}, expected ${expected.status}`);
        if (actual.fingerprint !== evaluate(facts).fingerprint) mismatches.push(`[${oracleProfile.name}] applicability changes the fingerprint`);
      }
    }
    log({ suite: "policy", family: "POLICY", construct: "no-condition-exemption", id: "NEVER", property: "outcome-and-fingerprint", mismatches });
    expect(mismatches).toEqual([]);
  });

  // Realistic wording with languages inside and outside conditional clauses.
  // The condition separates a circumstance language from the required one;
  // it never discards or creates a requirement.
  const mixed: Array<[string, PostingSpec]> = [
    ["This is a role where fluent German is essential.", posting(lang("de", "REQUIRED", { levels: [term("fluent")] }))],
    ["English is required, and when supporting DACH clients German is required too.", posting(all(lang("en"), lang("de")))],
    ["English is required; when supporting DACH clients German is also required.", posting(all(lang("en"), lang("de")))],
    ["English is required; when supporting DACH clients German and French are also required.", posting(all(lang("en"), lang("de"), lang("fr")))],
    ["English is mandatory and, when covering DACH accounts, German is also required.", posting(all(lang("en"), lang("de")))],
    ["If you speak Italian, that is a plus, but German is required when covering Switzerland.", posting(all(lang("it", "PREFERRED"), lang("de")))],
    ["If you are fluent in French, that's a bonus; German is required.", posting(all(lang("fr", "PREFERRED", { levels: [term("fluent")] }), lang("de")))],
    ["If you speak Italian, that is a plus.", posting(lang("it", "PREFERRED"))],
    ["If you speak German, you will support our DACH clients.", posting()],
    ["If you speak German, you will support our DACH clients; English is required.", posting(lang("en"))],
    ["When supporting French-speaking clients, German is required.", posting(lang("de"))],
    ["When German is spoken by clients French is required.", posting(lang("fr"))],
    ["When working with German partners English fluency is required.", posting(lang("en", "REQUIRED", { levels: [term("fluent")] }))],
    ["When working with Italian partners, fluent German and English are required.", posting(all(lang("de", "REQUIRED", { levels: [term("fluent")] }), lang("en", "REQUIRED", { levels: [term("fluent")] })))],
    ["Fluent English is required and German is required when you support Swiss clients who speak Italian.", posting(all(lang("en", "REQUIRED", { levels: [term("fluent")] }), lang("de")))],
    ["German is a must; when supporting Nordic accounts, Swedish is preferred.", posting(all(lang("de"), lang("sv", "PREFERRED")))],
    // A language-speaking population served never establishes a requirement,
    // as a duty or in a condition (product owner, December 16, 2026; supersedes
    // R3). Only stated requirements and preferences decide eligibility.
    ["You will support our German-speaking customers.", posting()],
    ["You will manage a portfolio of French-speaking accounts across EMEA.", posting()],
    ["You may occasionally be assigned German-speaking customers.", posting()],
    ["If assigned to German-speaking clients, you will run onboarding sessions.", posting()],
    ["You will support German-speaking customers; French is required.", posting(lang("fr"))],
    ["While supporting German-speaking customers, French is required.", posting(lang("fr"))],
    ["Supporting German-speaking customers, French is required.", posting(lang("fr"))],
    ["When supporting German-speaking customers, French is required.", posting(lang("fr"))],
    ["Fluent German is required to support our German-speaking customers.", posting(lang("de", "REQUIRED", { levels: [term("fluent")] }))],
    ["German is preferred for our German-speaking customers.", posting(lang("de", "PREFERRED"))],
  ];
  it.each(mixed)("%s", (sentence, spec) => {
    const projected = project(expressionOf(read(englishPosting(sentence))));
    const mismatches = identityOf(projected ? normalizeSpec(projected) : null) === identityOf(spec.root ? normalizeSpec(spec.root) : null) ? [] : [`representation: got ${identityOf(projected ? normalizeSpec(projected) : null)}`];
    mismatches.push(...outcomes(englishPosting(sentence), spec));
    log({ suite: "policy", family: "POLICY", construct: "mixed-conditions", id: sentence, property: "representation-and-outcome", mismatches });
    expect(mismatches).toEqual([]);
  });
});
