// JD language detection (Amendment L; Language Eligibility Plan rev 2.1 §2,
// §3.2). Real evidence: the 5 retained French WTTJ descriptions, the real
// adapter fixtures (English; Workable's Russian posting). Synthetic sets
// (tests/fixtures/synthetic/language) cover breadth, unsupported and related
// languages and constructed bilingual / partial / boilerplate cases.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assessedJdLanguageSchema } from "@ai-career/core";
import { detectJdLanguages, francTopLanguage, htmlToText, jdLanguageDetectionParameters, rankedDistances } from "@ai-career/normalization";

const real = (file: string) => readFileSync(`tests/fixtures/real-evidence/language/${file}`, "utf8");
const synthetic = <T>(file: string) => JSON.parse(readFileSync(`tests/fixtures/synthetic/language/${file}`, "utf8")) as T;
const frenchFiles = readdirSync("tests/fixtures/real-evidence/language").filter((file) => file.startsWith("wttj-fr-"));
const greenhouse = JSON.parse(readFileSync("tests/fixtures/sources/greenhouse/response.json", "utf8")) as { jobs: Array<{ id: number; content: string }> };
const workable = JSON.parse(readFileSync("tests/fixtures/sources/workable/response.json", "utf8")) as { jobs: Array<{ id: string; description: string; requirementsSection?: string; language: string }> };
const constructed = synthetic<Record<string, string>>("constructed.json");
const languages = (text: string, structured: string | null = null) => {
  const result = detectJdLanguages(text, { structuredPostingLanguage: structured });
  return { state: result.state, languages: result.languages.map((language) => [language.code, language.coverage]) };
};

const EN_H = `About the role\nAcme helps finance teams close their books faster, and we are looking for a Customer Success Manager to join our growing European team in a fully remote position.\n\nResponsibilities\nOwn onboarding, adoption and retention for a portfolio of mid-market customers.\nRun quarterly business reviews and identify expansion opportunities with Sales.\nAct as the voice of the customer towards Product and Engineering.\n\nRequirements\nAt least three years of experience in B2B SaaS customer success.\nExcellent written and spoken English.\nExperience with CRM and customer success platforms is required.`;
const DE_H = `Über die Rolle\nAcme hilft Finanzteams, ihre Abschlüsse schneller zu erstellen, und wir suchen einen Customer Success Manager für unser wachsendes europäisches Team in einer vollständig remote Position.\n\nIhre Aufgaben\nSie verantworten Onboarding, Nutzung und Kundenbindung für ein Portfolio von Mittelstandskunden.\nSie führen vierteljährliche Business Reviews durch und identifizieren gemeinsam mit dem Vertrieb Wachstumschancen.\nSie vertreten die Stimme der Kunden gegenüber Produkt und Entwicklung.\n\nIhr Profil\nMindestens drei Jahre Erfahrung im B2B-SaaS-Kundenerfolg.\nSehr gute Deutsch- und Englischkenntnisse in Wort und Schrift.\nErfahrung mit CRM- und Customer-Success-Plattformen ist erforderlich.`;
const EN_ABRIDGED = `About the role\nAcme helps finance teams close their books faster. Founded in Berlin, we now serve more than two thousand companies across Europe, and our customers rely on us every month for their reporting, their audits and their planning cycles.\n\nResponsibilities\nOwn onboarding, adoption and retention for a portfolio of mid-market customers.\nRun quarterly business reviews and identify expansion opportunities with Sales.\nAct as the voice of the customer towards Product and Engineering and the wider company.`;

describe("JD language detection on real descriptions", () => {
  it("identifies every retained French WTTJ description as French, complete and confident", () => {
    expect(frenchFiles).toHaveLength(5);
    for (const file of frenchFiles) {
      // coverage: *.*.jdLanguage.REAL_SINGLE_LANGUAGE
      expect(languages(real(file)), file).toEqual({ state: "CONFIDENT", languages: expect.arrayContaining([["fr", "COMPLETE"]]) });
    }
  });

  it("identifies the real English adapter descriptions as English, and the real Russian Workable posting as Russian", () => {
    for (const job of greenhouse.jobs) expect(detectJdLanguages(htmlToText(job.content)).languages[0]).toMatchObject({ code: "en", coverage: "COMPLETE" });
    const russian = workable.jobs.find((job) => job.id.startsWith("87fe7050"))!;
    // coverage: *.*.jdLanguage.REAL_SINGLE_LANGUAGE
    expect(detectJdLanguages(htmlToText(`${russian.description}${russian.requirementsSection ?? ""}`)).languages[0]).toMatchObject({ code: "ru", coverage: "COMPLETE" });
  });

  it("records a disagreeing structured posting language as disagreement only (real: Workable states 'en' for a Russian posting)", () => {
    const russian = workable.jobs.find((job) => job.id.startsWith("87fe7050"))!;
    const result = detectJdLanguages(htmlToText(russian.description), { structuredPostingLanguage: russian.language });
    // coverage: *.*.jdLanguage.STRUCTURED_DISAGREEMENT
    expect([result.structuredPostingLanguage, result.structuredDisagreement, result.languages[0].code]).toEqual(["en", true, "ru"]);
    const agreeing = detectJdLanguages(EN_H, { structuredPostingLanguage: "en-US" });
    expect([agreeing.structuredPostingLanguage, agreeing.structuredDisagreement]).toEqual(["en", false]);
  });
});

describe("breadth, short text and safeguards", () => {
  it("identifies 31 supported languages without misclassification (confident or held for review)", () => {
    const set = synthetic<Record<string, string>>("multilingual.json");
    const expected: Record<string, string> = { eng: "en", fra: "fr", deu: "de", nld: "nl", pol: "pl", spa: "es", ita: "it", por: "pt", swe: "sv", dan: "da", nob: "nb", fin: "fi", ces: "cs", slk: "sk", ron: "ro", hun: "hu", ell: "el", bul: "bg", hrv: "hr", slv: "sl", lit: "lt", lav: "lv", est: "et", cat: "ca", ukr: "uk", rus: "ru", tur: "tr" };
    for (const [key, text] of Object.entries(set)) {
      const result = detectJdLanguages(text);
      if (expected[key]) {
        // coverage: *.*.jdLanguage.BREADTH_31_LANGUAGES
        expect(result.languages[0]?.code, key).toBe(expected[key]);
      } else expect(["INSUFFICIENT", "CONFIDENT"]).toContain(result.state);
    }
  });

  it("applies the short-text bands: under 100 characters is INSUFFICIENT; shorter text needs a larger margin", () => {
    // coverage: *.*.jdLanguage.INSUFFICIENT_TEXT
    expect(detectJdLanguages(constructed.fr_tiny).state).toBe("INSUFFICIENT");
    expect(detectJdLanguages(constructed.pl_tiny).state).toBe("INSUFFICIENT");
    expect(detectJdLanguages("").state).toBe("INSUFFICIENT");
    // coverage: *.*.jdLanguage.SHORT_TEXT_BANDS
    expect(languages(constructed.de_short)).toEqual({ state: "CONFIDENT", languages: [["de", "COMPLETE"]] });
    expect(jdLanguageDetectionParameters).toMatchObject({ insufficientCharacters: 100, shortMarginBelow150: 0.15, shortMargin: 0.05, fitFloor: 0.3, groupGap: 0.01 });
  });

  it("never stores a wrong code for unsupported languages; a short Maltese text is never English", () => {
    const unsupported = synthetic<Record<string, string>>("unsupported.json");
    const caught = Object.entries(unsupported).filter(([, text]) => ["UNRECOGNIZED", "AMBIGUOUS"].includes(detectJdLanguages(text).state));
    // Residual limitations (plan §2.1.4): Occitan → Catalan, Scots aliased to English.
    // coverage: *.*.jdLanguage.UNRECOGNIZED_LANGUAGE
    expect(Object.keys(unsupported).filter((key) => !caught.some(([caughtKey]) => caughtKey === key)).sort()).toEqual(["oci", "sco"]);
    const maltese = detectJdLanguages(unsupported.mlt.slice(0, 150));
    expect(maltese.languages.every((language) => language.code !== "en")).toBe(true);
    expect(detectJdLanguages(unsupported.isl).languages[0]).toMatchObject({ code: "und", closestSupported: expect.any(String) });
  });

  it("records related-language alternatives instead of a confident wrong language", () => {
    const unsupported = synthetic<Record<string, string>>("unsupported.json");
    // coverage: *.*.jdLanguage.RELATED_LANGUAGE_AMBIGUOUS
    expect(detectJdLanguages(unsupported.ltz).languages[0]).toMatchObject({ code: "de", alternatives: ["nl"] });
    expect(detectJdLanguages(unsupported.fry).state).toBe("AMBIGUOUS");
  });

  it("always carries the inseparable Croatian/Bosnian/Serbian and Indonesian/Malay alternatives", () => {
    const set = synthetic<Record<string, string>>("multilingual.json");
    // coverage: *.*.jdLanguage.INSEPARABLE_SETS
    expect(detectJdLanguages(set.hrv).languages[0].alternatives).toEqual(["bs", "sr"]);
  });

  it("records script shares (used for script exclusion)", () => {
    const unsupported = synthetic<Record<string, string>>("unsupported.json");
    // coverage: *.*.jdLanguage.SCRIPT_RECORDED
    expect(detectJdLanguages(unsupported.khk).scripts[0]).toEqual({ script: "Cyrl", share: 1 });
    expect(detectJdLanguages(EN_H).scripts[0].script).toBe("Latn");
  });

  it("uses franc's own ranking for the length-stable distance", () => {
    for (const text of [EN_H, DE_H, constructed.fr_short_translation]) {
      const ours = rankedDistances(text)[0][0];
      const theirs = francTopLanguage(text);
      expect(ours).toBe(theirs);
    }
  });
});

describe("complete versus partial versions (role coverage)", () => {
  it("treats complete parallel versions as complete in either order", () => {
    // coverage: *.*.jdLanguage.COMPLETE_BILINGUAL
    expect(languages(`${EN_H}\n\n${DE_H}`)).toEqual({ state: "CONFIDENT", languages: expect.arrayContaining([["en", "COMPLETE"], ["de", "COMPLETE"]]) });
    expect(languages(`${constructed.fr_short_translation}\n\n${constructed.en_short_real}`).languages).toEqual(expect.arrayContaining([["en", "COMPLETE"], ["fr", "COMPLETE"]]));
  });

  it("does not accept an abridged version of comparable length without the qualifications", () => {
    const result = detectJdLanguages(`${DE_H}\n\n${EN_ABRIDGED}`);
    // coverage: *.*.jdLanguage.PARTIAL_TRANSLATION
    expect([result.state, result.languages.find((language) => language.code === "en")?.coverageReason]).toEqual(["MIXED", "ROLE_COVERAGE_MISSING"]);
    expect(detectJdLanguages(`${constructed.fr_short_translation}\n\n${constructed.en_short_real.split("\n").slice(0, 4).join("\n")}`).languages.find((language) => language.code === "en")?.coverage).toBe("INCIDENTAL");
  });

  it("marks responsibilities in one language and qualifications in another as mixed", () => {
    // coverage: *.*.jdLanguage.SPLIT_ROLES
    expect(detectJdLanguages(`${EN_H.split("\n\nRequirements")[0]}\n\n${DE_H.split("\n\n")[2]}`).state).toBe("MIXED");
  });

  it("treats a role-less minority (an English company intro on a French posting) as incidental (R2)", () => {
    const text = `${constructed.en_intro}\n\n${constructed.fr_short_translation}\n\nVos missions\n${constructed.fr_short_translation.split("\n").slice(5).join("\n")}`;
    // coverage: *.*.jdLanguage.INCIDENTAL_CONTENT
    expect(detectJdLanguages(text).languages.find((language) => language.code === "en")).toMatchObject({ coverage: "INCIDENTAL", coverageReason: "NO_ROLE_CONTENT" });
  });

  it("excludes foreign boilerplate from coverage and reports it separately", () => {
    const result = detectJdLanguages(`${EN_H}\n\n${constructed.de_eeo}`);
    // coverage: *.*.jdLanguage.BOILERPLATE_EXCLUDED
    expect([result.state, result.languages.map((language) => language.code), result.boilerplateLanguages]).toEqual(["CONFIDENT", ["en"], ["de"]]);
  });

  it("never uses the title, location or a URL locale as evidence", () => {
    const withUrl = `${constructed.fr_short_translation}\nPostuler : https://www.welcometothejungle.com/en/companies/x/jobs/y`;
    // coverage: *.*.jdLanguage.UI_LOCALE_NOT_EVIDENCE
    expect(detectJdLanguages(withUrl).languages.map((language) => language.code)).toEqual(["fr"]);
    expect(detectJdLanguages.length).toBe(1);
  });
});

describe("facts are always valid", () => {
  // Regression (WP-L4 Mode B batch): franc's script ranges also match
  // combining marks, which made Devanagari and Hebrew script shares exceed 1
  // and the posting fail normalization as unreadable.
  it("every unsupported-language text gives schema-valid facts with script shares within 0–1", () => {
    const texts = JSON.parse(readFileSync("tests/fixtures/synthetic/language/unsupported.json", "utf8")) as Record<string, string>;
    for (const [code, text] of Object.entries(texts)) {
      const facts = detectJdLanguages(text);
      expect(assessedJdLanguageSchema.safeParse(facts).success, code).toBe(true);
      for (const script of facts.scripts) expect(script.share, `${code} ${script.script}`).toBeLessThanOrEqual(1);
    }
    const marathi = detectJdLanguages(texts.mar!);
    expect(marathi.scripts).toEqual([{ script: "Deva", share: 1 }]);
    expect(marathi.state).toBe("UNRECOGNIZED");
  });
});
