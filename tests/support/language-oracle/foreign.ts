// Language requirement verification oracle (P1): complete parallel versions
// (LE-01 amendment, generalized; K3). Each case pairs an English
// requirement (interpreted) with a complete counterpart in a locale the
// approved bounded lexicons cover (fr, de, es, pt, pl). The counterpart's
// semantic specification marks with `unresolved` exactly what bounded cues
// cannot establish (a requirement naming no language, vague level wording,
// a condition whose scope is not stated); everything else is wording the
// approved lexicon classes cover (strength, negation, and/or, CEFR, native,
// fluent, written/spoken, condition).
//
// Evidence class: independently constructed synthetic cases. No complete
// real bilingual posting is retained (approved rev 2.1 §8.4 deferral).
import { bilingual as compose, counterparts as bodies, type Counterpart } from "../bilingual-postings";
import { all, any, cefr, condition, lang, NATIVE, NONE, posting, unestablishedCondition, profileMatrix, term, unresolved, languagesOf, type Level, type OracleProfile, type PostingSpec, type SpecNode, type Strength } from "./spec";

interface Locale {
  code: string;
  name: Record<string, string>;
  // One requirement for one language.
  single: (code: string, strength: Strength, level: Level, modality: "ANY" | "WRITTEN" | "SPOKEN" | "BOTH", condition: string | null) => string;
  allOf: (a: string, b: string) => string;
  anyOf: (a: string, b: string) => string;
  orBetweenClauses: (a: string, b: string) => string;
  pair: (a: string, aStrength: Strength, b: string, bStrength: Strength) => string;
  unnamed: string;
  // "<language> or the local language is required" (an unresolved
  // alternative inside a one-of group).
  orLocalLanguage: (code: string) => string;
  vagueLevel: (code: string) => string;
  conditionUnstated: (code: string) => string;
  conditions: Record<string, string>;
}
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const french: Locale = {
  code: "fr",
  name: { en: "anglais", de: "allemand", fr: "français", es: "espagnol" },
  single(code, strength, level, modality, condition) {
    const levelWord = level.kind === "TERM" && level.term === "fluent" ? " courant" : level.kind === "NATIVE" ? " langue maternelle" : level.kind === "CEFR" ? ` niveau ${level.level}` : "";
    const modalityWord = modality === "BOTH" ? " écrit et oral" : modality === "WRITTEN" ? " écrit" : modality === "SPOKEN" ? " oral" : "";
    const strengthWord = { REQUIRED: "obligatoire", PREFERRED: "souhaité", OPTIONAL: "optionnel", NOT_REQUIRED: "non requis" }[strength];
    return `${cap(this.name[code]!)}${modalityWord}${levelWord} ${strengthWord}${condition ? ` ${this.conditions[condition]}` : ""}.`;
  },
  allOf(a, b) {
    return `${cap(this.name[a]!)} et ${this.name[b]} obligatoires.`;
  },
  anyOf(a, b) {
    return `${cap(this.name[a]!)} ou ${this.name[b]} obligatoire.`;
  },
  orBetweenClauses(a, b) {
    const article = (code: string) => (/^[aeiou]/.test(this.name[code]!) ? `l'${this.name[code]}` : `le ${this.name[code]}`);
    return `${cap(article(a))} est obligatoire ou ${article(b)} est obligatoire.`;
  },
  pair(a, aStrength, b, bStrength) {
    const word = { REQUIRED: "obligatoire", PREFERRED: "souhaité", OPTIONAL: "optionnel", NOT_REQUIRED: "non requis" };
    return `${cap(this.name[a]!)} ${word[aStrength]}, ${this.name[b]} ${word[bStrength]}.`;
  },
  unnamed: "Maîtrise de la langue locale obligatoire.",
  orLocalLanguage(code) {
    return `${cap(this.name[code]!)} ou maîtrise de la langue locale obligatoire.`;
  },
  vagueLevel(code) {
    return `${cap(this.name[code]!)} correct obligatoire.`;
  },
  conditionUnstated(code) {
    return `${cap(this.name[code]!)} obligatoire selon le portefeuille qui vous sera confié.`;
  },
  conditions: { "assignment:region:dach": "si vous êtes affecté(e) aux comptes DACH", "assignment:country:fr": "si vous êtes affecté(e) aux comptes en France" },
};

const german: Locale = {
  code: "de",
  name: { en: "Englisch", de: "Deutsch", fr: "Französisch", es: "Spanisch" },
  single(code, strength, level, modality, condition) {
    const name = modality === "WRITTEN" ? `Schriftliches ${this.name[code]}` : modality === "SPOKEN" ? `Mündliches ${this.name[code]}` : this.name[code]!;
    const base = level.kind === "TERM" && level.term === "fluent" ? `Fließendes ${name}` : level.kind === "NATIVE" ? `${name} als Muttersprache` : level.kind === "CEFR" ? `${name} auf Niveau ${level.level}` : name;
    const modalityWord = modality === "BOTH" ? " in Wort und Schrift" : "";
    const strengthWord = { REQUIRED: "ist erforderlich", PREFERRED: "ist wünschenswert", OPTIONAL: "ist optional", NOT_REQUIRED: "ist nicht erforderlich" }[strength];
    return `${base}${modalityWord} ${strengthWord}${condition ? `, ${this.conditions[condition]}` : ""}.`;
  },
  allOf(a, b) {
    return `${this.name[a]} und ${this.name[b]} sind erforderlich.`;
  },
  anyOf(a, b) {
    return `${this.name[a]} oder ${this.name[b]} ist erforderlich.`;
  },
  orBetweenClauses(a, b) {
    return `${this.name[a]} ist erforderlich oder ${this.name[b]} ist erforderlich.`;
  },
  pair(a, aStrength, b, bStrength) {
    const word = { REQUIRED: "ist erforderlich", PREFERRED: "ist wünschenswert", OPTIONAL: "ist optional", NOT_REQUIRED: "ist nicht erforderlich" };
    return `${this.name[a]} ${word[aStrength]}, ${this.name[b]} ${word[bStrength]}.`;
  },
  unnamed: "Kenntnisse der Landessprache sind erforderlich.",
  orLocalLanguage(code) {
    return `${this.name[code]} oder Kenntnisse der Landessprache sind erforderlich.`;
  },
  vagueLevel(code) {
    return `Ordentliches ${this.name[code]} ist erforderlich.`;
  },
  conditionUnstated(code) {
    return `${this.name[code]} ist je nach zugewiesenem Kundenportfolio erforderlich.`;
  },
  conditions: { "assignment:region:dach": "wenn Sie DACH-Kunden betreuen", "assignment:country:fr": "wenn Sie Kunden in Frankreich betreuen" },
};

const spanish: Locale = {
  code: "es",
  name: { en: "inglés", de: "alemán", fr: "francés", es: "español" },
  single(code, strength, level, modality, condition) {
    const levelWord = level.kind === "TERM" && level.term === "fluent" ? " fluido" : level.kind === "NATIVE" ? " nativo" : level.kind === "CEFR" ? ` nivel ${level.level}` : "";
    const modalityWord = modality === "BOTH" ? " escrito y hablado" : modality === "WRITTEN" ? " escrito" : modality === "SPOKEN" ? " hablado" : "";
    const strengthWord = { REQUIRED: "obligatorio", PREFERRED: "deseable", OPTIONAL: "opcional", NOT_REQUIRED: "no requerido" }[strength];
    return `${cap(this.name[code]!)}${modalityWord}${levelWord} ${strengthWord}${condition ? ` ${this.conditions[condition]}` : ""}.`;
  },
  allOf(a, b) {
    return `${cap(this.name[a]!)} y ${this.name[b]} obligatorios.`;
  },
  anyOf(a, b) {
    return `${cap(this.name[a]!)} o ${this.name[b]} obligatorio.`;
  },
  orBetweenClauses(a, b) {
    return `El ${this.name[a]} es obligatorio o el ${this.name[b]} es obligatorio.`;
  },
  pair(a, aStrength, b, bStrength) {
    const word = { REQUIRED: "obligatorio", PREFERRED: "deseable", OPTIONAL: "opcional", NOT_REQUIRED: "no requerido" };
    return `${cap(this.name[a]!)} ${word[aStrength]}, ${this.name[b]} ${word[bStrength]}.`;
  },
  unnamed: "Dominio del idioma local obligatorio.",
  orLocalLanguage(code) {
    return `${cap(this.name[code]!)} o dominio del idioma local obligatorio.`;
  },
  vagueLevel(code) {
    return `${cap(this.name[code]!)} aceptable obligatorio.`;
  },
  conditionUnstated(code) {
    return `${cap(this.name[code]!)} obligatorio según la cartera de clientes asignada.`;
  },
  conditions: { "assignment:region:dach": "si se le asignan cuentas de DACH", "assignment:country:fr": "si se le asignan cuentas de Francia" },
};

const portuguese: Locale = {
  code: "pt",
  name: { en: "inglês", de: "alemão", fr: "francês", es: "espanhol" },
  single(code, strength, level, modality, condition) {
    const levelWord = level.kind === "TERM" && level.term === "fluent" ? " fluente" : level.kind === "NATIVE" ? " nativo" : level.kind === "CEFR" ? ` nível ${level.level}` : "";
    const modalityWord = modality === "BOTH" ? " escrito e falado" : modality === "WRITTEN" ? " escrito" : modality === "SPOKEN" ? " falado" : "";
    const strengthWord = { REQUIRED: "obrigatório", PREFERRED: "desejável", OPTIONAL: "opcional", NOT_REQUIRED: "não obrigatório" }[strength];
    return `${cap(this.name[code]!)}${modalityWord}${levelWord} ${strengthWord}${condition ? ` ${this.conditions[condition]}` : ""}.`;
  },
  allOf(a, b) {
    return `${cap(this.name[a]!)} e ${this.name[b]} obrigatórios.`;
  },
  anyOf(a, b) {
    return `${cap(this.name[a]!)} ou ${this.name[b]} obrigatório.`;
  },
  orBetweenClauses(a, b) {
    return `O ${this.name[a]} é obrigatório ou o ${this.name[b]} é obrigatório.`;
  },
  pair(a, aStrength, b, bStrength) {
    const word = { REQUIRED: "obrigatório", PREFERRED: "desejável", OPTIONAL: "opcional", NOT_REQUIRED: "não obrigatório" };
    return `${cap(this.name[a]!)} ${word[aStrength]}, ${this.name[b]} ${word[bStrength]}.`;
  },
  unnamed: "Domínio do idioma local obrigatório.",
  orLocalLanguage(code) {
    return `${cap(this.name[code]!)} ou domínio do idioma local obrigatório.`;
  },
  vagueLevel(code) {
    return `${cap(this.name[code]!)} razoável obrigatório.`;
  },
  conditionUnstated(code) {
    return `${cap(this.name[code]!)} obrigatório conforme a carteira de clientes atribuída.`;
  },
  conditions: { "assignment:region:dach": "se for designado para contas DACH", "assignment:country:fr": "se for designado para contas na França" },
};

const locales: Record<string, Locale> = { fr: french, de: german, es: spanish, pt: portuguese };
const bodyFor = (code: string): Counterpart => bodies.find((item) => item.code === code)!;

export interface BilingualRealisation {
  id: string;
  locale: string;
  text: string;
  counterpart: PostingSpec;
}
export interface BilingualCase {
  id: string;
  construct: string;
  requirements: string[];
  english: PostingSpec;
  realisations: BilingualRealisation[];
  profiles: OracleProfile[];
  origin: "generated" | "codex-dec14" | "investigation-dec14";
  // Realisation ids whose counterparts must hash identically (meaning-
  // preserving reorderings of the counterpart).
  sameFingerprint?: string[][];
  // Realisation id pairs that must hash differently: a material change of
  // the comparison that leaves the outcome unchanged (C4).
  differentFingerprint?: string[][];
}

const cases: BilingualCase[] = [];
interface Variant {
  locale: string;
  sentence: string;
  counterpart: SpecNode | null;
  suffix?: string;
}
function add(id: string, construct: string, englishSentence: string, english: SpecNode | null, variants: Variant[], origin: BilingualCase["origin"] = "generated", sameFingerprint?: string[][], differentFingerprint?: string[][]) {
  const realisations = variants.map((variant) => ({
    id: `${id}.${variant.locale}${variant.suffix ?? ""}`,
    locale: variant.locale,
    text: compose(englishSentence, bodyFor(variant.locale), variant.sentence),
    counterpart: posting(...(variant.counterpart ? [variant.counterpart] : [])),
  }));
  const codes = [...new Set([...languagesOf(english), ...variants.flatMap((variant) => languagesOf(variant.counterpart))])];
  cases.push({ id, construct, requirements: ["REQ-BILINGUAL"], english: posting(...(english ? [english] : [])), realisations, profiles: profileMatrix(codes.length ? codes : ["en"]), origin, sameFingerprint, differentFingerprint });
}
const each = (codes: string[], build: (locale: Locale) => Omit<Variant, "locale">): Variant[] => codes.map((code) => ({ locale: code, ...build(locales[code]!) }));
const main = ["fr", "de", "es", "pt"];
const core = ["fr", "de", "es"];

// Equivalent versions.
add("BIL.equivalent.required", "equivalent", "German is required.", lang("de"), each(main, (l) => ({ sentence: l.single("de", "REQUIRED", NONE, "ANY", null), counterpart: lang("de") })));
add("BIL.equivalent.fluent", "equivalent-level", "Fluent German is required.", lang("de", "REQUIRED", { levels: [term("fluent")] }), each(main, (l) => ({ sentence: l.single("de", "REQUIRED", term("fluent"), "ANY", null), counterpart: lang("de", "REQUIRED", { levels: [term("fluent")] }) })));
add("BIL.equivalent.levels", "equivalent-level", "English at B2 level and German at C1 level are required.", all(lang("en", "REQUIRED", { levels: [cefr("B2")] }), lang("de", "REQUIRED", { levels: [cefr("C1")] })), each(core, (l) => ({ sentence: `${l.single("en", "REQUIRED", cefr("B2"), "ANY", null)} ${l.single("de", "REQUIRED", cefr("C1"), "ANY", null)}`, counterpart: all(lang("en", "REQUIRED", { levels: [cefr("B2")] }), lang("de", "REQUIRED", { levels: [cefr("C1")] })) })));
add("BIL.equivalent.modality", "equivalent-modality", "Written and spoken German is required.", lang("de", "REQUIRED", { modality: "BOTH" }), each(core, (l) => ({ sentence: l.single("de", "REQUIRED", NONE, "BOTH", null), counterpart: lang("de", "REQUIRED", { modality: "BOTH" }) })));
add("BIL.equivalent.any", "equivalent-operator", "English or German is required.", any(lang("en"), lang("de")), each(main, (l) => ({ sentence: l.anyOf("en", "de"), counterpart: any(lang("en"), lang("de")) })));
add("BIL.equivalent.condition", "equivalent-condition", "If you are assigned to DACH accounts, German is required.", lang("de", "REQUIRED", { condition: condition("region:dach") }), each(core, (l) => ({ sentence: l.single("de", "REQUIRED", NONE, "ANY", "assignment:region:dach"), counterpart: lang("de", "REQUIRED", { condition: condition("region:dach") }) })));
add("BIL.equivalent.negation", "equivalent-negation", "English is required; German is not required.", all(lang("en"), lang("de", "NOT_REQUIRED")), each(main, (l) => ({ sentence: l.pair("en", "REQUIRED", "de", "NOT_REQUIRED"), counterpart: all(lang("en"), lang("de", "NOT_REQUIRED")) })), "codex-dec14");
// Reordered counterpart clauses: equivalent, and the same fingerprint (K6).
add(
  "BIL.equivalent.reordered",
  "equivalent-reordered",
  "English is required, and German is preferred.",
  all(lang("en"), lang("de", "PREFERRED")),
  core.flatMap((code) => [
    { locale: code, sentence: locales[code]!.pair("en", "REQUIRED", "de", "PREFERRED"), counterpart: all(lang("en"), lang("de", "PREFERRED")) },
    { locale: code, suffix: "-reordered", sentence: locales[code]!.pair("de", "PREFERRED", "en", "REQUIRED"), counterpart: all(lang("en"), lang("de", "PREFERRED")) },
  ]),
  "codex-dec14",
  core.map((code) => [`BIL.equivalent.reordered.${code}`, `BIL.equivalent.reordered.${code}-reordered`]),
);

// Material differences (DIFFERS → Needs Review; never Reject on the disputed
// requirement alone).
add("BIL.differs.preferred-vs-mandatory", "differs-strength", "German is preferred.", lang("de", "PREFERRED"), each(main, (l) => ({ sentence: l.single("de", "REQUIRED", NONE, "ANY", null), counterpart: lang("de") })), "codex-dec14");
add("BIL.differs.mandatory-vs-preferred", "differs-strength", "German is required.", lang("de"), each(main, (l) => ({ sentence: l.single("de", "PREFERRED", NONE, "ANY", null), counterpart: lang("de", "PREFERRED") })));
add("BIL.differs.mandatory-vs-not-required", "differs-strength", "German is required.", lang("de"), each(core, (l) => ({ sentence: l.single("de", "NOT_REQUIRED", NONE, "ANY", null), counterpart: lang("de", "NOT_REQUIRED") })));
add("BIL.differs.level-swap", "differs-level", "English at B2 level and German at C1 level are required.", all(lang("en", "REQUIRED", { levels: [cefr("B2")] }), lang("de", "REQUIRED", { levels: [cefr("C1")] })), each(core, (l) => ({ sentence: `${l.single("en", "REQUIRED", cefr("C1"), "ANY", null)} ${l.single("de", "REQUIRED", cefr("B2"), "ANY", null)}`, counterpart: all(lang("en", "REQUIRED", { levels: [cefr("C1")] }), lang("de", "REQUIRED", { levels: [cefr("B2")] })) })), "codex-dec14");
add("BIL.differs.native-vs-b2", "differs-level", "German at B2 level is required.", lang("de", "REQUIRED", { levels: [cefr("B2")] }), each(main, (l) => ({ sentence: l.single("de", "REQUIRED", NATIVE, "ANY", null), counterpart: lang("de", "REQUIRED", { levels: [NATIVE] }) })), "codex-dec14");
add("BIL.differs.modality", "differs-modality", "Written and spoken German is required.", lang("de", "REQUIRED", { modality: "BOTH" }), each(core, (l) => ({ sentence: l.single("de", "REQUIRED", NONE, "WRITTEN", null), counterpart: lang("de", "REQUIRED", { modality: "WRITTEN" }) })));
add("BIL.differs.all-vs-any-list", "differs-operator", "English and German are required.", all(lang("en"), lang("de")), each(main, (l) => ({ sentence: l.anyOf("en", "de"), counterpart: any(lang("en"), lang("de")) })), "codex-dec14");
add("BIL.differs.all-vs-any-between-clauses", "differs-operator-between-clauses", "French and German are required.", all(lang("fr"), lang("de")), each(core, (l) => ({ sentence: l.orBetweenClauses("fr", "de"), counterpart: any(lang("fr"), lang("de")) })), "codex-dec14");
add("BIL.differs.extra-required-language", "differs-missing-language", "English is required.", lang("en"), each(main, (l) => ({ sentence: l.allOf("en", "de"), counterpart: all(lang("en"), lang("de")) })));
add("BIL.differs.missing-required-language", "differs-missing-language", "English and German are required.", all(lang("en"), lang("de")), each(main, (l) => ({ sentence: l.single("en", "REQUIRED", NONE, "ANY", null), counterpart: lang("en") })));
add("BIL.differs.condition-scope", "differs-condition", "If you are assigned to DACH accounts, German is required.", lang("de", "REQUIRED", { condition: condition("region:dach") }), each(core, (l) => ({ sentence: l.single("de", "REQUIRED", NONE, "ANY", "assignment:country:fr"), counterpart: lang("de", "REQUIRED", { condition: condition("country:fr") }) })), "codex-dec14");
add("BIL.differs.condition-presence", "differs-condition", "German is required.", lang("de"), each(core, (l) => ({ sentence: l.conditionUnstated("de"), counterpart: lang("de", "REQUIRED", { condition: unestablishedCondition("assigned customer portfolio") }) })));
add("BIL.differs.swapped-strengths", "differs-strength", "English is required, and German is preferred.", all(lang("en"), lang("de", "PREFERRED")), each(core, (l) => ({ sentence: l.pair("en", "PREFERRED", "de", "REQUIRED"), counterpart: all(lang("en", "PREFERRED"), lang("de")) })));

// Immaterial differences.
add("BIL.immaterial.preferred-vs-optional", "immaterial", "German is preferred.", lang("de", "PREFERRED"), each(core, (l) => ({ sentence: l.single("de", "OPTIONAL", NONE, "ANY", null), counterpart: lang("de", "OPTIONAL") })));
add("BIL.immaterial.preferred-vs-not-required", "immaterial", "German is preferred.", lang("de", "PREFERRED"), each(core, (l) => ({ sentence: l.single("de", "NOT_REQUIRED", NONE, "ANY", null), counterpart: lang("de", "NOT_REQUIRED") })));

// Unresolved: what the bounded cues cannot establish never disappears.
add("BIL.unresolved.unnamed-language", "unresolved-unnamed-language", "English is required.", lang("en"), each(main, (l) => ({ sentence: `${l.single("en", "REQUIRED", NONE, "ANY", null)} ${l.unnamed}`, counterpart: all(lang("en"), unresolved("unnamed language")) })), "codex-dec14");
add("BIL.unresolved.vague-level", "unresolved-level", "German at C1 level is required.", lang("de", "REQUIRED", { levels: [cefr("C1")] }), each(main, (l) => ({ sentence: l.vagueLevel("de"), counterpart: unresolved("level wording outside the bounded lexicon", [lang("de")]) })));

// Clause identity and grouped uncertainty (C1, December 15): several
// clauses for one language, reordering, a level stated in one version only,
// and an unresolved alternative inside its own one-of group.
const writtenSpoken = (written: Level, spoken: Level) => all(lang("de", "REQUIRED", { levels: [written], modality: "WRITTEN" }), lang("de", "REQUIRED", { levels: [spoken], modality: "SPOKEN" }));
add("BIL.clauses.written-spoken-differ", "differs-clause-level", "Written German at C1 level and spoken German at B2 level are required.", writtenSpoken(cefr("C1"), cefr("B2")), each(core, (l) => ({ sentence: `${l.single("de", "REQUIRED", cefr("C1"), "WRITTEN", null)} ${l.single("de", "REQUIRED", cefr("C1"), "SPOKEN", null)}`, counterpart: writtenSpoken(cefr("C1"), cefr("C1")) })), "codex-dec14");
add(
  "BIL.clauses.written-spoken-reordered",
  "equivalent-clauses-reordered",
  "Written German at C1 level and spoken German at B2 level are required.",
  writtenSpoken(cefr("C1"), cefr("B2")),
  core.flatMap((code) => [
    { locale: code, sentence: `${locales[code]!.single("de", "REQUIRED", cefr("C1"), "WRITTEN", null)} ${locales[code]!.single("de", "REQUIRED", cefr("B2"), "SPOKEN", null)}`, counterpart: writtenSpoken(cefr("C1"), cefr("B2")) },
    { locale: code, suffix: "-reordered", sentence: `${locales[code]!.single("de", "REQUIRED", cefr("B2"), "SPOKEN", null)} ${locales[code]!.single("de", "REQUIRED", cefr("C1"), "WRITTEN", null)}`, counterpart: writtenSpoken(cefr("C1"), cefr("B2")) },
  ]),
  "codex-dec14",
  core.map((code) => [`BIL.clauses.written-spoken-reordered.${code}`, `BIL.clauses.written-spoken-reordered.${code}-reordered`]),
);
add("BIL.unresolved.level-one-version-only", "unresolved-level-one-version", "German at C1 level is required.", lang("de", "REQUIRED", { levels: [cefr("C1")] }), each(main, (l) => ({ sentence: l.single("de", "REQUIRED", NONE, "ANY", null), counterpart: lang("de") })), "codex-dec14");
add("BIL.unresolved.level-one-version-only.reverse", "unresolved-level-one-version", "German is required.", lang("de"), each(core, (l) => ({ sentence: l.single("de", "REQUIRED", cefr("C1"), "ANY", null), counterpart: lang("de", "REQUIRED", { levels: [cefr("C1")] }) })));
add("BIL.unresolved.alternative-in-group", "unresolved-in-any-of", "English is required.", lang("en"), each(main, (l) => ({ sentence: l.orLocalLanguage("en"), counterpart: any(lang("en"), unresolved("unnamed language")) })), "codex-dec14");
add("BIL.unresolved.simultaneous-in-group", "unresolved-in-all-of", "German is required.", lang("de"), each(core, (l) => ({ sentence: `${l.single("de", "REQUIRED", NONE, "ANY", null)} ${l.unnamed}`, counterpart: all(lang("de"), unresolved("unnamed language")) })));
// Nested logic across versions.
add("BIL.equivalent.nested", "equivalent-nested", "English and either German or French are required.", all(lang("en"), any(lang("de"), lang("fr"))), each(core, (l) => ({ sentence: `${l.single("en", "REQUIRED", NONE, "ANY", null)} ${l.anyOf("de", "fr")}`, counterpart: all(lang("en"), any(lang("de"), lang("fr"))) })));
add("BIL.differs.nested-vs-flat", "differs-nested", "English and either German or French are required.", all(lang("en"), any(lang("de"), lang("fr"))), each(core, (l) => ({ sentence: `${l.single("en", "REQUIRED", NONE, "ANY", null)} ${l.allOf("de", "fr")}`, counterpart: all(lang("en"), lang("de"), lang("fr")) })));
// The same requirement change classes with an unchanged outcome: a material
// difference (DIFFERS) and an unresolved level, both Needs Review for a user
// at C1, must remain distinguishable (C4, legacy pin and P8 fingerprint).
add("BIL.same-outcome.differs-vs-unresolved", "same-outcome-different-comparison", "German at C1 level is required.", lang("de", "REQUIRED", { levels: [cefr("C1")] }), [
  ...each(core, (l) => ({ sentence: l.single("de", "REQUIRED", cefr("B2"), "ANY", null), counterpart: lang("de", "REQUIRED", { levels: [cefr("B2")] }), suffix: "-differs" })),
  ...each(core, (l) => ({ sentence: l.vagueLevel("de"), counterpart: unresolved("level wording outside the bounded lexicon", [lang("de")]), suffix: "-unresolved" })),
], "generated", undefined, core.map((code) => [`BIL.same-outcome.differs-vs-unresolved.${code}-differs`, `BIL.same-outcome.differs-vs-unresolved.${code}-unresolved`]));

// Undisputed requirements keep their effect beside a dispute (revision 3):
// a disputed condition next to an agreed French requirement, and a disputed
// level inside a one-of group next to an agreed English requirement.
add("BIL.clauses.undisputed-beside-disputed-condition", "differs-clause-masking", "French is required. If you are assigned to DACH accounts, German is required.", all(lang("fr"), lang("de", "REQUIRED", { condition: condition("region:dach") })), each(core, (l) => ({ sentence: `${l.single("fr", "REQUIRED", NONE, "ANY", null)} ${l.single("de", "REQUIRED", NONE, "ANY", "assignment:country:fr")}`, counterpart: all(lang("fr"), lang("de", "REQUIRED", { condition: condition("country:fr") })) })));
const germanLevelOrFrench: Record<string, (level: string) => string> = {
  fr: (level) => `Allemand niveau ${level} ou français obligatoire.`,
  de: (level) => `Deutsch auf Niveau ${level} oder Französisch ist erforderlich.`,
  es: (level) => `Alemán nivel ${level} o francés obligatorio.`,
};
add("BIL.clauses.undisputed-beside-disputed-in-group", "differs-clause-masking", "English is required. German at B2 level or French is required.", all(lang("en"), any(lang("de", "REQUIRED", { levels: [cefr("B2")] }), lang("fr"))), each(core, (l) => ({ sentence: `${l.single("en", "REQUIRED", NONE, "ANY", null)} ${germanLevelOrFrench[l.code]!("C1")}`, counterpart: all(lang("en"), any(lang("de", "REQUIRED", { levels: [cefr("C1")] }), lang("fr"))) })));

export const bilingualCases: readonly BilingualCase[] = cases;
