import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { extractExplicitCustomerSuccessFacts } from "../../domains/customer-success/src/extraction/explicit-facts";

// Defect A (December 1, 2026; cs-rules-v1.4): the evaluator's work
// arrangement is read from what the posting says of the position. A
// remote-first role whose office visits are optional is Remote; an incidental
// on-site or in-office mention (team gatherings, office lunches) is not an
// on-site arrangement. Legitimate on-site, hybrid, Unknown and conflicting
// readings are preserved.

function context(input: { title?: string | null; location?: string | null } = {}) {
  return {
    opportunity: {
      id: "opportunity",
      title: input.title ?? "Customer Success Manager",
      location: input.location ?? null,
      jobDescription: "",
      salaryText: null,
      salaryMin: null,
      salaryMax: null,
      currency: null,
      residencyRequirement: null,
      residencyRegions: [],
      sourceType: "MANUAL",
    },
    rawSources: [],
    provenance: [],
    domainData: {},
  } as never;
}

const arrangement = (text: string, input: Parameters<typeof context>[0] = {}) =>
  extractExplicitCustomerSuccessFacts(context(input), text).location;

describe("remote-first postings with an optional office", () => {
  it.each([
    "Standard Metrics is a remote-first company. Office visits are optional.\nWe host quarterly on-site team gatherings.",
    "We are a remote-first team; you can visit our New York office whenever you like. In-office lunches every Friday.",
    "This role is remote. Our office is optional, and we meet in person at an annual on-site retreat.",
  ])("reads Remote, never On-site, from %s", (text) => {
    const location = arrangement(text);
    expect(location.remoteStatus).toBe("REMOTE");
    expect(location.evidenceReferences.length).toBeGreaterThan(0);
  });

  it("cites the statement it read the arrangement from", () => {
    const facts = extractExplicitCustomerSuccessFacts(
      context(),
      "Our team gathers in-office twice a year for planning.\nThis role is remote.",
    );
    expect(facts.location.remoteStatus).toBe("REMOTE");
    const cited = facts.evidence.filter((record) => facts.location.evidenceReferences.includes(record.referenceId));
    expect(cited.map((record) => record.sourceText)).toContain("This role is remote.");
    // A separate record is added only when the location evidence does not
    // already quote the deciding statement.
    const separate = extractExplicitCustomerSuccessFacts(
      context(),
      "Applicants must reside in the United States.\nThis position is fully remote; office visits are optional.",
    );
    expect(separate.location.remoteStatus).toBe("REMOTE");
    expect(separate.evidence.find((record) => record.referenceId === "work-arrangement")).toMatchObject({ sourceField: "jobDescription" });
    expect(separate.location.evidenceReferences).toContain("work-arrangement");
  });

  it("reads the stated location", () => {
    expect(arrangement("Join our customer team.", { location: "Remote" }).remoteStatus).toBe("REMOTE");
  });
});

describe("classification controls", () => {
  it("keeps a stated on-site role On-site", () => {
    expect(arrangement("This is an on-site role in our Austin office, five days a week.").remoteStatus).toBe("ONSITE");
  });

  it("keeps a stated hybrid role Hybrid", () => {
    expect(arrangement("This is a hybrid role: three days a week in our office.").remoteStatus).toBe("HYBRID");
  });

  it("keeps a posting with no arrangement Unknown", () => {
    expect(arrangement("Great benefits and a fun team.").remoteStatus).toBe("UNKNOWN");
  });

  it("still counts a mandatory on-site statement found only by the keyword reading", () => {
    expect(arrangement("Candidates must work on-site at our Denver headquarters.").remoteStatus).toBe("ONSITE");
  });

  it("does not let an incidental on-site mention outweigh a remote statement in the keyword reading", () => {
    expect(arrangement("Remote-first company. We host on-site gatherings each quarter.").remoteStatus).toBe("REMOTE");
  });
});

// The exact Standard Metrics posting from the live acceptance run. It is job
// content kept outside the repository: set ACCEPTANCE_FIXTURE_DIR to the
// directory holding standard-metrics-posting.json ({ "title", "location",
// "jobDescription" } as the evaluator received them).
const fixtureDirectory = process.env.ACCEPTANCE_FIXTURE_DIR;
const postingPath = fixtureDirectory ? join(fixtureDirectory, "standard-metrics-posting.json") : null;

describe.skipIf(!postingPath || !existsSync(postingPath))("the exact Standard Metrics posting", () => {
  it("is Remote, so the work-arrangement hard filter no longer rejects it", () => {
    const posting = JSON.parse(readFileSync(postingPath!, "utf8")) as { title: string | null; location: string | null; jobDescription: string };
    const location = arrangement(posting.jobDescription, { title: posting.title, location: posting.location });
    expect(location.remoteStatus).toBe("REMOTE");
  });
});
