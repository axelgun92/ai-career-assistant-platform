import { describe, expect, it } from "vitest";
import {
  StageExecutionError,
  convertWithRejectedOutputDiagnostic,
  rejectedOutputDiagnosticMaxCharacters,
  rejectedOutputStructure,
} from "@ai-career/evaluation";

// Rejected-output diagnostic (December 1, 2026): structure only, bounded,
// never text.

describe("rejectedOutputStructure", () => {
  it("keeps keys, enum constants, numbers, booleans and identifiers under reference fields; replaces text by its length", () => {
    const structure = JSON.parse(
      rejectedOutputStructure({
        classification: "ESTABLISHED",
        explanation: "The team at Example Corp reports to the CRO.",
        score: 3,
        confirmed: true,
        missing: null,
        semanticImpact: {
          impact: "POSITIVE",
          affirmativeEvidenceReferences: ["cs-function", "jd:0:responsibility:3"],
          finding: "word",
        },
        evidenceIndexes: [1, 2],
        label: "cs-function",
        referenceId: "a value with spaces",
      }),
    );
    expect(structure).toEqual({
      classification: "ESTABLISHED",
      explanation: "<text:44>",
      score: 3,
      confirmed: true,
      missing: null,
      semanticImpact: {
        impact: "POSITIVE",
        affirmativeEvidenceReferences: ["cs-function", "jd:0:responsibility:3"],
        finding: "<text:4>",
      },
      evidenceIndexes: [1, 2],
      label: "<text:11>",
      referenceId: "<text:19>",
    });
  });

  it("is bounded in array length, depth and total size", () => {
    const items = JSON.parse(rejectedOutputStructure({ list: Array.from({ length: 40 }, (_, index) => index) })).list;
    expect(items).toHaveLength(26);
    expect(items.at(-1)).toBe("<+15 more>");
    let nested: unknown = "ESTABLISHED";
    for (let level = 0; level < 30; level += 1) nested = { next: nested };
    expect(rejectedOutputStructure(nested)).toContain('"<nested>"');
    const large = rejectedOutputStructure({
      groups: Array.from({ length: 25 }, () => Array.from({ length: 25 }, () => ({ classification: "ESTABLISHED" }))),
    });
    expect(large.length).toBeLessThanOrEqual(rejectedOutputDiagnosticMaxCharacters + "…(truncated)".length);
    expect(large.endsWith("…(truncated)")).toBe(true);
  });
});

describe("convertWithRejectedOutputDiagnostic", () => {
  it("keeps the code and non-retryability of a contract rejection and appends the structure", () => {
    const convert = () => {
      throw new StageExecutionError({ code: "SOME_CONTRACT_INVALID", message: "Rejected", retryable: false });
    };
    let thrown: unknown;
    try {
      convertWithRejectedOutputDiagnostic({ classification: "UNKNOWN", explanation: "secret" }, convert);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(StageExecutionError);
    expect(thrown).toMatchObject({ code: "SOME_CONTRACT_INVALID", retryable: false });
    expect((thrown as Error).message).toBe(
      'Rejected [rejected output structure: {"classification":"UNKNOWN","explanation":"<text:6>"}]',
    );
  });

  it("rethrows other errors unchanged and returns successful conversions", () => {
    const retryable = new StageExecutionError({ code: "X", message: "retry", retryable: true });
    expect(() => convertWithRejectedOutputDiagnostic({}, () => { throw retryable; })).toThrow(retryable);
    const plain = new Error("plain");
    expect(() => convertWithRejectedOutputDiagnostic({}, () => { throw plain; })).toThrow(plain);
    expect(convertWithRejectedOutputDiagnostic({}, () => 42)).toBe(42);
  });
});
