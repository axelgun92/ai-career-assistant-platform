// Language eligibility acceptance on authentic job postings (approved
// December 17, 2026: positive qualification recognition and the authentic
// testing corpus). Every posting is a complete public posting from a real
// employer, kept as the unchanged API job object
// (tests/fixtures/real-evidence/language/postings), read through the
// production adapter, the shared normalizer and the eligibility function.
// The expected languages and outcomes were authored from the employer's
// wording and the approved policy, not from the implementation.
//
// Profiles: "en" is English only (Alex's configuration); "en+xx" holds
// English and xx natively and accepts postings in either. A profile whose
// extra language the posting only prefers or mentions incidentally must get
// the English-only outcome; every profile whose extra language the posting
// requires, leaves ambiguous or is written in has an authored outcome.
//
// Known deviations are recorded in the fixture itself (kind, observed value,
// explanation) and reported; the test asserts the recorded observed value, so
// a deviation that changes, or disappears, fails until the fixture is
// updated.
import { describe, expect, it } from "vitest";
import { isAssessedLanguageRequirements, languageEligibility, languageProfileSchema, type AssessedLanguageRequirements, type LanguageRequirementNode } from "@ai-career/core";
import {
  applicant,
  authenticPostings,
  normalizedFacts,
  postingById,
  outcomeFor,
  postingVersions,
  profilesFor,
  statedLanguages,
  type AuthenticPosting,
} from "../support/authentic-postings";
import { capturedPageFacts, pageByEmployer } from "../support/authentic-pages";

const sorted = (list: string[]) => [...new Set(list)].sort();
const deviation = (posting: AuthenticPosting, kind: "representation" | "outcome", profile?: string) =>
  posting.deviations.find((item) => item.kind === kind && (profile === undefined || item.profile === profile));

describe("authentic corpus provenance", () => {
  it("holds only verified authentic postings with their source evidence", () => {
    expect(authenticPostings.length).toBeGreaterThanOrEqual(57);
    const ids = new Set<string>();
    for (const posting of authenticPostings) {
      expect(posting.provenance, posting.file).toBe("verified-authentic");
      expect(posting.employer && posting.title && posting.sourceUrl && posting.apiUrl && posting.captured, posting.file).toBeTruthy();
      expect(String(posting.raw.id), posting.file).toBe(posting.sourceJobId);
      expect(ids.has(posting.sourceJobId), posting.file).toBe(false);
      ids.add(posting.sourceJobId);
    }
  });
});

describe.each(authenticPostings.map((posting) => [`${posting.employer} ${posting.sourceJobId} ${posting.title}`, posting] as const))("%s", (_, posting) => {
  it("is read through its production adapter with the posting language and stated qualifications", async () => {
    const facts = await normalizedFacts(posting);
    // The recorded wording is verbatim from the description the adapter delivers.
    for (const sentence of posting.languageWording) expect(facts.raw.description).toContain(sentence);
    const jd = facts.jdLanguage as { status: string; languages: Array<{ code: string; coverage: string }> };
    const complete = sorted(jd.languages.filter((language) => language.coverage === "COMPLETE").map((language) => language.code));
    expect(complete, "complete posting versions").toEqual(sorted(postingVersions(posting.expected)));
    if (posting.expected.partial) {
      const partial = sorted(jd.languages.filter((language) => language.coverage === "PARTIAL").map((language) => language.code));
      expect(partial, "partial posting versions").toEqual(sorted(posting.expected.partial));
    }

    expect(isAssessedLanguageRequirements(facts.languageRequirements)).toBe(true);
    const requirements = facts.languageRequirements as AssessedLanguageRequirements;
    const observed = statedLanguages(requirements.expression as LanguageRequirementNode | null);
    const expected = { required: sorted(posting.expected.required), ambiguous: sorted(posting.expected.ambiguous), preferred: sorted(posting.expected.preferred) };
    // A language both required and preferred in different statements counts as required.
    expected.preferred = expected.preferred.filter((code) => !expected.required.includes(code) && !expected.ambiguous.includes(code));
    const recorded = deviation(posting, "representation");
    if (recorded) {
      expect({ ...observed, ...(recorded.observed as object) }, recorded.explanation).toEqual(observed);
      expect(observed, "a recorded representation deviation must still differ").not.toEqual(expected);
    } else {
      expect(observed).toEqual(expected);
    }
    // Incidental mentions (markets, customers, laws, benefits, duties) never
    // become qualifications.
    const named = [...observed.required, ...observed.ambiguous, ...observed.preferred];
    for (const code of posting.expected.incidental) {
      if (!posting.expected.required.includes(code) && !posting.expected.preferred.includes(code) && !posting.expected.ambiguous.includes(code)) {
        expect(named, `incidental ${code}`).not.toContain(code);
      }
    }
    if (posting.expected.uninterpreted) {
      const mentioned = sorted(requirements.uninterpreted.filter((part) => !part.counterpartOf).flatMap((part) => part.mentions.languages));
      expect(mentioned, "languages named in uninterpreted non-English statements").toEqual(sorted(posting.expected.uninterpreted));
    }
  });

  it.each(profilesFor(posting))("eligibility for the %s profile", async (name) => {
    const facts = await normalizedFacts(posting);
    const extra = name.split("+")[1];
    let expected = posting.expected.outcomes[name];
    if (!expected) {
      const decisive = [...posting.expected.required, ...posting.expected.ambiguous, ...postingVersions(posting.expected), ...(posting.expected.partial ?? []), ...(posting.expected.uninterpreted ?? [])];
      expect(decisive, `an outcome for ${name} must be authored`).not.toContain(extra);
      expected = posting.expected.outcomes.en!;
    }
    const recorded = deviation(posting, "outcome", name);
    const observed = outcomeFor(facts, applicant(name));
    if (recorded) {
      expect(observed.status, recorded.explanation).toBe(recorded.observed);
      expect(observed.status, "a recorded outcome deviation must still differ").not.toBe(expected);
    } else {
      // coverage: *.*.eligibility:language.OUTCOMES_6_4
      expect(observed.status, observed.reasons.join(", ")).toBe(expected);
    }
  });
});

// Requirement classes, each on the authentic posting that states it.
describe("requirement classes on authentic postings", () => {
  type Leaf = Extract<LanguageRequirementNode, { type: "LANGUAGE" }>;
  const read = async (id: string) => (await normalizedFacts(postingById(id))).languageRequirements as AssessedLanguageRequirements;
  const leaves = (node: LanguageRequirementNode | null): Leaf[] =>
    !node ? [] : node.type === "LANGUAGE" ? [node] : node.type === "UNCERTAIN" ? node.readings.flatMap(leaves) : node.children.flatMap(leaves);
  const leaf = async (id: string, language: string, which = 0) => leaves((await read(id)).expression as LanguageRequirementNode | null).filter((item) => item.language === language)[which]!;
  const evidenceOf = (requirements: AssessedLanguageRequirements, item: Leaf) => item.evidenceIds.map((evidenceId) => requirements.evidence.find((entry) => entry.id === evidenceId)!);

  it("levels on a scale: CEFR (trivago 8937853002) and ILR names (N26 8161390)", async () => {
    // coverage: *.*.languageRequirements.MINIMUM_LEVEL_SCALES
    expect((await leaf("8937853002", "de")).proficiency).toMatchObject({ source: "SCALE", scale: "CEFR", level: "C1" });
    // coverage: *.*.languageRequirements.MINIMUM_LEVEL_SCALES
    expect(leaves((await read("8161390")).expression as LanguageRequirementNode).some((item) => item.language === "de" && item.proficiency.scale === "ILR_NAMED")).toBe(true);
  });

  it("native as a category (Deliveroo 8206175: 'Native Dutch speaker is essential')", async () => {
    const dutch = leaves((await read("8206175")).expression as LanguageRequirementNode).filter((item) => item.language === "nl");
    // coverage: *.*.languageRequirements.NATIVE_CATEGORY
    expect(dutch.some((item) => item.strength === "REQUIRED" && item.proficiency.source === "NATIVE_CATEGORY")).toBe(true);
  });

  it("employer terms keep their wording (N26 8200510: 'Fluent in written and spoken German and English')", async () => {
    // coverage: *.*.languageRequirements.EMPLOYER_TERMS
    expect((await leaf("8200510", "de")).proficiency).toMatchObject({ source: "EMPLOYER_TERM", term: "fluent" });
  });

  it("preferences and an explicitly unnecessary language (HelloFresh 8102697; Contentsquare 2d05dbb1)", async () => {
    // coverage: *.*.languageRequirements.PREFERRED_OPTIONAL
    expect((await leaf("8102697", "de")).strength).toBe("PREFERRED");
    // coverage: *.*.languageRequirements.NOT_REQUIRED
    expect(leaves((await read("2d05dbb1")).expression as LanguageRequirementNode).some((item) => item.language === "en" && item.strength === "NOT_REQUIRED")).toBe(true);
  });

  it("simultaneous and nested requirements are kept without flattening (N26 8200510)", async () => {
    const root = (await read("8200510")).expression as LanguageRequirementNode;
    // coverage: *.*.languageRequirements.ALL_OF
    expect(root.type).toBe("ALL_OF");
    const groups = root.type === "ALL_OF" ? root.children.map((child) => (child.type === "ALL_OF" || child.type === "ANY_OF" ? `${child.type}(${leaves(child).map((item) => `${item.language}:${item.strength}`).join(",")})` : child.type)) : [];
    // coverage: *.*.languageRequirements.NESTED_L1
    expect(groups).toEqual(["ALL_OF(de:REQUIRED,en:REQUIRED)", "ANY_OF(fr:PREFERRED,es:PREFERRED,it:PREFERRED)"]);
  });

  it("the role's working language is required (Contentsquare 2d05dbb1: 'You will work in Japanese.')", async () => {
    // coverage: *.*.languageRequirements.ROLE_WORKING_LANGUAGE
    expect(leaves((await read("2d05dbb1")).expression as LanguageRequirementNode).some((item) => item.language === "ja" && item.strength === "REQUIRED" && item.basis === "ROLE_WORKING_LANGUAGE")).toBe(true);
  });

  it("a language that is only the medium of a duty, or a speaking population, is no qualification (GitLab 8971670002, 8970783002)", async () => {
    const latam = await read("8971670002");
    const texts = leaves(latam.expression as LanguageRequirementNode).flatMap((item) => evidenceOf(latam, item).map((entry) => entry.text));
    // coverage: *.*.languageRequirements.CUSTOMER_FACING_DUTY
    expect(texts.some((text) => text.startsWith("Engage executives"))).toBe(false);
    const managers = await read("8970783002");
    const managerTexts = leaves(managers.expression as LanguageRequirementNode).flatMap((item) => evidenceOf(managers, item).map((entry) => entry.text));
    // coverage: *.*.languageRequirements.SPEAKER_POPULATION_DUTY
    expect(managerTexts.some((text) => /speaking (?:South America|markets)/u.test(text))).toBe(false);
  });

  it("a qualification stated for some assignments is kept as stated (GitLab 8971670002: 'Portuguese required for Brazil-focused roles')", async () => {
    const latam = await read("8971670002");
    const portuguese = leaves(latam.expression as LanguageRequirementNode).filter((item) => item.language === "pt" && evidenceOf(latam, item).some((entry) => entry.text.includes("Brazil-focused")));
    // coverage: *.*.languageRequirements.CONDITIONAL_ASSIGNMENT
    expect(portuguese.map((item) => item.strength)).toEqual(["REQUIRED"]);
  });

  it("markets, clients and benefits name no qualification (GitLab 8860219002, HelloFresh 8442091 and 8334134)", async () => {
    for (const id of ["8860219002", "8442091", "8334134"]) {
      // coverage: *.*.languageRequirements.GEOGRAPHY_NATIONALITY
      expect((await read(id)).expression, id).toBeNull();
    }
  });

  it("wording the reader cannot settle stays an unresolved node (GitLab 8961873002: 'English and Spanish/French dependent on location')", async () => {
    const root = (await read("8961873002")).expression as LanguageRequirementNode;
    const uncertain = (node: LanguageRequirementNode): string[] => (node.type === "UNCERTAIN" ? [node.reason] : node.type === "LANGUAGE" ? [] : node.children.flatMap(uncertain));
    // coverage: *.*.languageRequirements.AMBIGUOUS_UNPARSED
    expect(uncertain(root)).toContain("UNPARSED");
  });

  it("a requirement in a closing section is still read (Deliveroo 8445313: 'Fluent English; additional languages are a plus')", async () => {
    const requirements = await read("8445313");
    const english = (await leaf("8445313", "en"));
    // coverage: *.*.languageRequirements.BOILERPLATE_REQUIREMENT
    expect([english.strength, evidenceOf(requirements, english)[0]!.section]).toEqual(["REQUIRED", "BOILERPLATE"]);
  });
});

// The posting-language decision (§6.1) on authentic postings across applicant
// configurations. Original policy, retained by the product owner on
// December 17, 2026 (the stricter rule rejecting any substantive unaccepted
// language was withdrawn the same day): a posting with a complete version in
// an accepted posting language is compatible, bilingual postings included;
// a posting only in unaccepted languages is unsupported (rejected, or held
// for review with the switch off); partial translations and uncertain
// detection are held for review; incidental foreign words never count.
describe("posting-language eligibility across applicant configurations", () => {
  const switchOff = (name: string) => ({ ...applicant(name), rejectUnsupportedJdLanguage: false });
  const profiles = { en: applicant("en"), "en, switch off": switchOff("en"), fr: applicant("fr"), "fr, switch off": switchOff("fr"), "en+fr": applicant("en+fr"), "en+de": applicant("en+de"), it: applicant("it"), "en+it": applicant("en+it"), "en+nl": applicant("en+nl") };
  type Name = keyof typeof profiles;
  const C = "COMPATIBLE", V = "REVIEW", R = "UNSUPPORTED:REJECT", N = "UNSUPPORTED:NEEDS_REVIEW";
  const matrix: Array<[string, string, Partial<Record<Name, string>>]> = [
    ["English only (Deliveroo 8463517)", "8463517", { en: C, "en, switch off": C, fr: R, "fr, switch off": N, "en+fr": C }],
    ["French only (Deliveroo 8330909)", "8330909", { en: R, "en, switch off": N, fr: C, "en+fr": C, "en+de": R }],
    ["complete French and English versions (Hopper 8b3a31e4)", "8b3a31e4", { en: C, "en, switch off": C, fr: C, "en+fr": C, "en+de": C }],
    ["complete French and English versions with stated requirements (Hopper 17199b64)", "17199b64", { en: C, fr: C, "en+fr": C }],
    ["English with incidental French words (Celonis 7618724003)", "7618724003", { en: C, fr: R, "en+fr": C }],
    ["English with incidental French words (GitLab 8877426002)", "8877426002", { en: C, fr: R, "en+fr": C }],
    ["partial English and Italian versions (Deliveroo 8202339)", "8202339", { en: V, "en, switch off": V, it: V, "en+it": V, "en+de": V }],
    ["text and structured posting language disagree (HelloFresh 8428914)", "8428914", { en: V, "en, switch off": V, "en+nl": V }],
  ];
  it.each(matrix)("%s", async (_name, id, expected) => {
    const facts = await normalizedFacts(postingById(id));
    const observed = Object.fromEntries(
      Object.keys(expected).map((name) => {
        const result = languageEligibility({ jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements, profile: profiles[name as Name] });
        const reason = result.reasons.find((item) => item.fields.includes("jdLanguage"));
        return [name, result.jd === "UNSUPPORTED" ? `${result.jd}:${reason!.disposition}` : result.jd];
      }),
    );
    expect(observed).toEqual(expected);
  });
});

// Coordinated spoken and written abilities (December 18, 2026): a list of
// ability terms naming both a spoken and a written ability ("speak, read,
// and write") states the requirement in both modalities, so each of the
// applicant's spoken and written abilities must meet it. Outcomes are
// compared across proficiency profiles. Where the employer states its level
// with an approximate term ("fluently"), a CEFR profile compares as
// uncertain under the existing calibration whatever the modality; that
// proficiency uncertainty is separate from the modality and is shown by
// evaluating the same facts with the modality set back to ANY.
describe("coordinated spoken and written abilities across proficiency profiles (Bidease, WorkForce Software, SizeUp)", () => {
  const cefr = (level: string) => ({ scale: "CEFR" as const, level, stated: null });
  const profile = (english: Record<string, unknown>) =>
    languageProfileSchema.parse({ schemaVersion: 2, acceptedJdLanguages: ["en"], languages: [{ code: "en", native: false, ...english }], rejectUnsupportedJdLanguage: true, rejectUnmetMandatory: true });
  const profiles = {
    native: applicant("en"),
    C2: profile({ proficiency: cefr("C2") }),
    "C2, written B1": profile({ proficiency: cefr("C2"), written: cefr("B1") }),
    "B2, spoken C2": profile({ proficiency: cefr("B2"), spoken: cefr("C2") }),
    B2: profile({ proficiency: cefr("B2") }),
  };
  const withModality = (expression: LanguageRequirementNode, modality: "ANY"): LanguageRequirementNode =>
    expression.type === "LANGUAGE" ? { ...expression, modality } : expression.type === "UNCERTAIN" ? { ...expression, readings: expression.readings.map((reading) => withModality(reading, modality)) } : { ...expression, children: expression.children.map((child) => withModality(child, modality)) };
  const outcomes = (facts: { jdLanguage: unknown; languageRequirements: unknown }) =>
    Object.fromEntries(Object.entries(profiles).map(([name, item]) => { const result = outcomeFor(facts, item); return [name, `${result.status}${result.reasons.length ? ` ${result.reasons.join(",")}` : ""}`]; }));

  it("Bidease 4584352006: 'Ability to speak, read, and write in English fluently'", async () => {
    const facts = await normalizedFacts(postingById("4584352006"));
    const requirements = facts.languageRequirements as AssessedLanguageRequirements;
    const english = (requirements.expression as Extract<LanguageRequirementNode, { type: "ALL_OF" }>).children[0] as Extract<LanguageRequirementNode, { type: "LANGUAGE" }>;
    expect([english.language, english.strength, english.modality, english.proficiency.term]).toEqual(["en", "REQUIRED", "BOTH", "fluent"]);
    expect(outcomes(facts)).toEqual({
      native: "COMPATIBLE",
      C2: "REVIEW language-requirement-ambiguous",
      "C2, written B1": "REJECT language-requirement-unmet",
      "B2, spoken C2": "REJECT language-requirement-unmet",
      B2: "REJECT language-requirement-unmet",
    });
    // The same facts with the modality set back to ANY: only the profile
    // whose written ability is below the stated level changes; the C2 Review
    // is the proficiency comparison, not the modality.
    const anyModality = { ...facts, languageRequirements: { ...requirements, expression: withModality(requirements.expression!, "ANY") } };
    expect(outcomes(anyModality)).toMatchObject({ C2: "REVIEW language-requirement-ambiguous", "C2, written B1": "REVIEW language-requirement-ambiguous" });
  });

  // Pages from sites without an API adapter, read through the extension
  // capture path (tests/support/authentic-pages.ts).
  type Leaf = Extract<LanguageRequirementNode, { type: "LANGUAGE" }>;
  const leavesOf = (node: LanguageRequirementNode | null): Leaf[] =>
    !node ? [] : node.type === "LANGUAGE" ? [node] : node.type === "UNCERTAIN" ? node.readings.flatMap(leavesOf) : node.children.flatMap(leavesOf);
  const described = (requirements: AssessedLanguageRequirements) =>
    leavesOf(requirements.expression).map((leaf) => `${leaf.evidenceIds.join("+")} ${leaf.language} ${leaf.strength} ${leaf.modality} ${leaf.proficiency.term ?? leaf.proficiency.source}`).sort();
  const multilingual = (languages: Array<Record<string, unknown>>) =>
    languageProfileSchema.parse({ schemaVersion: 2, acceptedJdLanguages: ["en"], languages, rejectUnsupportedJdLanguage: true, rejectUnmetMandatory: true });
  const nativeIn = (code: string) => ({ code, native: true, proficiency: null });
  const verdict = (facts: { jdLanguage: unknown; languageRequirements: unknown }, item: ReturnType<typeof multilingual>) => {
    const result = outcomeFor(facts, item);
    return `${result.status}${result.reasons.length ? ` ${result.reasons.join(",")}` : ""}`;
  };

  it("WorkForce Software 47492432: coordinated abilities in one statement, the level in another", async () => {
    const facts = await capturedPageFacts(pageByEmployer("WorkForce Software"));
    const requirements = facts.languageRequirements as AssessedLanguageRequirements;
    expect(requirements.evidence.map((item) => item.text)).toEqual([
      "Candidates for this role must reside in the United States AND be able to read, write, and speak English, Portuguese, and Spanish.",
      "Must be fluent in English, Spanish and Portuguese.",
    ]);
    // The modality defect: the coordinated statement now states both
    // modalities (formerly ANY). It states no level; the separately stated
    // level ("fluent") states no modality.
    expect(described(requirements)).toEqual([
      "lr-1 en REQUIRED BOTH UNSPECIFIED",
      "lr-1 es REQUIRED BOTH UNSPECIFIED",
      "lr-1 pt REQUIRED BOTH UNSPECIFIED",
      "lr-2 en REQUIRED ANY fluent",
      "lr-2 es REQUIRED ANY fluent",
      "lr-2 pt REQUIRED ANY fluent",
    ]);
    const outcomes = Object.fromEntries(
      Object.entries({
        "native English, Spanish and Portuguese": multilingual([nativeIn("en"), nativeIn("es"), nativeIn("pt")]),
        "native English only": multilingual([nativeIn("en")]),
        "native English, Spanish B1 only": multilingual([nativeIn("en"), { code: "es", native: false, proficiency: cefr("B1") }]),
        "native English, Spanish and Portuguese C2": multilingual([nativeIn("en"), { code: "es", native: false, proficiency: cefr("C2") }, { code: "pt", native: false, proficiency: cefr("C2") }]),
        "native English, Spanish and Portuguese C2, written B1": multilingual([nativeIn("en"), { code: "es", native: false, proficiency: cefr("C2"), written: cefr("B1") }, { code: "pt", native: false, proficiency: cefr("C2"), written: cefr("B1") }]),
      }).map(([name, item]) => [name, verdict(facts, item)]),
    );
    expect(outcomes).toEqual({
      "native English, Spanish and Portuguese": "COMPATIBLE",
      "native English only": "REJECT language-requirement-unmet",
      "native English, Spanish B1 only": "REJECT language-requirement-unmet",
      // Remaining proficiency uncertainty, separate from the modality: an
      // approximate employer term against CEFR C2 compares as uncertain, and
      // a written ability below the level is not compared with it because the
      // level and the modalities are stated in different statements.
      "native English, Spanish and Portuguese C2": "REVIEW language-requirement-ambiguous",
      "native English, Spanish and Portuguese C2, written B1": "REVIEW language-requirement-ambiguous",
    });
  });

  it("SizeUp: 'Fluency in reading, writing, and speaking English'; 'preferred that you can read, write, and speak Spanish'", async () => {
    const facts = await capturedPageFacts(pageByEmployer("SizeUp"));
    const requirements = facts.languageRequirements as AssessedLanguageRequirements;
    expect(requirements.evidence.map((item) => item.text)).toEqual([
      "Fluency in reading, writing, and speaking English",
      "It is preferred that you can read, write, and speak Spanish.",
    ]);
    // Spanish: both modalities (formerly ANY); a preference never decides
    // eligibility. English already had both (its gerunds are modality words).
    expect(described(requirements)).toEqual(["lr-1 en REQUIRED BOTH fluent", "lr-2 es PREFERRED BOTH UNSPECIFIED"]);
    expect({ ...outcomes(facts), "native English, Spanish B1": verdict(facts, multilingual([nativeIn("en"), { code: "es", native: false, proficiency: cefr("B1") }])) }).toEqual({
      native: "COMPATIBLE",
      C2: "REVIEW language-requirement-ambiguous",
      "C2, written B1": "REJECT language-requirement-unmet",
      "B2, spoken C2": "REJECT language-requirement-unmet",
      B2: "REJECT language-requirement-unmet",
      "native English, Spanish B1": "COMPATIBLE",
    });
  });
});

// Qualification association (December 18, 2026), verified with the ILR
// profiles of the independent verification. (1) A speaker noun phrase that is
// the object of a preposition names other people ("communicating with native
// English speakers"): no requirement, and its level words never attach to the
// applicant's qualification. (2) A parenthetical set off after a list that
// states a level word, native category or modality ("(fluency required)",
// "(written and spoken)") qualifies the whole list. A scale level after an
// unmarked list still belongs to the last member only (L3), and genuinely
// per-language levels stay distinct.
describe("qualification association across ILR profiles", () => {
  type Leaf = Extract<LanguageRequirementNode, { type: "LANGUAGE" }>;
  const leavesOf = (node: LanguageRequirementNode | null): Leaf[] =>
    !node ? [] : node.type === "LANGUAGE" ? [node] : node.type === "UNCERTAIN" ? node.readings.flatMap(leavesOf) : node.children.flatMap(leavesOf);
  const described = (requirements: AssessedLanguageRequirements) =>
    leavesOf(requirements.expression).map((item) => `${item.language} ${item.strength} ${item.modality} ${item.proficiency.term ?? item.proficiency.level ?? item.proficiency.source}`).sort();
  const shape = (node: LanguageRequirementNode | null): string =>
    !node ? "-" : node.type === "LANGUAGE" ? node.language : node.type === "UNCERTAIN" ? `UNCERTAIN(${node.readings.map(shape).join(",")})` : `${node.type}(${node.children.map(shape).join(",")})`;
  const ilr = (level: string) => ({ scale: "ILR" as const, level, stated: null });
  const nativeIn = (code: string) => ({ code, native: true, proficiency: null });
  const atIlr = (code: string, level: string) => ({ code, native: false, proficiency: ilr(level) });
  const verdicts = (facts: { jdLanguage: unknown; languageRequirements: unknown }, profiles: Record<string, Array<Record<string, unknown>>>) =>
    Object.fromEntries(
      Object.entries(profiles).map(([name, languages]) => {
        const result = outcomeFor(facts, languageProfileSchema.parse({ schemaVersion: 2, acceptedJdLanguages: ["en"], languages, rejectUnsupportedJdLanguage: true, rejectUnmetMandatory: true }));
        return [name, result.status];
      }),
    );

  it("Arena.im 4740415005: 'Fluent English, both written and spoken, with confidence communicating with native English speakers'", async () => {
    const facts = await normalizedFacts(postingById("4740415005"));
    const requirements = facts.languageRequirements as AssessedLanguageRequirements;
    expect(described(requirements)).toEqual(["en REQUIRED BOTH fluent"]);
    expect(requirements.notes.map((item) => item.language)).toEqual(["en"]);
    expect(verdicts(facts, { "English ILR 5 (not native)": [atIlr("en", "5")], "English ILR 3": [atIlr("en", "3")], "native English": [nativeIn("en")] })).toEqual({
      "English ILR 5 (not native)": "COMPATIBLE",
      "English ILR 3": "REJECT",
      "native English": "COMPATIBLE",
    });
  });

  it("Energy Exemplar 5512432008: 'Exceptional communication and presentation skills in English and German (fluency required)'", async () => {
    const facts = await normalizedFacts(postingById("5512432008"));
    const requirements = facts.languageRequirements as AssessedLanguageRequirements;
    expect(shape(requirements.expression)).toBe("ALL_OF(en,de)");
    expect(described(requirements)).toEqual(["de REQUIRED ANY fluent", "en REQUIRED ANY fluent"]);
    expect(
      verdicts(facts, {
        "native German, English ILR 3": [nativeIn("de"), atIlr("en", "3")],
        "native German, English ILR 5": [nativeIn("de"), atIlr("en", "5")],
        "native English, German ILR 3": [nativeIn("en"), atIlr("de", "3")],
        "native English and German": [nativeIn("en"), nativeIn("de")],
      }),
    ).toEqual({ "native German, English ILR 3": "REJECT", "native German, English ILR 5": "COMPATIBLE", "native English, German ILR 3": "REJECT", "native English and German": "COMPATIBLE" });
  });

  it("Corsearch 8807950: 'Fluent in English and either German or French (written and spoken)'", async () => {
    const facts = await capturedPageFacts(pageByEmployer("Corsearch"));
    const requirements = facts.languageRequirements as AssessedLanguageRequirements;
    expect(requirements.evidence.map((item) => item.text)).toEqual(["Fluent in English and either German or French (written and spoken)."]);
    expect(shape(requirements.expression)).toBe("ALL_OF(en,ANY_OF(de,fr))");
    expect(described(requirements)).toEqual(["de REQUIRED BOTH fluent", "en REQUIRED BOTH fluent", "fr REQUIRED BOTH fluent"]);
    expect(
      verdicts(facts, {
        "native English, French ILR 1": [nativeIn("en"), atIlr("fr", "1")],
        "native English, French ILR 5": [nativeIn("en"), atIlr("fr", "5")],
        "native English, German ILR 5": [nativeIn("en"), atIlr("de", "5")],
        "native English only": [nativeIn("en")],
      }),
    ).toEqual({ "native English, French ILR 1": "REJECT", "native English, French ILR 5": "COMPATIBLE", "native English, German ILR 5": "COMPATIBLE", "native English only": "REJECT" });
  });

  it("preserved: applicant native requirements, distinct per-language levels and trailing scale levels (L3)", async () => {
    // "Native Dutch speaker is essential": the speaker phrase is the applicant.
    expect(described((await normalizedFacts(postingById("8206175"))).languageRequirements as AssessedLanguageRequirements)).toContain("nl REQUIRED ANY NATIVE_CATEGORY");
    // "Native in Mandarin with business proficiency in English": distinct levels.
    const adyen = described((await normalizedFacts(postingById("7764908"))).languageRequirements as AssessedLanguageRequirements);
    expect(adyen.find((item) => item.startsWith("zh"))).toMatch(/NATIVE_CATEGORY|native/);
    expect(adyen.find((item) => item.startsWith("en"))).not.toMatch(/NATIVE_CATEGORY|native/);
    // "Fluency in German (C1) and English": the scale level stays German's.
    const trivago = leavesOf(((await normalizedFacts(postingById("8937853002"))).languageRequirements as AssessedLanguageRequirements).expression);
    expect(trivago.find((item) => item.language === "de")!.proficiency).toMatchObject({ scale: "CEFR", level: "C1" });
    expect(trivago.find((item) => item.language === "en")!.proficiency.level).not.toBe("C1");
  });
});

describe("authentic corpus coverage", () => {
  it("reports unique postings separately from executed checks", () => {
    const profiles = authenticPostings.reduce((sum, posting) => sum + profilesFor(posting).length, 0);
    const summary = {
      postings: authenticPostings.length,
      employers: new Set(authenticPostings.map((posting) => posting.employer)).size,
      platforms: [...new Set(authenticPostings.map((posting) => posting.platform))].sort(),
      nonEnglish: authenticPostings.filter((posting) => postingVersions(posting.expected).length && !postingVersions(posting.expected).includes("en")).length,
      partialTranslations: authenticPostings.filter((posting) => posting.expected.partial).length,
      bilingual: authenticPostings.filter((posting) => posting.expected.postingLanguage.includes("+")).length,
      withQualifications: authenticPostings.filter((posting) => posting.expected.required.length + posting.expected.preferred.length + posting.expected.ambiguous.length > 0).length,
      profileChecks: profiles,
      deviations: authenticPostings.flatMap((posting) => posting.deviations.map((item) => `${posting.sourceJobId} ${item.kind}${item.profile ? ` ${item.profile}` : ""}`)),
    };
    console.log(JSON.stringify(summary));
    expect(summary.platforms).toEqual(["ashby", "greenhouse", "lever"]);
    expect(summary.bilingual).toBeGreaterThanOrEqual(2);
    expect(summary.nonEnglish).toBeGreaterThanOrEqual(6);
  });
});
