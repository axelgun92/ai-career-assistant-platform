// Shared professional language requirement reader (Amendment L; Language
// Eligibility Plan rev 2.1 §3.3, approved R3). Real evidence: GitLab
// 8860302002 (Greenhouse fixture), iMerit 1939844 and 1944774 (Working Nomads
// fixture), Himalayas (fixture). Other classes are synthetic sentences
// (approved deferrals, Q-L6).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { LanguageRequirementNode } from "@ai-career/core";
import { detectJdLanguages, htmlToText, languageMentions, readLanguageRequirements } from "@ai-career/normalization";

const BASE = `About the role
Acme helps finance teams close their books faster, and we are looking for a Customer Success Manager to join our growing team in a fully remote position.
You will own onboarding, adoption and retention for a portfolio of mid-market customers, run quarterly business reviews and partner with Sales on expansion.`;
const read = (sentence: string, heading = "Details") => {
  const text = `${BASE}\n\n${heading}\n${sentence}`;
  return readLanguageRequirements(text, detectJdLanguages(text));
};
const show = (node: LanguageRequirementNode | null): string => {
  if (!node) return "none";
  if (node.type === "LANGUAGE") {
    const p = node.proficiency;
    const level = p.source === "SCALE" ? `${p.scale}/${p.level}` : p.source === "EMPLOYER_TERM" ? `term/${p.term}${p.mapping === "UNMAPPED" ? "?" : ""}` : p.source;
    return `${node.language}:${node.strength}:${node.basis}:${level}${node.modality !== "ANY" ? `:${node.modality}` : ""}${node.condition ? ":COND" : ""}`;
  }
  if (node.type === "UNCERTAIN") return `UNCERTAIN(${node.reason})[${node.readings.map(show).join(" | ")}]`;
  return `${node.type}(${node.children.map(show).join(", ")})`;
};
const expression = (sentence: string, heading?: string) => {
  const result = read(sentence, heading);
  const root = result.expression;
  // A single statement is the root's only child.
  return show(root && root.type === "ALL_OF" && root.children.length === 1 ? root.children[0] : root);
};
const notes = (sentence: string) => read(sentence).notes.map((note) => `${note.kind}:${note.language}`);

describe("real requirement evidence", () => {
  it("reads GitLab's mandatory French requirement in an English posting", () => {
    const job = (JSON.parse(readFileSync("tests/fixtures/sources/greenhouse/response.json", "utf8")) as { jobs: Array<{ id: number; content: string }> }).jobs.find((item) => item.id === 8860302002)!;
    const text = htmlToText(job.content)!;
    const result = readLanguageRequirements(text, detectJdLanguages(text));
    // coverage: *.*.languageRequirements.MANDATORY
    expect(show(result.expression)).toContain("fr:REQUIRED:EXPLICIT:term/fluent");
  });

  it("reads iMerit's alternatives over languages, with the shared level", () => {
    const job = (JSON.parse(readFileSync("tests/fixtures/sources/working-nomads/response.json", "utf8")) as Array<{ url: string; description: string }>).find((item) => item.url.includes("1939844"))!;
    const text = htmlToText(job.description) ?? job.description;
    const result = readLanguageRequirements(text, detectJdLanguages(text));
    const root = result.expression!;
    const anyOf = root.type === "ANY_OF" ? root : root.type === "ALL_OF" ? root.children.find((child) => child.type === "ANY_OF") : undefined;
    // coverage: *.*.languageRequirements.ANY_OF_REAL
    expect(anyOf && anyOf.type === "ANY_OF" ? anyOf.children.map((child) => (child.type === "LANGUAGE" ? child.language : child.type)).sort() : null).toEqual(["fa", "km", "mt", "my", "sl"]);
  });

  it("reads written-and-spoken English as modality BOTH", () => {
    const job = (JSON.parse(readFileSync("tests/fixtures/sources/working-nomads/response.json", "utf8")) as Array<{ url: string; description: string }>).find((item) => item.url.includes("1944774"))!;
    const text = htmlToText(job.description) ?? job.description;
    const result = readLanguageRequirements(text, detectJdLanguages(text));
    // coverage: *.*.languageRequirements.MODALITY_BOTH_REAL
    expect(show(result.expression)).toContain("en:REQUIRED:EXPLICIT:term/fluent:BOTH");
  });
});

describe("requirement classes", () => {
  it("levels: CEFR, ILR, ILR names and ACTFL with the original level preserved", () => {
    // coverage: *.*.languageRequirements.MINIMUM_LEVEL_SCALES
    expect(expression("French at B2 level or above is required.")).toBe("fr:REQUIRED:EXPLICIT:CEFR/B2");
    expect(expression("Working proficiency in Spanish (ILR 3) is required.")).toBe("es:REQUIRED:EXPLICIT:ILR/3");
    expect(expression("ACTFL Advanced High Spanish speaking proficiency required.")).toBe("es:REQUIRED:EXPLICIT:ACTFL/ADVANCED_HIGH:SPOKEN");
    expect(expression("Full professional proficiency in German is required.")).toBe("de:REQUIRED:EXPLICIT:ILR_NAMED/FULL_PROFESSIONAL");
    expect(read("French at B2 level or above is required.").expression).toMatchObject({ children: [{ proficiency: { minimum: true, stated: expect.stringContaining("B2") } }] });
  });

  it("native is a category; near-native is not native; bilingual maps to ILR 5", () => {
    // coverage: *.*.languageRequirements.NATIVE_CATEGORY
    expect(expression("Native English speaker required.")).toBe("en:REQUIRED:EXPLICIT:NATIVE_CATEGORY");
    expect(expression("Near-native German is required.")).toBe("de:REQUIRED:EXPLICIT:term/near-native");
    expect(expression("Bilingual French is required.")).toBe("fr:REQUIRED:EXPLICIT:term/bilingual");
  });

  it("employer terms keep their own meaning; vague terms stay unmapped", () => {
    // coverage: *.*.languageRequirements.EMPLOYER_TERMS
    expect(expression("Excellent German is required.")).toBe("de:REQUIRED:EXPLICIT:term/excellent");
    expect(expression("Advanced German is required.")).toBe("de:REQUIRED:EXPLICIT:term/advanced");
    expect(expression("Fluent German required.")).toBe("de:REQUIRED:EXPLICIT:term/fluent");
    expect(expression("Strong German is required.")).toBe("de:REQUIRED:EXPLICIT:term/strong?");
  });

  it("preferred, optional and explicitly unnecessary languages", () => {
    // coverage: *.*.languageRequirements.PREFERRED_OPTIONAL
    expect(expression("Dutch is a plus.")).toBe("nl:PREFERRED:EXPLICIT:UNSPECIFIED");
    expect(expression("Polish is desirable.")).toBe("pl:PREFERRED:EXPLICIT:UNSPECIFIED");
    expect(expression("German skills are a plus.", "Nice to have")).toBe("de:PREFERRED:EXPLICIT:UNSPECIFIED");
    // coverage: *.*.languageRequirements.NOT_REQUIRED
    expect(expression("German is not required for this role.")).toBe("de:NOT_REQUIRED:EXPLICIT:UNSPECIFIED");
  });

  it("simultaneous, alternative and nested requirements (the Amendment L1 example)", () => {
    // coverage: *.*.languageRequirements.ALL_OF
    expect(expression("English and German are required.")).toBe("ALL_OF(en:REQUIRED:EXPLICIT:UNSPECIFIED, de:REQUIRED:EXPLICIT:UNSPECIFIED)");
    expect(expression("English or German is required.")).toBe("ANY_OF(en:REQUIRED:EXPLICIT:UNSPECIFIED, de:REQUIRED:EXPLICIT:UNSPECIFIED)");
    expect(expression("English required; Polish desirable.")).toBe("ALL_OF(en:REQUIRED:EXPLICIT:UNSPECIFIED, pl:PREFERRED:EXPLICIT:UNSPECIFIED)");
    // coverage: *.*.languageRequirements.NESTED_L1
    expect(expression("Native English and written French at B2 level are required, or professional German is accepted instead of French.")).toBe(
      "ALL_OF(en:REQUIRED:EXPLICIT:NATIVE_CATEGORY, ANY_OF(fr:REQUIRED:EXPLICIT:CEFR/B2:WRITTEN, de:REQUIRED:EXPLICIT:term/professional))",
    );
  });

  it("company working language is a note; role working language is a requirement", () => {
    // coverage: *.*.languageRequirements.COMPANY_WORKING_LANGUAGE
    expect([expression("Our working language is English."), notes("Our working language is English.")]).toEqual(["none", ["COMPANY_WORKING_LANGUAGE:en"]]);
    expect(notes("We are an English-speaking company with offices in Berlin.")).toEqual(["COMPANY_WORKING_LANGUAGE:en"]);
    // coverage: *.*.languageRequirements.ROLE_WORKING_LANGUAGE
    expect(expression("All work in this position is conducted in German.")).toBe("de:REQUIRED:ROLE_WORKING_LANGUAGE:UNSPECIFIED");
    expect(expression("You will work exclusively in French with our clients.")).toBe("fr:REQUIRED:ROLE_WORKING_LANGUAGE:UNSPECIFIED");
  });

  it("a language as the medium of a duty is required; the customers' nationality is not", () => {
    // coverage: *.*.languageRequirements.CUSTOMER_FACING_DUTY
    expect(expression("Must speak German to support assigned DACH customers.")).toBe("de:REQUIRED:DUTY:UNSPECIFIED");
    expect(expression("You will support German customers in English.")).toBe("en:REQUIRED:DUTY:UNSPECIFIED");
    // P8 correction 3: a "when" clause restricts when a requirement applies,
    // so this preference is conditional; it is a preference either way, so
    // the approved outcome (rev 2.1 §6.4: Compatible) is unchanged.
    expect(expression("German is preferred when supporting DACH customers.")).toBe("de:PREFERRED:DUTY:UNSPECIFIED:COND");
  });

  // Product owner, December 16, 2026 (supersedes R3, which made a duty to a
  // language-speaking population a mandatory requirement): a population
  // served never establishes a requirement, as a duty or in a condition.
  it("a language-speaking population served is not a requirement; an explicit medium still is", () => {
    // coverage: *.*.languageRequirements.SPEAKER_POPULATION_DUTY
    expect([expression("Support our German-speaking customers."), notes("Support our German-speaking customers.")]).toEqual(["none", ["NATIONALITY_OR_GEOGRAPHY:de"]]);
    expect([expression("Our company serves German-speaking markets."), notes("Our company serves German-speaking markets.")]).toEqual(["none", ["NATIONALITY_OR_GEOGRAPHY:de"]]);
    expect(expression("Support German-speaking customers in English.")).toBe("en:REQUIRED:DUTY:UNSPECIFIED");
    expect(expression("You may occasionally be assigned German-speaking customers.")).toBe("none");
    expect(expression("You will support German-speaking customers; French is required.")).toBe("fr:REQUIRED:DUTY:UNSPECIFIED");
  });

  it("a conditional requirement keeps its condition's wording for display", () => {
    const result = read("If assigned to the DACH region, fluent German is required.");
    // Policy of December 15, 2026: a condition attached to a mandatory requirement never decides eligibility; the wording is kept, no scope is interpreted.
    // coverage: *.*.languageRequirements.CONDITIONAL_ASSIGNMENT
    expect(result.expression).toMatchObject({ children: [{ language: "de", strength: "REQUIRED", condition: { text: "If assigned to the DACH region", sourceApplicability: "UNDETERMINED" } }] });
  });

  it("geography, nationality, markets and headquarters never become requirements", () => {
    // coverage: *.*.languageRequirements.GEOGRAPHY_NATIONALITY
    expect([expression("You will manage our German accounts."), notes("You will manage our German accounts.")]).toEqual(["none", ["NATIONALITY_OR_GEOGRAPHY:de"]]);
    expect(notes("You will be part of our French team.")).toEqual(["NATIONALITY_OR_GEOGRAPHY:fr"]);
    expect(notes("Experience selling into the Polish market.")).toEqual(["NATIONALITY_OR_GEOGRAPHY:pl"]);
    expect(expression("You will support customers throughout Germany.")).toBe("none");
    expect(expression("Our headquarters are in Germany.")).toBe("none");
    expect(expression("Our platform is available in German and French.")).toBe("none");
  });

  it("keeps ambiguity and conflict as UNCERTAIN nodes that cannot be bypassed", () => {
    // coverage: *.*.languageRequirements.AMBIGUOUS_UNPARSED
    expect(expression("Excellent written and spoken English.")).toBe("UNCERTAIN(AMBIGUOUS_STRENGTH)[en:REQUIRED:EXPLICIT:term/excellent:BOTH | en:PREFERRED:EXPLICIT:term/excellent:BOTH]");
    const conflict = read("German is required.\nGerman is a plus.");
    // coverage: *.*.languageRequirements.CONFLICT
    expect([conflict.summary, show(conflict.expression)]).toEqual(["CONFLICTING", "UNCERTAIN(CONFLICT)[de:REQUIRED:EXPLICIT:UNSPECIFIED | de:PREFERRED:EXPLICIT:UNSPECIFIED]"]);
  });

  it("reads requirements inside boilerplate sections", () => {
    const text = `${BASE}\n\nWhat we offer\nCompetitive benefits and a flexible schedule. Fluent German is required for this role.`;
    const result = readLanguageRequirements(text, detectJdLanguages(text));
    // coverage: *.*.languageRequirements.BOILERPLATE_REQUIREMENT
    expect([show(result.expression), result.evidence[0]?.section]).toEqual(["ALL_OF(de:REQUIRED:EXPLICIT:term/fluent)", "BOILERPLATE"]);
  });

  it("records non-English content as uninterpreted, with counterpart and language mentions", () => {
    const fr = readFileSync("tests/fixtures/real-evidence/language/wttj-fr-93cde265.txt", "utf8");
    const result = readLanguageRequirements(fr, detectJdLanguages(fr));
    const french = result.uninterpreted.find((entry) => entry.language === "fr" && entry.coverage === "COMPLETE");
    // coverage: *.*.languageRequirements.UNINTERPRETED_SIGNATURE
    expect(french?.mentions.languages).toEqual(expect.arrayContaining(["en", "fr"]));
    expect(languageMentions("Sehr gute Deutsch- und Englischkenntnisse in Wort und Schrift.", "de")).toEqual({ languages: ["de", "en"], cefrLevels: [] });
    expect(languageMentions("Anglais courant et allemand niveau B2 exigés.", "fr")).toEqual({ languages: ["de", "en"], cefrLevels: ["B2"] });
  });
});
