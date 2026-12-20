// WP2 Phase 0 (Codex WP2 reviews of 7e8df70, f10e70b and 8a844ae): the replayed
// specimen must be the specimen its citations locate, and all of its
// identifiers must name that one posting. Pairing an item's citations with a
// different posting, or keeping the listing ID while changing the URL, is
// rejected; the correct pairing is accepted. The altered inputs are
// diagnostic, not evidence.
import { describe, expect, it } from "vitest";
import { coverageEvidence, type EvidenceItem } from "../support/coverage-evidence";
import { expectations, replayBindingProblem } from "../support/field-coverage";

let evidence: EvidenceItem[] | null = null;
const own = async (key: string) => {
  evidence ??= await coverageEvidence();
  const item = expectations.items[key] ?? expectations.classItems[key]!;
  return evidence.find((entry) => `${entry.source}.${entry.path}` === key.split("#")[0] && entry.label === item.label)!.raw;
};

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
    const greenhouse = await own("greenhouse.API");
    expect(replayBindingProblem(expectations.items["greenhouse.API"]!, { ...greenhouse, sourceUrl: "https://job-boards.greenhouse.io/gitlab/jobs/9999999" })).toMatch(/conflicts with the specimen URL/);
  }, 300_000);

  it("compares listing IDs exactly: a truncated or longer ID is another posting (Codex, 8a844ae)", async () => {
    const greenhouse = await own("greenhouse.API");
    const item = expectations.items["greenhouse.API"]!;
    expect(replayBindingProblem(item, greenhouse)).toBeNull();
    // Codex's reproduction: the correct GitLab URL with the truncated ID.
    expect(replayBindingProblem(item, { ...greenhouse, externalId: "871617900" })).toMatch(/is not the specimen's listing ID "8716179002"/);
    expect(replayBindingProblem(item, { ...greenhouse, externalId: "87161790021" })).toMatch(/is not the specimen's listing ID/);
    expect(replayBindingProblem(item, { ...greenhouse, externalId: null })).toMatch(/is not the specimen's listing ID/);
    // A recorded listing ID that the cited specimen states only inside a
    // longer identifier does not name the specimen.
    const truncated = { ...item, expected: { ...item.expected, externalListingId: "871617900" } };
    expect(replayBindingProblem(truncated, { ...greenhouse, externalId: "871617900" })).toMatch(/is not stated by the cited specimen/);
  }, 300_000);

  it("rejects listing IDs that disagree with the specimen in each identifier form", async () => {
    const ashby = await own("ashby.EXT_A");
    expect(replayBindingProblem(expectations.items["ashby.EXT_A"]!, { ...ashby, externalId: "ashby:jobs.ashbyhq.com/ashby/00000000-0000-0000-0000-000000000000" })).toMatch(/is not the specimen's listing ID/);
    const himalayas = await own("himalayas.API");
    expect(replayBindingProblem(expectations.items["himalayas.API"]!, { ...himalayas, externalId: "https://himalayas.app/companies/other/jobs/other-role" })).toMatch(/is not the specimen's listing ID/);
    const fixd = await own("we-work-remotely.FEED#fixd");
    expect(replayBindingProblem(expectations.classItems["we-work-remotely.FEED#fixd"]!, fixd)).toBeNull();
    expect(replayBindingProblem(expectations.classItems["we-work-remotely.FEED#fixd"]!, { ...fixd, externalId: "https://weworkremotely.com/remote-jobs/new-law-business-model-solutions-engineer-customer-success" })).toMatch(/is not the specimen's listing ID/);
    // A recorded path-shaped or URL-valued ID that does not name the specimen URL.
    const lever = await own("lever.EXT_A");
    const leverItem = expectations.items["lever.EXT_A"]!;
    const wrongKey = "lever:jobs.lever.co/palantir/00000000-0000-0000-0000-000000000000";
    expect(replayBindingProblem({ ...leverItem, expected: { ...leverItem.expected, externalListingId: wrongKey } }, { ...lever, externalId: wrongKey })).toMatch(/does not name the specimen URL/);
    // The specimen's own URL changed to match a conflicting replay URL: the
    // cited specimen does not state it.
    const leverApi = await own("lever.API");
    const moved = { ...expectations.items["lever.API"]!, specimen: { ...expectations.items["lever.API"]!.specimen, url: "https://jobs.lever.co/other/11111111-2222-3333-4444-555555555555" } };
    expect(replayBindingProblem(moved, { ...leverApi, sourceUrl: moved.specimen.url })).toMatch(/not stated by the cited specimen/);
  }, 300_000);

  it("rejects a posting from another source cited as this one", async () => {
    const evidence = await coverageEvidence();
    const lever = evidence.find((entry) => entry.label === "lever:1345438c-ebfc-4fa5-b545-30c1414f317c")!;
    expect(replayBindingProblem(expectations.items["greenhouse.API"]!, lever.raw)).not.toBeNull();
    expect(replayBindingProblem(expectations.items["lever.API"]!, lever.raw)).toBeNull();
  }, 300_000);
});
