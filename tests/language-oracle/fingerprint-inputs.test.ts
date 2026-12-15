// Fingerprint completeness (C4, December 15, 2026; rev 2.1 §3.6, LE-02,
// K2). The fingerprint must contain every input the language decision reads,
// or its semantic replacement, and nothing that is display-only:
//   - non-English content that is not a complete counterpart is never
//     interpreted, and its language mentions decide §6.2(a) Review: adding a
//     mention must change the fingerprint (the outcome changes);
//   - mentioning another language changes the input but not the outcome
//     (Review either way): the fingerprint must still change;
//   - rewording the same portion with the same mentions must not change the
//     requirement facts' part of it (the detector's own state is a separate,
//     legitimate input);
//   - the base posting's own requirements are unaffected.
// Evidence class: independently constructed synthetic cases (fr, de, es).
import { describe, expect, it, vi } from "vitest";
import { bilingual, counterparts } from "../support/bilingual-postings";
import { expectedAcceptedNonEnglishOnly, expectedWithUninterpretedMention } from "../support/language-oracle/evaluate";
import { document } from "../support/language-oracle/documents";
import { log } from "../support/language-oracle/harness";
import { accepting, has, lang, posting, profile, type PostingSpec } from "../support/language-oracle/spec";
import { fingerprint, observe, read, requirementFingerprint } from "../support/language-oracle/sut";

// The oracle suites run in the default unit suite (design §I.1); their
// generated checks take longer than the default per-test timeout.
vi.setConfig({ testTimeout: 120_000 });

interface Portion {
  locale: string;
  frame: (sentence: string) => string;
  none: string;
  mentionA: string;
  mentionAReworded: string;
  mentionB: string;
}
const portions: Portion[] = [
  {
    locale: "fr",
    frame: (x) => `À propos de l'équipe\nNotre équipe de succès client accompagne les entreprises de taille intermédiaire dans toute l'Europe. Vous travaillerez avec les équipes commerciales et produit sur les plans de compte. ${x}`,
    none: "Les réunions hebdomadaires ont lieu le lundi.",
    mentionA: "La maîtrise de l'allemand est un atout.",
    mentionAReworded: "Une bonne connaissance de l'allemand est un atout apprécié.",
    mentionB: "La maîtrise de l'espagnol est un atout.",
  },
  {
    locale: "de",
    frame: (x) => `Über das Team\nUnser Customer-Success-Team begleitet mittelständische Unternehmen in ganz Europa. Sie arbeiten mit Vertrieb und Produktmanagement an den Kundenplänen. ${x}`,
    none: "Die wöchentlichen Besprechungen finden montags statt.",
    mentionA: "Französischkenntnisse sind von Vorteil.",
    mentionAReworded: "Gute Französischkenntnisse sind ein Plus.",
    mentionB: "Spanischkenntnisse sind von Vorteil.",
  },
  {
    locale: "es",
    frame: (x) => `Sobre el equipo\nNuestro equipo de éxito del cliente acompaña a empresas medianas en toda Europa. Trabajarás con los equipos de ventas y producto en los planes de cuenta. ${x}`,
    none: "Las reuniones semanales son los lunes.",
    mentionA: "El dominio del francés es una ventaja.",
    mentionAReworded: "Un buen nivel de francés es muy valorado.",
    mentionB: "El dominio del alemán es una ventaja.",
  },
];
const bases: Array<{ id: string; spec: PostingSpec; text: string }> = [
  { id: "no-requirement", spec: posting(), text: document({}) },
  { id: "english-required", spec: posting(lang("en")), text: document({ required: ["English is required."] }) },
  { id: "german-preferred", spec: posting(lang("de", "PREFERRED")), text: document({ required: ["German is preferred."] }) },
];
const profiles = [profile("english-only", has("en")), profile("no-english", has("fr")), profile("polyglot", has("en"), has("de"), has("fr"), has("es"))];

describe("[FPI/uninterpreted-mentions] decision inputs from non-English content are in the fingerprint", () => {
  for (const base of bases) {
    for (const portion of portions) {
      it(`${base.id} + ${portion.locale} portion`, () => {
        const mismatches: string[] = [];
        const text = (sentence: string) => `${base.text}\n\n${portion.frame(sentence)}`;
        const none = read(text(portion.none));
        const a = read(text(portion.mentionA));
        const reworded = read(text(portion.mentionAReworded));
        const b = read(text(portion.mentionB));
        for (const item of profiles) {
          for (const [label, facts, mentions] of [["none", none, false], ["mention", a, true], ["reworded", reworded, true], ["other mention", b, true]] as const) {
            const expected = expectedWithUninterpretedMention(base.spec, item, mentions).status;
            const observed = observe(facts, item).status;
            if (observed !== expected) mismatches.push(`${label} [${item.name}]: expected ${expected}, got ${observed}`);
          }
        }
        if (fingerprint(none) === fingerprint(a)) mismatches.push("adding a mention (outcome changes) kept the fingerprint");
        if (fingerprint(a) === fingerprint(b)) mismatches.push("mentioning another language (same outcome) kept the fingerprint");
        // Rewording may legitimately move the posting-language detector's own
        // state (a separate input); the requirement facts must not change.
        if (requirementFingerprint(a) !== requirementFingerprint(reworded)) mismatches.push("rewording with the same mentions changed the requirement fingerprint");
        log({ suite: "fingerprint-inputs", family: "FPI", construct: "uninterpreted-mentions", id: `${base.id}.${portion.locale}`, property: "fingerprint-inputs", mismatches });
        expect(mismatches).toEqual([]);
      });
    }
  }
});

// The accepted-non-English pathway (revision 3; rev 2.1 §6.2 "Accepted
// non-English versions"): when the only accepted complete version is
// non-English, its requirements are never interpreted and any language or
// level mentioned gives Needs Review. The mentions are decision inputs on
// this pathway too, for a single-language posting and for a bilingual one
// whose English version is not accepted. Any locale, not one language.
interface AcceptedPortion {
  locale: string;
  none: string;
  mentionA: string;
  mentionAReworded: string;
  mentionB: string;
}
const acceptedPortions: AcceptedPortion[] = [
  { locale: "fr", none: "Une expérience SaaS est un atout.", mentionA: "Allemand souhaité.", mentionAReworded: "Une connaissance de l'allemand est un atout.", mentionB: "Espagnol souhaité." },
  { locale: "de", none: "Erfahrung mit SaaS-Lösungen ist von Vorteil.", mentionA: "Französischkenntnisse sind von Vorteil.", mentionAReworded: "Gute Französischkenntnisse sind ein Plus.", mentionB: "Spanischkenntnisse sind von Vorteil." },
  { locale: "es", none: "Se valorará experiencia en SaaS.", mentionA: "Se valorará el francés.", mentionAReworded: "Un buen nivel de francés es muy valorado.", mentionB: "Se valorará el alemán." },
];

describe("[FPI/accepted-non-english-only] decision inputs when only the non-English version is accepted", () => {
  for (const portion of acceptedPortions) {
    const body = counterparts.find((item) => item.code === portion.locale)!;
    const user = accepting([portion.locale], profile(`${portion.locale}-native`, has(portion.locale)));
    for (const shape of ["single-language", "bilingual-english-not-accepted"] as const) {
      it(`${portion.locale} ${shape}`, () => {
        const text = (sentence: string) => (shape === "single-language" ? body.text(sentence) : bilingual("Experience with SaaS platforms is a plus.", body, sentence));
        const none = read(text(portion.none));
        const a = read(text(portion.mentionA));
        const reworded = read(text(portion.mentionAReworded));
        const b = read(text(portion.mentionB));
        const mismatches: string[] = [];
        for (const [label, facts, mentions] of [["none", none, false], ["mention", a, true], ["reworded", reworded, true], ["other mention", b, true]] as const) {
          const expected = expectedAcceptedNonEnglishOnly(mentions).status;
          const observed = observe(facts, user).status;
          if (observed !== expected) mismatches.push(`${label}: expected ${expected}, got ${observed}`);
        }
        if (fingerprint(none, { profile: user }) === fingerprint(a, { profile: user })) mismatches.push("adding a mention (outcome changes) kept the fingerprint");
        if (fingerprint(a, { profile: user }) === fingerprint(b, { profile: user })) mismatches.push("mentioning another language (same outcome) kept the fingerprint");
        if (requirementFingerprint(a, user) !== requirementFingerprint(reworded, user)) mismatches.push("rewording with the same mentions changed the requirement fingerprint");
        log({ suite: "fingerprint-inputs", family: "FPI", construct: "accepted-non-english-only", id: `${portion.locale}.${shape}`, property: "fingerprint-inputs", mismatches });
        expect(mismatches).toEqual([]);
      });
    }
  }
});
