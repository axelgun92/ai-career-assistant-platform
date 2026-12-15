// P8 corrections (December 2026, after Codex's focused independent P8
// verification): the six reproduced findings and their mechanism classes, as
// permanent gate cases. Expected results are derived from the approved
// specification (rev 2.1 §§3.3, 5.4, 6.2; the LE-01 amendment and
// revision 3 masking; K3, L1) — through the independent oracle where it
// models the case (its P8 extension for repeated clauses and identical
// unestablished conditions is identified for Codex's review), and stated
// directly otherwise. Never from the production reader's output.
// Evidence class: independently constructed synthetic cases (the six
// reproductions are synthetic in Codex's report too).
import { describe, expect, it, vi } from "vitest";
import { compareVersions, languageEligibility, languageFingerprintComponent, type LanguageRequirementNode } from "@ai-career/core";
import { bilingual, counterparts, english as englishPosting } from "../support/bilingual-postings";
import { log } from "../support/language-oracle/harness";
import { compareVersions as oracleCompare, expectedBilingual, expectedOutcome } from "../support/language-oracle/evaluate";
import { accepting, all, any, cefr, condition, has, lang, NATIVE, posting, profile, unestablishedCondition, type Condition, type Level, type OracleProfile, type SpecNode } from "../support/language-oracle/spec";
import { read, toProductionProfile, type Facts } from "../support/language-oracle/sut";
import { interpretSentence } from "../../packages/normalization/src/language-interpreter";
import { localeFor } from "../../packages/normalization/src/language-lexicon";

vi.setConfig({ testTimeout: 120_000 });

type Leaf = Extract<LanguageRequirementNode, { type: "LANGUAGE" }>;
const byCode = (code: string) => counterparts.find((item) => item.code === code)!;

// The spec model written as production facts (constructed cases: the
// representation is given, so the comparison and eligibility are tested
// directly, as in Codex's reproductions).
function proficiencyOf(level: Level): Leaf["proficiency"] {
  if (level.kind === "CEFR") return { stated: level.level, source: "SCALE", scale: "CEFR", level: level.level as "B2", term: null, context: null, minimum: false, axis: null, mapping: "APPROXIMATE" };
  if (level.kind === "NATIVE") return { stated: "native", source: "NATIVE_CATEGORY", scale: null, level: null, term: null, context: null, minimum: false, axis: null, mapping: "CATEGORY" };
  return { stated: null, source: "UNSPECIFIED", scale: null, level: null, term: null, context: null, minimum: false, axis: null, mapping: "UNSPECIFIED" };
}
function conditionOf(value: Condition | null): Leaf["condition"] {
  if (!value) return null;
  return { text: value.target, kind: value.kind ?? "ASSIGNMENT", sourceApplicability: "UNDETERMINED", evidenceId: "c", scope: { target: value.target, kind: value.kind ?? "ASSIGNMENT", negated: value.negated ?? false, established: value.established ?? true } };
}
function toProduction(node: SpecNode): LanguageRequirementNode {
  if (node.t === "lang") return { type: "LANGUAGE", language: node.lang, strength: node.strength, basis: "EXPLICIT", proficiency: proficiencyOf(node.levels[0]!), modality: node.modality, condition: conditionOf(node.condition), evidenceIds: [] };
  if (node.t === "unresolved") throw new Error("not used");
  return { type: node.t === "all" ? "ALL_OF" : "ANY_OF", children: node.children.map(toProduction), evidenceIds: [] };
}
// A complete English/French posting whose expressions are replaced by the
// constructed ones.
const frame = read(bilingual("German is required.", byCode("fr"), "Allemand obligatoire."));
function constructed(englishNode: SpecNode, counterpartNode: SpecNode): Facts {
  return {
    ...frame,
    languageRequirements: {
      ...frame.languageRequirements,
      expression: toProduction(englishNode),
      uninterpreted: frame.languageRequirements.uninterpreted.map((entry) => (entry.counterpartOf ? { ...entry, expression: toProduction(counterpartNode) } : entry)),
    },
  };
}
function assess(facts: Facts, oracleProfile: OracleProfile) {
  const productionProfile = toProductionProfile(oracleProfile);
  const result = languageEligibility({ jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements, profile: productionProfile });
  return {
    status: result.status,
    codes: result.reasons.map((reason) => reason.code).sort(),
    states: (result.counterparts ?? []).map((item) => item.state),
    fingerprint: JSON.stringify(languageFingerprintComponent({ jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements, confirmed: [], profile: productionProfile })),
  };
}
// Every assessment of this file, per profile: equal fingerprints must never
// hide different assessments (the staleness contract).
const observed = new Map<string, Map<string, string>>();
function record(name: string, oracleProfile: OracleProfile, value: ReturnType<typeof assess>) {
  const byFingerprint = observed.get(oracleProfile.name) ?? new Map<string, string>();
  observed.set(oracleProfile.name, byFingerprint);
  const assessment = JSON.stringify({ status: value.status, codes: value.codes, states: value.states });
  const seen = byFingerprint.get(value.fingerprint);
  if (seen && seen !== assessment) throw new Error(`${name} [${oracleProfile.name}]: same fingerprint, different assessment: ${seen} vs ${assessment}`);
  byFingerprint.set(value.fingerprint, assessment);
}

// ---------------------------------------------------------------------------
// 1. Repeated clauses: a disputed occurrence is masked in its own group; an
// undisputed occurrence keeps its effect; equivalent orderings agree.
// ---------------------------------------------------------------------------
describe("[P8/repeated-clauses] a clause stated in several groups", () => {
  const triples: Array<[string, string, string]> = [
    ["de", "fr", "es"],
    ["fr", "de", "it"],
    ["es", "pt", "nl"],
  ];
  for (const [a, b, c] of triples) {
    const clause = (level: "B2" | "C1") => lang(a, "REQUIRED", { levels: [cefr(level)] });
    // English: (a B2 or b) and (a B2 or c), in every order of groups and
    // members.
    const orderings: Record<string, SpecNode> = {
      "b-first": all(any(clause("B2"), lang(b)), any(clause("B2"), lang(c))),
      "c-first": all(any(clause("B2"), lang(c)), any(clause("B2"), lang(b))),
      "members-swapped": all(any(lang(b), clause("B2")), any(lang(c), clause("B2"))),
      "both-swapped": all(any(lang(c), clause("B2")), any(lang(b), clause("B2"))),
    };
    // The counterpart raises a to C1 in one group only.
    const variants: Record<string, SpecNode> = {
      [`raised-with-${b}`]: all(any(clause("C1"), lang(b)), any(clause("B2"), lang(c))),
      [`raised-with-${c}`]: all(any(clause("B2"), lang(b)), any(clause("C1"), lang(c))),
    };
    const profiles: OracleProfile[] = [
      profile(`${b}-only`, has("en"), has(b)),
      profile(`${c}-only`, has("en"), has(c)),
      profile(`${a}-C1`, has("en"), has(a, "C1")),
      profile(`${a}-B2`, has("en"), has(a, "B2")),
      profile("none", has("en")),
    ];
    for (const [variant, counterpartNode] of Object.entries(variants)) {
      it(`${a}/${b}/${c} ${variant}: every ordering gives the oracle's result and one assessment per fingerprint`, () => {
        const mismatches: string[] = [];
        for (const oracleProfile of profiles) {
          const results = Object.entries(orderings).map(([name, englishNode]) => {
            const expected = expectedBilingual(posting(englishNode), posting(counterpartNode), oracleProfile);
            const actual = assess(constructed(posting(englishNode).root!, posting(counterpartNode).root!), oracleProfile);
            record(`${a}${b}${c}.${variant}.${name}`, oracleProfile, actual);
            if (actual.status !== expected.status || actual.states.join() !== expected.state) mismatches.push(`${name} [${oracleProfile.name}]: expected ${expected.status}/${expected.state}, got ${actual.status}/${actual.states.join()}`);
            return actual;
          });
          if (new Set(results.map((item) => item.fingerprint)).size !== 1) mismatches.push(`[${oracleProfile.name}] equivalent orderings have different fingerprints`);
          if (new Set(results.map((item) => item.status)).size !== 1) mismatches.push(`[${oracleProfile.name}] equivalent orderings have different outcomes`);
        }
        log({ suite: "p8", family: "P8", construct: "repeated-clauses", id: `${a}${b}${c}.${variant}`, property: "occurrence-masking", mismatches });
        expect(mismatches).toEqual([]);
      });
    }
  }

  it("Codex's reproduction: French but neither German nor Spanish → Reject in both orderings", () => {
    const user = profile("fr-only", has("en"), has("fr", "C1"));
    const counterpartNode = all(any(lang("de", "REQUIRED", { levels: [cefr("C1")] }), lang("fr")), any(lang("de", "REQUIRED", { levels: [cefr("B2")] }), lang("es")));
    const first = assess(constructed(all(any(lang("de", "REQUIRED", { levels: [cefr("B2")] }), lang("fr")), any(lang("de", "REQUIRED", { levels: [cefr("B2")] }), lang("es"))), counterpartNode), user);
    const second = assess(constructed(all(any(lang("de", "REQUIRED", { levels: [cefr("B2")] }), lang("es")), any(lang("de", "REQUIRED", { levels: [cefr("B2")] }), lang("fr"))), counterpartNode), user);
    expect([first.status, second.status]).toEqual(["REJECT", "REJECT"]);
    expect(first.states).toEqual(["DIFFERS"]);
    expect(first.fingerprint).toBe(second.fingerprint);
  });

  it("the same structure read from text: (German B2 or French) and (German B2 or Spanish)", () => {
    for (const sentence of ["German at B2 or French is required, and German at B2 or Spanish is required.", "Either German (B2) or French is required, and either German (B2) or Spanish is required."]) {
      const expression = read(englishPosting(sentence)).languageRequirements.expression;
      const facts = { ...frame, languageRequirements: { ...frame.languageRequirements, expression, uninterpreted: frame.languageRequirements.uninterpreted.map((entry) => (entry.counterpartOf ? { ...entry, expression: toProduction(all(any(lang("de", "REQUIRED", { levels: [cefr("C1")] }), lang("fr")), any(lang("de", "REQUIRED", { levels: [cefr("B2")] }), lang("es")))) } : entry)) } };
      expect(assess(facts, profile("fr-only", has("en"), has("fr", "C1"))).status, sentence).toBe("REJECT");
    }
  });
});

// ---------------------------------------------------------------------------
// 2. Identical wording does not establish an unestablished condition.
// ---------------------------------------------------------------------------
describe("[P8/unestablished-conditions] exact matching never establishes open meaning", () => {
  const pilot = unestablishedCondition("if the rollout follows the pilot");
  const reversed = unestablishedCondition("if the pilot follows the rollout");
  const cases: Array<[string, Condition, Condition, "EQUIVALENT" | "UNRESOLVED" | "DIFFERS"]> = [
    ["identical unestablished", pilot, pilot, "UNRESOLVED"],
    ["reversed unestablished", pilot, reversed, "UNRESOLVED"],
    ["identical established", condition("region:dach"), condition("region:dach"), "EQUIVALENT"],
    ["different established", condition("region:dach"), condition("country:ch"), "DIFFERS"],
    ["established, negated in one", condition("region:dach"), condition("region:dach", { negated: true }), "DIFFERS"],
    ["identical unestablished, negated", unestablishedCondition("if the rollout follows the pilot", { negated: true }), unestablishedCondition("if the rollout follows the pilot", { negated: true }), "UNRESOLVED"],
  ];
  it.each(cases)("%s → %s (production and oracle)", (_name, ours, theirs, state) => {
    const english = lang("de", "REQUIRED", { condition: ours });
    const counterpart = lang("de", "REQUIRED", { condition: theirs });
    expect(compareVersions(toProduction(english), toProduction(counterpart), "fr").state).toBe(state);
    const oracle = oracleCompare(posting(english), posting(counterpart));
    expect(oracle.disputed.length ? "DIFFERS" : oracle.unresolved ? "UNRESOLVED" : "EQUIVALENT").toBe(state);
  });
  it.each([profile("with-german", has("en"), has("de")), profile("without-german", has("en"))])("eligibility follows the oracle [%#]", (oracleProfile) => {
    const english = posting(lang("de", "REQUIRED", { condition: pilot }));
    const expected = expectedBilingual(english, english, oracleProfile);
    const actual = assess(constructed(english.root!, english.root!), oracleProfile);
    record("unestablished.identical", oracleProfile, actual);
    expect([actual.status, actual.states.join()]).toEqual([expected.status, expected.state]);
  });
});

// ---------------------------------------------------------------------------
// 3. "When" restricts applicability (a conditional requirement), except for
// wording that is not a condition.
// ---------------------------------------------------------------------------
describe("[P8/when-conditions] conditional applicability beyond assignment words", () => {
  const withGerman = profile("with-german", has("en"), has("de"));
  const without = profile("english-only", has("en"));
  const conditional: string[] = [
    "When leading onboarding sessions, German proficiency is required.",
    "German proficiency is required when leading onboarding sessions.",
    "Whenever you present to executives, fluent German is required.",
    "German is required when you are running workshops.",
    "When assigned to DACH accounts, German is required.",
    "Should you be assigned to DACH accounts, German will be required.",
  ];
  const unconditional: string[] = [
    "Fluent German is required, especially when presenting to executives.",
    "When you join, fluent German is required.",
    "You must speak German to support assigned DACH customers.",
    "German is required at a time when our DACH business is growing.",
  ];
  const leavesOf = (node: LanguageRequirementNode | null): Leaf[] => (!node ? [] : node.type === "LANGUAGE" ? [node] : node.type === "UNCERTAIN" ? node.readings.flatMap(leavesOf) : node.children.flatMap(leavesOf));
  const conditionOfRoot = (sentence: string) => {
    const found = leavesOf(read(englishPosting(sentence)).languageRequirements.expression).filter((leaf) => leaf.language === "de");
    expect(found, sentence).toHaveLength(1);
    return found[0]!.condition;
  };
  it.each(conditional)("conditional: %s", (sentence) => {
    expect(conditionOfRoot(sentence)?.sourceApplicability).toBe("UNDETERMINED");
    expect(assess(read(englishPosting(sentence)), without).status).toBe("REVIEW");
    expect(assess(read(englishPosting(sentence)), without).codes).toContain("language-requirement-condition-unresolved");
    expect(assess(read(englishPosting(sentence)), withGerman).status).toBe("COMPATIBLE");
  });
  it.each(unconditional)("not a condition: %s", (sentence) => {
    expect(conditionOfRoot(sentence)).toBeNull();
    expect(assess(read(englishPosting(sentence)), without).status).toBe("REJECT");
  });
  it("a conditional preference stays a preference (rev 2.1 §6.4: Compatible)", () => {
    const spec = posting(lang("de", "PREFERRED", { condition: unestablishedCondition("when supporting DACH customers") }));
    for (const oracleProfile of [withGerman, without]) expect(assess(read(englishPosting("German is preferred when supporting DACH customers.")), oracleProfile).status).toBe(expectedOutcome(spec, oracleProfile).status);
  });
  it.each([
    ["fr", "Lorsque vous animez des sessions d'onboarding, l'allemand est obligatoire."],
    ["fr", "L'allemand est obligatoire quand vous animez des formations."],
    ["de", "Wenn Sie Schulungen leiten, sind Deutschkenntnisse erforderlich."],
    ["es", "Cuando dirijas sesiones de formación, el alemán es obligatorio."],
    ["pt", "Quando conduzir sessões de formação, o alemão é obrigatório."],
    ["it", "Quando conduci sessioni di formazione, il tedesco è obbligatorio."],
  ])("bounded foreign reader [%s]: %s", (code, sentence) => {
    const node = interpretSentence(sentence, { locale: localeFor(code), section: "UNKNOWN", evidenceId: "x" }).node;
    expect(node?.type === "LANGUAGE" ? node.condition?.sourceApplicability : null).toBe("UNDETERMINED");
  });
});

// ---------------------------------------------------------------------------
// 4. A requirement a qualification heading establishes is a requirement.
// ---------------------------------------------------------------------------
describe("[P8/heading-default-counterparts] a heading-established counterpart requirement", () => {
  const cases: Array<[string, string, string, string, "COMPATIBLE" | "REVIEW", string]> = [
    ["fr", "", "\n- Allemand niveau B2", "de", "REVIEW", "DIFFERS"],
    ["de", "", "\n- Französisch B2", "fr", "REVIEW", "DIFFERS"],
    ["es", "", "\n- Alemán B2", "de", "REVIEW", "DIFFERS"],
    ["fr", "German at B2 level is required.", "\n- Allemand niveau B2", "de", "COMPATIBLE", "EQUIVALENT"],
    ["fr", "", "\n\nAtouts\n- Allemand", "de", "COMPATIBLE", "IMMATERIAL"],
    ["fr", "", "\n- Expérience avec des clients allemands", "de", "COMPATIBLE", "EQUIVALENT"],
  ];
  it.each(cases)("[%s] English %j, counterpart %j", (code, englishRequirement, counterpartRequirement, other, status, state) => {
    const oracleProfile = profile(`en+${other}`, has("en"), has(other, "C1"));
    const actual = assess(read(bilingual(englishRequirement, byCode(code), counterpartRequirement)), oracleProfile);
    record(`heading.${code}.${counterpartRequirement}`, oracleProfile, actual);
    expect([actual.status, actual.states.join()]).toEqual([status, state]);
  });
});

// ---------------------------------------------------------------------------
// 5. A company's working language is company context, in every version.
// ---------------------------------------------------------------------------
describe("[P8/company-language] company-level statements in a counterpart", () => {
  const user = profile("en+de", has("en"), has("de"));
  const company: Record<string, string> = {
    fr: "À propos de l'entreprise\nLa langue de travail de notre entreprise est l'allemand.",
    de: "Über uns\nUnsere Arbeitssprache ist Englisch.",
    es: "Sobre nosotros\nEl idioma de trabajo de nuestra empresa es el inglés.",
    pt: "Sobre nós\nO idioma de trabalho da nossa empresa é o inglês.",
    pl: "O nas\nJęzykiem roboczym w naszej firmie jest angielski.",
  };
  it.each(Object.entries(company))("[%s] equivalent, compatible and the same fingerprint as without it", (code, statement) => {
    const counterpart = byCode(code);
    const plain = bilingual("German is required.", counterpart, counterpart.required(counterpart.german));
    const before = assess(read(plain), user);
    const after = assess(read(`${plain}\n\n${statement}`), user);
    record(`company.${code}`, user, after);
    expect([after.status, after.states.join()]).toEqual(["COMPATIBLE", "EQUIVALENT"]);
    // The requirement facts are unchanged (the posting-language detector's
    // own facts, a separate input, may move with any added text).
    const requirementFacts = (value: ReturnType<typeof assess>) => JSON.stringify((JSON.parse(value.fingerprint) as { facts: { languageRequirements: unknown } }).facts.languageRequirements);
    expect(requirementFacts(after)).toBe(requirementFacts(before));
  });
  it("an explicit company-wide requirement is not company context", () => {
    const counterpart = byCode("fr");
    const text = `${bilingual("", counterpart, "")}\n\nÀ propos de l'entreprise\nLa maîtrise de l'allemand est obligatoire pour tous nos collaborateurs.`;
    expect(assess(read(text), profile("english-only", has("en"))).status).toBe("REVIEW");
  });
  it.each([
    ["Our working language is German.", "COMPATIBLE"],
    ["Our working language is German, so fluent German is required.", "REJECT"],
  ])("English: %s → %s", (sentence, status) => {
    expect(assess(read(englishPosting(sentence)), profile("english-only", has("en"))).status).toBe(status);
  });
});

// ---------------------------------------------------------------------------
// 6. Only a non-English complete version accepted: the English version is
// not read; eligibility and the fingerprint follow the same pathway.
// ---------------------------------------------------------------------------
describe("[P8/accepted-non-english] the pathway governs eligibility and the fingerprint", () => {
  const french = accepting(["fr"], profile("french", has("fr")));
  const englishProfile = profile("english", has("en"));
  const both = accepting(["en", "fr"], profile("en+fr", has("en"), has("fr")));
  const fr = byCode("fr");
  const cases: Array<[string, string, string, OracleProfile, "COMPATIBLE" | "REVIEW" | "REJECT"]> = [
    ["English requirement, French silent", "Fluent German is required.", "", french, "COMPATIBLE"],
    ["English requirement, French mention", "Fluent German is required.", "Allemand courant souhaité.", french, "REVIEW"],
    ["English silent, French requirement", "", "Allemand obligatoire.", french, "REVIEW"],
    ["English accepted: unchanged", "Fluent German is required.", "Allemand courant obligatoire.", englishProfile, "REJECT"],
    ["Both accepted: the English version is interpreted", "Fluent German is required.", "Allemand courant obligatoire.", both, "REJECT"],
    ["English accepted, French silent: the versions differ", "Fluent German is required.", "", englishProfile, "REVIEW"],
  ];
  it.each(cases)("%s", (_name, englishRequirement, frenchRequirement, oracleProfile, status) => {
    const actual = assess(read(bilingual(englishRequirement, fr, frenchRequirement)), oracleProfile);
    record(`pathway.${englishRequirement}.${frenchRequirement}`, oracleProfile, actual);
    expect(actual.status).toBe(status);
    if (oracleProfile === french) expect(actual.codes).not.toContain("language-requirement-unmet");
  });
  it("the English expression is an input only where it is read", () => {
    const german = read(bilingual("Fluent German is required.", fr, ""));
    const spanish = read(bilingual("Fluent Spanish is required.", fr, ""));
    expect(assess(german, french).fingerprint).toBe(assess(spanish, french).fingerprint);
    expect(assess(german, englishProfile).fingerprint).not.toBe(assess(spanish, englishProfile).fingerprint);
    const component = JSON.parse(assess(german, french).fingerprint) as { facts: { languageRequirements: { pathway: string; expression: unknown } } };
    expect(component.facts.languageRequirements).toMatchObject({ pathway: "ACCEPTED_NON_ENGLISH", expression: null });
  });
});

describe("[P8/staleness-contract] equal fingerprints never hide different assessments", () => {
  it("across every assessment of this file, per profile", () => {
    // `record` throws on a violation; reaching here with assessments recorded
    // means none was found.
    expect([...observed.values()].reduce((sum, map) => sum + map.size, 0)).toBeGreaterThan(20);
  });
});
