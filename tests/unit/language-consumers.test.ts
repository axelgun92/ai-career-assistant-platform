// Consumers of the reader /5 representation (P7, December 2026): the
// opportunity-page rendering, the confirmation dialog's rows, confirmed
// facts, and their fingerprint. Level alternatives and condition scope reach
// every consumer; a confirmation made before /5 is read and fingerprinted
// exactly as before. Every expression is read from an authentic posting
// (approved December 17, 2026; tests/fixtures/real-evidence/language/postings).
import { beforeAll, describe, expect, it } from "vitest";
import {
  applyConfirmedFacts,
  confirmedFactValueSchemas,
  confirmedLanguageRequirements,
  languageEligibility,
  languageFingerprintComponent,
  languageProfileSchema,
  type LanguageRequirementNode,
} from "@ai-career/core";
import { readLanguageFacts } from "@ai-career/normalization";
import { formatLanguageRequirements, formatRequirementExpression } from "@/components/language-facts";
import { rowsFromExpression } from "@/components/confirmed-facts/language-fact-inputs";
import { frozenLanguageFingerprintFacts } from "../../packages/core/src/language-legacy-e21a711";
import { collectPosting, postingById } from "../support/authentic-postings";

// Celonis 8040046003 ("German (native or fluent) and English"), GitLab
// 8950909002 ("Native or business-level fluency in Japanese (spoken and
// written) and professional working proficiency in English"), GitLab
// 8961873002 ("English and Spanish/French dependent on location") and
// HelloFresh 8333099 ("English, other European languages considered a plus
// (German, Dutch, French, Spanish, Italian)").
const facts: Record<string, ReturnType<typeof readLanguageFacts>> = {};
beforeAll(async () => {
  for (const id of ["8040046003", "8950909002", "8961873002", "8333099"]) facts[id] = readLanguageFacts({ description: (await collectPosting(postingById(id))).description, observedAt: null });
});
const expressionOf = (id: string) => facts[id]!.languageRequirements.expression!;
// The German leaf of Celonis 8040046003: native or fluent.
const nativeOrFluentGerman = () => {
  const root = expressionOf("8040046003");
  const leaf = root.type === "ALL_OF" ? root.children.find((child) => child.type === "LANGUAGE" && child.language === "de") : null;
  if (!leaf) throw new Error("no German leaf");
  return leaf;
};
const profile = languageProfileSchema.parse({ schemaVersion: 2, acceptedJdLanguages: ["en"], languages: [{ code: "en", native: true, proficiency: null }], rejectUnsupportedJdLanguage: true, rejectUnmetMandatory: true });

describe("opportunity page rendering", () => {
  it("shows level alternatives and modality in the posting's own words", () => {
    expect(formatRequirementExpression(expressionOf("8040046003"))).toBe("German (required, native or fluent) and English (required, excellent)");
    expect(formatRequirementExpression(expressionOf("8950909002"))).toBe("Japanese (required, native or business level, written and spoken) and English (required, Professional working proficiency)");
  });

  it("names unresolved content with the employer's sentence", () => {
    const text = formatLanguageRequirements(facts["8961873002"]!.languageRequirements);
    expect(text).toContain("could not be read reliably");
    expect(text).toContain("Ability to speak English and Spanish/French dependent on location");
  });
});

describe("confirmation dialog rows", () => {
  it("a required language and stated preferences become editable rows", () => {
    expect(rowsFromExpression(expressionOf("8333099"))).toEqual([
      { language: "en", strength: "REQUIRED", level: "", modality: "ANY" },
      ...["de", "nl", "fr", "es", "it"].map((language) => ({ language, strength: "PREFERRED", level: "", modality: "ANY" })),
    ]);
  });
  it("level alternatives are confirmed as read, never flattened into a row", () => {
    expect(rowsFromExpression(expressionOf("8040046003"))).toBeNull();
  });
});

describe("confirmed facts", () => {
  const asRead = (node: LanguageRequirementNode) => confirmedFactValueSchemas.languageRequirements.parse({ none: false, requirements: [], expression: node });

  it("a confirmation as read keeps level alternatives and is read as /5", () => {
    const confirmed = confirmedLanguageRequirements(asRead(nativeOrFluentGerman()));
    expect(confirmed.reader).toBe("language-requirements/5");
    const applied = applyConfirmedFacts({ salaryMin: null, salaryMax: null, currency: null, compensationBasis: null, residencyRequirement: null, residencyRegions: [], remoteStatus: null, workArrangements: [], workAuthorizationRequirement: null, workAuthorizationRegions: [], visaSponsorship: null }, [
      { fieldName: "languageRequirements", value: asRead(nativeOrFluentGerman()) },
    ]);
    const nativeGerman = languageProfileSchema.parse({ ...profile, languages: [...profile.languages, { code: "de", native: true, proficiency: null }] });
    expect(languageEligibility({ jdLanguage: {}, languageRequirements: applied.languageRequirements, profile: nativeGerman }).status).toBe("COMPATIBLE");
    expect(languageEligibility({ jdLanguage: {}, languageRequirements: applied.languageRequirements, profile }).status).toBe("REJECT");
  });

  it("a confirmation made with rows stays /2, with its e21a711 fingerprint byte for byte", () => {
    const value = { none: false, requirements: [{ language: "de", strength: "REQUIRED", native: false, proficiency: { scale: "CEFR", level: "C1" }, modality: "ANY" }] };
    const confirmed = confirmedLanguageRequirements(confirmedFactValueSchemas.languageRequirements.parse(value));
    expect(confirmed.reader).toBe("language-requirements/2");
    const component = languageFingerprintComponent({ jdLanguage: {}, languageRequirements: confirmed, confirmed: [{ fieldName: "languageRequirements", value }], profile });
    expect(component.facts).toEqual(frozenLanguageFingerprintFacts({ jdLanguage: {}, languageRequirements: confirmed }));
    expect(component).not.toHaveProperty("reassessment");
  });

  it("equivalent level alternatives in another order are one fingerprint input", () => {
    const node = nativeOrFluentGerman();
    const reversed = JSON.parse(JSON.stringify(node).replace(/"proficiency":(\{[^}]*\}),"proficiencyAlternatives":\[(\{[^}]*\})\]/, '"proficiency":$2,"proficiencyAlternatives":[$1]')) as LanguageRequirementNode;
    expect(JSON.stringify(reversed)).not.toBe(JSON.stringify(node));
    const fingerprint = (value: LanguageRequirementNode) =>
      JSON.stringify(languageFingerprintComponent({ jdLanguage: {}, languageRequirements: confirmedLanguageRequirements(asRead(value)), confirmed: [{ fieldName: "languageRequirements", value: asRead(value) }], profile }));
    expect(fingerprint(reversed)).toBe(fingerprint(node));
  });
});
