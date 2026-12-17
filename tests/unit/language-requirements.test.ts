// Shared professional language requirement reader (Amendment L; Language
// Eligibility Plan rev 2.1 §3.3). Real evidence only: GitLab 8860302002
// (Greenhouse fixture), iMerit 1939844 and 1944774 (Working Nomads fixture)
// and a French Welcome to the Jungle posting. The requirement classes are
// verified on authentic postings in language-authentic-postings.test.ts
// (approved December 17, 2026); the synthetic sentence rows were retired and
// remain in the repository history.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { LanguageRequirementNode } from "@ai-career/core";
import { detectJdLanguages, htmlToText, readLanguageRequirements } from "@ai-career/normalization";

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

describe("non-English content", () => {
  it("records non-English content as uninterpreted, with counterpart and language mentions", () => {
    const fr = readFileSync("tests/fixtures/real-evidence/language/wttj-fr-93cde265.txt", "utf8");
    const result = readLanguageRequirements(fr, detectJdLanguages(fr));
    const french = result.uninterpreted.find((entry) => entry.language === "fr" && entry.coverage === "COMPLETE");
    // coverage: *.*.languageRequirements.UNINTERPRETED_SIGNATURE
    expect(french?.mentions.languages).toEqual(expect.arrayContaining(["en", "fr"]));
  });
});
