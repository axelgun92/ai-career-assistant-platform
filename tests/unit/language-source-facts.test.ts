// The three APIs that state a posting language (Greenhouse, SmartRecruiters,
// Workable) map it as corroboration only (Amendment L, L-D5; Language
// Eligibility Plan §7). Real adapter fixtures; nothing reaches the network.
import { describe, expect, it } from "vitest";
import { createRetrievedOpportunityNormalizer } from "@ai-career/normalization";
import { collectFixture } from "../support/adapter-fixture-harness";

const normalizer = createRetrievedOpportunityNormalizer();
const facts = (raw: { sourceMetadata?: Record<string, unknown> | null }) => (raw.sourceMetadata?.sourceFacts ?? {}) as Record<string, unknown>;

describe("posting-language source facts", () => {
  it.each(["greenhouse", "smartrecruiters", "workable"] as const)("%s maps the stated posting language and records it on jdLanguage", async (key) => {
    const listings = await collectFixture(key);
    expect(listings.length).toBeGreaterThan(0);
    for (const raw of listings) {
      expect(facts(raw).postingLanguage).toBe("en");
      const { opportunity, provenance } = await normalizer.normalize(raw);
      const jd = opportunity.jdLanguage as { structuredPostingLanguage: string | null };
      // coverage: greenhouse.API.jdLanguage.STRUCTURED_POSTING_LANGUAGE, smartrecruiters.API.jdLanguage.STRUCTURED_POSTING_LANGUAGE, workable.API.jdLanguage.STRUCTURED_POSTING_LANGUAGE
      expect(jd.structuredPostingLanguage).toBe("en");
      expect(provenance.filter((row) => row.fieldName === "jdLanguage").map((row) => row.sourceField).sort()).toEqual(["detector:jd-language", "source.postingLanguage"]);
    }
  });

  it("other adapters state no posting language (text only)", async () => {
    for (const key of ["lever", "ashby", "workday"] as const) {
      for (const raw of await collectFixture(key)) expect(facts(raw).postingLanguage).toBeUndefined();
    }
  });
});
