// Layer 2 regression (P8, December 2026): natural wording variations found
// while implementing the restructured reader (P2–P7), outside the P1
// catalogue, each with its expected meaning stated from the approved
// specification (rev 2.1 §3.3; K3, K4; L1, L4; the December 9 amendments)
// in the oracle's own model — never from the reader's output. They protect
// the mechanisms the variations exercised: role recognition (adverbs, scale
// values and coordinated adjectives after a name; experience frames),
// negation forms, non-mandatory hedges, parenthetical distributives,
// medium lists, unnamed or non-standard levels, and same-sentence
// duplicates. Plus the reader-level preservation check of the seven bounded
// foreign cue readers (design §I.3): each locale's cue classes read into the
// shared representation, independent of posting-language detection.
// Evidence class: independently constructed synthetic cases.
import { describe, expect, it, vi } from "vitest";
import { english as englishPosting } from "../support/bilingual-postings";
import { log } from "../support/language-oracle/harness";
import { all, any, cefr, condition, identityOf, lang, NATIVE, normalizeSpec, posting, term, type PostingSpec, type SpecNode } from "../support/language-oracle/spec";
import { expressionOf, project, read } from "../support/language-oracle/sut";
import { interpretSentence } from "../../packages/normalization/src/language-interpreter";
import { localeFor } from "../../packages/normalization/src/language-lexicon";

vi.setConfig({ testTimeout: 120_000 });

const none: PostingSpec = posting();
const variations: Array<[string, PostingSpec]> = [
  // Roles: an adverb or a scale value after the name; a name in a medium
  // list; coordinated nationality adjectives; experience with a population.
  ["We're looking for someone who speaks German fluently.", posting(lang("de", "REQUIRED", { levels: [term("fluent")] }))],
  ["German C1, English B2.", posting(all(lang("de", "REQUIRED", { levels: [cefr("C1")] }), lang("en", "REQUIRED", { levels: [cefr("B2")] })))],
  ["You'll be speaking with customers in German and English every day.", posting(all(lang("de"), lang("en")))],
  ["Previous experience at a Dutch or Belgian company is an advantage.", none],
  ["Experience working with English-speaking clients is a plus.", none],
  ["Experience with Spanish-language media is a plus.", none],
  ["Knowledge of the German market is a plus.", none],
  ["You will report to our German Head of Sales.", none],
  ["Our product is available in English, German and French.", none],
  ["Native app experience (iOS, Android) is required.", none],
  // Negation and non-mandatory hedges.
  ["No German required.", posting(lang("de", "NOT_REQUIRED"))],
  ["Knowledge of German is helpful but not required.", posting(lang("de", "PREFERRED"))],
  ["German is preferred but not required.", posting(lang("de", "PREFERRED"))],
  // Levels: alternatives, distributive parentheticals, own levels, a
  // labelled list.
  ["English and German (both C1) are required.", posting(all(lang("en", "REQUIRED", { levels: [cefr("C1")] }), lang("de", "REQUIRED", { levels: [cefr("C1")] })))],
  ["Languages: English (native), German (C1).", posting(all(lang("en", "REQUIRED", { levels: [NATIVE] }), lang("de", "REQUIRED", { levels: [cefr("C1")] })))],
  ["English (C1) and German (B2) required.", posting(all(lang("en", "REQUIRED", { levels: [cefr("C1")] }), lang("de", "REQUIRED", { levels: [cefr("B2")] })))],
  ["Fluency in German and English is a must.", posting(all(lang("de", "REQUIRED", { levels: [term("fluent")] }), lang("en", "REQUIRED", { levels: [term("fluent")] })))],
  ["We work in English, so fluent English is required.", posting(lang("en", "REQUIRED", { levels: [term("fluent")] }))],
  // Structure.
  ["Must speak English and either Spanish or Portuguese.", posting(all(lang("en"), any(lang("es"), lang("pt"))))],
  ["Fluent English is essential; German, French or Dutch would be advantageous.", posting(all(lang("en", "REQUIRED", { levels: [term("fluent")] }), any(lang("de", "PREFERRED"), lang("fr", "PREFERRED"), lang("nl", "PREFERRED"))))],
  ["German is required. French or Italian is a plus.", posting(all(lang("de"), any(lang("fr", "PREFERRED"), lang("it", "PREFERRED"))))],
  ["Native English and written French at B2 level are required, or professional German is accepted instead of French.", posting(all(lang("en", "REQUIRED", { levels: [NATIVE] }), any(lang("fr", "REQUIRED", { levels: [cefr("B2")], modality: "WRITTEN" }), lang("de", "REQUIRED", { levels: [{ kind: "TERM", term: "professional" as "fluent" }] }))))],
  // Conditions.
  ["Fluency in French is required unless the role is based in the UK.", posting(lang("fr", "REQUIRED", { levels: [term("fluent")], condition: condition("country:gb", { negated: true }) }))],
];

describe("[VAR/natural-variations] wording outside the P1 catalogue", () => {
  it.each(variations.map(([sentence, spec]) => [sentence, spec] as const))("%s", (sentence, spec) => {
    const projected = project(expressionOf(read(englishPosting(sentence))));
    const observed = identityOf(projected ? normalizeSpec(projected) : null, { abstractConditions: true });
    const expected = identityOf(spec.root ? normalizeSpec(spec.root) : null, { abstractConditions: true });
    const mismatches = observed === expected ? [] : [`expected ${expected}, got ${observed}`];
    log({ suite: "variations", family: "VAR", construct: "natural-variation", id: sentence, property: "representation", mismatches });
    expect(mismatches).toEqual([]);
  });

  // Superseded by the product owner's decision of December 16, 2026: "C1+"
  // means C1 or higher (it was stated but unmapped before).
  it("a plus the CEFR scale does not define means that level or higher", () => {
    const facts = read(englishPosting("German (C1+) is required."));
    const leaf = expressionOf(facts) as { type: string; children?: Array<{ proficiency: { mapping: string; stated: string } }>; proficiency?: { mapping: string; stated: string } };
    const proficiency = (leaf.children?.[0] ?? leaf).proficiency!;
    expect(proficiency).toMatchObject({ scale: "CEFR", level: "C1", minimum: true, stated: "C1+" });
  });
});

// The bounded foreign cue readers (fr, de, es, nl, pl, it, pt): each
// locale's strength, negation, and/or, scale, native and fluent cues and
// written/spoken modality read into the shared representation, sentence by
// sentence, with no posting-language detection involved (design §I.3; the
// Dutch and Italian readers stay covered although their complete versions
// are conservatively partial through the detector).
interface Cues {
  required: (name: string) => string;
  preferred: (name: string) => string;
  notRequired: (name: string) => string;
  and: (a: string, b: string) => string;
  or: (a: string, b: string) => string;
  c1: (name: string) => string;
  native: (name: string) => string;
  fluent: (name: string) => string;
  written: (name: string) => string;
  spoken: (name: string) => string;
  german: string;
  english: string;
}
const cap = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const locales: Record<string, Cues> = {
  fr: { german: "allemand", english: "anglais", required: (n) => `${cap(n)} obligatoire.`, preferred: (n) => `${cap(n)} souhaité.`, notRequired: (n) => `${cap(n)} non requis.`, and: (a, b) => `${cap(a)} et ${b} obligatoires.`, or: (a, b) => `${cap(a)} ou ${b} obligatoire.`, c1: (n) => `${cap(n)} niveau C1 obligatoire.`, native: (n) => `${cap(n)} langue maternelle obligatoire.`, fluent: (n) => `${cap(n)} courant obligatoire.`, written: (n) => `${cap(n)} écrit obligatoire.`, spoken: (n) => `${cap(n)} oral obligatoire.` },
  de: { german: "Deutsch", english: "Englisch", required: (n) => `${n} ist erforderlich.`, preferred: (n) => `${n} ist wünschenswert.`, notRequired: (n) => `${n} ist nicht erforderlich.`, and: (a, b) => `${a} und ${b} sind erforderlich.`, or: (a, b) => `${a} oder ${b} ist erforderlich.`, c1: (n) => `${n} auf Niveau C1 ist erforderlich.`, native: (n) => `${n} als Muttersprache ist erforderlich.`, fluent: (n) => `Fließendes ${n} ist erforderlich.`, written: (n) => `Schriftliches ${n} ist erforderlich.`, spoken: (n) => `Mündliches ${n} ist erforderlich.` },
  es: { german: "alemán", english: "inglés", required: (n) => `${cap(n)} obligatorio.`, preferred: (n) => `${cap(n)} deseable.`, notRequired: (n) => `${cap(n)} no requerido.`, and: (a, b) => `${cap(a)} y ${b} obligatorios.`, or: (a, b) => `${cap(a)} o ${b} obligatorio.`, c1: (n) => `${cap(n)} nivel C1 obligatorio.`, native: (n) => `${cap(n)} nativo obligatorio.`, fluent: (n) => `${cap(n)} fluido obligatorio.`, written: (n) => `${cap(n)} escrito obligatorio.`, spoken: (n) => `${cap(n)} hablado obligatorio.` },
  nl: { german: "Duits", english: "Engels", required: (n) => `${n} is vereist.`, preferred: (n) => `${n} is een pré.`, notRequired: (n) => `${n} is niet vereist.`, and: (a, b) => `${a} en ${b} zijn vereist.`, or: (a, b) => `${a} of ${b} is vereist.`, c1: (n) => `${n} op niveau C1 is vereist.`, native: (n) => `${n} als moedertaal is vereist.`, fluent: (n) => `Vloeiend ${n} is vereist.`, written: (n) => `Schriftelijk ${n} is vereist.`, spoken: (n) => `Mondeling ${n} is vereist.` },
  pl: { german: "niemiecki", english: "angielski", required: (n) => `Język ${n} jest wymagany.`, preferred: (n) => `Język ${n} mile widziany.`, notRequired: (n) => `Język ${n} nie jest wymagany.`, and: (a, b) => `Język ${a} i ${b} są wymagane.`, or: (a, b) => `Język ${a} lub ${b} jest wymagany.`, c1: (n) => `Język ${n} na poziomie C1 jest wymagany.`, native: (n) => `Język ${n} jako język ojczysty jest wymagany.`, fluent: (n) => `Biegły ${n} jest wymagany.`, written: (n) => `Język ${n} pisemny jest wymagany.`, spoken: (n) => `Język ${n} ustny jest wymagany.` },
  it: { german: "tedesco", english: "inglese", required: (n) => `${cap(n)} obbligatorio.`, preferred: (n) => `${cap(n)} gradito.`, notRequired: (n) => `${cap(n)} non richiesto.`, and: (a, b) => `${cap(a)} e ${b} obbligatori.`, or: (a, b) => `${cap(a)} o ${b} obbligatorio.`, c1: (n) => `${cap(n)} livello C1 obbligatorio.`, native: (n) => `${cap(n)} madrelingua obbligatorio.`, fluent: (n) => `${cap(n)} fluente obbligatorio.`, written: (n) => `${cap(n)} scritto obbligatorio.`, spoken: (n) => `${cap(n)} parlato obbligatorio.` },
  pt: { german: "alemão", english: "inglês", required: (n) => `${cap(n)} obrigatório.`, preferred: (n) => `${cap(n)} desejável.`, notRequired: (n) => `${cap(n)} não obrigatório.`, and: (a, b) => `${cap(a)} e ${b} obrigatórios.`, or: (a, b) => `${cap(a)} ou ${b} obrigatório.`, c1: (n) => `${cap(n)} nível C1 obrigatório.`, native: (n) => `${cap(n)} nativo obrigatório.`, fluent: (n) => `${cap(n)} fluente obrigatório.`, written: (n) => `${cap(n)} escrito obrigatório.`, spoken: (n) => `${cap(n)} falado obrigatório.` },
};

describe("[FOREIGN/reader-preservation] the seven bounded cue readers read into the shared representation", () => {
  for (const [code, cues] of Object.entries(locales)) {
    it(code, () => {
      const cases: Array<[string, SpecNode]> = [
        [cues.required(cues.german), lang("de")],
        [cues.preferred(cues.german), lang("de", "PREFERRED")],
        [cues.notRequired(cues.german), lang("de", "NOT_REQUIRED")],
        [cues.and(cues.english, cues.german), all(lang("en"), lang("de"))],
        [cues.or(cues.english, cues.german), any(lang("en"), lang("de"))],
        [cues.c1(cues.german), lang("de", "REQUIRED", { levels: [cefr("C1")] })],
        [cues.native(cues.german), lang("de", "REQUIRED", { levels: [NATIVE] })],
        [cues.fluent(cues.german), lang("de", "REQUIRED", { levels: [term("fluent")] })],
        [cues.written(cues.german), lang("de", "REQUIRED", { modality: "WRITTEN" })],
        [cues.spoken(cues.german), lang("de", "REQUIRED", { modality: "SPOKEN" })],
      ];
      const mismatches: string[] = [];
      for (const [sentence, spec] of cases) {
        const reading = interpretSentence(sentence, { locale: localeFor(code), section: "UNKNOWN", evidenceId: "x" });
        const projected = project(reading.node);
        const observed = identityOf(projected ? normalizeSpec(projected) : null);
        const expected = identityOf(normalizeSpec(spec));
        if (observed !== expected) mismatches.push(`${sentence}: expected ${expected}, got ${observed}`);
      }
      log({ suite: "variations", family: "FOREIGN", construct: "bounded-cue-reader", id: code, property: "representation", mismatches });
      expect(mismatches).toEqual([]);
    });
  }
});
