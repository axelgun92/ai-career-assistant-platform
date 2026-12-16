// Language proficiency comparison, recursive evaluation and pre-evaluator
// language eligibility (Language Eligibility Plan rev 2.1 §5, §6; approved
// R1–R5). Your initial profile: English accepted, native English, both
// rejection switches on.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  compareProficiency,
  compareWithModality,
  employerTermAxis,
  evaluateRequirementExpression,
  languageEligibility,
  languageProfileSchema,
  proficiencyAxis,
  type AssessedJdLanguage,
  type AssessedLanguageRequirements,
  type LanguageProfile,
  type LanguageRequirementNode,
  type Proficiency,
  type ProficiencyScale,
} from "@ai-career/core";
import { detectJdLanguages, readLanguageRequirements } from "@ai-career/normalization";

const scale = (s: ProficiencyScale, level: string): Proficiency => ({
  stated: level,
  source: "SCALE",
  scale: s,
  level,
  term: null,
  context: null,
  minimum: false,
  axis: proficiencyAxis[s][level],
  mapping: s === "ILR" || s === "ILR_NAMED" ? "EXACT" : "APPROXIMATE",
});
const term = (name: string): Proficiency => ({
  stated: name,
  source: "EMPLOYER_TERM",
  scale: null,
  level: null,
  term: name,
  context: name.startsWith("fluent") ? (name === "fluent:professional" ? "PROFESSIONAL" : "UNDETERMINED") : null,
  minimum: false,
  axis: employerTermAxis[name] ?? null,
  mapping: employerTermAxis[name] ? "APPROXIMATE" : "UNMAPPED",
});
const native: Proficiency = { stated: "native", source: "NATIVE_CATEGORY", scale: null, level: null, term: null, context: null, minimum: false, axis: null, mapping: "CATEGORY" };
const unspecified: Proficiency = { stated: null, source: "UNSPECIFIED", scale: null, level: null, term: null, context: null, minimum: false, axis: null, mapping: "UNSPECIFIED" };
const user = (s: ProficiencyScale, level: string) => ({ native: false, proficiency: { scale: s, level, stated: null } });

const alex: LanguageProfile = languageProfileSchema.parse({
  schemaVersion: 2,
  acceptedJdLanguages: ["en"],
  languages: [{ code: "en", native: true, proficiency: null }],
  rejectUnsupportedJdLanguage: true,
  rejectUnmetMandatory: true,
});
const switchesOff: LanguageProfile = { ...alex, rejectUnsupportedJdLanguage: false, rejectUnmetMandatory: false };

describe("proficiency comparison (§5)", () => {
  it("compares the original ordered levels on the same scale; cross-scale is conservative", () => {
    const cases: Array<[Proficiency, ReturnType<typeof user> | { native: boolean; proficiency: null } | null, string]> = [
      [scale("CEFR", "B2"), user("CEFR", "B2"), "MET"],
      [scale("CEFR", "B2"), user("CEFR", "C1"), "MET"],
      [scale("CEFR", "B2"), user("CEFR", "B1"), "UNMET"],
      [scale("CEFR", "B2"), user("CEFR", "B2+"), "MET"],
      [scale("ILR", "3"), user("ILR", "2+"), "UNMET"],
      [scale("ILR", "0+"), user("ILR", "0"), "UNMET"],
      [scale("ILR", "3"), user("ILR_NAMED", "PROFESSIONAL_WORKING"), "MET"],
      [scale("ACTFL", "ADVANCED_MID"), user("ACTFL", "ADVANCED_HIGH"), "MET"],
      [scale("ILR", "3"), user("CEFR", "C1"), "MET"],
      [scale("ILR", "3"), user("CEFR", "B2"), "UNCERTAIN"],
      [scale("ILR", "3"), user("CEFR", "A2"), "UNMET"],
      [scale("ACTFL", "SUPERIOR"), user("CEFR", "B2"), "UNCERTAIN"],
      [scale("CEFR", "C1"), user("ACTFL", "ADVANCED_LOW"), "UNMET"],
      [native, user("CEFR", "C2"), "UNCERTAIN"],
      [native, user("CEFR", "B2"), "UNMET"],
      [native, { native: true, proficiency: null }, "MET"],
      [scale("ILR", "5"), user("CEFR", "C2"), "UNCERTAIN"],
      [term("fluent:professional"), user("CEFR", "C1"), "UNCERTAIN"],
      [term("fluent:professional"), user("CEFR", "B2"), "UNMET"],
      [term("fluent"), user("CEFR", "C2"), "UNCERTAIN"],
      [term("excellent"), user("CEFR", "C1"), "UNCERTAIN"],
      [term("advanced"), user("CEFR", "C1"), "UNCERTAIN"],
      [term("advanced"), user("ILR", "4"), "MET"],
      [term("excellent"), user("ILR", "4+"), "MET"],
      [term("strong"), user("ILR", "4"), "UNCERTAIN"],
      [unspecified, { native: true, proficiency: null }, "MET"],
      [unspecified, user("CEFR", "C1"), "UNCERTAIN"],
      [scale("CEFR", "A2"), null, "UNMET"],
    ];
    for (const [requirement, profile, expected] of cases) {
      // coverage: *.*.eligibility:language.PROFICIENCY_COMPARISON
      expect(compareProficiency(requirement, profile), `${JSON.stringify(requirement.level ?? requirement.term ?? requirement.source)} vs ${JSON.stringify(profile)}`).toBe(expected);
    }
  });

  it("uses written or spoken levels when stated, and both for BOTH", () => {
    const entry = { code: "de", native: false, proficiency: { scale: "CEFR" as const, level: "C1", stated: null }, written: { scale: "CEFR" as const, level: "B1", stated: null } };
    expect(compareWithModality(scale("CEFR", "B2"), "WRITTEN", entry)).toBe("UNMET");
    expect(compareWithModality(scale("CEFR", "B2"), "SPOKEN", entry)).toBe("MET");
    // coverage: *.*.eligibility:language.PROFICIENCY_COMPARISON
    expect(compareWithModality(scale("CEFR", "B2"), "BOTH", entry)).toBe("UNMET");
  });
});

const leaf = (language: string, strength: "REQUIRED" | "PREFERRED" | "OPTIONAL" | "NOT_REQUIRED", proficiency: Proficiency = unspecified, condition: "ALWAYS" | "NEVER" | "UNDETERMINED" | null = null): LanguageRequirementNode => ({
  type: "LANGUAGE",
  language,
  strength,
  basis: "EXPLICIT",
  proficiency,
  modality: "ANY",
  condition: condition ? { text: "if assigned", kind: "ASSIGNMENT", sourceApplicability: condition, evidenceId: "e" } : null,
  evidenceIds: ["e"],
});
const all = (...children: LanguageRequirementNode[]): LanguageRequirementNode => ({ type: "ALL_OF", children, evidenceIds: [] });
const any = (...children: LanguageRequirementNode[]): LanguageRequirementNode => ({ type: "ANY_OF", children, evidenceIds: [] });
const uncertain = (...readings: LanguageRequirementNode[]): LanguageRequirementNode => ({ type: "UNCERTAIN", reason: "AMBIGUOUS_STRENGTH", readings, evidenceIds: [] });
const result = (node: LanguageRequirementNode, profile = alex) => evaluateRequirementExpression(node, profile).result;

describe("recursive evaluation (§5.4)", () => {
  it("resolves uncertainty only when the whole expression settles it", () => {
    // coverage: *.*.eligibility:language.RECURSIVE_EVALUATION
    expect(result(any(leaf("en", "REQUIRED"), uncertain(leaf("de", "REQUIRED"))))).toBe("MET");
    expect(result(all(leaf("de", "REQUIRED"), uncertain()))).toBe("UNMET");
    expect(result(all(leaf("en", "REQUIRED"), uncertain()))).toBe("UNCERTAIN");
    expect(result(uncertain(leaf("en", "REQUIRED"), leaf("en", "PREFERRED")))).toBe("MET");
    expect(result(uncertain(leaf("de", "REQUIRED"), leaf("de", "PREFERRED")))).toBe("UNCERTAIN");
    expect(result(any(leaf("de", "REQUIRED"), leaf("fr", "REQUIRED")))).toBe("UNMET");
    expect(result(any(leaf("de", "PREFERRED"), leaf("fr", "REQUIRED")))).toBe("UNMET");
    expect(result(any(leaf("de", "PREFERRED")))).toBe("NA");
    expect(result(all())).toBe("NA");
    // Product owner, December 16, 2026: no condition exempts a mandatory requirement, a confirmed "NEVER" included (was NA).
    expect(result(leaf("de", "REQUIRED", unspecified, "NEVER"))).toBe("UNMET");
    expect(result(leaf("de", "REQUIRED", unspecified, "ALWAYS"))).toBe("UNMET");
    // Policy of December 15, 2026: a condition attached to a mandatory requirement never decides eligibility: an undetermined condition leaves the requirement as stated.
    expect(evaluateRequirementExpression(leaf("de", "REQUIRED", unspecified, "UNDETERMINED"), alex)).toMatchObject({ result: "UNMET", unmetLanguages: ["de"] });
    expect(result(leaf("en", "REQUIRED", native, "UNDETERMINED"))).toBe("MET");
  });
});

// Synthetic assessed facts for the §6.1 rows.
const jd = (state: AssessedJdLanguage["state"], languages: Array<[string, "COMPLETE" | "PARTIAL" | "INCIDENTAL", string[]?]>, extra: Partial<AssessedJdLanguage> = {}): AssessedJdLanguage => ({
  status: "ASSESSED",
  schemaVersion: 2,
  detector: { name: "franc", version: "6.2.0", parameters: "jd-language/2" },
  state,
  scripts: [{ script: "Latn", share: 1 }],
  languages: languages.map(([code, coverage, alternatives = []]) => ({
    code,
    closestSupported: code === "und" ? "sv" : null,
    alternatives,
    coverage,
    coverageReason: null,
    share: 1,
    sections: 1,
    roles: ["RESPONSIBILITIES", "QUALIFICATIONS"],
    confidence: { margin: 0.1, fit: 0.4, groupGap: null, groupAgreement: 1, sentinel: "AGREES" },
  })),
  boilerplateLanguages: [],
  structuredPostingLanguage: null,
  structuredDisagreement: false,
  substantiveCharacters: 1000,
  evidence: [],
  ...extra,
});
const none: AssessedLanguageRequirements = {
  status: "ASSESSED",
  schemaVersion: 2,
  reader: "language-requirements/2",
  summary: "NONE_STATED",
  expression: null,
  notes: [],
  uninterpreted: [],
  interpretedMentions: { languages: [], cefrLevels: [] },
  evidence: [],
};
const outcome = (facts: AssessedJdLanguage, profile: LanguageProfile = alex, requirements: unknown = none) => {
  const evaluation = languageEligibility({ jdLanguage: facts, languageRequirements: requirements, profile });
  return [evaluation.status, ...evaluation.reasons.map((reason) => `${reason.code}:${reason.disposition}`)].join(" ");
};

describe("JD language eligibility (§6.1), both switch states", () => {
  it("row 0: no profile or unassessed facts produce no reason", () => {
    // coverage: *.*.eligibility:language.JD_ROW0
    expect(languageEligibility({ jdLanguage: {}, languageRequirements: {}, profile: alex })).toMatchObject({ status: "NOT_ASSESSED", reasons: [] });
    // coverage: *.*.eligibility:language.NOT_CONFIGURED
    expect(languageEligibility({ jdLanguage: jd("CONFIDENT", [["fr", "COMPLETE"]]), languageRequirements: none, profile: null })).toMatchObject({ status: "NOT_CONFIGURED", reasons: [] });
  });

  it("rows 1–2: insufficient, uncertain or disagreeing detection → Review regardless of the switch", () => {
    for (const profile of [alex, switchesOff]) {
      // coverage: *.*.eligibility:language.JD_ROW1
      expect(outcome(jd("INSUFFICIENT", []), profile)).toBe("REVIEW language-detection-insufficient:NEEDS_REVIEW");
      // coverage: *.*.eligibility:language.JD_ROW2
      expect(outcome(jd("UNCERTAIN", [["en", "COMPLETE"]]), profile)).toBe("REVIEW language-detection-uncertain:NEEDS_REVIEW");
      expect(outcome(jd("CONFIDENT", [["ru", "COMPLETE"]], { structuredPostingLanguage: "en", structuredDisagreement: true }), profile)).toBe("REVIEW language-detection-uncertain:NEEDS_REVIEW");
    }
  });

  it("rows 3–5: complete accepted versions are compatible (bilingual included); alternatives and partial versions are reviewed", () => {
    // coverage: *.*.eligibility:language.JD_ROW3
    expect(outcome(jd("CONFIDENT", [["en", "COMPLETE"]]))).toBe("COMPATIBLE");
    expect(outcome(jd("CONFIDENT", [["fr", "COMPLETE"], ["en", "COMPLETE"]]))).toBe("COMPATIBLE");
    // coverage: *.*.eligibility:language.JD_ROW4
    expect(outcome(jd("AMBIGUOUS", [["hr", "COMPLETE", ["bs", "sr"]]]), { ...alex, acceptedJdLanguages: ["hr"] })).toBe("REVIEW language-detection-uncertain:NEEDS_REVIEW");
    // coverage: *.*.eligibility:language.JD_ROW5
    expect(outcome(jd("MIXED", [["de", "PARTIAL"], ["en", "PARTIAL"]]))).toBe("REVIEW language-detection-uncertain:NEEDS_REVIEW");
  });

  it("row 6: established unsupported language → REJECT, or Review with the switch off; incidental English never counts", () => {
    // coverage: *.*.eligibility:language.JD_ROW6
    expect(outcome(jd("CONFIDENT", [["fr", "COMPLETE"]]))).toBe("REJECT language-jd-unsupported:REJECT");
    expect(outcome(jd("CONFIDENT", [["fr", "COMPLETE"]]), switchesOff)).toBe("REVIEW language-jd-unsupported:NEEDS_REVIEW");
    expect(outcome(jd("CONFIDENT", [["fr", "COMPLETE"], ["en", "INCIDENTAL"]]))).toBe("REJECT language-jd-unsupported:REJECT");
    expect(outcome(jd("AMBIGUOUS", [["de", "COMPLETE", ["nl"]]]))).toBe("REJECT language-jd-unsupported:REJECT");
    expect(outcome(jd("MIXED", [["fr", "PARTIAL"], ["de", "PARTIAL"]]))).toBe("REJECT language-jd-unsupported:REJECT");
  });

  it("rows 7–8: unrecognized text is rejected only by script exclusion (R1); Latin script → Review", () => {
    const cyrillic = jd("UNRECOGNIZED", [["und", "COMPLETE"]], { scripts: [{ script: "Cyrl", share: 1 }] });
    // coverage: *.*.eligibility:language.JD_ROW7
    expect(outcome(cyrillic)).toBe("REJECT language-jd-unsupported:REJECT");
    expect(outcome(cyrillic, switchesOff)).toBe("REVIEW language-jd-unsupported:NEEDS_REVIEW");
    expect(outcome(cyrillic, { ...alex, acceptedJdLanguages: ["en", "ru"] })).toBe("REVIEW language-jd-unrecognized:NEEDS_REVIEW");
    // coverage: *.*.eligibility:language.JD_ROW8
    expect(outcome(jd("UNRECOGNIZED", [["und", "COMPLETE"]]))).toBe("REVIEW language-jd-unrecognized:NEEDS_REVIEW");
  });
});

describe("requirement eligibility (§6.2)", () => {
  const english = jd("CONFIDENT", [["en", "COMPLETE"]]);
  const requirements = (expression: LanguageRequirementNode | null, extra: Partial<AssessedLanguageRequirements> = {}): AssessedLanguageRequirements => ({ ...none, summary: expression ? "STATED" : "NONE_STATED", expression, ...extra });

  it("root UNMET rejects (or reviews with the switch off), conditional or not; UNCERTAIN reviews", () => {
    // coverage: *.*.eligibility:language.REQ_ROOT
    expect(outcome(english, alex, requirements(leaf("de", "REQUIRED")))).toBe("REJECT language-requirement-unmet:REJECT");
    expect(outcome(english, switchesOff, requirements(leaf("de", "REQUIRED")))).toBe("REVIEW language-requirement-unmet:NEEDS_REVIEW");
    expect(outcome(english, alex, requirements(all(leaf("en", "REQUIRED"), uncertain())))).toBe("REVIEW language-requirement-ambiguous:NEEDS_REVIEW");
    // Policy of December 15, 2026: a condition attached to a mandatory requirement never decides eligibility.
    expect(outcome(english, alex, requirements(leaf("de", "REQUIRED", unspecified, "UNDETERMINED")))).toBe("REJECT language-requirement-unmet:REJECT");
    expect(outcome(english, alex, requirements(leaf("de", "PREFERRED")))).toBe("COMPATIBLE");
  });

  it("(a) non-counterpart foreign text that mentions languages is reviewed", () => {
    const facts = requirements(null, { uninterpreted: [{ language: "de", coverage: "INCIDENTAL", counterpartOf: null, mentions: { languages: ["de"], cefrLevels: [] }, evidenceIds: [] }] });
    // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_A
    expect(outcome(english, alex, facts)).toBe("REVIEW language-requirements-not-interpreted:NEEDS_REVIEW");
    expect(outcome(english, alex, requirements(null, { uninterpreted: [{ language: "de", coverage: "BOILERPLATE", counterpartOf: null, mentions: { languages: [], cefrLevels: [] }, evidenceIds: [] }] }))).toBe("COMPATIBLE");
  });

  it("(b) a complete counterpart is reviewed only when it mentions languages the English version does not", () => {
    const bilingual = jd("CONFIDENT", [["en", "COMPLETE"], ["de", "COMPLETE"]]);
    const consistent = requirements(null, { interpretedMentions: { languages: ["en"], cefrLevels: [] }, uninterpreted: [{ language: "de", coverage: "COMPLETE", counterpartOf: "en", mentions: { languages: ["en"], cefrLevels: [] }, evidenceIds: [] }] });
    const extra = requirements(null, { interpretedMentions: { languages: ["en"], cefrLevels: [] }, uninterpreted: [{ language: "de", coverage: "COMPLETE", counterpartOf: "en", mentions: { languages: ["de", "en"], cefrLevels: [] }, evidenceIds: [] }] });
    // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
    expect([outcome(bilingual, alex, consistent), outcome(bilingual, alex, extra)]).toEqual(["COMPATIBLE", "REVIEW language-requirements-not-interpreted:NEEDS_REVIEW"]);
  });
});

describe("outcomes with your profile, end to end from posting text (§6.4)", () => {
  const BASE = `About the role
Acme helps finance teams close their books faster, and we are looking for a Customer Success Manager to join our growing European team in a fully remote position.
You will own onboarding, adoption and retention for a portfolio of mid-market customers, run quarterly business reviews and partner with Sales on expansion.

Requirements
At least three years of experience in B2B SaaS customer success.`;
  const constructed = JSON.parse(readFileSync("tests/fixtures/synthetic/language/constructed.json", "utf8")) as Record<string, string>;
  const decide = (text: string, profile = alex) => {
    const facts = detectJdLanguages(text);
    const evaluation = languageEligibility({ jdLanguage: facts, languageRequirements: readLanguageRequirements(text, facts), profile });
    return evaluation.status;
  };
  const withLine = (line: string) => `${BASE}\n${line}`;
  const french = readFileSync("tests/fixtures/real-evidence/language/wttj-fr-93cde265.txt", "utf8");
  const cases: Array<[string, string, string]> = [
    ["English JD from a German or Polish company", withLine("We are headquartered in Warsaw, Poland."), "COMPATIBLE"],
    ["French-only JD (real)", french, "REJECT"],
    ["Fluent German required", withLine("Fluent German required."), "REJECT"],
    ["French B2 required", withLine("French at B2 level or above is required."), "REJECT"],
    ["German preferred", withLine("German is preferred."), "COMPATIBLE"],
    ["Dutch a plus", withLine("Dutch is a plus."), "COMPATIBLE"],
    ["English required + Polish desirable", withLine("English is required; Polish is desirable."), "COMPATIBLE"],
    ["English or German required", withLine("English or German is required."), "COMPATIBLE"],
    ["Fluent English required, German a plus", withLine("Fluent English required, German a plus."), "COMPATIBLE"],
    ["English and German required", withLine("English and German are required."), "REJECT"],
    ["No requirements", BASE, "COMPATIBLE"],
    ["Ambiguous mandatory requirement (no strength stated)", `${BASE}\n\nAdditional information\nGerman language skills.`, "REVIEW"],
    ["Ambiguous mandatory requirement (hedged)", withLine("Knowledge of German may be required."), "REVIEW"],
    ["English JD with foreign boilerplate", `${BASE}\n\n${constructed.de_eeo}`, "COMPATIBLE"],
    ["Must speak German to support assigned DACH customers", withLine("Must speak German to support assigned DACH customers."), "REJECT"],
    // Superseded rev 2.1 rows (policy of December 15, 2026): an unmet
    // mandatory requirement rejects whatever circumstance it names.
    ["German for one of several optional market assignments", withLine("If assigned to the DACH region, fluent German is required."), "REJECT"],
    ["German preferred when supporting DACH customers", withLine("German is preferred when supporting DACH customers."), "COMPATIBLE"],
    ["Supporting German customers in English", withLine("You will support German customers in English."), "COMPATIBLE"],
    ["Supporting customers throughout Germany", withLine("You will support customers throughout Germany."), "COMPATIBLE"],
    ["Role working language German", withLine("All work in this position is conducted in German."), "REJECT"],
    ["Company working language and headquarters", withLine("Our working language is English. Our headquarters are in Germany."), "COMPATIBLE"],
    // Product owner, December 16, 2026 (supersedes R3): a language-speaking population served is not a requirement (was REJECT).
    ["Support our German-speaking customers", withLine("Support our German-speaking customers."), "COMPATIBLE"],
    ["Company serves German-speaking markets", withLine("Our company serves German-speaking markets."), "COMPATIBLE"],
    ["Occasionally assigned German-speaking customers", withLine("You may occasionally be assigned German-speaking customers."), "COMPATIBLE"],
  ];
  for (const [name, text, expected] of cases) {
    it(name, () => {
      // coverage: *.*.eligibility:language.OUTCOMES_6_4
      expect(decide(text)).toBe(expected);
    });
  }

  it("switch off: a French-only JD is reviewed, not rejected", () => {
    expect(decide(french, switchesOff)).toBe("REVIEW");
  });

  it("stored facts are profile-independent: the same facts give different outcomes per profile", () => {
    const facts = detectJdLanguages(french);
    const requirements = readLanguageRequirements(french, facts);
    const frenchSpeaker = languageProfileSchema.parse({ ...alex, acceptedJdLanguages: ["en", "fr"], languages: [...alex.languages, { code: "fr", native: false, proficiency: { scale: "CEFR", level: "C1", stated: null } }] });
    // coverage: *.*.eligibility:language.PROFILE_INDEPENDENCE
    expect([languageEligibility({ jdLanguage: facts, languageRequirements: requirements, profile: alex }).status, languageEligibility({ jdLanguage: facts, languageRequirements: requirements, profile: frenchSpeaker }).jd]).toEqual(["REJECT", "COMPATIBLE"]);
    expect(JSON.stringify(facts)).not.toMatch(/accept/i);
  });

  it("validates the language profile (codes, duplicates, levels, native or level)", () => {
    expect(languageProfileSchema.safeParse({ ...alex, acceptedJdLanguages: [] }).success).toBe(false);
    expect(languageProfileSchema.safeParse({ ...alex, languages: [{ code: "en", native: false, proficiency: null }] }).success).toBe(false);
    expect(languageProfileSchema.safeParse({ ...alex, languages: [{ code: "de", native: false, proficiency: { scale: "CEFR", level: "Z9", stated: null } }] }).success).toBe(false);
    expect(languageProfileSchema.safeParse({ ...alex, languages: [alex.languages[0], alex.languages[0]] }).success).toBe(false);
    expect(languageProfileSchema.safeParse({ ...alex, acceptedJdLanguages: ["xx"] }).success).toBe(false);
  });
});
