// Layer 2: generalized synthetic regression for the December 9 language
// corrections (LE-01 generalized; English nesting; association of levels,
// modality and strength with their own language). Every posting here is an
// independently constructed synthetic case (evidence class: synthetic); the
// wording classes come from the real-evidence inventory (JD_LANGUAGE_PATTERNS
// §4) and the approved lexicons, not from the reported examples only. Real
// employer statements are asserted in language-requirements-real.test.ts.
import { describe, expect, it } from "vitest";
import { languageEligibility, languageProfileSchema, type LanguageProfile, type LanguageRequirementNode } from "@ai-career/core";
import { readLanguageFacts } from "@ai-career/normalization";
import { bilingual, counterparts, english, type Counterpart } from "../support/bilingual-postings";

const profile = (languages: Array<{ code: string; level?: string; scale?: "CEFR" | "ACTFL" }>, withEnglish = true): LanguageProfile =>
  languageProfileSchema.parse({
    schemaVersion: 2,
    acceptedJdLanguages: ["en"],
    languages: [
      ...(withEnglish ? [{ code: "en", native: true, proficiency: null }] : []),
      ...languages.map((language) =>
        language.level
          ? { code: language.code, native: false, proficiency: { scale: language.scale ?? "CEFR", level: language.level, stated: null } }
          : { code: language.code, native: true, proficiency: null },
      ),
    ],
    rejectUnsupportedJdLanguage: true,
    rejectUnmetMandatory: true,
  });

const assess = (description: string, languageProfile: LanguageProfile) => {
  const facts = readLanguageFacts({ description, observedAt: null });
  const result = languageEligibility({ ...facts, profile: languageProfile });
  return { status: result.status, codes: result.reasons.map((reason) => reason.code), states: (result.counterparts ?? []).map((item) => item.state), facts };
};

// Per-language wording for the cue classes the bounded lexicons cover.
interface Wording {
  level: (language: string, level: string) => string;
  native: (language: string) => string;
  fluent: (language: string) => string;
  basic: (language: string) => string;
  notRequired: (subject: string) => string;
  optional: (subject: string) => string;
}
const cap = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const wording: Record<string, Wording> = {
  fr: {
    level: (l, v) => `${l} niveau ${v}`,
    native: (l) => `${l} langue maternelle`,
    fluent: (l) => `${l} courant`,
    basic: (l) => `${l} niveau débutant`,
    notRequired: (s) => `${cap(s)} non requis.`,
    optional: (s) => `${cap(s)} optionnel.`,
  },
  de: {
    level: (l, v) => `${l} auf Niveau ${v}`,
    native: (l) => `${l} auf Muttersprachniveau`,
    fluent: (l) => `fließendes ${l}`,
    basic: (l) => `Grundkenntnisse in ${l}`,
    notRequired: (s) => `${cap(s)} ist nicht erforderlich.`,
    optional: (s) => `${cap(s)} ist optional.`,
  },
  es: {
    level: (l, v) => `${l} nivel ${v}`,
    native: (l) => `${l} nativo`,
    fluent: (l) => `${l} fluido`,
    basic: (l) => `${l} básico`,
    notRequired: (s) => `${cap(s)} no requerido.`,
    optional: (s) => `${cap(s)} opcional.`,
  },
  pl: {
    level: (l, v) => `${l} na poziomie ${v}`,
    native: (l) => `${l} jako język ojczysty`,
    fluent: (l) => `biegły ${l}`,
    basic: (l) => `podstawowy ${l}`,
    notRequired: (s) => `Język ${s} nie jest wymagany.`,
    optional: (s) => `Język ${s} opcjonalny.`,
  },
  pt: {
    level: (l, v) => `${l} nível ${v}`,
    native: (l) => `${l} nativo`,
    fluent: (l) => `${l} fluente`,
    basic: (l) => `${l} básico`,
    notRequired: (s) => `${cap(s)} não obrigatório.`,
    optional: (s) => `${cap(s)} opcional.`,
  },
};
const [french] = counterparts as [Counterpart];

const englishNative = profile([]);
const germanNative = profile([{ code: "de" }]);
const germanC1 = profile([{ code: "de", level: "C1" }]);
const germanB2 = profile([{ code: "de", level: "B2" }]);
const germanAdvancedMid = profile([{ code: "de", level: "ADVANCED_MID", scale: "ACTFL" }]);

describe("the independently reproduced LE-01 cases (Codex, December 9)", () => {
  const swap = bilingual("English at B2 level and German at C1 level are required.", french, "Anglais niveau C1 et allemand niveau B2 obligatoires.");
  it("CEFR swap with a profile that meets both versions: Needs Review, not compatible", () => {
    // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
    expect(assess(swap, germanC1)).toMatchObject({ status: "REVIEW", codes: ["language-requirement-versions-differ"], states: ["DIFFERS"] });
  });
  it("the same swap with German B2: Needs Review, never a rejection based on one version", () => {
    // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
    expect(assess(swap, germanB2)).toMatchObject({ status: "REVIEW", states: ["DIFFERS"] });
  });
  it("B2 versus a native-level requirement: Needs Review", () => {
    const native = bilingual("German B2 is required.", french, "Allemand de niveau langue maternelle obligatoire.");
    // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
    expect(assess(native, germanB2)).toMatchObject({ status: "REVIEW", codes: ["language-requirement-versions-differ"], states: ["DIFFERS"] });
  });
  it("English required and German not required, stated the same way in French: compatible and equivalent", () => {
    const negation = bilingual("English is required, German is not required.", french, "Anglais obligatoire, allemand non requis.");
    // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
    expect(assess(negation, englishNative)).toMatchObject({ status: "COMPATIBLE", codes: [], states: ["EQUIVALENT"] });
  });
});

describe("association is per language, in every complete counterpart language", () => {
  const profiles: Array<[string, LanguageProfile]> = [
    ["meets both versions", germanC1],
    ["meets one version", germanB2],
    ["meets neither", englishNative],
    ["uncertain level", germanAdvancedMid],
    ["no applicable working language", profile([{ code: "de", level: "C1" }], false)],
  ];
  for (const version of counterparts) {
    const w = wording[version.code]!;
    it(`${version.code}: swapped scale levels need review for every profile; the same levels in another order are equivalent`, () => {
      const swapped = bilingual("English at B2 level and German at C1 level are required.", version, version.required(`${w.level(version.english, "C1")} ${version.and} ${w.level(version.german, "B2")}`));
      const reordered = bilingual("English at B2 level and German at C1 level are required.", version, version.required(`${w.level(version.german, "C1")} ${version.and} ${w.level(version.english, "B2")}`));
      for (const [name, languageProfile] of profiles) {
        // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
        expect({ name, ...pick(assess(swapped, languageProfile)) }).toMatchObject({ name, status: "REVIEW", states: ["DIFFERS"] });
      }
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(pick(assess(reordered, germanC1))).toMatchObject({ status: "COMPATIBLE", states: ["EQUIVALENT"] });
      // An undisputed unmet requirement still rejects.
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(pick(assess(reordered, germanB2))).toMatchObject({ status: "REJECT", states: ["EQUIVALENT"] });
    });

    it(`${version.code}: natural proficiency terms are associated, not pooled`, () => {
      const equivalent = bilingual("Fluent English and basic German are required.", version, version.required(`${w.fluent(version.english)} ${version.and} ${w.basic(version.german)}`));
      const swapped = bilingual("Fluent English and basic German are required.", version, version.required(`${w.basic(version.english)} ${version.and} ${w.fluent(version.german)}`));
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(pick(assess(equivalent, germanNative))).toMatchObject({ status: "COMPATIBLE", states: ["EQUIVALENT"] });
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(pick(assess(swapped, germanNative))).toMatchObject({ status: "REVIEW", states: ["DIFFERS"] });
    });

    it(`${version.code}: a native category versus a scale level is a material difference`, () => {
      const posting = bilingual("German at B2 level is required.", version, version.required(w.native(version.german)));
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(pick(assess(posting, germanC1))).toMatchObject({ status: "REVIEW", states: ["DIFFERS"] });
    });

    it(`${version.code}: negation stays in its own clause`, () => {
      const same = bilingual("English is required, German is not required.", version, `${version.required(version.english)} ${w.notRequired(version.german)}`);
      const flipped = bilingual("English is required, German is not required.", version, `${w.notRequired(version.english)} ${version.required(version.german)}`);
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(pick(assess(same, englishNative))).toMatchObject({ status: "COMPATIBLE", states: ["EQUIVALENT"] });
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(pick(assess(flipped, germanNative))).toMatchObject({ status: "REVIEW", states: ["DIFFERS"] });
    });

    it(`${version.code}: preferred, optional and not required stay distinct but never need review on their own`, () => {
      const optional = bilingual("German is preferred.", version, w.optional(version.german));
      const notRequired = bilingual("German is preferred.", version, w.notRequired(version.german));
      for (const posting of [optional, notRequired]) {
        // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
        expect(pick(assess(posting, englishNative))).toMatchObject({ status: "COMPATIBLE", states: ["IMMATERIAL"] });
      }
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(pick(assess(bilingual("German is preferred.", version, version.preferred(version.german)), englishNative))).toMatchObject({ status: "COMPATIBLE", states: ["EQUIVALENT"] });
    });

    it(`${version.code}: a requirement the counterpart never names is disputed`, () => {
      const posting = bilingual("English and German are required.", version, version.required(version.english));
      // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
      expect(pick(assess(posting, englishNative))).toMatchObject({ status: "REVIEW", states: ["DIFFERS"] });
    });
  }

  it("level wording the lexicon does not know is unresolved, never equivalent", () => {
    const posting = bilingual("German at B2 level is required.", french, "Allemand de niveau opérationnel obligatoire.");
    // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
    expect(pick(assess(posting, germanB2))).toMatchObject({ status: "REVIEW", codes: ["language-requirements-not-interpreted"], states: ["UNRESOLVED"] });
    // A native speaker meets any reading: no outcome changes, but
    // equivalence is still not established (LE-01 state contract, N11).
    // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
    expect(pick(assess(posting, germanNative))).toMatchObject({ status: "COMPATIBLE", states: ["UNRESOLVED"] });
  });

  it("a level stated in one version only is unresolved, and reviewed only when it could change the outcome", () => {
    const posting = bilingual("German at C1 level is required.", french, "Allemand obligatoire.");
    // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
    expect(pick(assess(posting, germanC1))).toMatchObject({ status: "REVIEW", states: ["UNRESOLVED"] });
    // Unresolved without effect stays UNRESOLVED (LE-01 state contract, N11).
    // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
    expect(pick(assess(posting, germanNative))).toMatchObject({ status: "COMPATIBLE", states: ["UNRESOLVED"] });
  });

  it("a modality phrase in the counterpart binds to its language", () => {
    const same = bilingual("Written and spoken German is required.", french, "Allemand à l'écrit et à l'oral obligatoire.");
    // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
    expect(pick(assess(same, germanNative))).toMatchObject({ status: "COMPATIBLE", states: ["EQUIVALENT"] });
  });

  it("facts written by reader /3 (no associations) are never read as associated", () => {
    const facts = readLanguageFacts({ description: bilingual("English at B2 level and German at C1 level are required.", french, "Anglais niveau B2 et allemand niveau C1 obligatoires."), observedAt: null });
    // A stored reader /3 fact: the counterpart's statement-wide cues, with no
    // association of a level to a language.
    const requirements = facts.languageRequirements as { reader: string; uninterpreted: Array<Record<string, unknown>> };
    const legacy = {
      ...requirements,
      reader: "language-requirements/3",
      uninterpreted: requirements.uninterpreted.map(({ expression: _expression, ...entry }) => ({
        ...entry,
        statements: [{ languages: ["de", "en"], cefrLevels: ["B2", "C1"], strength: "REQUIRED", operator: "ALL_OF", modality: null, conditional: false }],
      })),
    };
    const result = languageEligibility({ jdLanguage: facts.jdLanguage, languageRequirements: legacy, profile: germanC1 });
    // The same levels in the same order: with associations they are
    // equivalent; without them equivalence is not established.
    // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
    expect({ status: result.status, states: (result.counterparts ?? []).map((item) => item.state) }).toEqual({ status: "REVIEW", states: ["UNRESOLVED"] });
    // coverage: *.*.eligibility:language.REQ_UNINTERPRETED_B
    expect(pick(assess(bilingual("English at B2 level and German at C1 level are required.", french, "Anglais niveau B2 et allemand niveau C1 obligatoires."), germanC1))).toMatchObject({ status: "COMPATIBLE", states: ["EQUIVALENT"] });
  });
});

function pick(value: ReturnType<typeof assess>) {
  return { status: value.status, codes: value.codes, states: value.states };
}

// --- English logical structure --------------------------------------------
const render = (node: LanguageRequirementNode | null): string => {
  if (!node) return "none";
  if (node.type === "LANGUAGE") return `${node.language}${node.strength === "REQUIRED" ? "" : `:${node.strength.toLowerCase()}`}`;
  if (node.type === "UNCERTAIN") return `UNCERTAIN(${node.readings.map(render).join(" | ")})`;
  return `${node.type}(${node.children.map(render).join(", ")})`;
};
const expressionOf = (requirement: string) => {
  const facts = readLanguageFacts({ description: english(requirement), observedAt: null });
  const expression = (facts.languageRequirements as { expression: LanguageRequirementNode | null }).expression;
  // The reader wraps statements in a root ALL_OF; one statement → its node.
  return render(expression && expression.type === "ALL_OF" && expression.children.length === 1 ? expression.children[0]! : expression);
};
const outcome = (requirement: string, languages: string[], withEnglish = true) => assess(english(requirement), profile(languages.map((code) => ({ code })), withEnglish)).status;

describe("English requirement nesting: expression and eligibility", () => {
  it.each([
    ["English and either German or French are required.", "ALL_OF(en, ANY_OF(de, fr))"],
    ["Either German or French, and English are required.", "ALL_OF(ANY_OF(de, fr), en)"],
    ["Either English or German and French are required.", "ALL_OF(ANY_OF(en, de), fr)"],
    ["Both English and German, or French, are required.", "ANY_OF(ALL_OF(en, de), fr)"],
    ["English and German, or French are required.", "ANY_OF(ALL_OF(en, de), fr)"],
    ["English or German, and French are required.", "ALL_OF(ANY_OF(en, de), fr)"],
    ["English, German or French is required.", "ANY_OF(en, de, fr)"],
    ["English, German and French are required.", "ALL_OF(en, de, fr)"],
    ["English and German or French are required.", "UNCERTAIN(ANY_OF(ALL_OF(en, de), fr) | ALL_OF(en, ANY_OF(de, fr)))"],
    ["English or German and French are required.", "UNCERTAIN(ANY_OF(en, ALL_OF(de, fr)) | ALL_OF(ANY_OF(en, de), fr))"],
    ["English is required and German or French is a plus.", "ALL_OF(en, ANY_OF(de:preferred, fr:preferred))"],
  ])("%s → %s", (requirement, expected) => {
    // coverage: *.*.languageRequirements.NESTED_L1
    expect(expressionOf(requirement)).toBe(expected);
  });

  it.each([
    // [requirement, profile languages, with English, expected]
    ["English and either German or French are required.", [], true, "REJECT"],
    ["English and either German or French are required.", ["de"], true, "COMPATIBLE"],
    ["English and either German or French are required.", ["fr"], true, "COMPATIBLE"],
    ["English and either German or French are required.", ["de", "fr"], false, "REJECT"],
    ["Both English and German, or French, are required.", [], true, "REJECT"],
    ["Both English and German, or French, are required.", ["de"], true, "COMPATIBLE"],
    ["Both English and German, or French, are required.", ["fr"], false, "COMPATIBLE"],
    // Ambiguous grouping: decided where every reading agrees, reviewed where not.
    ["English and German or French are required.", ["de"], true, "COMPATIBLE"],
    ["English and German or French are required.", [], true, "REJECT"],
    ["English and German or French are required.", ["fr"], false, "REVIEW"],
  ] as const)("%s with %j (English: %s) → %s", (requirement, languages, withEnglish, expected) => {
    // coverage: *.*.eligibility:language.RECURSIVE_EVALUATION
    expect(outcome(requirement, [...languages], withEnglish)).toBe(expected);
  });
});

// --- English association with natural wording -----------------------------
const leavesOf = (requirement: string) => {
  const facts = readLanguageFacts({ description: english(requirement), observedAt: null });
  const walk = (node: LanguageRequirementNode | null): Array<Extract<LanguageRequirementNode, { type: "LANGUAGE" }>> =>
    !node ? [] : node.type === "LANGUAGE" ? [node] : node.type === "UNCERTAIN" ? node.readings.flatMap(walk) : node.children.flatMap(walk);
  return walk((facts.languageRequirements as { expression: LanguageRequirementNode | null }).expression).map((leaf) => ({
    language: leaf.language,
    strength: leaf.strength,
    level: leaf.proficiency.source === "SCALE" ? `${leaf.proficiency.scale}:${leaf.proficiency.level}` : leaf.proficiency.source === "NATIVE_CATEGORY" ? "native" : (leaf.proficiency.term ?? "unspecified"),
    modality: leaf.modality,
  }));
};

describe("English: each level and modality belongs to its own language", () => {
  it.each([
    ["Fluent German and conversational French are required.", [["de", "fluent", "ANY"], ["fr", "conversational", "ANY"]]],
    ["Conversational German and fluent French are required.", [["de", "conversational", "ANY"], ["fr", "fluent", "ANY"]]],
    ["German (native level) and French (business level) are required.", [["de", "near-native", "ANY"], ["fr", "business level", "ANY"]]],
    ["Native-level English and professional working proficiency in German are required.", [["en", "near-native", "ANY"], ["de", "ILR_NAMED:PROFESSIONAL_WORKING", "ANY"]]],
    ["English and German fluency are required.", [["en", "fluent", "ANY"], ["de", "fluent", "ANY"]]],
    ["Professional fluency in English and German, written and spoken, is required.", [["en", "fluent", "BOTH"], ["de", "fluent", "BOTH"]]],
    ["Excellent written English and spoken German are required.", [["en", "excellent", "WRITTEN"], ["de", "unspecified", "SPOKEN"]]],
    ["Good English skills in speaking and writing (B2+) are required.", [["en", "CEFR:B2+", "BOTH"]]],
    // A scale level after a list may belong to the last language only: not shared.
    ["English and German at C1 level are required.", [["en", "unspecified", "ANY"], ["de", "CEFR:C1", "ANY"]]],
  ] as const)("%s", (requirement, expected) => {
    // coverage: *.*.languageRequirements.EMPLOYER_TERMS
    expect(leavesOf(requirement).map((leaf) => [leaf.language, leaf.level, leaf.modality])).toEqual(expected.map((row) => [...row]));
  });

  it("a bulleted short skill keeps the list's section; preference wording inside a requirements section stays a preference", () => {
    const bulleted = english("").replace("Requirements\n", "Requirements\n- Five years of customer success experience with B2B software platforms\n- Salesforce\n- Fluent German\n- Spanish is helpful\n");
    const facts = readLanguageFacts({ description: bulleted, observedAt: null });
    const walk = (node: LanguageRequirementNode | null): string[] => (!node ? [] : node.type === "LANGUAGE" ? [`${node.language}:${node.strength}`] : node.type === "UNCERTAIN" ? ["uncertain"] : node.children.flatMap(walk));
    // coverage: *.*.languageRequirements.SECTION_CONTEXT
    expect(walk((facts.languageRequirements as { expression: LanguageRequirementNode | null }).expression)).toEqual(["de:REQUIRED", "es:PREFERRED"]);
  });

  it("a short bullet keeps the strength of its section; a short noun heading ends it", () => {
    const bullets = english("").replace("Requirements\n", "Requirements\n- Three years of customer success experience with B2B software platforms\n- Fluent German\n\nNice to have\n- Conversational French\n\nAdditional information\n- Spanish skills\n");
    const facts = readLanguageFacts({ description: bullets, observedAt: null });
    const walk = (node: LanguageRequirementNode | null): string[] =>
      !node ? [] : node.type === "LANGUAGE" ? [`${node.language}:${node.strength}`] : node.type === "UNCERTAIN" ? [`uncertain(${node.readings.flatMap(walk).join(",")})`] : node.children.flatMap(walk);
    // coverage: *.*.languageRequirements.SECTION_CONTEXT
    expect(walk((facts.languageRequirements as { expression: LanguageRequirementNode | null }).expression)).toEqual(["de:REQUIRED", "fr:PREFERRED", "uncertain(es:REQUIRED,es:PREFERRED)"]);
  });
});
