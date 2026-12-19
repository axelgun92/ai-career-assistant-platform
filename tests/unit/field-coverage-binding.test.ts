// WP2 Phase 0 (Codex WP2 review of 7e8df70): the replayed specimen must be
// the specimen its citations locate. Pairing an item's citations with a
// different posting of the same source and path is rejected; the correct
// pairing is accepted. The swapped pairings are diagnostic, not evidence.
import { describe, expect, it } from "vitest";
import { coverageEvidence, type EvidenceItem } from "../support/coverage-evidence";
import { expectations, replayBindingProblem } from "../support/field-coverage";

describe("replay binding", () => {
  it("accepts each primary item's own replayed specimen and rejects every other posting of its source and path", async () => {
    const evidence = await coverageEvidence();
    let rejected = 0;
    for (const [key, item] of Object.entries(expectations.items)) {
      const block = (entry: EvidenceItem) => `${entry.source}.${entry.path}`;
      const own = evidence.find((entry) => block(entry) === key && entry.label === item.label)!;
      expect(replayBindingProblem(item, own.raw), key).toBeNull();
      for (const other of evidence.filter((entry) => block(entry) === key && entry.label !== item.label)) {
        // Manual entries of the same posting text are the same specimen.
        if ((other.raw.description ?? "") === (own.raw.description ?? "")) continue;
        expect(replayBindingProblem(item, other.raw), `${key} ← ${other.label}`).not.toBeNull();
        rejected += 1;
      }
    }
    expect(rejected).toBeGreaterThan(20);
  }, 300_000);

  it("rejects a posting from another source cited as this one", async () => {
    const evidence = await coverageEvidence();
    const lever = evidence.find((entry) => entry.label === "lever:1345438c-ebfc-4fa5-b545-30c1414f317c")!;
    expect(replayBindingProblem(expectations.items["greenhouse.API"]!, lever.raw)).not.toBeNull();
    expect(replayBindingProblem(expectations.items["lever.API"]!, lever.raw)).toBeNull();
  }, 300_000);
});
