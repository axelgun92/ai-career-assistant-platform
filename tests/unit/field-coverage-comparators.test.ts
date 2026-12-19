// WP2 Phase 0 (Codex WP2 review, finding 2): the field comparators accept
// the representations the contract permits and reject materially wrong or
// incomplete values. Each "rejects" case is a wrong-but-plausible value; the
// first ones are the cases Codex showed the earlier matchers accepted.
import { describe, expect, it } from "vitest";
import { amountsOf, difference, equals, wordsOf } from "../support/field-coverage";

describe("field comparators: material accuracy without formatting identity", () => {
  it("rejects the values the earlier matchers accepted (Codex)", () => {
    expect(equals("location", "Austin, Minnesota", "Austin, Texas Metropolitan Area")).toBe(false);
    expect(equals("companyId", "ServiceTitan Foundation", "LE0001 ServiceTitan, Inc.")).toBe(false);
    const salesforce = [
      { label: "Other locations", minimum: 123100, maximum: 227000, currency: "USD" },
      { label: "California, New York, Boston, Chicago, Seattle, Washington DC", minimum: 147400, maximum: 247900, currency: "USD" },
    ];
    expect(equals("compensationTiers", [salesforce[0], { ...salesforce[1], label: "California only" }], salesforce)).toBe(false);
    expect(equals("compensationTiers", [salesforce[0], { ...salesforce[1], label: "California" }], salesforce)).toBe(false);
  });

  it("location and place labels: same places in any order or connector; never a missing, extra or different place", () => {
    expect(equals("location", "austin,  texas metropolitan area", "Austin, Texas Metropolitan Area")).toBe(true);
    expect(equals("location", "Remote (Australia, Japan, Philippines, Singapore, South Korea)", "Remote (Singapore, South Korea, Philippines, Japan, Australia)")).toBe(true);
    expect(equals("location", "Remote (Singapore, Japan)", "Remote (Singapore, South Korea, Philippines, Japan, Australia)")).toBe(false);
    expect(equals("location", "Remote (Singapore, South Korea, Philippines, Japan, Australia, India)", "Remote (Singapore, South Korea, Philippines, Japan, Australia)")).toBe(false);
    expect(equals("location", "Austin, Austin, Texas, United States", "Remote (United States)")).toBe(false);
    expect(wordsOf("California and New York, and select cities in the metropolitan areas of Boston, Chicago, Seattle, and Washington DC")).toEqual(wordsOf("California, New York, Boston, Chicago, Seattle, Washington DC"));
  });

  it("names: same canonical text (case, spacing, quote and dash style only)", () => {
    expect(equals("title", "Customer Success Manager - Digital (Marketing & Commerce) Clouds", "Customer Success Manager – Digital (Marketing & Commerce) Clouds")).toBe(true);
    expect(equals("title", "Backend Software Engineer", "Backend Software Engineer - Defense")).toBe(false);
    expect(equals("companyId", "Le0001 ServiceTitan, Inc.", "LE0001 ServiceTitan, Inc.")).toBe(true);
  });

  it("salary text: the same stated amounts, whatever the statement boundaries", () => {
    const authored = ["The typical base salary range for this position is $123,100 - $227,000 annually.", "the base pay range for this role in those locations is $147,400 - $247,900 per year."];
    expect(equals("salaryText", "The typical base salary range for this position is $123,100 – $227,000 annually. / In California … $147,400 - $247,900 per year.", authored)).toBe(true);
    expect(equals("salaryText", "The typical base salary range for this position is $123,100 - $227,000 annually.", authored)).toBe(false);
    expect(equals("salaryText", "$123,100 - $227,000 / $147,400 - $247,900 / $20,000 signing bonus", authored)).toBe(false);
    expect(amountsOf("Pay Rate: $40.87–$45.67 ($85,000 – $95,000 / annualized); Zone 1 and 2; (4) hours")).toEqual([40.87, 45.67, 85000, 95000]);
    expect(amountsOf("A$135K – A$189K")).toEqual([135000, 189000]);
  });

  it("tiers: same tiers in order, same places, amounts and currency", () => {
    const tiers = [{ label: "Zone 1", minimum: 76900, maximum: 115300, currency: "USD" }, { label: "Zone 2", minimum: 71800, maximum: 107800, currency: "USD" }];
    expect(equals("compensationTiers", tiers.map((tier) => ({ ...tier, label: tier.label.toUpperCase() })), tiers)).toBe(true);
    expect(equals("compensationTiers", [tiers[1], tiers[0]], tiers)).toBe(false);
    expect(equals("compensationTiers", [tiers[0]], tiers)).toBe(false);
    expect(equals("compensationTiers", [tiers[0], { ...tiers[1]!, maximum: 107801 }], tiers)).toBe(false);
    expect(equals("compensationTiers", [tiers[0], { ...tiers[1]!, currency: "CAD" }], tiers)).toBe(false);
  });

  it("a requirement in the posting's words: the core is present and nothing comes from outside its sentence", () => {
    const clause = { core: "overlap with Pacific Time", sentence: "Work Schedule & Compliance: Requires minimum (4) hours core schedule to overlap with Pacific Time (e.g., 9:00 AM – 1:00 PM PT)" };
    expect(equals("timeZoneRequirements", "Requires minimum (4) hours core schedule to overlap with Pacific Time (e.g., 9:00 AM - 1:00 PM PT)", clause)).toBe(true);
    expect(equals("timeZoneRequirements", "Requires minimum (4) hours core schedule to overlap with Pacific Time (e.g., 9:00 AM – 1:00 PM PT) Why Join NLBM?", clause)).toBe(false);
    expect(equals("timeZoneRequirements", "Requires minimum (4) hours core schedule", clause)).toBe(false);
    expect(equals("timeZoneRequirements", "Pacific Time", clause)).toBe(false);
  });

  it("equity: the same instrument or stated grant", () => {
    expect(equals("equity", "RSUs", "Restricted Stock units")).toBe(true);
    expect(equals("equity", "Stock options", "Restricted Stock units")).toBe(false);
    expect(equals("equity", "0.1% - 0.5%", "0.1% – 0.5%")).toBe(true);
    expect(equals("equity", "0.1% - 0.25%", "0.1% - 0.5%")).toBe(false);
  });

  it("URLs: trailing slash and host case only", () => {
    expect(equals("applicationUrl", "https://Jobs.Lever.co/palantir/1/apply/", "https://jobs.lever.co/palantir/1/apply")).toBe(true);
    expect(equals("applicationUrl", "https://jobs.lever.co/palantir/1", "https://jobs.lever.co/palantir/1/apply")).toBe(false);
    expect(equals("applicationUrl", "https://jobs.lever.co/palantir/1/apply?source=x", "https://jobs.lever.co/palantir/1/apply")).toBe(false);
  });

  it("codes: sets ignore order only; ordered arrays and exact values do not", () => {
    expect(equals("residencyRegions", ["US", "GB", "CA"], ["CA", "GB", "US"])).toBe(true);
    expect(equals("residencyRegions", ["CA", "US"], ["CA", "GB", "US"])).toBe(false);
    expect(equals("workArrangements", ["REMOTE", "HYBRID"], ["HYBRID", "REMOTE"])).toBe(false);
    expect(equals("remoteStatus", "HYBRID", "REMOTE")).toBe(false);
    expect(equals("salaryMin", 120001, 120000)).toBe(false);
    expect(equals("currency", null, "USD")).toBe(false);
    expect(equals("currency", "USD", null)).toBe(false);
  });

  it("dates: the same moment in any notation", () => {
    expect(equals("postingDate", "2026-08-19T16:52:27-04:00", "2026-08-19T20:52:27.000Z")).toBe(true);
    expect(equals("postingDate", "2026-08-20T20:52:27.000Z", "2026-08-19T20:52:27.000Z")).toBe(false);
  });

  it("job description: complete against the posting text, not merely present", () => {
    const check = { first: "A World-Changing Company", last: "please join us.", minChars: 60 };
    const full = "A World-Changing Company. Palantir builds software for data-driven decisions; if you're motivated, please join us.";
    expect(equals("jobDescription", full, check)).toBe(true);
    expect(difference("jobDescription", full.slice(0, 70), check)).toMatch(/closing text/);
    expect(difference("jobDescription", full.slice(20), check)).toMatch(/opening text/);
    expect(difference("jobDescription", "A World-Changing Company … please join us.", check)).toMatch(/shorter/);
  });
});
