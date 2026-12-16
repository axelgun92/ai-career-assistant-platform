// LE-01 (December 9, 2026): materially different bilingual language
// requirements are never treated as equivalent. End to end through the
// production readers (readLanguageFacts) and eligibility rules
// (languageEligibility), on constructed postings with an English version and
// a complete counterpart (tests/support/bilingual-postings.ts). The rule is
// the amendment Alex authorized to Language Eligibility Plan rev 2.1 §3.3,
// §6.2(b) and correction C: recognized counterpart cues that differ from the
// interpreted English version → Needs Review (language-requirement-versions-
// differ), and a disputed requirement never rejects on its own; a statement
// without a recognized strength cue → Needs Review only when its strictest
// reading would change the outcome; equal cues stay compatible.
import { describe, expect, it } from "vitest";
import { languageEligibility, languageProfileSchema, type LanguageProfile } from "@ai-career/core";
import { readLanguageFacts } from "@ai-career/normalization";
import { bilingual, counterparts, dutch, english, italian, type Counterpart } from "../support/bilingual-postings";

// A requirement with no stated level is met by a native speaker and held for
// review otherwise (§5.3), so controls without levels use native speakers.
const profile = (languages: Array<{ code: string; level?: string }>): LanguageProfile =>
  languageProfileSchema.parse({
    schemaVersion: 2,
    acceptedJdLanguages: ["en"],
    languages: [
      { code: "en", native: true, proficiency: null },
      ...languages.map((language) =>
        language.level ? { code: language.code, native: false, proficiency: { scale: "CEFR", level: language.level, stated: null } } : { code: language.code, native: true, proficiency: null },
      ),
    ],
    rejectUnsupportedJdLanguage: true,
    rejectUnmetMandatory: true,
  });
const englishOnly = profile([]);
const withGerman = profile([{ code: "de" }]);
const germanC1 = profile([{ code: "de", level: "C1" }]);
const withFrench = profile([{ code: "fr" }]);

const assess = (description: string, languageProfile: LanguageProfile) => {
  const facts = readLanguageFacts({ description, observedAt: null });
  const result = languageEligibility({ ...facts, profile: languageProfile });
  return { ...result, codes: result.reasons.map((reason) => reason.code), facts };
};
const [frenchVersion] = counterparts as [Counterpart];
const fr = (requirement: string) => bilingual("", frenchVersion, requirement);
const pair = (englishRequirement: string, frenchRequirement: string) => bilingual(englishRequirement, frenchVersion, frenchRequirement);

describe("the reproduced failures and their controls, in every complete counterpart language", () => {
  for (const version of counterparts) {
    it(`${version.code}: preferred vs mandatory needs review; preferred/preferred stays compatible`, () => {
      const differs = assess(bilingual("German is preferred.", version, version.required(version.german)), englishOnly);
      // The counterpart is complete and its statement carries a recognized cue.
      // coverage: *.*.languageRequirements.UNINTERPRETED_SIGNATURE
      expect(differs.facts.languageRequirements).toMatchObject({ reader: "language-requirements/5", uninterpreted: [expect.objectContaining({ language: version.code, coverage: "COMPLETE", counterpartOf: "en" })] });
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(differs).toMatchObject({ status: "REVIEW", codes: ["language-requirement-versions-differ"] });
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(assess(bilingual("German is preferred.", version, version.preferred(version.german)), englishOnly)).toMatchObject({ status: "COMPATIBLE", codes: [] });
    });

    it(`${version.code}: one-of vs all-of needs review; equivalent alternatives in another order stay compatible`, () => {
      const allOf = version.required(`${version.english} ${version.and} ${version.german}`);
      const anyOfReordered = version.required(`${version.german} ${version.or} ${version.english}`);
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(assess(bilingual("English or German is required.", version, allOf), englishOnly)).toMatchObject({ status: "REVIEW", codes: ["language-requirement-versions-differ"] });
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(assess(bilingual("English or German is required.", version, anyOfReordered), englishOnly)).toMatchObject({ status: "COMPATIBLE", codes: [] });
    });

    it(`${version.code}: mandatory/mandatory agrees; it decides by the profile as before`, () => {
      const description = bilingual("German is required.", version, version.required(version.german));
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(assess(description, withGerman)).toMatchObject({ status: "COMPATIBLE", codes: [] });
      // Both versions require German: the unmet requirement still rejects.
      expect(assess(description, englishOnly)).toMatchObject({ status: "REJECT", codes: ["language-requirement-unmet"] });
    });
  }
});

describe("strength, logic, level, modality and conditions (French counterpart)", () => {
  it("required vs explicitly not required: needs review, and the disputed requirement does not reject", () => {
    const result = assess(pair("German is required.", "L'allemand n'est pas obligatoire."), englishOnly);
    expect(result.status).toBe("REVIEW");
    expect(result.codes).toEqual(["language-requirement-unmet", "language-requirement-versions-differ"]);
    expect(result.reasons.every((reason) => reason.disposition === "NEEDS_REVIEW")).toBe(true);
  });

  it("optional vs mandatory", () => {
    expect(assess(pair("German is optional.", "Allemand obligatoire."), englishOnly)).toMatchObject({ status: "REVIEW", codes: ["language-requirement-versions-differ"] });
  });

  it("all-of vs one-of in the other direction does not reject on the disputed requirement", () => {
    const result = assess(pair("English and German are required.", "Anglais ou allemand obligatoire."), englishOnly);
    expect(result.status).toBe("REVIEW");
    expect(result.codes).toContain("language-requirement-versions-differ");
  });

  it("equivalent simultaneous requirements in another order stay compatible", () => {
    expect(assess(pair("English and French are required.", "Français et anglais obligatoires."), withFrench)).toMatchObject({ status: "COMPATIBLE", codes: [] });
  });

  it("nested logic: the shared grammar establishes comma-separated groups; a mix it cannot order is reviewed only when a reading changes the outcome", () => {
    // Reader /5 (K1): the counterpart is read by the same coordination grammar
    // as English, so a comma separating the groups establishes the nesting
    // ("English, and German or French") and the versions are equivalent.
    // (Reader /4 bound cues without a grammar and left this unresolved.)
    const established = pair("English and either German or French are required.", "Anglais, et allemand ou français, obligatoires.");
    expect(assess(established, withFrench)).toMatchObject({ status: "COMPATIBLE", codes: [], counterparts: [expect.objectContaining({ state: "EQUIVALENT" })] });
    // "or … and" without a separating comma: both groupings stay readings. A
    // user with English and German meets the English version but not the
    // reading that requires French: material, Needs Review.
    const mixed = pair("English and either German or French are required.", "Anglais ou allemand et français obligatoires.");
    expect(assess(mixed, profile([{ code: "de" }]))).toMatchObject({ status: "REVIEW", codes: ["language-requirements-not-interpreted"], counterparts: [expect.objectContaining({ state: "UNRESOLVED" })] });
    // Every reading is met.
    expect(assess(mixed, profile([{ code: "de" }, { code: "fr" }]))).toMatchObject({ status: "COMPATIBLE", codes: [] });
  });

  it("different proficiency levels", () => {
    expect(assess(pair("German at B2 level or above is required.", "Allemand niveau C1 obligatoire."), germanC1)).toMatchObject({ status: "REVIEW", codes: ["language-requirement-versions-differ"] });
    expect(assess(pair("German at B2 level or above is required.", "Allemand niveau B2 obligatoire."), germanC1)).toMatchObject({ status: "COMPATIBLE", codes: [] });
  });

  it("written vs spoken", () => {
    expect(assess(pair("Written German is required.", "Allemand oral obligatoire."), withGerman)).toMatchObject({ status: "REVIEW", codes: ["language-requirement-versions-differ"] });
    expect(assess(pair("Written German is required.", "Allemand écrit obligatoire."), withGerman)).toMatchObject({ status: "COMPATIBLE", codes: [] });
  });

  it("conditional vs unconditional, both ways: the same requirement", () => {
    // Policy of December 15, 2026: a condition attached to a mandatory requirement never decides eligibility: both versions require German, so they do not differ.
    expect(assess(pair("German is required.", "Allemand obligatoire si vous êtes affecté aux comptes DACH."), withGerman).codes).not.toContain("language-requirement-versions-differ");
    expect(assess(pair("German is required if you are assigned to DACH accounts.", "Allemand obligatoire."), withGerman).codes).not.toContain("language-requirement-versions-differ");
  });
});

describe("counterparts that cannot be interpreted, partial versions and incidental content", () => {
  // A statement in the counterpart's responsibilities section: no strength
  // cue and no heading default.
  const languagesSection = (line: string) => `${english("German is preferred.")}\n\n${frenchVersion.text("").replace("sur les plans de compte.", `sur les plans de compte. ${line}`)}`;

  it("a counterpart statement with no recognized cue needs review only when its strictest reading would change the outcome", () => {
    const description = languagesSection("Allemand courant.");
    // The missing strength stays in place as an unresolved node (reader /5).
    const facts = readLanguageFacts({ description, observedAt: null }).languageRequirements as { uninterpreted: Array<{ expression?: unknown }> };
    expect(JSON.stringify(facts.uninterpreted[0]!.expression)).toContain('"reason":"AMBIGUOUS_STRENGTH"');
    expect(assess(description, englishOnly)).toMatchObject({ status: "REVIEW", codes: ["language-requirements-not-interpreted"] });
    expect(assess(description, withGerman)).toMatchObject({ status: "COMPATIBLE", codes: [] });
    // An unknown connector between two languages: not established either.
    // An unknown connector between two required languages: one-of or all-of
    // is not established, and all-of would change the outcome.
    expect(assess(pair("English or German is required.", "Anglais/allemand obligatoire."), englishOnly)).toMatchObject({ status: "REVIEW", codes: ["language-requirements-not-interpreted"] });
    // With no English requirement, content the counterpart states only in an
    // unresolved grouping is judged by the unresolved rule (LE-01 state
    // contract, P1 oracle): material here, so Needs Review, never equivalent.
    expect(assess(fr("Anglais/allemand obligatoire."), englishOnly)).toMatchObject({ status: "REVIEW", codes: ["language-requirements-not-interpreted"], counterparts: [expect.objectContaining({ state: "UNRESOLVED" })] });
  });

  it("partial versions are held for review whatever their cues (§6.1 row 5 / §6.2(a), unchanged)", () => {
    for (const version of [italian, dutch]) {
      const result = assess(bilingual("German is preferred.", version, version.preferred(version.german)), englishOnly);
      expect(result.status, version.code).toBe("REVIEW");
      expect(result.jd, version.code).toBe("REVIEW");
    }
  });

  it("incidental foreign content without a language requirement stays compatible", () => {
    const intro = `Nous sommes une entreprise internationale basée à Paris.\n\n${english("German is preferred.")}`;
    expect(assess(intro, englishOnly)).toMatchObject({ status: "COMPATIBLE", codes: [] });
    // A customer nationality both versions name without a requirement cue.
    const customers = bilingual("You will support our German customers.", frenchVersion, "Vous accompagnez nos clients allemands.").replace("Profil recherché", "Votre quotidien");
    expect(assess(customers, englishOnly)).toMatchObject({ status: "COMPATIBLE", codes: [] });
  });
});
