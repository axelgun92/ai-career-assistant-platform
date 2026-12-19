// WP2 Phase 0 (Codex WP2 reviews of 0303600, 7e8df70 and f10e70b): the field
// comparators are conservative. A comparison passes only for the
// representations the contract permits; a material difference is a
// MISMATCH; a difference the comparator cannot safely adjudicate needs
// REVIEW and never passes on its own. Every input here is a diagnostic value
// for testing a comparator, never evidence of a posting.
import { describe, expect, it } from "vitest";
import { compare, difference, equals, postingUnits, unitsProblem } from "../support/field-coverage";

const verdict = (field: string, observed: unknown, authored: unknown) => compare(field, observed, authored).verdict;

const salesforceTiers = [
  { label: "Other locations", minimum: 123100, maximum: 227000, currency: "USD" },
  { label: "California, New York, Boston, Chicago, Seattle, Washington DC", minimum: 147400, maximum: 247900, currency: "USD" },
];

describe("salary text: the authored statement itself, formatting aside", () => {
  const authored = ["The typical base salary range for this position is $123,100 - $227,000 annually.", "In California and New York, the base pay range for this role in those locations is $147,400 - $247,900 per year."];
  const joined = authored.join(" / ");
  it("accepts the same statements with other dash, spacing, entity and final-punctuation forms", () => {
    expect(verdict("salaryText", "The typical base salary range for this position is $123,100 – $227,000 annually. / In California and New York, the base pay range for this role in those locations is $147,400 — $247,900 per year", authored)).toBe("PASS");
    expect(verdict("salaryText", "The  typical base salary range for this position is $123,100&nbsp;-&nbsp;$227,000 annually./In California and New York, the base pay range for this role in those locations is $147,400 - $247,900 per year.", authored)).toBe("PASS");
  });
  it("rejects the expected text with a contradicting sentence appended (Codex, f10e70b)", () => {
    expect(verdict("salaryText", `${joined} Correction: the ranges are monthly, not annual.`, authored)).toBe("MISMATCH");
  });
  it("rejects an added bonus whose amount is already present (Codex, f10e70b)", () => {
    expect(verdict("salaryText", `${joined} Plus a $147,400 signing bonus.`, authored)).toBe("MISMATCH");
  });
  it("rejects a different currency, pay period, basis or region with the same numbers", () => {
    expect(verdict("salaryText", joined.replace("$123,100 - $227,000", "CAD 123,100 - CAD 227,000"), authored)).toBe("MISMATCH");
    expect(verdict("salaryText", joined.replace("annually", "monthly"), authored)).toBe("MISMATCH");
    expect(verdict("salaryText", joined.replace("typical base salary range", "typical OTE range"), authored)).toBe("MISMATCH");
    expect(verdict("salaryText", joined.replace("In California and New York", "In Texas and Florida"), authored)).toBe("MISMATCH");
    expect(verdict("salaryText", joined.replace("base salary range", "total compensation range"), authored)).toBe("MISMATCH");
  });
  it("rejects a missing statement, statements in another order, or a shortened statement", () => {
    expect(verdict("salaryText", authored[0], authored)).toBe("MISMATCH");
    expect(verdict("salaryText", [...authored].reverse().join(" / "), authored)).toBe("MISMATCH");
    expect(verdict("salaryText", "$123,100 - $227,000", authored[0])).toBe("MISMATCH");
  });
});

describe("places: literal text with whole alternatives; never sorted word by word", () => {
  it("accepts reordered alternatives, recognized abbreviations in place and formatting", () => {
    expect(verdict("location", "Boston, Massachusetts; Portland, Oregon", "Portland, Oregon; Boston, Massachusetts")).toBe("PASS");
    expect(verdict("location", "Portland, OR; Boston, MA", "Portland, Oregon; Boston, Massachusetts")).toBe("PASS");
    expect(verdict("location", "Toronto, ON, Canada", "Toronto, Ontario, Canada")).toBe("PASS");
    expect(verdict("location", "Sunnyvale, CA, USA", "Sunnyvale, California, United States")).toBe("PASS");
    expect(verdict("location", "austin,  texas metropolitan area", "Austin, Texas Metropolitan Area")).toBe("PASS");
    expect(verdict("location", "Remote | Hybrid - Lisbon", "Hybrid - Lisbon; Remote")).toBe("PASS");
  });
  it("rejects work-arrangement qualifiers swapped between locations (Codex, f10e70b)", () => {
    expect(verdict("location", "Paris (On-site), Toulouse (Hybrid)", "Paris (Hybrid), Toulouse (On-site)")).toBe("MISMATCH");
    expect(verdict("location", "On-site: Paris; Hybrid: Toulouse", "Hybrid: Paris; On-site: Toulouse")).toBe("MISMATCH");
  });
  it("does not pass regions swapped between cities in a comma-only list (Codex, f10e70b): review", () => {
    expect(verdict("location", "Paris, Occitanie, Toulouse, Île-de-France", "Paris, Île-de-France, Toulouse, Occitanie")).toBe("REVIEW");
    expect(verdict("location", "Portland, Maine, Boston, Oregon", "Portland, Oregon, Boston, Maine")).toBe("REVIEW");
  });
  it("treats unrecognized names literally: a reordering is never a pass (Codex, f10e70b)", () => {
    expect(verdict("location", "Zorbia, Quellton", "Quellton, Zorbia")).toBe("REVIEW");
    expect(verdict("location", "Remote (Australia, Singapore, Japan)", "Remote (Japan, Singapore, Australia)")).toBe("REVIEW");
  });
  it("rejects swapped city-state pairs across alternatives, other places and lost qualifiers or exclusions", () => {
    expect(verdict("location", "Portland, Maine; Boston, Oregon", "Portland, Oregon; Boston, Maine")).toBe("MISMATCH");
    expect(verdict("location", "Austin, Minnesota", "Austin, Texas Metropolitan Area")).toBe("MISMATCH");
    expect(verdict("location", "Remote (Japan, Singapore)", "Remote (Australia, Singapore, Japan)")).toBe("MISMATCH");
    expect(verdict("location", "Japan, Singapore, Australia", "Remote (Australia, Singapore, Japan)")).toBe("MISMATCH");
    expect(verdict("location", "United States", "United States, excluding California")).toBe("MISMATCH");
    expect(verdict("location", "Austin, Austin, Texas, United States", "Remote (United States)")).toBe("MISMATCH");
  });
  it("tiers: amounts and currency exact, each label compared as places, in order", () => {
    const tiers = [{ label: "Portland, Oregon; Boston, Maine", minimum: 100000, maximum: 120000, currency: "USD" }];
    expect(verdict("compensationTiers", [{ ...tiers[0]!, label: "Boston, Maine; Portland, Oregon" }], tiers)).toBe("PASS");
    expect(verdict("compensationTiers", [{ ...tiers[0]!, label: "Portland, Maine; Boston, Oregon" }], tiers)).toBe("MISMATCH");
    expect(verdict("compensationTiers", [salesforceTiers[0], { ...salesforceTiers[1]!, label: "California only" }], salesforceTiers)).toBe("MISMATCH");
    expect(verdict("compensationTiers", [salesforceTiers[1], salesforceTiers[0]], salesforceTiers)).toBe("MISMATCH");
    expect(verdict("compensationTiers", [salesforceTiers[0], { ...salesforceTiers[1]!, maximum: 247901 }], salesforceTiers)).toBe("MISMATCH");
    expect(verdict("compensationTiers", [salesforceTiers[0], { ...salesforceTiers[1]!, currency: "CAD" }], salesforceTiers)).toBe("MISMATCH");
    expect(verdict("compensationTiers", [salesforceTiers[0], { ...salesforceTiers[1]!, label: "Chicago, California, New York, Boston, Seattle, Washington DC" }], salesforceTiers)).toBe("REVIEW");
  });
});

describe("job description: every unit of the posting, however short, in order", () => {
  const posting = "<p>A World-Changing Company builds software for data-driven decisions.</p><ul><li>Own the backend services for real-time collaboration.</li><li>No visa sponsorship.</li><li>US residents only.</li><li>French required.</li></ul><h3>Benefits</h3><p>If you are motivated by hard problems, please join us today.</p>";
  const units = postingUnits(posting);
  const plain = "A World-Changing Company builds software for data-driven decisions.\n• Own the backend services for real-time collaboration.\n• No visa sponsorship.\n• US residents only.\n• French required.\nBenefits\nIf you are motivated by hard problems, please join us today.";
  it("keeps short units, including headings and restrictions", () => {
    expect(units).toContain("no visa sponsorship.");
    expect(units).toContain("benefits");
  });
  it("accepts the same text after HTML-to-text formatting", () => {
    expect(unitsProblem(plain, units)).toBeNull();
    expect(unitsProblem(plain.replace(/\n• /g, " - ").replace(/\n/g, "  "), units)).toBeNull();
  });
  it.each([["No visa sponsorship."], ["US residents only."], ["French required."]])("rejects the loss of the short restriction %j (Codex, f10e70b)", (dropped) => {
    expect(unitsProblem(plain.replace(`• ${dropped}\n`, ""), units)).toMatch(/lacks 1 of 7 posting units \(1 decision-relevant\)/);
  });
  it("rejects a dropped short unit even when its words occur inside a later unit", () => {
    const later = postingUnits("<p>Spanish preferred.</p><p>French required.</p><p>Fluent French required for EU accounts.</p>");
    expect(unitsProblem("Spanish preferred. Fluent French required for EU accounts.", later)).not.toBeNull();
  });
  it("rejects a replaced middle with the opening, closing and length intact", () => {
    const replaced = "A World-Changing Company builds software for data-driven decisions. We are an equal opportunity employer and value diversity in all its forms here. Benefits If you are motivated by hard problems, please join us today.";
    expect(unitsProblem(replaced, units)).toMatch(/lacks 4 of 7/);
  });
  it("rejects the posting in reverse order", () => {
    expect(unitsProblem([...units].reverse().join(" "), units)).toMatch(/out of order/);
  });
  it("rejects a materially altered restriction", () => {
    expect(unitsProblem(plain.replace("No visa sponsorship.", "Visa sponsorship is available."), units)).toMatch(/lacks 1 of 7/);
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
    expect(difference("postingDate", "2026-08-20T20:52:27.000Z", "2026-08-19T20:52:27.000Z")).toMatch(/^MISMATCH: /);
  });
});
