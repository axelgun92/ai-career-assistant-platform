// LV2 detector gate: the pinned 75-document real corpus used on December 7,
// 2026 to choose and tune the posting-language detector (franc 6.2.0).
// The corpus was recovered byte-for-byte from the original research
// workspace; see tests/fixtures/real-evidence/language/lv2/README.md.
//
// This is a detector gate only. Passing it says nothing about how the
// professional language requirements inside these postings are interpreted;
// that is covered by the requirement-interpretation evidence set.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { detectJdLanguages } from "../../packages/normalization/src/language-detection";

type Doc = { id: string; kind: string; truth: string | null; text: string };
type ManifestEntry = { id: string; kind: string; expectedLanguage: string; sha256: string; characters: number };
type Manifest = { evidence: string; sha256OfCorpus: string; documents: ManifestEntry[] };

const dir = "tests/fixtures/real-evidence/language/lv2";
const corpusBytes = gunzipSync(readFileSync(`${dir}/corpus-docs.json.gz`));
const docs = JSON.parse(corpusBytes.toString("utf8")) as Doc[];
const manifest = JSON.parse(readFileSync(`${dir}/manifest.json`, "utf8")) as Manifest;
const iso: Record<string, string> = { eng: "en", fra: "fr", rus: "ru" };
const sha256 = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");

describe("LV2 pinned real corpus", () => {
  it("is the original 75-document corpus, unmodified", () => {
    expect(manifest.evidence).toBe("real");
    expect(sha256(corpusBytes)).toBe(manifest.sha256OfCorpus);
    expect(docs).toHaveLength(75);
    expect(docs.filter((doc) => doc.kind === "real-acceptance")).toHaveLength(26);
    expect(docs.filter((doc) => doc.kind === "real-fixture")).toHaveLength(49);
    expect(manifest.documents.map((entry) => entry.id)).toEqual(docs.map((doc) => doc.id));
    for (const [index, doc] of docs.entries()) {
      expect(sha256(doc.text), doc.id).toBe(manifest.documents[index]!.sha256);
      expect([...doc.text].length, doc.id).toBe(manifest.documents[index]!.characters);
    }
  });

  it("keeps the original labels: 69 English, 5 French, 1 Russian", () => {
    const counts: Record<string, number> = {};
    for (const entry of manifest.documents) counts[entry.expectedLanguage] = (counts[entry.expectedLanguage] ?? 0) + 1;
    expect(counts).toEqual({ eng: 69, fra: 5, rus: 1 });
    for (const [index, doc] of docs.entries()) {
      // Original run3.mjs rule: recorded truth, else Russian for the one
      // Workable posting, else English.
      const original = doc.truth ?? (doc.id.includes("87fe7050") ? "rus" : "eng");
      expect(manifest.documents[index]!.expectedLanguage, doc.id).toBe(original);
    }
  });

  it.each(docs.map((doc, index) => [doc.id, doc, manifest.documents[index]!] as const))(
    "%s: the production detector is confident and finds exactly the expected complete version",
    (_id, doc, entry) => {
      const result = detectJdLanguages(doc.text);
      const expected = iso[entry.expectedLanguage];
      // coverage: *.*.jdLanguage.DETECTOR_REAL_CORPUS
      expect({
        state: result.state,
        complete: result.languages.filter((language) => language.coverage === "COMPLETE").map((language) => language.code),
      }).toEqual({ state: "CONFIDENT", complete: [expected] });
    },
  );
});
