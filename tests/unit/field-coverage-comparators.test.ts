// WP2 Phase 0 (Codex WP2 reviews of 0303600 and 7e8df70): the field
// comparators accept the representations the contract permits and reject
// materially wrong or incomplete values. Every input here is a diagnostic
// value for testing a comparator, never evidence of a posting.
import { describe, expect, it } from "vitest";
import { amountsOf, difference, equals, placesOf, postingUnits, unitsProblem } from "../support/field-coverage";

const salesforceTiers = [
  { label: "Other locations", minimum: 123100, maximum: 227000, currency: "USD" },
  { label: "California, New York, Boston, Chicago, Seattle, Washington DC", minimum: 147400, maximum: 247900, currency: "USD" },
];

describe("salary text: the whole compensation statement, not just its numbers", () => {
  const authored = ["The typical base salary range for this position is $123,100 - $227,000 annually.", "In California and New York, the base pay range for this role in those locations is $147,400 - $247,900 per year."];
  it("accepts the same statements with other separators, spacing, dash and quote styles", () => {
    expect(equals("salaryText", "The typical base salary range for this position is $123,100 – $227,000 annually. / In California and New York, the base pay range for this role in those locations is $147,400 — $247,900 per year", authored)).toBe(true);
  });
  it("rejects a different currency, pay period, basis or region with the same numbers (Codex)", () => {
    expect(equals("salaryText", authored.join(" / ").replace("$123,100 - $227,000", "CAD 123,100 - CAD 227,000"), authored)).toBe(false);
    expect(equals("salaryText", authored.join(" / ").replace("annually", "monthly"), authored)).toBe(false);
    expect(equals("salaryText", authored.join(" / ").replace("typical base salary range", "typical OTE range"), authored)).toBe(false);
    expect(equals("salaryText", authored.join(" / ").replace("In California and New York", "In Texas and Florida"), authored)).toBe(false);
    expect(equals("salaryText", authored.join(" / ").replace("base salary range", "total compensation range"), authored)).toBe(false);
  });
  it("rejects a missing statement or an added amount", () => {
    expect(equals("salaryText", authored[0], authored)).toBe(false);
    expect(equals("salaryText", `${authored.join(" / ")} Plus a $20,000 signing bonus.`, authored)).toBe(false);
  });
  it("reads a K/k suffix stated once for a range on both ends, as the production parser does (Codex)", () => {
    for (const form of ["$45K–$60K", "$45k–$60k", "$45–60K", "$45–60k", "$45,000–$60,000", "$45 - 60k"]) expect(amountsOf(form), form).toEqual([45000, 60000]);
    expect(amountsOf("Pay Rate: $40.87–$45.67 ($85,000 – $95,000 / annualized)")).toEqual([40.87, 45.67, 85000, 95000]);
    expect(amountsOf("Zone 1 and Zone 2; (4) hours")).toEqual([]);
  });
});

describe("places: complete geographic units and their associations", () => {
  it("accepts the same places as alternatives in another order, and recognized abbreviations", () => {
    expect(equals("location", "Boston, Massachusetts; Portland, Oregon", "Portland, Oregon; Boston, Massachusetts")).toBe(true);
    expect(equals("location", "Portland, OR; Boston, MA", "Portland, Oregon; Boston, Massachusetts")).toBe(true);
    expect(equals("location", "Toronto, ON, Canada", "Toronto, Ontario, Canada")).toBe(true);
    expect(equals("location", "Sunnyvale, CA, USA", "Sunnyvale, California, United States")).toBe(true);
    expect(equals("location", "Remote (Japan, Singapore, Australia)", "Remote (Australia, Singapore, Japan)")).toBe(true);
    expect(equals("location", "austin,  texas metropolitan area", "Austin, Texas Metropolitan Area")).toBe(true);
  });
  it("rejects swapped city–state associations, other places, missing places and lost qualifiers (Codex)", () => {
    expect(equals("location", "Portland, Maine; Boston, Oregon", "Portland, Oregon; Boston, Maine")).toBe(false);
    expect(equals("location", "Portland, Maine, Boston, Oregon", "Portland, Oregon, Boston, Maine")).toBe(false);
    expect(equals("location", "Austin, Minnesota", "Austin, Texas Metropolitan Area")).toBe(false);
    expect(equals("location", "Remote (Japan, Singapore)", "Remote (Australia, Singapore, Japan)")).toBe(false);
    expect(equals("location", "Japan, Singapore, Australia", "Remote (Australia, Singapore, Japan)")).toBe(false);
    expect(equals("location", "United States", "United States, excluding California")).toBe(false);
    expect(equals("location", "Austin, Austin, Texas, United States", "Remote (United States)")).toBe(false);
  });
  it("keeps a city with its state inside a list of alternatives", () => {
    expect(placesOf("Portland, Oregon; Boston, Maine")).not.toEqual(placesOf("Portland, Maine; Boston, Oregon"));
  });
});

describe("compensation tiers: same places, amounts and currency, in order", () => {
  it("rejects swapped place associations inside a tier label with unchanged amounts (Codex)", () => {
    const tiers = [{ label: "Portland, Oregon; Boston, Maine", minimum: 90000, maximum: 110000, currency: "USD" }];
    expect(equals("compensationTiers", [{ ...tiers[0]!, label: "Portland, Maine; Boston, Oregon" }], tiers)).toBe(false);
    expect(equals("compensationTiers", [{ ...tiers[0]!, label: "Boston, Maine; Portland, Oregon" }], tiers)).toBe(true);
  });
  it("rejects a label naming fewer places, reordered tiers, other amounts or currency", () => {
    expect(equals("compensationTiers", [salesforceTiers[0], { ...salesforceTiers[1]!, label: "California only" }], salesforceTiers)).toBe(false);
    expect(equals("compensationTiers", [salesforceTiers[0], { ...salesforceTiers[1]!, label: "California" }], salesforceTiers)).toBe(false);
    expect(equals("compensationTiers", [salesforceTiers[1], salesforceTiers[0]], salesforceTiers)).toBe(false);
    expect(equals("compensationTiers", [salesforceTiers[0], { ...salesforceTiers[1]!, maximum: 247901 }], salesforceTiers)).toBe(false);
    expect(equals("compensationTiers", [salesforceTiers[0], { ...salesforceTiers[1]!, currency: "CAD" }], salesforceTiers)).toBe(false);
  });
  it("accepts the same place list written with other connectors", () => {
    expect(equals("compensationTiers", [salesforceTiers[0], { ...salesforceTiers[1]!, label: "California, New York, Boston, Chicago, Seattle and Washington DC" }], salesforceTiers)).toBe(true);
  });
});

describe("job description: every substantive unit of the posting, in order", () => {
  const posting = "<p>A World-Changing Company builds software for data-driven decisions.</p><ul><li>Own the backend services for real-time collaboration.</li><li>Must hold a valid US work authorization without sponsorship.</li></ul><p>If you are motivated by hard problems, please join us today.</p>";
  const units = postingUnits(posting);
  it("accepts the same text after HTML-to-text formatting", () => {
    expect(unitsProblem("A World-Changing Company builds software for data-driven decisions.\n• Own the backend services for real-time collaboration.\n• Must hold a valid US work authorization without sponsorship.\nIf you are motivated by hard problems, please join us today.", units)).toBeNull();
  });
  it("rejects a replaced middle with the opening, closing and length intact (Codex)", () => {
    const replaced = "A World-Changing Company builds software for data-driven decisions. We are an equal opportunity employer and value diversity in all its forms here. If you are motivated by hard problems, please join us today.";
    expect(unitsProblem(replaced, units)).toMatch(/lacks 2 of 4/);
  });
  it("rejects the posting in reverse order (Codex)", () => {
    expect(unitsProblem([...units].reverse().join(" "), units)).toMatch(/out of order/);
  });
  it("rejects a materially altered restriction", () => {
    expect(unitsProblem("A World-Changing Company builds software for data-driven decisions. Own the backend services for real-time collaboration. Visa sponsorship is available for this role. If you are motivated by hard problems, please join us today.", units)).toMatch(/lacks 1 of 4/);
  });
});

describe("other field types", () => {
  it("names: canonical text only (case, spacing, quote and dash style)", () => {
    expect(equals("title", "Customer Success Manager - Digital (Marketing & Commerce) Clouds", "Customer Success Manager – Digital (Marketing & Commerce) Clouds")).toBe(true);
    expect(equals("title", "Backend Software Engineer", "Backend Software Engineer - Defense")).toBe(false);
    expect(equals("companyId", "ServiceTitan Foundation", "LE0001 ServiceTitan, Inc.")).toBe(false);
  });
  it("a requirement in the posting's words: the core present and nothing from outside its sentence", () => {
    const clause = { core: "overlap with Pacific Time", sentence: "Work Schedule & Compliance: Requires minimum (4) hours core schedule to overlap with Pacific Time (e.g., 9:00 AM – 1:00 PM PT)" };
    expect(equals("timeZoneRequirements", "Requires minimum (4) hours core schedule to overlap with Pacific Time (e.g., 9:00 AM - 1:00 PM PT)", clause)).toBe(true);
    expect(equals("timeZoneRequirements", "Requires minimum (4) hours core schedule to overlap with Pacific Time (e.g., 9:00 AM – 1:00 PM PT) Why Join NLBM?", clause)).toBe(false);
    expect(equals("timeZoneRequirements", "Pacific Time", clause)).toBe(false);
  });
  it("equity: the same instrument or stated grant", () => {
    expect(equals("equity", "RSUs", "Restricted Stock units")).toBe(true);
    expect(equals("equity", "Stock options", "Restricted Stock units")).toBe(false);
  });
  it("URLs, codes and dates", () => {
    expect(equals("applicationUrl", "https://Jobs.Lever.co/palantir/1/apply/", "https://jobs.lever.co/palantir/1/apply")).toBe(true);
    expect(equals("applicationUrl", "https://jobs.lever.co/palantir/1/apply?source=x", "https://jobs.lever.co/palantir/1/apply")).toBe(false);
    expect(equals("residencyRegions", ["US", "GB", "CA"], ["CA", "GB", "US"])).toBe(true);
    expect(equals("residencyRegions", ["CA", "US"], ["CA", "GB", "US"])).toBe(false);
    expect(equals("workArrangements", ["REMOTE", "HYBRID"], ["HYBRID", "REMOTE"])).toBe(false);
    expect(equals("currency", null, "USD")).toBe(false);
    expect(equals("postingDate", "2026-08-19T16:52:27-04:00", "2026-08-19T20:52:27.000Z")).toBe(true);
    expect(difference("postingDate", "2026-08-20T20:52:27.000Z", "2026-08-19T20:52:27.000Z")).not.toBeNull();
  });
});
