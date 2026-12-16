// Language requirement verification oracle (P1): English surface realisers
// and the generated case catalogue (K6, K7). Every case is a semantic
// specification (spec.ts) plus natural employer-style realisations of it in
// complete postings. The realisations are written per construct from
// natural job-posting wording (JD_LANGUAGE_PATTERNS §4 classes, the plan's
// §3.3 classes and the December 14 findings), not from the production
// lexicons; a realisation's meaning must be the spec's meaning for a
// careful human reader. Genuinely ambiguous wording is specified as
// `unresolved` with its plausible readings (K3), never forced into one.
import { cap, document, low, names, preferredHeadings, requiredHeadings, type DocumentSlots } from "./documents";
import {
  all,
  any,
  cefr,
  condition,
  lang,
  unestablishedCondition,
  NATIVE,
  NONE,
  posting,
  profile,
  has,
  profileMatrix,
  term,
  unresolved,
  languagesOf,
  type Level,
  type OracleProfile,
  type PostingSpec,
  type SpecNode,
  type Strength,
} from "./spec";

export interface Realisation {
  id: string;
  text: string;
}
export interface Case {
  id: string;
  family: string;
  construct: string;
  // Requirement-matrix rows this case verifies (LANGUAGE_READER_VERIFICATION_DESIGN.md §D).
  requirements: string[];
  spec: PostingSpec;
  realisations: Realisation[];
  profiles: OracleProfile[];
  // Contrast group: every pair of cases in a group with different semantic
  // identities must have different fingerprints (P1.5).
  group?: string;
  // False where the realisations legitimately differ in approved fingerprint
  // inputs: incidental cases name different languages, and notes {kind,
  // language} and mentions are inputs under the approved LE-02 contract.
  checkEquivalence?: boolean;
  // False only where the specification does not establish one representation
  // (documented per case); eligibility is still asserted.
  checkRepresentation: boolean;
  origin: "generated" | "codex-dec14" | "investigation-dec14" | "plan-6.4";
}

type Layout = "prose" | "bullet" | "intro" | "heading" | "interleave" | "unmarked" | "process";
function place(sentence: string, layout: Layout, index: number): DocumentSlots {
  switch (layout) {
    case "prose":
      return { requiredProse: [sentence] };
    case "bullet":
      return { required: [sentence] };
    case "intro":
      return { intro: [sentence] };
    case "heading":
      return { required: [sentence], requiredHeading: requiredHeadings[index % requiredHeadings.length] };
    case "interleave":
      return { required: [sentence], interleave: true };
    case "unmarked":
      return { required: [sentence], marker: "" };
    case "process":
      return { process: [sentence] };
  }
}
const layouts: Layout[] = ["bullet", "prose", "intro", "heading", "interleave", "unmarked"];

// One realisation per sentence, with the layout rotating so every case
// covers several document structures.
function sentencesIn(id: string, sentences: string[], allowed: Layout[] = layouts): Realisation[] {
  return sentences.map((sentence, index) => {
    const layout = allowed[index % allowed.length]!;
    return { id: `${id}#${index}:${layout}`, text: document(place(sentence, layout, index)) };
  });
}
// Cue-less list items whose strength comes from the section (§3.3 heading
// defaults): required items under a requirements heading, preferred items
// under a preference heading.
function sectionItems(id: string, required: string[], preferred: string[], variant: number): Realisation {
  const slots: DocumentSlots = {};
  if (required.length) {
    slots.required = required;
    slots.requiredHeading = requiredHeadings[variant % requiredHeadings.length];
  }
  if (preferred.length) {
    slots.preferred = preferred;
    slots.preferredHeading = preferredHeadings[variant % preferredHeadings.length];
  }
  if (variant % 3 === 1) slots.interleave = true;
  if (variant % 3 === 2) slots.marker = "•";
  return { id: `${id}#section${variant}`, text: document(slots) };
}

// ---------------------------------------------------------------------------
// Noun phrases (no strength) for one language at a level, modality ANY.
// ---------------------------------------------------------------------------
interface Phrase {
  text: string;
  plural: boolean;
}
const p = (text: string, plural = false): Phrase => ({ text, plural });
function levelPhrases(code: string, level: Level): Phrase[] {
  const L = names[code]!;
  switch (level.kind) {
    case "NONE":
      return [p(L), p(`Knowledge of ${L}`), p(`${L} language skills`, true)];
    case "NATIVE":
      return [p(`Native ${L}`), p(`${L} as your native language`), p(`${L} (native speaker)`)];
    case "CEFR":
      return level.level === "B2+"
        ? [p(`${L} at B2+ level`), p(`${L} (B2+)`), p(`${L} at a minimum B2+ level`)]
        : [p(`${L} at ${level.level} level`), p(`${level.level}-level ${L}`), p(`${L} (${level.level})`), p(`${L} at a minimum of ${level.level}`)];
    case "TERM":
      switch (level.term) {
        case "fluent":
          return [p(`Fluent ${L}`), p(`Fluency in ${L}`), p(`${L} fluency`), p(`Professional fluency in ${L}`)];
        case "conversational":
          return [p(`Conversational ${L}`), p(`${L} at a conversational level`)];
        case "business":
          return [p(`Business-level ${L}`), p(`${L} at business level`)];
        case "excellent":
          return [p(`Excellent ${L}`), p(`Excellent ${L} skills`, true)];
        case "near-native":
          return [p(`Near-native ${L}`), p(`Native-level ${L}`)];
        case "basic":
          return [p(`Basic ${L}`), p(`Basic knowledge of ${L}`)];
      }
  }
}
const be = (phrase: Phrase) => (phrase.plural ? "are" : "is");
function strengthSentences(phrase: Phrase, strength: Strength): string[] {
  const NP = cap(phrase.text);
  const np = low(phrase.text);
  switch (strength) {
    case "REQUIRED":
      return [`${NP} ${be(phrase)} required.`, `${NP} ${be(phrase)} essential.`, `${NP} ${be(phrase)} mandatory.`, `${NP} ${be(phrase)} a must.`, `You will need ${np}.`, `We require ${np}.`];
    case "PREFERRED":
      return [`${NP} ${be(phrase)} a plus.`, `${NP} ${be(phrase)} preferred.`, `${NP} would be an advantage.`, `${NP} ${be(phrase)} nice to have.`, `Ideally, you also bring ${np}.`, `${NP} ${be(phrase)} beneficial.`];
    case "OPTIONAL":
      return [`${NP} ${be(phrase)} optional.`, `${NP} ${be(phrase)} optional for this role.`];
    case "NOT_REQUIRED":
      return [`${NP} ${be(phrase)} not required.`, `${NP} ${be(phrase)} not necessary for this role.`, `You do not need ${np} for this role.`, `${NP} ${be(phrase)} not a requirement.`];
  }
}

// ---------------------------------------------------------------------------
// The catalogue.
// ---------------------------------------------------------------------------
const cases: Case[] = [];
const add = (item: Omit<Case, "profiles" | "checkRepresentation" | "origin"> & Partial<Pick<Case, "profiles" | "checkRepresentation" | "origin">>) => {
  cases.push({
    ...item,
    profiles: item.profiles ?? profileMatrix(languagesOf(item.spec.root).length ? languagesOf(item.spec.root) : ["en"]),
    checkRepresentation: item.checkRepresentation ?? true,
    origin: item.origin ?? "generated",
  });
};

// STR — requirement strength, by cue and by section (rev 2.1 §3.3 classes
// Mandatory, Preferred/optional, Explicitly unnecessary; section defaults).
for (const code of ["de", "en", "es"]) {
  for (const strength of ["REQUIRED", "PREFERRED", "OPTIONAL", "NOT_REQUIRED"] as const) {
    const phrases = levelPhrases(code, NONE);
    const sentences = phrases.flatMap((phrase, index) => strengthSentences(phrase, strength).filter((_, n) => n % phrases.length === index));
    const realisations = sentencesIn(`STR.${strength}.${code}`, sentences);
    if (strength === "REQUIRED") {
      realisations.push(sectionItems(`STR.${strength}.${code}`, [names[code]!], [], 0), sectionItems(`STR.${strength}.${code}`, [`Knowledge of ${names[code]}`], [], 1), sectionItems(`STR.${strength}.${code}`, [names[code]!], [], 2));
      // An explicit cue overrides a preference heading.
      realisations.push({ id: `STR.${strength}.${code}#cue-overrides-heading`, text: document({ preferred: [`${names[code]} is required.`] }) });
    }
    if (strength === "PREFERRED") {
      realisations.push(sectionItems(`STR.${strength}.${code}`, [], [names[code]!], 0), sectionItems(`STR.${strength}.${code}`, [], [`Knowledge of ${names[code]}`], 1), sectionItems(`STR.${strength}.${code}`, [], [names[code]!], 2));
      realisations.push({ id: `STR.${strength}.${code}#cue-overrides-heading`, text: document({ required: [`${names[code]} is a plus.`] }) });
    }
    add({ id: `STR.${strength}.${code}`, family: "STR", construct: `strength-${strength.toLowerCase()}`, requirements: ["REQ-STR", "REQ-SECTION"], spec: posting(lang(code, strength)), realisations, group: `STR.${code}` });
  }
}

// LVL — proficiency wording: standardized scales, natural employer terms,
// native category (rev 2.1 §3.3, §5; K7: not only CEFR).
const levelCases: Array<[string, Level]> = [
  ["de", NATIVE],
  ["fr", cefr("B2")],
  ["de", cefr("C1")],
  ["es", cefr("B2+")],
  ["de", term("fluent")],
  ["en", term("fluent")],
  ["fr", term("conversational")],
  ["de", term("business")],
  ["nl", term("excellent")],
  ["de", term("near-native")],
  ["it", term("basic")],
  ["de", NONE],
];
for (const [code, level] of levelCases) {
  const phrases = levelPhrases(code, level);
  const sentences = phrases.flatMap((phrase, index) => strengthSentences(phrase, "REQUIRED").filter((_, n) => n % phrases.length === index).slice(0, 2));
  const id = `LVL.${code}.${level.kind === "CEFR" ? level.level : level.kind === "TERM" ? level.term : level.kind}`;
  const realisations = sentencesIn(id, sentences);
  realisations.push(sectionItems(id, [phrases[0]!.text], [], 0), sectionItems(id, [phrases[phrases.length - 1]!.text], [], 1));
  add({ id, family: "LVL", construct: `level-${level.kind === "CEFR" ? "scale" : level.kind === "TERM" ? "employer-term" : level.kind.toLowerCase()}`, requirements: ["REQ-LEVEL", "REQ-LEVEL-NATURAL", "REQ-SECTION"], spec: posting(lang(code, "REQUIRED", { levels: [level] })), realisations, group: `LVL.${code}` });
}

// ALT — proficiency alternatives (K4).
for (const code of ["de", "en"]) {
  const L = names[code]!;
  add({
    id: `ALT.${code}.native|near-native`,
    family: "ALT",
    construct: "level-alternatives",
    requirements: ["REQ-LEVEL-ALT"],
    spec: posting(lang(code, "REQUIRED", { levels: [NATIVE, term("near-native")] })),
    realisations: [
      ...sentencesIn(`ALT.${code}.nn`, [`Native or near-native ${L} is required.`, `${L} at a native or near-native level is essential.`, `You will need native or near-native ${L}.`]),
      sectionItems(`ALT.${code}.nn`, [`Native or near-native ${L}`], [], 0),
    ],
    group: `ALT.${code}`,
    origin: code === "de" ? "codex-dec14" : "generated",
  });
  add({
    id: `ALT.${code}.native|fluent`,
    family: "ALT",
    construct: "level-alternatives",
    requirements: ["REQ-LEVEL-ALT"],
    spec: posting(lang(code, "REQUIRED", { levels: [NATIVE, term("fluent")] })),
    realisations: [
      ...sentencesIn(`ALT.${code}.nf`, [`${L} must be native or fluent.`, `Native or fluent ${L} is required.`, `Fluent or native ${L} is essential.`, `${L} (native or fluent) is mandatory.`]),
      sectionItems(`ALT.${code}.nf`, [`Native or fluent ${L}`], [], 1),
    ],
    group: `ALT.${code}`,
    origin: code === "de" ? "codex-dec14" : "generated",
  });
}
add({ id: "ALT.de.single-native", family: "ALT", construct: "level-alternatives-contrast", requirements: ["REQ-LEVEL-ALT"], spec: posting(lang("de", "REQUIRED", { levels: [NATIVE] })), realisations: sentencesIn("ALT.de.n", ["Native German is required."]), group: "ALT.de" });

// MOD — written and spoken modality, alone and with levels; prefix, suffix
// and set-off placements.
const modalityCases: Array<{ code: string; level: Level; modality: "WRITTEN" | "SPOKEN" | "BOTH"; sentences: string[]; items: string[] }> = [
  { code: "de", level: NONE, modality: "WRITTEN", sentences: ["Written German is required.", "German (written) is essential.", "You will need written German."], items: ["Written German"] },
  { code: "de", level: NONE, modality: "SPOKEN", sentences: ["Spoken German is required.", "Verbal German is essential.", "German (spoken) is mandatory."], items: ["Spoken German"] },
  { code: "de", level: NONE, modality: "BOTH", sentences: ["Written and spoken German is required.", "German, written and spoken, is essential.", "German (spoken and written) is mandatory.", "You will need to be able to speak and write German."], items: ["Written and spoken German"] },
  { code: "fr", level: term("fluent"), modality: "BOTH", sentences: ["Fluent written and spoken French is required.", "Fluent French, both written and spoken, is essential."], items: ["Fluent written and spoken French"] },
  { code: "de", level: term("excellent"), modality: "BOTH", sentences: ["Excellent German language skills, speaking and writing, are mandatory.", "Excellent written and spoken German is required."], items: ["Excellent written and spoken German"] },
  { code: "es", level: cefr("C1"), modality: "WRITTEN", sentences: ["Written Spanish at C1 level is required.", "Spanish at C1 level (written) is essential."], items: ["Written Spanish at C1 level"] },
  { code: "es", level: cefr("C1"), modality: "BOTH", sentences: ["Spanish at C1 level, written and spoken, is required.", "Written and spoken Spanish at C1 level is essential."], items: ["Spanish at C1 level, written and spoken"] },
];
for (const item of modalityCases) {
  const id = `MOD.${item.code}.${item.modality}.${item.level.kind === "CEFR" ? item.level.level : item.level.kind === "TERM" ? item.level.term : "none"}`;
  add({
    id,
    family: "MOD",
    construct: `modality-${item.modality.toLowerCase()}`,
    requirements: ["REQ-MODALITY"],
    spec: posting(lang(item.code, "REQUIRED", { levels: [item.level], modality: item.modality })),
    realisations: [...sentencesIn(id, item.sentences), sectionItems(id, item.items, [], 2)],
    group: `MOD.${item.code}`,
    origin: id === "MOD.de.BOTH.excellent" ? "codex-dec14" : "generated",
  });
}
// Same-language contrasts for the MOD groups (modality ANY).
add({ id: "MOD.de.ANY.none", family: "MOD", construct: "modality-any", requirements: ["REQ-MODALITY"], spec: posting(lang("de")), realisations: sentencesIn("MOD.de.ANY", ["German is required."]), group: "MOD.de" });
add({ id: "MOD.es.ANY.C1", family: "MOD", construct: "modality-any", requirements: ["REQ-MODALITY"], spec: posting(lang("es", "REQUIRED", { levels: [cefr("C1")] })), realisations: sentencesIn("MOD.es.ANY", ["Spanish at C1 level is required."]), group: "MOD.es" });

// GRP — coordination and nesting (§3.3 Simultaneous/alternatives/nested;
// December 14 nested findings). Every shape over several language triples.
const triples: Array<[string, string, string]> = [
  ["de", "fr", "es"],
  ["en", "de", "fr"],
  ["es", "pt", "pl"],
  ["fr", "nl", "it"],
];
for (const [a, b, c] of triples) {
  const [A, B, C] = [names[a]!, names[b]!, names[c]!];
  const shapes: Array<{ shape: string; spec: SpecNode; sentences: string[]; items?: string[][] }> = [
    {
      shape: "ALL(a,b)",
      spec: all(lang(a), lang(b)),
      sentences: [`${A} and ${B} are required.`, `Both ${A} and ${B} are required.`, `You will need ${A} as well as ${B}.`, `${A}, together with ${B}, is required.`, `We require ${B} and ${A}.`, `Knowledge of ${A} and ${B} is essential.`],
      items: [[A, B]],
    },
    {
      shape: "ANY(a,b)",
      spec: any(lang(a), lang(b)),
      sentences: [`${A} or ${B} is required.`, `Either ${A} or ${B} is required.`, `You will need at least one of ${A} and ${B}.`, `${B} or ${A} is essential.`, `One of ${A} or ${B} is required.`],
      items: [[`${A} or ${B}`]],
    },
    {
      shape: "ANY(a,b,c)",
      spec: any(lang(a), lang(b), lang(c)),
      sentences: [`${A}, ${B} or ${C} is required.`, `At least one of ${A}, ${B} or ${C} is required.`, `You will need ${A}, ${B} or ${C}.`],
      items: [[`${A}, ${B} or ${C}`]],
    },
    {
      shape: "ALL(a,b,c)",
      spec: all(lang(a), lang(b), lang(c)),
      sentences: [`${A}, ${B} and ${C} are required.`, `You will need ${A}, ${B} and ${C}.`],
      items: [[A, B, C]],
    },
    {
      shape: "ALL(a,ANY(b,c))",
      spec: all(lang(a), any(lang(b), lang(c))),
      sentences: [`${A} and either ${B} or ${C} are required.`, `You will need ${A} as well as at least one of ${B} and ${C}.`, `${A} is required, along with either ${B} or ${C}.`, `${A} is required, plus ${B} or ${C}.`],
      items: [[A, `${B} or ${C}`]],
    },
    {
      shape: "ANY(a,ALL(b,c))",
      spec: any(lang(a), all(lang(b), lang(c))),
      sentences: [`Either ${A} or both ${B} and ${C} are required.`, `You will need ${A}, or alternatively both ${B} and ${C}.`],
      items: [[`${A}, or both ${B} and ${C}`]],
    },
    {
      shape: "ALL(ANY(a,b),c)",
      spec: all(any(lang(a), lang(b)), lang(c)),
      sentences: [`Either ${A} or ${B}, together with ${C}, is required.`, `${C} is required, as well as either ${A} or ${B}.`, `You will need ${C} and also one of ${A} or ${B}.`],
      items: [[`${A} or ${B}`, C]],
    },
  ];
  for (const shape of shapes) {
    const id = `GRP.${shape.shape}.${a}${b}${c}`;
    const realisations = sentencesIn(id, shape.sentences, ["prose", "bullet", "intro", "heading", "interleave"]);
    (shape.items ?? []).forEach((items, index) => realisations.push(sectionItems(id, items, [], index)));
    add({ id, family: "GRP", construct: `coordination-${shape.shape}`, requirements: ["REQ-LOGIC", "REQ-NESTING"], spec: posting(shape.spec), realisations, group: `GRP.${a}${b}${c}` });
  }
}
// The December 14 nested probes, verbatim (origin codex-dec14).
add({ id: "CDX.nested.as-well-as-at-least-one", family: "GRP", construct: "coordination-ALL(a,ANY(b,c))", requirements: ["REQ-LOGIC", "REQ-NESTING"], spec: posting(all(lang("en"), any(lang("de"), lang("fr")))), realisations: sentencesIn("CDX.nested.1", ["You must speak English as well as at least one of German and French."], ["prose"]), checkRepresentation: false, origin: "codex-dec14" });
add({ id: "CDX.nested.either-or-both", family: "GRP", construct: "coordination-ANY(a,ALL(b,c))", requirements: ["REQ-LOGIC", "REQ-NESTING"], spec: posting(any(lang("en"), all(lang("de"), lang("fr")))), realisations: sentencesIn("CDX.nested.2", ["Either English or both German and French are required."], ["prose"]), origin: "codex-dec14" });
add({ id: "CDX.nested.together-with", family: "GRP", construct: "coordination-ALL(ANY(a,b),c)", requirements: ["REQ-LOGIC", "REQ-NESTING"], spec: posting(all(any(lang("en"), lang("de")), lang("fr"))), realisations: sentencesIn("CDX.nested.3", ["Either English or German, together with French, is required."], ["prose"]), origin: "codex-dec14" });

// SHL — shared and distributed levels and modality across a list.
add({ id: "SHL.fluent-pre-list", family: "SHL", construct: "shared-level-pre-list", requirements: ["REQ-LEVEL", "REQ-SCOPE"], spec: posting(all(lang("en", "REQUIRED", { levels: [term("fluent")] }), lang("de", "REQUIRED", { levels: [term("fluent")] }))), realisations: sentencesIn("SHL.fluent", ["Fluent English and German are required.", "Fluency in both English and German is essential.", "You will need fluent German and English."]), group: "SHL.en-de" });
add({ id: "SHL.both-at-B2", family: "SHL", construct: "shared-level-explicit-distributive", requirements: ["REQ-LEVEL", "REQ-SCOPE"], spec: posting(all(lang("en", "REQUIRED", { levels: [cefr("B2")] }), lang("de", "REQUIRED", { levels: [cefr("B2")] }))), realisations: sentencesIn("SHL.b2", ["English and German are required, both at B2.", "English and German, both at B2 level, are required.", "You will need English and German, each at B2 level or above."]), group: "SHL.en-de", origin: "codex-dec14" });
add({ id: "SHL.modality-set-off", family: "SHL", construct: "shared-modality-set-off", requirements: ["REQ-MODALITY", "REQ-SCOPE"], spec: posting(all(lang("fr", "REQUIRED", { modality: "BOTH" }), lang("de", "REQUIRED", { modality: "BOTH" }))), realisations: sentencesIn("SHL.mod", ["French and German, spoken and written, are required.", "Written and spoken French and German are essential."]), group: "SHL.fr-de" });
add({ id: "SHL.own-modifier", family: "SHL", construct: "member-own-level", requirements: ["REQ-LEVEL", "REQ-SCOPE"], spec: posting(all(lang("fr", "REQUIRED", { levels: [term("fluent")] }), lang("de", "REQUIRED", { modality: "SPOKEN" }))), realisations: sentencesIn("SHL.own", ["Fluent French and spoken German are required."]), group: "SHL.fr-de" });
// The December 9 amendment: a scale level after an unmarked list is not
// shared; it belongs to the last member (C2 correction, December 15).
add({ id: "SHL.post-list-scale", family: "SHL", construct: "post-list-scale-not-shared", requirements: ["REQ-LEVEL", "REQ-SCOPE"], spec: posting(all(lang("en"), lang("de", "REQUIRED", { levels: [cefr("C1")] }))), realisations: sentencesIn("SHL.post", ["English and German at C1 level are required.", "You need English and German at C1 level."], ["prose", "bullet"]), group: "SHL.post" });
add({ id: "SHL.each-at-C1", family: "SHL", construct: "shared-level-explicit-distributive", requirements: ["REQ-LEVEL", "REQ-SCOPE"], spec: posting(all(lang("en", "REQUIRED", { levels: [cefr("C1")] }), lang("de", "REQUIRED", { levels: [cefr("C1")] }))), realisations: sentencesIn("SHL.each", ["English and German, both at C1 level, are required.", "English and German are required, each at C1 level."], ["prose", "bullet"]), group: "SHL.post" });
add({ id: "SHL.per-member-scale", family: "SHL", construct: "per-member-level", requirements: ["REQ-LEVEL", "REQ-SCOPE"], spec: posting(all(lang("en", "REQUIRED", { levels: [cefr("B2")] }), lang("de", "REQUIRED", { levels: [cefr("C1")] }))), realisations: sentencesIn("SHL.member", ["English at B2 level and German at C1 level are required.", "German at C1 level and English at B2 level are required."], ["prose", "bullet"]), group: "SHL.post" });
add({ id: "SHL.pre-list-scale", family: "SHL", construct: "shared-level-pre-list", requirements: ["REQ-LEVEL", "REQ-SCOPE"], spec: posting(all(lang("en", "REQUIRED", { levels: [cefr("C1")] }), lang("de", "REQUIRED", { levels: [cefr("C1")] }))), realisations: sentencesIn("SHL.pre", ["C1-level English and German are required."], ["prose"]) });

// MIX — mixed strengths and negation in one statement or list.
const mixed: Array<{ id: string; spec: SpecNode; sentences: string[]; section?: [string[], string[]]; origin?: Case["origin"] }> = [
  {
    id: "MIX.en-fluent-req.fr-pref",
    spec: all(lang("en", "REQUIRED", { levels: [term("fluent")] }), lang("fr", "PREFERRED")),
    sentences: ["Fluent in English (French language skills are beneficial)", "Fluent English is required; French is a plus.", "Fluent English is essential, and French would be an advantage.", "You will need fluent English; French is nice to have.", "French is a plus, but fluent English is required.", "Fluent English, and ideally French."],
    section: [["Fluent English"], ["French"]],
    origin: "investigation-dec14",
  },
  {
    id: "MIX.de-req.es-pref",
    spec: all(lang("de"), lang("es", "PREFERRED")),
    sentences: ["German is required; Spanish is a plus.", "German (required) and Spanish (preferred).", "German is essential, while Spanish would be an advantage."],
    section: [["German"], ["Spanish"]],
  },
  {
    id: "MIX.en-req.de-pref.ideally",
    spec: all(lang("en"), lang("de", "PREFERRED")),
    sentences: ["English, and ideally German, are required.", "English is required, and German is preferred."],
    origin: "investigation-dec14",
  },
  {
    id: "MIX.en-req.de-notreq",
    spec: all(lang("en"), lang("de", "NOT_REQUIRED")),
    sentences: ["English is required, but German is not.", "English is required; German is not necessary.", "German is not required, but English is."],
  },
  {
    id: "MIX.en-req.de-notreq.fr-pref",
    spec: all(lang("en"), lang("de", "NOT_REQUIRED"), lang("fr", "PREFERRED")),
    sentences: ["You will need English. German is not required, but French is preferred.", "English is required. German is not necessary, although French is a plus."],
    origin: "investigation-dec14",
  },
];
for (const item of mixed) {
  const realisations = sentencesIn(item.id, item.sentences, ["bullet", "prose", "heading", "interleave", "unmarked"]);
  if (item.section) realisations.push(sectionItems(item.id, item.section[0], item.section[1], 0), sectionItems(item.id, item.section[0], item.section[1], 1));
  add({ id: item.id, family: "MIX", construct: "mixed-strength", requirements: ["REQ-STR", "REQ-SCOPE", "REQ-NEGATION"], spec: posting(item.spec), realisations, group: "MIX", origin: item.origin });
}

// CND — conditional applicability and its scope (§3.3 Conditional
// assignment; K2 canonical condition scope).
const conditions: Array<[string, string, string, Level]> = [
  ["de", "DACH", "region:dach", NONE],
  ["de", "Swiss", "country:ch", NONE],
  ["de", "DACH", "region:dach", term("fluent")],
  ["nl", "Benelux", "region:benelux", NONE],
  ["es", "LATAM", "region:latam", NONE],
];
for (const [code, target, key, level] of conditions) {
  const phrase = levelPhrases(code, level)[0]!;
  const NP = cap(phrase.text);
  const np = low(phrase.text);
  const id = `CND.${code}.${target}.${level.kind === "TERM" ? level.term : "none"}`;
  add({
    id,
    family: "CND",
    construct: "conditional-assignment",
    requirements: ["REQ-CONDITION"],
    spec: posting(lang(code, "REQUIRED", { levels: [level], condition: condition(key) })),
    realisations: sentencesIn(id, [`If you are assigned to ${target} accounts, ${np} is required.`, `${NP} is required if you are assigned to ${target} accounts.`, `Should you be assigned to the ${target} region, ${np} will be required.`], ["prose", "bullet", "intro"]),
    group: `CND.${code}`,
  });
}
// Condition identity (C3): negation and relationship direction are part of
// what a condition means. An unestablished condition keeps its own clause in
// order, so "the rollout follows the pilot" and "the pilot follows the
// rollout" are different conditions; the same clause in another sentence
// position is the same condition.
add({ id: "CND.de.DACH.negated", family: "CND", construct: "conditional-negated", requirements: ["REQ-CONDITION", "REQ-CONDITION-IDENTITY"], spec: posting(lang("de", "REQUIRED", { condition: condition("region:dach", { negated: true }) })), realisations: sentencesIn("CND.neg", ["German is required unless you are assigned to DACH accounts.", "Unless you are assigned to DACH accounts, German is required."], ["prose", "bullet"]), group: "CND.de" });
add({ id: "CND.de.relation.rollout-after-pilot", family: "CND", construct: "conditional-unestablished-relation", requirements: ["REQ-CONDITION", "REQ-CONDITION-IDENTITY"], spec: posting(lang("de", "REQUIRED", { condition: unestablishedCondition("the rollout follows the pilot") })), realisations: sentencesIn("CND.rel1", ["If the rollout follows the pilot, German is required.", "German is required if the rollout follows the pilot."], ["prose", "bullet"]), group: "CND.de" });
add({ id: "CND.de.relation.pilot-after-rollout", family: "CND", construct: "conditional-unestablished-relation", requirements: ["REQ-CONDITION", "REQ-CONDITION-IDENTITY"], spec: posting(lang("de", "REQUIRED", { condition: unestablishedCondition("the pilot follows the rollout") })), realisations: sentencesIn("CND.rel2", ["If the pilot follows the rollout, German is required.", "German is required if the pilot follows the rollout."], ["prose", "bullet"]), group: "CND.de" });
add({ id: "CND.de.unconditional", family: "CND", construct: "conditional-contrast", requirements: ["REQ-CONDITION"], spec: posting(lang("de")), realisations: sentencesIn("CND.de.u", ["German is required."], ["prose"]), group: "CND.de" });

// CTX — explicit requirements outside the qualifications list, and duty
// statements (K3; R3 role-duty and working-language rules).
add({ id: "CTX.intro-explicit", family: "CTX", construct: "explicit-outside-qualifications", requirements: ["REQ-CONTEXT"], spec: posting(lang("de", "REQUIRED", { levels: [term("fluent")] })), realisations: [{ id: "CTX.intro", text: document({ intro: ["Fluent German is required for this role."] }) }, { id: "CTX.process", text: document({ process: ["Please note that fluent German is required for this role."] }) }, { id: "CTX.company", text: document({ company: ["We are a fast-growing team in Berlin. Fluent German is required for this position."] }) }] });
add({ id: "CTX.duty-medium", family: "CTX", construct: "duty-in-language", requirements: ["REQ-CONTEXT", "REQ-R3"], spec: posting(lang("de")), realisations: [{ id: "CTX.duty1", text: document({ duties: ["Run onboarding sessions and quarterly business reviews in German"] }) }, { id: "CTX.duty2", text: document({ intro: ["You will work with your customers exclusively in German."] }) }] });
// Product owner, December 16, 2026 (supersedes R3): a language-speaking
// population served never establishes a requirement.
add({ id: "CTX.speaker-population", family: "CTX", construct: "duty-speaker-population", requirements: ["REQ-CONTEXT", "REQ-R3"], spec: posting(), realisations: [{ id: "CTX.pop1", text: document({ duties: ["Support our German-speaking customers through onboarding and renewals"] }) }, { id: "CTX.pop2", text: document({ intro: ["You will support our German-speaking customers."] }) }] });
add({ id: "CTX.population-in-english", family: "CTX", construct: "duty-explicit-medium", requirements: ["REQ-CONTEXT", "REQ-R3"], spec: posting(lang("en")), realisations: [{ id: "CTX.medium1", text: document({ intro: ["You will support German-speaking customers in English."] }) }] });

// INC — incidental language references that must never create a
// requirement, in every section including the requirements list (K3).
const incidental: Array<{ id: string; slots: (A: string, B: string, C: string) => DocumentSlots[]; named: boolean }> = [
  { id: "market", named: true, slots: (A) => [{ required: [`Experience selling into the ${A} market`] }, { preferred: [`Experience selling into the ${A} market`] }] },
  { id: "customers-nationality", named: true, slots: (A) => [{ required: [`Experience working with ${A} enterprise customers`] }] },
  { id: "team", named: true, slots: (A) => [{ duties: [`Collaborate closely with our ${A} sales team`] }] },
  { id: "product-languages", named: true, slots: (A, B, C) => [{ company: [`Our platform is available in ${A}, ${B} and ${C}.`] }, { duties: [`Coordinate localized releases of our ${A}, ${B} and ${C} product editions`] }] },
  { id: "benefits-classes", named: true, slots: (A, B) => [{ benefits: [`Free ${A} and ${B} language classes`] }] },
  { id: "working-language", named: true, slots: () => [{ company: ["Our working language is English."] }] },
  { id: "law-modifier", named: true, slots: (A) => [{ required: [`Familiarity with ${A} data-protection law`] }] },
  { id: "subsidiary", named: true, slots: (A) => [{ company: [`Our ${A} subsidiary handles invoicing for the region.`] }] },
  { id: "programming-languages", named: false, slots: () => [{ required: ["Experience with programming languages such as Python or JavaScript"] }] },
  { id: "eeo-native-language", named: false, slots: () => [{ company: ["We welcome applicants regardless of nationality, native language or background."] }] },
  { id: "headquarters", named: false, slots: () => [{ company: ["Our headquarters are in Berlin, and we have offices in Paris and Madrid."] }] },
];
for (const item of incidental) {
  const realisations: Realisation[] = [];
  for (const [a, b, c] of [["de", "fr", "es"], ["fr", "es", "it"], ["es", "pt", "nl"]] as const) {
    item.slots(names[a]!, names[b]!, names[c]!).forEach((slots, index) => realisations.push({ id: `INC.${item.id}.${a}${b}${c}#${index}`, text: document(slots) }));
    if (!item.named) break;
  }
  add({
    id: `INC.${item.id}`,
    family: "INC",
    construct: item.named ? "incidental-named" : "incidental-unnamed",
    requirements: ["REQ-INCIDENTAL"],
    spec: posting(),
    realisations,
    profiles: [profile("english-only", has("en")), profile("no-english", has("fr")), profile("no-languages-listed", has("ja"))],
    checkEquivalence: false,
  });
}

// UNR — requirements whose language the posting does not name (K3: must not
// disappear).
add({ id: "UNR.local-language", family: "UNR", construct: "unnamed-language", requirements: ["REQ-UNCERTAINTY", "REQ-FAIL-CLOSED"], spec: posting(unresolved("unnamed language")), realisations: sentencesIn("UNR.local", ["You must be able to work in the local language.", "Fluency in the local language is required.", "Proficiency in the language of your assigned market is essential."], ["prose", "bullet", "intro"]), profiles: [profile("english-only", has("en")), profile("polyglot", has("en"), has("de"), has("fr"), has("es"))] });

// AMB — genuinely ambiguous coordination (K3: keep every plausible reading).
add({ id: "AMB.and-or", family: "AMB", construct: "ambiguous-and-or", requirements: ["REQ-UNCERTAINTY", "REQ-NESTING"], spec: posting(unresolved("mixed and/or without grouping", [all(lang("de"), any(lang("fr"), lang("es"))), any(all(lang("de"), lang("fr")), lang("es"))])), realisations: sentencesIn("AMB.and-or", ["German and French or Spanish is required."], ["prose", "bullet"]) });
add({ id: "AMB.or-and", family: "AMB", construct: "ambiguous-or-and", requirements: ["REQ-UNCERTAINTY", "REQ-NESTING"], spec: posting(unresolved("mixed or/and without grouping", [any(lang("de"), all(lang("fr"), lang("es"))), all(any(lang("de"), lang("fr")), lang("es"))])), realisations: sentencesIn("AMB.or-and", ["German or French and Spanish are required."], ["prose", "bullet"]) });

// POL — the approved outcome table (rev 2.1 §6.4), English-language rows,
// with Alex's profile (English accepted, native English). Outcome only:
// the table states outcomes, not representations.
const alex = [profile("alex", has("en"))];
const policy: Array<[string, SpecNode | null, DocumentSlots]> = [
  ["company-germany", null, { company: ["We are a German software company headquartered in Berlin."] }],
  ["fluent-german-required", lang("de", "REQUIRED", { levels: [term("fluent")] }), { required: ["Fluent German is required."] }],
  ["french-b2-required", lang("fr", "REQUIRED", { levels: [cefr("B2")] }), { required: ["French at B2 level is required."] }],
  ["german-preferred", lang("de", "PREFERRED"), { required: ["German is preferred."] }],
  ["dutch-plus", lang("nl", "PREFERRED"), { required: ["Dutch is a plus."] }],
  ["english-req-polish-desirable", all(lang("en"), lang("pl", "PREFERRED")), { required: ["English is required and Polish is desirable."] }],
  ["english-or-german", any(lang("en"), lang("de")), { required: ["English or German is required."] }],
  ["english-and-german", all(lang("en"), lang("de")), { required: ["English and German are required."] }],
  ["no-requirements", null, {}],
  ["ambiguous-mandatory", unresolved("unnamed language"), { required: ["Excellent communication skills in the local language are required."] }],
  ["speak-german-dach", lang("de"), { intro: ["You must speak German to support assigned DACH customers."] }],
  ["german-one-of-markets", lang("de", "REQUIRED", { condition: condition("region:dach") }), { intro: ["You may be assigned to one of several markets; for the DACH market, German is required."] }],
  ["german-preferred-dach", lang("de", "PREFERRED"), { intro: ["German is preferred when supporting DACH customers."] }],
  ["german-customers-in-english", lang("en"), { intro: ["You will support German customers in English."] }],
  ["customers-throughout-germany", null, { intro: ["You will support customers throughout Germany."] }],
  ["work-conducted-in-german", lang("de"), { intro: ["All work in this position is conducted in German."] }],
  ["working-language-hq", null, { company: ["Our working language is English. Our headquarters are in Germany."] }],
  // Product owner, December 16, 2026 (supersedes R3): a language-speaking
  // population served never establishes a requirement.
  ["german-speaking-customers", null, { intro: ["You will support our German-speaking customers."] }],
  ["french-speaking-clients", null, { intro: ["You will manage relationships with French-speaking clients."] }],
  ["serves-german-speaking-markets", null, { company: ["Our company serves German-speaking markets."] }],
  ["german-speaking-in-english", lang("en"), { intro: ["You will support German-speaking customers in English."] }],
  ["occasionally-assigned", null, { intro: ["You may occasionally be assigned German-speaking customers."] }],
];
for (const [id, node, slots] of policy) {
  add({ id: `POL.${id}`, family: "POL", construct: "outcome-table-6.4", requirements: ["REQ-POLICY-6.4"], spec: node ? posting(node) : posting(), realisations: [{ id: `POL.${id}`, text: document(slots) }], profiles: alex, checkRepresentation: false, origin: "plan-6.4" });
}

export const englishCases: readonly Case[] = cases;

// Incidental additions for the invariance properties: text that names no
// language (fingerprint and outcome must not change) and text that names
// languages incidentally (outcome and requirement representation must not
// change; the approved LE-02 contract keeps notes and mentions as inputs).
export const unnamedIncidental: DocumentSlots = { company: ["We have offices in Berlin, Paris and Madrid, and our team works across six time zones."], benefits: ["Home-office allowance"] };
export const namedIncidental: DocumentSlots = { company: ["Our platform is available in Spanish, Italian and Portuguese."], benefits: ["Free Dutch language classes"] };
