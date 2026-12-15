// Consumers of the reader /5 representation (P7, December 2026): the
// opportunity-page rendering, the confirmation dialog's rows, confirmed
// facts, and their fingerprint. Level alternatives and condition scope reach
// every consumer; a confirmation made before /5 is read and fingerprinted
// exactly as before.
import { describe, expect, it } from "vitest";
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
import { english } from "../support/bilingual-postings";
import { frozenLanguageFingerprintFacts } from "../../packages/core/src/language-legacy-e21a711";

const expressionOf = (requirement: string) => readLanguageFacts({ description: english(requirement), observedAt: null }).languageRequirements.expression!;
const profile = languageProfileSchema.parse({ schemaVersion: 2, acceptedJdLanguages: ["en"], languages: [{ code: "en", native: true, proficiency: null }], rejectUnsupportedJdLanguage: true, rejectUnmetMandatory: true });

describe("opportunity page rendering", () => {
  it("shows level alternatives and condition scope", () => {
    expect(formatRequirementExpression(expressionOf("Native or near-native German is required."))).toBe("German (required, native or near-native)");
    expect(formatRequirementExpression(expressionOf("If you are assigned to DACH accounts, German is required."))).toBe("German (required, only if assigned to DACH)");
    expect(formatRequirementExpression(expressionOf("Fluency in French is required unless the role is based in the UK."))).toBe("French (required, fluent, only unless assigned to United Kingdom)");
    expect(formatRequirementExpression(expressionOf("If the rollout follows the pilot, German is required."))).toBe("German (required, only If the rollout follows the pilot)");
  });

  it("names unresolved content", () => {
    expect(formatLanguageRequirements(readLanguageFacts({ description: english("Fluency in the local language is required."), observedAt: null }).languageRequirements)).toContain("a language the posting does not name");
  });
});

describe("confirmation dialog rows", () => {
  it("simultaneous statements become editable rows", () => {
    expect(rowsFromExpression(expressionOf("English is required. German at C1 level is required."))).toEqual([
      { language: "en", strength: "REQUIRED", level: "", modality: "ANY" },
      { language: "de", strength: "REQUIRED", level: "CEFR:C1", modality: "ANY" },
    ]);
  });
  it("level alternatives and conditions are confirmed as read, never flattened into a row", () => {
    expect(rowsFromExpression(expressionOf("Native or fluent German is required."))).toBeNull();
    expect(rowsFromExpression(expressionOf("If you are assigned to DACH accounts, German is required."))).toBeNull();
  });
});

describe("confirmed facts", () => {
  const asRead = (node: LanguageRequirementNode) => confirmedFactValueSchemas.languageRequirements.parse({ none: false, requirements: [], expression: node });

  it("a confirmation as read keeps level alternatives and is read as /5", () => {
    const confirmed = confirmedLanguageRequirements(asRead(expressionOf("Native or near-native German is required.")));
    expect(confirmed.reader).toBe("language-requirements/5");
    const facts = applyConfirmedFacts({ salaryMin: null, salaryMax: null, currency: null, compensationBasis: null, residencyRequirement: null, residencyRegions: [], remoteStatus: null, workArrangements: [], workAuthorizationRequirement: null, workAuthorizationRegions: [], visaSponsorship: null }, [
      { fieldName: "languageRequirements", value: asRead(expressionOf("Native or near-native German is required.")) },
    ]);
    const nearNativeUser = languageProfileSchema.parse({ ...profile, languages: [...profile.languages, { code: "de", native: false, proficiency: { scale: "CEFR", level: "C2", stated: null } }] });
    expect(languageEligibility({ jdLanguage: {}, languageRequirements: facts.languageRequirements, profile: nearNativeUser }).status).toBe("REVIEW");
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
    const node = expressionOf("Native or near-native German is required.");
    const reversed = JSON.parse(JSON.stringify(node).replace(/"proficiency":(\{[^}]*\}),"proficiencyAlternatives":\[(\{[^}]*\})\]/, '"proficiency":$2,"proficiencyAlternatives":[$1]')) as LanguageRequirementNode;
    expect(JSON.stringify(reversed)).not.toBe(JSON.stringify(node));
    const fingerprint = (value: LanguageRequirementNode) =>
      JSON.stringify(languageFingerprintComponent({ jdLanguage: {}, languageRequirements: confirmedLanguageRequirements(asRead(value)), confirmed: [{ fieldName: "languageRequirements", value: asRead(value) }], profile }));
    expect(fingerprint(reversed)).toBe(fingerprint(node));
  });
});
