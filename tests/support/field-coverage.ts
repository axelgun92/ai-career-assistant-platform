// WP2 product-wide field coverage (Normalization Implementation Plan §H,
// December 19, 2026). Test tooling only. Compares each real evidence item's
// normalized fields with values authored by hand from the raw evidence
// (tests/fixtures/coverage/field-coverage-expectations.json). The authored
// values never come from normalizer output; a field the normalizer does not
// yet produce correctly is a recorded deviation with its defect and work
// package.
import { readFileSync } from "node:fs";
import { createManualOpportunityNormalizer, createRetrievedOpportunityNormalizer } from "@ai-career/normalization";
import { expect } from "vitest";
import { coverageEvidence, type EvidenceItem } from "./coverage-evidence";
import { contractFields } from "./coverage-matrix";

export const expectationsFile = "tests/fixtures/coverage/field-coverage-expectations.json";

// The two language fields keep their INTERIM_WORKSTREAM cells (WP-L4).
export const productFields = contractFields.filter((field) => field !== "jdLanguage" && field !== "languageRequirements");

type Matcher = { $set: unknown[] } | { $contains: string[] } | { $raw: "description" } | { $tiers: Array<{ label: string; minimum: number | null; maximum: number | null; currency: string | null }> };
export interface Deviation { observed: unknown; defect: string; workPackage: string; explanation: string }
export interface ExpectedItem { label: string; evidencePath: string; expected: Record<string, unknown>; basis: Record<string, string> }
export interface CoverageClass { id: string; field: string; class: string; expected: string; demonstratedBy: string[]; status: string | null; workPackage: string | null; limitation: string | null }
export interface Expectations {
  // One primary real item per source × path, every contract field authored.
  items: Record<string, ExpectedItem>;
  // Further real items for semantic classes ("<source>.<path>#<name>"), only the class's fields authored.
  classItems: Record<string, ExpectedItem>;
  deviations: Record<string, Deviation>;
  classes: CoverageClass[];
}

export const expectations = JSON.parse(readFileSync(expectationsFile, "utf8")) as Expectations;

const isMatcher = (value: unknown): value is Matcher => typeof value === "object" && value !== null && !Array.isArray(value) && Object.keys(value).length === 1 && Object.keys(value)[0]!.startsWith("$");
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The authored entry of a primary or class item key.
export const authoredItem = (key: string) => expectations.items[key] ?? expectations.classItems[key];

// The item and its normalized output, as plain JSON (dates as ISO strings).
export async function normalizedItems(): Promise<Record<string, { item: EvidenceItem; output: Record<string, unknown> }>> {
  const evidence = await coverageEvidence();
  const retrieved = createRetrievedOpportunityNormalizer();
  const manual = createManualOpportunityNormalizer();
  const result: Record<string, { item: EvidenceItem; output: Record<string, unknown> }> = {};
  for (const [key, entry] of [...Object.entries(expectations.items), ...Object.entries(expectations.classItems)]) {
    const block = key.split("#")[0];
    const item = evidence.find((candidate) => `${candidate.source}.${candidate.path}` === block && candidate.label === entry.label);
    if (!item) throw new Error(`${key}: evidence item ${entry.label} not found`);
    const { opportunity } = await (item.normalizer === "manual" ? manual : retrieved).normalize(item.raw);
    result[key] = { item, output: JSON.parse(JSON.stringify(opportunity)) as Record<string, unknown> };
  }
  return result;
}

// The observed value of a contract field (companyId is the company name at
// normalization; a $set expectation compares members in sorted order).
export function observedValue(output: Record<string, unknown>, field: string, authored: unknown): unknown {
  const value = output[field === "companyId" ? "companyName" : field] ?? null;
  if (isMatcher(authored) && "$set" in authored && Array.isArray(value)) return [...value].map(String).sort();
  return value;
}

// The value an assertion expects: the authored value as a matcher.
export function authoredMatcher(authored: unknown, item: EvidenceItem): unknown {
  if (!isMatcher(authored)) return authored;
  if ("$set" in authored) return [...authored.$set].map(String).sort();
  if ("$contains" in authored) return expect.stringMatching(new RegExp(authored.$contains.map((fragment) => `(?=[\\s\\S]*${escape(fragment)})`).join("")));
  if ("$raw" in authored) return item.raw.description;
  return authored.$tiers.map((tier) => expect.objectContaining({ label: expect.stringContaining(tier.label), minimum: tier.minimum, maximum: tier.maximum, currency: tier.currency }));
}

// Whether an observed value satisfies the authored value (for deviation
// classification and the deviation test).
export function satisfies(observed: unknown, authored: unknown, item: EvidenceItem): boolean {
  try {
    expect(observed).toEqual(authoredMatcher(authored, item));
    return true;
  } catch {
    return false;
  }
}
