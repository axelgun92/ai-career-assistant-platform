// WP2 Phase 0 (Codex WP2 reviews of 7e8df70 and f10e70b): the replayed
// specimen must be the specimen its citations locate, and all of its
// identifiers must name that one posting. Pairing an item's citations with a
// different posting, or keeping the listing ID while changing the URL, is
// rejected; the correct pairing is accepted. The altered inputs are
// diagnostic, not evidence.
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

  it("rejects a conflicting replay URL even when the listing ID still matches (Codex, f10e70b)", async () => {
    const evidence = await coverageEvidence();
    const own = (key: string) => evidence.find((entry) => `${entry.source}.${entry.path}` === key && entry.label === expectations.items[key]!.label)!.raw;
    const greenhouse = own("greenhouse.API");
    expect(replayBindingProblem(expectations.items["greenhouse.API"]!, { ...greenhouse, sourceUrl: "https://job-boards.greenhouse.io/gitlab/jobs/9999999" })).toMatch(/conflicts with the specimen URL/);
    // A URL-key listing ID that no longer matches its URL.
    const ashby = own("ashby.EXT_A");
    expect(replayBindingProblem(expectations.items["ashby.EXT_A"]!, { ...ashby, externalId: "ashby:jobs.ashbyhq.com/ashby/00000000-0000-0000-0000-000000000000" })).toMatch(/name different postings/);
    // A URL-valued listing ID naming another posting.
    const himalayas = own("himalayas.API");
    expect(replayBindingProblem(expectations.items["himalayas.API"]!, { ...himalayas, externalId: "https://himalayas.app/companies/other/jobs/other-role" })).toMatch(/name different postings/);
    // A plain listing ID the cited specimen does not state.
    const lever = own("lever.API");
    expect(replayBindingProblem(expectations.items["lever.API"]!, { ...lever, externalId: "lever:00000000-dead-beef-0000-000000000000" })).toMatch(/not in the cited specimen/);
    // The specimen's own URL changed to match a conflicting replay URL: the
    // cited specimen does not state it.
    const moved = { ...expectations.items["lever.API"]!, specimen: { ...expectations.items["lever.API"]!.specimen, url: "https://jobs.lever.co/other/11111111-2222-3333-4444-555555555555" } };
    expect(replayBindingProblem(moved, { ...lever, sourceUrl: moved.specimen.url })).toMatch(/not stated by the cited specimen/);
  }, 300_000);

  it("rejects a posting from another source cited as this one", async () => {
    const evidence = await coverageEvidence();
    const lever = evidence.find((entry) => entry.label === "lever:1345438c-ebfc-4fa5-b545-30c1414f317c")!;
    expect(replayBindingProblem(expectations.items["greenhouse.API"]!, lever.raw)).not.toBeNull();
    expect(replayBindingProblem(expectations.items["lever.API"]!, lever.raw)).toBeNull();
  }, 300_000);
});
