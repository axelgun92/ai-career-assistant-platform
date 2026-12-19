// WP2 product-wide field coverage (Normalization Implementation Plan §H,
// December 19, 2026; Phase 0 repair of Codex's WP2 findings). Test tooling
// only. Compares each real evidence item's normalized fields with values
// authored by hand from the raw evidence
// (tests/fixtures/coverage/field-coverage-expectations.json). The authored
// values never come from normalizer output; a field the normalizer does not
// yet produce as authored is a recorded deviation with its disposition.
//
// Comparison is by field type (fieldTypes below): material values (codes,
// amounts, dates, identifiers) must be identical; text fields are compared
// after a canonical form that ignores only formatting the contract does not
// fix (letter case, spacing, quote and dash style); a job description is
// checked for completeness against the posting text in its cited artifact.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createManualOpportunityNormalizer, createRetrievedOpportunityNormalizer } from "@ai-career/normalization";
import { coverageEvidence, type EvidenceItem } from "./coverage-evidence";
import { contractFields } from "./coverage-matrix";

export const expectationsFile = "tests/fixtures/coverage/field-coverage-expectations.json";

// The two language fields keep their INTERIM_WORKSTREAM cells (WP-L4).
export const productFields = contractFields.filter((field) => field !== "jdLanguage" && field !== "languageRequirements");
export type ProductField = (typeof productFields)[number];

// How each contract field is compared.
//   exact        identical value (codes, amounts, identifiers, empty-by-design fields)
//   text         same canonical text (names stated by a source or the posting)
//   places       the same complete places (city with its state or province and
//                country, a state, a country), as alternatives in any order;
//                recognized abbreviations are equivalent; qualifiers such as
//                "Remote" or an exclusion must match
//   statements   every authored compensation statement (§51: the whole
//                statement is the salary text) is present, and the text
//                states no other amount; currency, pay period, base or OTE
//                wording and region association are inside the statement
//   url          same scheme, host, path (trailing slash aside) and query
//   clause       the authored core is present and nothing comes from outside
//                the sentence that states it (a requirement in the posting's words)
//   equity       the same instrument (RSUs, stock options, equity) or the same stated grant
//   set          the same members, any order; ordered: the same members in order
//   tiers        the same tiers in order: same place words, amounts and currency
//   instant      the same moment
//   description  every substantive unit (paragraph, list item or sentence) of
//                the posting text in the cited artifact, extracted by the test
//                itself, is present and in order; HTML-to-text formatting is
//                ignored
export const fieldTypes: Record<ProductField, "exact" | "text" | "places" | "url" | "statements" | "clause" | "equity" | "set" | "ordered" | "tiers" | "instant" | "description"> = {
  source: "exact", sourceType: "exact", atsPlatform: "exact", externalListingId: "exact", atsRequisitionId: "exact",
  canonicalUrl: "url", applicationUrl: "url",
  companyId: "text", title: "text", department: "text", seniorityLabel: "text", location: "places", timeZoneRequirements: "clause", bonus: "clause", equity: "equity",
  employmentType: "exact", seniority: "exact", remoteStatus: "exact", residencyRequirement: "exact", workAuthorizationRequirement: "exact",
  visaSponsorship: "exact", relocationSupport: "exact", compensationBasis: "exact", currency: "exact", salaryMin: "exact", salaryMax: "exact",
  workArrangements: "ordered", residencyRegions: "set", residencyExclusions: "set", workAuthorizationRegions: "set", employerOfRecordRegions: "set",
  salaryText: "statements", compensationTiers: "tiers", postingDate: "instant", closingDate: "instant", jobDescription: "description",
  responsibilities: "exact", requirements: "exact", benefits: "exact", additionalNotes: "exact", compensationNotes: "exact",
};

// Product priority (Alex, December 19, 2026): P1 fields are shown in the
// Normalized Opportunity section and read by triage, eligibility or the
// evaluator; P2 are shown or used for identity, deduplication and the
// intelligence pages; P3 are compatibility-only or empty by design.
export const fieldPriority: Record<ProductField, "P1" | "P2" | "P3"> = {
  title: "P1", location: "P1", salaryMin: "P1", salaryMax: "P1", currency: "P1", compensationBasis: "P1", compensationTiers: "P1",
  remoteStatus: "P1", workArrangements: "P1", residencyRequirement: "P1", residencyRegions: "P1", workAuthorizationRequirement: "P1",
  workAuthorizationRegions: "P1", visaSponsorship: "P1", relocationSupport: "P1", employerOfRecordRegions: "P1", employmentType: "P1",
  seniority: "P1", seniorityLabel: "P1", timeZoneRequirements: "P2", jobDescription: "P1",
  companyId: "P2", salaryText: "P2", postingDate: "P2", closingDate: "P2", residencyExclusions: "P2", canonicalUrl: "P2", applicationUrl: "P2",
  atsRequisitionId: "P2", externalListingId: "P2", source: "P2", sourceType: "P2",
  department: "P3", atsPlatform: "P3", bonus: "P3", equity: "P3", responsibilities: "P3", requirements: "P3", benefits: "P3", additionalNotes: "P3", compensationNotes: "P3",
};

// Where a specimen is inside an artifact: the whole file (a page or a
// paste), a JSON object reached by key path, the JSON object(s) whose keys
// equal the given values (anywhere in the file, or in a page's embedded
// __NEXT_DATA__), or the RSS item that contains a given link.
export type Locator = { whole: true } | { keyPath: string[] } | { match: Record<string, string | number> } | { embeddedMatch: Record<string, string | number> } | { rssItem: string };
export interface Artifact { path: string; locate: Locator }
export interface Specimen { url: string | null; tier: "historical" | "live"; artifacts: Artifact[] }
// DEFECT: a normalization defect (DEF, owning work package); OUTLIER_PROPOSED:
// an unusual posting the normalizer need not handle, proposed for Alex's
// acceptance (UV until accepted); DECISION_PENDING: the expected value
// depends on a product decision Alex has not made (UV); EXTERNAL_LIMITATION:
// the evidence or source cannot support the fact (EXT).
export type Disposition = "DEFECT" | "OUTLIER_PROPOSED" | "DECISION_PENDING" | "EXTERNAL_LIMITATION";
export interface Deviation { observed: unknown; disposition: Disposition; defect: string; workPackage: string; explanation: string }
export interface ExpectedItem {
  label: string;
  specimen: Specimen;
  expected: Record<string, unknown>;
  basis: Record<string, string>;
  // For each authored stated value, what in the specimen states it: text
  // that occurs in the located specimen, or a native field of the located
  // object ({ artifact, path, value }: the value at that key path).
  excerpts: Record<string, Excerpt>;
}
// A value the acquisition itself supplies, not the posting (the adapter's
// configured company, or the ATS the adapter reads), is { derived: reason }.
export type Excerpt = string | { artifact?: number; path: Array<string | number>; value?: unknown } | { derived: string };
export interface ClassEvidence { ref: string; excerpt: Excerpt }
export interface CoverageClass { id: string; field: string; class: string; expected: string; demonstratedBy: ClassEvidence[]; status: string | null; workPackage: string | null; limitation: string | null }
export interface Expectations {
  // One primary real item per source × path, every contract field authored.
  items: Record<string, ExpectedItem>;
  // Further real items for semantic classes ("<source>.<path>#<name>"), only the class's fields authored.
  classItems: Record<string, ExpectedItem>;
  // Historical specimens kept for confirmed defects (regression only; never live acceptance).
  historicalItems: Record<string, ExpectedItem>;
  deviations: Record<string, Deviation>;
  classes: CoverageClass[];
}

export const expectations = JSON.parse(readFileSync(expectationsFile, "utf8")) as Expectations;

// The authored entry of a primary, class or historical item key.
export const authoredItem = (key: string): ExpectedItem | undefined => expectations.items[key] ?? expectations.classItems[key] ?? expectations.historicalItems[key];
export const allItems = (): Array<[string, ExpectedItem]> => [...Object.entries(expectations.items), ...Object.entries(expectations.classItems), ...Object.entries(expectations.historicalItems)];

// ---------------------------------------------------------------------------
// Canonical text: formatting the contract does not fix is ignored; words,
// numbers, places and their order are kept.

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…" };
export function decodeEntities(text: string): string {
  let current = text;
  for (let round = 0; round < 3; round += 1) {
    const next = current.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
      if (name[0] === "#") return String.fromCodePoint(name[1]?.toLowerCase() === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10));
      return entities[name.toLowerCase()] ?? whole;
    });
    if (next === current) break;
    current = next;
  }
  return current;
}

export function canonical(text: string): string {
  return decodeEntities(text)
    .normalize("NFKC")
    .replace(/<[^>]*>/g, " ")
    .replace(/\\[nrt]/g, " ")
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201F\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[*_`#]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?)])/g, "$1")
    .replace(/\(\s+/g, "(")
    .trim()
    .toLowerCase();
}

// ---------------------------------------------------------------------------
// Artifacts and specimens.

function readArtifact(path: string): string {
  const buffer = readFileSync(path);
  return path.endsWith(".gz") ? gunzipSync(buffer).toString("utf8") : buffer.toString("utf8");
}

function matchObjects(value: unknown, match: Record<string, string | number>, found: unknown[] = []): unknown[] {
  if (Array.isArray(value)) for (const entry of value) matchObjects(entry, match, found);
  else if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (Object.entries(match).every(([key, expected]) => record[key] !== undefined && String(record[key]) === String(expected))) found.push(record);
    for (const entry of Object.values(record)) matchObjects(entry, match, found);
  }
  return found;
}

// The text of a specimen inside one artifact: exactly one located segment,
// as its source text plus every string value it holds.
export function specimenSegment(artifact: Artifact): string {
  const text = readArtifact(artifact.path);
  const strings = (value: unknown): string[] =>
    typeof value === "string" ? [value] : Array.isArray(value) ? value.flatMap(strings) : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
  const locate = artifact.locate;
  let segments: unknown[];
  // A page's link targets are part of what it states (an apply link).
  if ("whole" in locate) return /<html|<body|<a\s/i.test(text) ? `${text}\n${[...text.matchAll(/\bhref\s*=\s*["']([^"']+)["']/gi)].map((match) => match[1]).join("\n")}` : text;
  if ("rssItem" in locate) {
    const items = text.split(/<item>/).slice(1).map((item) => item.split("</item>")[0]!).filter((item) => item.includes(locate.rssItem));
    if (items.length !== 1) throw new Error(`${artifact.path}: ${items.length} RSS items contain ${locate.rssItem}`);
    return items[0]!;
  }
  if ("embeddedMatch" in locate) {
    const data = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(text)?.[1];
    if (!data) throw new Error(`${artifact.path}: no __NEXT_DATA__`);
    segments = matchObjects(JSON.parse(data), locate.embeddedMatch);
  } else if ("keyPath" in locate) {
    let value: unknown = JSON.parse(text);
    for (const key of locate.keyPath) value = (value as Record<string, unknown> | undefined)?.[key];
    segments = value === undefined ? [] : [value];
  } else segments = matchObjects(JSON.parse(text), locate.match);
  if (segments.length !== 1) throw new Error(`${artifact.path}: ${segments.length} objects match ${JSON.stringify(locate)}`);
  return [JSON.stringify(segments[0]), ...strings(segments[0])].join("\n");
}

export const specimenText = (item: ExpectedItem) => item.specimen.artifacts.map((artifact) => canonical(specimenSegment(artifact))).join("\n");

// The located JSON object of a specimen artifact (null for text and pages).
export function specimenObject(artifact: Artifact): unknown {
  const locate = artifact.locate;
  if ("whole" in locate || "rssItem" in locate) return null;
  const text = readArtifact(artifact.path);
  if ("keyPath" in locate) {
    let value: unknown = JSON.parse(text);
    for (const key of locate.keyPath) value = (value as Record<string, unknown> | undefined)?.[key];
    return value;
  }
  if ("embeddedMatch" in locate) return matchObjects(JSON.parse(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(text)![1]!), locate.embeddedMatch)[0];
  return matchObjects(JSON.parse(text), locate.match)[0];
}

// Null when the excerpt is in the item's own specimen, otherwise why not.
export function excerptProblem(item: ExpectedItem, excerpt: Excerpt): string | null {
  if (typeof excerpt === "string") {
    const want = canonical(excerpt);
    if (want.length < 2) return "excerpt too short";
    return specimenText(item).includes(want) ? null : `not in the specimen: ${JSON.stringify(excerpt)}`;
  }
  if ("derived" in excerpt) return excerpt.derived.trim().length > 10 ? null : "a derived value needs its reason";
  const artifact = item.specimen.artifacts[excerpt.artifact ?? 0];
  if (!artifact) return `no artifact ${excerpt.artifact}`;
  let value = specimenObject(artifact);
  for (const key of excerpt.path) value = (value as Record<string, unknown> | undefined)?.[key as string];
  if (value === undefined || value === null || value === "") return `no value at ${excerpt.path.join(".")}`;
  if (excerpt.value === undefined) return null;
  const same = typeof value === "string" ? canonical(value) === canonical(String(excerpt.value)) : JSON.stringify(value) === JSON.stringify(excerpt.value);
  return same ? null : `${excerpt.path.join(".")} is ${JSON.stringify(value)}, not ${JSON.stringify(excerpt.value)}`;
}

// ---------------------------------------------------------------------------
// Replay binding (Codex WP2 review of 7e8df70): the specimen the test
// normalizes must be the specimen its citations locate. The replayed input's
// identifier (listing ID or URL path), title and opening posting text must
// all be found in the cited specimen; checking citations and replay
// separately would let them refer to different postings.
export function replayBindingProblem(item: ExpectedItem, raw: { externalId?: string | null; sourceUrl?: string | null; title?: string | null; description?: string | null }): string | null {
  const cited = item.specimen.artifacts.map((artifact) => canonical(specimenSegment(artifact))).join("\n");
  const identifiers = [raw.externalId?.replace(/^[a-z-]+:/i, ""), raw.sourceUrl ? new URL(raw.sourceUrl).pathname.replace(/\/+$/, "").split("/").pop() : null]
    .filter((value): value is string => Boolean(value && value.length >= 4))
    .map(canonical);
  if (identifiers.length && !identifiers.some((identifier) => cited.includes(identifier))) return `replayed listing ${JSON.stringify(identifiers)} is not the cited specimen`;
  if (raw.title && !cited.includes(canonical(raw.title))) return `replayed title ${JSON.stringify(raw.title)} is not in the cited specimen`;
  const opening = postingUnits(raw.description ?? "").slice(0, 3).map(unitForm);
  const citedForm = unitForm(cited);
  const absent = opening.filter((unit) => !citedForm.includes(unit));
  if (!opening.length) return "the replayed specimen has no posting text";
  return absent.length ? `replayed posting text is not in the cited specimen: ${JSON.stringify(absent[0]!.slice(0, 100))}` : null;
}

// ---------------------------------------------------------------------------
// Normalization through the production paths.

export async function normalizedItems(): Promise<Record<string, { item: EvidenceItem; output: Record<string, unknown> }>> {
  const evidence = await coverageEvidence();
  const retrieved = createRetrievedOpportunityNormalizer();
  const manual = createManualOpportunityNormalizer();
  const result: Record<string, { item: EvidenceItem; output: Record<string, unknown> }> = {};
  for (const [key, entry] of allItems()) {
    const block = key.split("#")[0];
    const item = evidence.find((candidate) => `${candidate.source}.${candidate.path}` === block && candidate.label === entry.label);
    if (!item) throw new Error(`${key}: evidence item ${entry.label} not found`);
    const { opportunity } = await (item.normalizer === "manual" ? manual : retrieved).normalize(item.raw);
    result[key] = { item, output: JSON.parse(JSON.stringify(opportunity)) as Record<string, unknown> };
  }
  return result;
}

// The observed value of a contract field (companyId is the company name at
// normalization; persistence assigns the ID).
export function observedValue(output: Record<string, unknown>, field: string): unknown {
  return output[field === "companyId" ? "companyName" : field] ?? null;
}

// ---------------------------------------------------------------------------
// Comparison.

function sameUrl(a: string, b: string): boolean {
  try {
    const left = new URL(a);
    const right = new URL(b);
    const path = (url: URL) => url.pathname.replace(/\/+$/, "") || "/";
    return left.protocol === right.protocol && left.host.toLowerCase() === right.host.toLowerCase() && path(left) === path(right) && left.search === right.search;
  } catch {
    return a === b;
  }
}

// ---------------------------------------------------------------------------
// Places: complete geographic units with their associations.
const usStates: Record<string, string> = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA", colorado: "CO", connecticut: "CT", delaware: "DE", florida: "FL", georgia: "GA",
  hawaii: "HI", idaho: "ID", illinois: "IL", indiana: "IN", iowa: "IA", kansas: "KS", kentucky: "KY", louisiana: "LA", maine: "ME", maryland: "MD",
  massachusetts: "MA", michigan: "MI", minnesota: "MN", mississippi: "MS", missouri: "MO", montana: "MT", nebraska: "NE", nevada: "NV", "new hampshire": "NH",
  "new jersey": "NJ", "new mexico": "NM", "new york": "NY", "north carolina": "NC", "north dakota": "ND", ohio: "OH", oklahoma: "OK", oregon: "OR",
  pennsylvania: "PA", "rhode island": "RI", "south carolina": "SC", "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT", vermont: "VT",
  virginia: "VA", washington: "WA", "west virginia": "WV", wisconsin: "WI", wyoming: "WY", "district of columbia": "DC", "d.c.": "DC", "puerto rico": "PR",
};
const caProvinces: Record<string, string> = {
  alberta: "AB", "british columbia": "BC", manitoba: "MB", "new brunswick": "NB", "newfoundland and labrador": "NL", "nova scotia": "NS", ontario: "ON",
  "prince edward island": "PE", quebec: "QC", saskatchewan: "SK", yukon: "YT", nunavut: "NU", "northwest territories": "NT",
};
const countries: Record<string, string> = {
  "united states": "US", "united states of america": "US", usa: "US", "u.s.": "US", "u.s.a.": "US", us: "US", america: "US",
  canada: "CA-COUNTRY", "united kingdom": "GB", uk: "GB", "great britain": "GB", england: "GB", ireland: "IE", australia: "AU", "new zealand": "NZ",
  singapore: "SG", "south korea": "KR", korea: "KR", philippines: "PH", japan: "JP", india: "IN-COUNTRY", germany: "DE-COUNTRY", france: "FR", spain: "ES",
  portugal: "PT", italy: "IT", netherlands: "NL-COUNTRY", belgium: "BE", poland: "PL", estonia: "EE", latvia: "LV", lithuania: "LT", sweden: "SE",
  norway: "NO", denmark: "DK", finland: "FI", switzerland: "CH", austria: "AT", mexico: "MX", brazil: "BR", argentina: "AR-COUNTRY", colombia: "CO-COUNTRY",
  chile: "CL", israel: "IL-COUNTRY", "south africa": "ZA", china: "CN", "hong kong": "HK", taiwan: "TW", vietnam: "VN", indonesia: "ID-COUNTRY", malaysia: "MY",
  thailand: "TH", "united arab emirates": "AE", uae: "AE",
};
const stateCodes = new Set(Object.values(usStates));
const provinceCodes = new Set(Object.values(caProvinces));
type PlaceUnit = { city?: string; region?: string; country?: string };
type Token = { kind: "city" | "region" | "country" | "literal"; value: string };
function placeToken(raw: string): Token | null {
  const text = canonical(raw).replace(/^[\s,;(]+|[\s,;)]+$/g, "").replace(/\.$/, (dot) => (/\b[a-z]\.[a-z]\.?$/i.test(raw.trim()) ? dot : ""));
  if (!text) return null;
  const upper = text.toUpperCase().replace(/\./g, "");
  if (usStates[text]) return { kind: "region", value: `US-${usStates[text]}` };
  if (caProvinces[text]) return { kind: "region", value: `CA-${caProvinces[text]}` };
  if (countries[text] || countries[text.replace(/\./g, "")]) return { kind: "country", value: countries[text] ?? countries[text.replace(/\./g, "")]! };
  if (/^[A-Z]{2}$/.test(upper) && (stateCodes.has(upper) || upper === "DC")) return { kind: "region", value: `US-${upper}` };
  if (/^[A-Z]{2}$/.test(upper) && provinceCodes.has(upper)) return { kind: "region", value: `CA-${upper}` };
  if (/^(?:remote|hybrid|on-?site|onsite|anywhere|worldwide|global)\b|\b(?:except|excluding|only|not)\b/.test(text)) return { kind: "literal", value: text };
  return { kind: "city", value: text };
}
// A group is one alternative of a location (separated by ";" or a new line):
// its places in order, each a city with the state, province and country that
// follow it, or a state or country on its own; other words are kept as
// literals. A parenthesized list ("Remote (Japan, Singapore)") is a list of
// places qualified by the words before it.
function placeGroup(text: string): string {
  const units: PlaceUnit[] = [];
  const literals: string[] = [];
  let current: PlaceUnit | null = null;
  const paren = /^(.*?)\(([^()]*)\)\s*$/.exec(text.trim());
  const body = paren ? paren[2]! : text;
  if (paren && paren[1]!.trim()) literals.push(canonical(paren[1]!));
  for (const part of body.split(/,|\s+\/\s+|\s+(?:and|or)\s+/i)) {
    const token = placeToken(part);
    if (!token) continue;
    if (token.kind === "literal") { literals.push(token.value); continue; }
    const slot = token.kind as keyof PlaceUnit;
    // A state, province or country completes the place before it when that
    // place has no value for it; a city always starts a new place.
    if (token.kind !== "city" && current && current[slot] === undefined && (slot !== "region" || current.country === undefined || current.city === undefined)) {
      current[slot] = token.value;
    } else {
      current = { [slot]: token.value };
      units.push(current);
    }
  }
  const unitKey = (unit: PlaceUnit) => [unit.city ?? "", unit.region ?? "", unit.country ?? ""].join("|");
  return JSON.stringify({ literals: [...new Set(literals)].sort(), places: units.map(unitKey).sort() });
}
export function placesOf(text: string): string[] {
  return text.split(/\s*;\s*|\n+/).filter((part) => part.trim()).map(placeGroup).sort();
}

// ---------------------------------------------------------------------------
// Compensation statements. Stated amounts: a number with a currency sign or
// code beside it, with thousands separators, of four or more digits, or with
// a K/k suffix; a suffix stated once for a range applies to both ends
// ("$45–60k" is 45,000–60,000), the convention the production parser follows.
export function amountsOf(text: string): number[] {
  const found = new Set<number>();
  const expanded = decodeEntities(text).replace(/(?<![\d.,])(\d{1,3}(?:\.\d+)?)(\s*(?:-|–|—|to)\s*[$€£₹]?\s*\d{1,3}(?:\.\d+)?\s*)([kK])(?![a-zA-Z])/g, "$1$3$2$3");
  const pattern = /(?:[$€£₹¥₩₱]|\b(?:USD|EUR|GBP|CAD|AUD|SGD|JPY|KRW|PHP|INR|NZD|CHF)\b)?\s?(\d{1,3}(?:,\d{3})+|\d{4,}|\d+(?:\.\d+)?)(\s?[kK](?![a-zA-Z]))?/g;
  for (const match of expanded.matchAll(pattern)) {
    const symbol = /^[^\d\s]/.test(match[0].trim());
    const plain = match[1]!.replace(/,/g, "");
    if (!symbol && !match[2] && !/,/.test(match[1]!) && plain.length < 4) continue;
    found.add(Math.round(Number(plain) * (match[2] ? 1000 : 1) * 100) / 100);
  }
  return [...found].sort((a, b) => a - b);
}
// Formatting a statement may differ by without changing it: spacing around
// dashes, slashes and colons, and a currency code's non-breaking space.
const statementForm = (text: string) => canonical(text).replace(/\s*([-/:])\s*/g, "$1").replace(/[.;]+$/, "");

const instrument = (text: string) => /\d/.test(text) ? canonical(text) : /\brsus?\b|restricted stock/i.test(text) ? "rsus" : /stock option/i.test(text) ? "stock options" : /equity|ownership/i.test(text) ? "equity" : canonical(text);
const trimClause = (text: string) => canonical(text).replace(/[.;,:]+$/, "");
type Clause = { core: string; sentence: string };
type Tier = { label: string; minimum: number | null; maximum: number | null; currency: string | null };
// Where the posting text is in the cited artifact: string values at key paths
// of the located specimen, the page's JobPosting JSON-LD description (in the
// whole page or in the string at a key path), or the whole file; trimmed to
// the posting body between `from` and `to` when the artifact holds more.
export type DescriptionSource = { artifact?: number; paths?: Array<Array<string | number>>; jsonLd?: boolean; whole?: boolean; rss?: boolean; from?: string; to?: string };
export function artifactText(path: string): string {
  return readArtifact(path);
}
function jsonLdDescription(html: string): string | null {
  for (const match of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(match[1]!) as unknown;
      const found = (Array.isArray(data) ? data : [data]).flatMap((entry) => (entry && typeof entry === "object" && "@graph" in entry ? (entry as { "@graph": unknown[] })["@graph"] : [entry]));
      const posting = found.find((entry) => entry && typeof entry === "object" && typeof (entry as { description?: unknown }).description === "string") as { description: string } | undefined;
      if (posting) return posting.description;
    } catch {
      continue;
    }
  }
  return null;
}
// The substantive units of a posting text: block-level elements and
// sentences, in order, in canonical form.
export function postingUnits(html: string): string[] {
  const blocks = decodeEntities(html)
    .replace(/<\s*(?:script|style)[^>]*>[\s\S]*?<\/\s*(?:script|style)\s*>/gi, "\n")
    .replace(/<\s*(?:br|\/p|\/li|li|\/div|\/h[1-6]|\/ul|\/ol|\/tr|\/section)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/\\n/g, "\n");
  return blocks
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/))
    .map((unit) => canonical(unit).replace(/^[-•·*–]\s*/, ""))
    .filter((unit) => unit.length >= 20);
}
export function descriptionUnits(item: ExpectedItem, source: DescriptionSource): string[] {
  const artifact = item.specimen.artifacts[source.artifact ?? 0]!;
  let text: string;
  if (source.whole) text = readArtifact(artifact.path);
  else if (source.rss) text = /<description>([\s\S]*?)<\/description>/.exec(specimenSegment(artifact))?.[1]?.replace(/<!\[CDATA\[|\]\]>/g, "") ?? "";
  else if (source.paths) {
    const object = specimenObject(artifact);
    const strings = (value: unknown): string[] => typeof value === "string" ? [value] : Array.isArray(value) ? value.flatMap(strings) : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
    text = source.paths.map((keys) => {
      let value: unknown = object;
      for (const key of keys) value = (value as Record<string, unknown> | undefined)?.[key as string];
      return strings(value).join("\n");
    }).join("\n");
  } else text = readArtifact(artifact.path);
  if (source.jsonLd) text = jsonLdDescription(text) ?? "";
  let units = postingUnits(text);
  if (source.from) units = units.slice(Math.max(0, units.findIndex((unit) => unit.includes(canonical(source.from!)))));
  if (source.to) {
    const end = units.findLastIndex((unit) => unit.includes(canonical(source.to!)));
    units = units.slice(0, end + 1);
  }
  return units;
}
// Null when every unit is present in order; otherwise what is missing or out
// of order.
// Spacing around dashes, slashes and colons is formatting (inline tags and
// HTML-to-text conversion move it).
const unitForm = (text: string) => text.replace(/\s*([-/:])\s*/g, "$1");
export function unitsProblem(observed: string, authoredUnits: string[]): string | null {
  const units = authoredUnits.map(unitForm);
  if (!units.length) return "no posting text found in the cited artifact";
  const text = unitForm(canonical(observed));
  let position = 0;
  const missing: string[] = [];
  const outOfOrder: string[] = [];
  for (const unit of units) {
    const index = text.indexOf(unit, position);
    if (index >= 0) position = index;
    else if (text.includes(unit)) outOfOrder.push(unit);
    else missing.push(unit);
  }
  if (missing.length) return `description lacks ${missing.length} of ${units.length} posting units, e.g. ${JSON.stringify(missing[0]!.slice(0, 120))}`;
  if (outOfOrder.length) return `description has ${outOfOrder.length} posting units out of order, e.g. ${JSON.stringify(outOfOrder[0]!.slice(0, 120))}`;
  return null;
}

// Whether an observed value equals the authored value for that field type.
// Returns null when equal, otherwise the reason it differs.
export function difference(field: string, observed: unknown, authored: unknown): string | null {
  const type = fieldTypes[field as ProductField];
  if (authored === null || observed === null) return authored === observed ? null : `expected ${JSON.stringify(authored)}, got ${JSON.stringify(observed)}`;
  switch (type) {
    case "exact":
      return JSON.stringify(observed) === JSON.stringify(authored) ? null : `expected ${JSON.stringify(authored)}, got ${JSON.stringify(observed)}`;
    case "text":
      return typeof observed === "string" && canonical(observed) === canonical(String(authored)) ? null : `text differs: expected ${JSON.stringify(authored)}, got ${JSON.stringify(observed)}`;
    case "places":
      return typeof observed === "string" && JSON.stringify(placesOf(observed)) === JSON.stringify(placesOf(String(authored))) ? null : `places differ: expected ${JSON.stringify(authored)}, got ${JSON.stringify(observed)}`;
    case "url":
      return typeof observed === "string" && sameUrl(observed, String(authored)) ? null : `URL differs: expected ${authored}, got ${String(observed)}`;
    case "statements": {
      if (typeof observed !== "string") return `expected compensation statements, got ${JSON.stringify(observed)}`;
      const statements = (Array.isArray(authored) ? authored : [authored]).map(String);
      const text = statementForm(observed);
      const missing = statements.filter((statement) => !text.includes(statementForm(statement)));
      if (missing.length) return `compensation statement missing or altered: ${JSON.stringify(missing[0])} not in ${JSON.stringify(observed)}`;
      const want = amountsOf(statements.join("\n"));
      const got = amountsOf(observed);
      return JSON.stringify(got) === JSON.stringify(want) ? null : `salary text states other amounts: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`;
    }
    case "clause": {
      const clause = authored as Clause;
      if (typeof observed !== "string") return `expected ${JSON.stringify(clause.core)}, got ${JSON.stringify(observed)}`;
      if (!trimClause(observed).includes(trimClause(clause.core))) return `the stated requirement is missing: expected ${JSON.stringify(clause.core)}, got ${JSON.stringify(observed)}`;
      return canonical(clause.sentence).includes(trimClause(observed)) ? null : `text beyond the stating sentence: got ${JSON.stringify(observed)}`;
    }
    case "equity":
      return typeof observed === "string" && instrument(observed) === instrument(String(authored)) ? null : `equity differs: expected ${JSON.stringify(authored)}, got ${JSON.stringify(observed)}`;
    case "set": {
      const sorted = (value: unknown) => (Array.isArray(value) ? value.map(String).sort() : value);
      return JSON.stringify(sorted(observed)) === JSON.stringify(sorted(authored)) ? null : `set differs: expected ${JSON.stringify(authored)}, got ${JSON.stringify(observed)}`;
    }
    case "ordered":
      return JSON.stringify(observed) === JSON.stringify(authored) ? null : `expected ${JSON.stringify(authored)}, got ${JSON.stringify(observed)}`;
    case "tiers": {
      const want = authored as Tier[];
      const got = observed as Tier[];
      if (!Array.isArray(got) || got.length !== want.length) return `tier count differs: expected ${want.length}, got ${Array.isArray(got) ? got.length : "none"}`;
      const bad = want.findIndex((tier, index) => JSON.stringify(placesOf(tier.label)) !== JSON.stringify(placesOf(got[index]!.label)) || tier.minimum !== got[index]!.minimum || tier.maximum !== got[index]!.maximum || tier.currency !== got[index]!.currency);
      return bad < 0 ? null : `tier ${bad + 1} differs: expected ${JSON.stringify(want[bad])}, got ${JSON.stringify(got[bad])}`;
    }
    case "instant":
      return typeof observed === "string" && Date.parse(observed) === Date.parse(String(authored)) ? null : `date differs: expected ${authored}, got ${String(observed)}`;
    case "description": {
      if (typeof observed !== "string") return "no description";
      const units = (authored as { units?: string[] }).units;
      return units ? unitsProblem(observed, units) : "description check needs the posting units of its artifact (use descriptionDifference)";
    }
    default:
      return `no comparator for ${field}`;
  }
}

export const equals = (field: string, observed: unknown, authored: unknown) => difference(field, observed, authored) === null;

// The comparison for an item's field: a job description is checked against
// the posting units extracted from the item's own cited artifact.
export function itemDifference(item: ExpectedItem, field: string, observed: unknown, authored: unknown): string | null {
  if (field === "jobDescription" && authored && typeof authored === "object" && !Array.isArray(authored) && ("paths" in authored || "jsonLd" in authored || "whole" in authored || "rss" in authored)) {
    return difference(field, observed, { units: descriptionUnits(item, authored as DescriptionSource) });
  }
  return difference(field, observed, authored);
}

// ---------------------------------------------------------------------------
// Cue scan (Phase 0, Codex finding 3): the sentences of a specimen that
// mention a field's subject. It reads only the specimen's own artifacts, never
// normalizer output. Every asserted Unknown whose specimen has a cue needs a
// reviewed disposition in the cue audit (field-coverage-cue-audit.json).
export const cueFiles = { audit: "tests/fixtures/coverage/field-coverage-cue-audit.json" };
export const cuePatterns: Partial<Record<ProductField, RegExp>> = {
  remoteStatus: /\b(?:remote(?:ly)?|hybrid|on-?site|in[- ]office|in the office|in-person|work from home|wfh|telecommut\w*|days? (?:a|per) week)\b/i,
  residencyRequirement: /\b(?:resid\w*|based in|located in|must (?:live|be located)|eligible to (?:work|apply) from|candidates (?:in|from|located)|anywhere in|only (?:open|available) to)\b/i,
  residencyExclusions: /\b(?:not (?:able to )?(?:hire|consider|eligible)|unable to (?:hire|consider)|exclud\w*|except\b)/i,
  workAuthorizationRequirement: /\b(?:authori[sz]\w*|work permit|right to work|citizen\w*|security clearance|clearance)\b/i,
  visaSponsorship: /\b(?:sponsor\w*|visa\w*)\b/i,
  relocationSupport: /\brelocat\w*/i,
  employerOfRecordRegions: /\b(?:employer of record|\bEOR\b|deel|oyster|remote\.com)\b/i,
  employmentType: /\b(?:full[- ]time|part[- ]time|contract(?:or)?|temporary|temp\b|intern(?:ship)?|permanent|1099|freelanc\w*|fixed[- ]term)\b/i,
  seniority: /\b(?:senior|junior|lead|principal|director|vice president|vp|head of|entry[- ]level|mid[- ]level|experience level|seniority)\b/i,
  timeZoneRequirements: /\b(?:time ?zones?|[PMCE][SD]?T\b|GMT|UTC|CET|AEST|hours of|overlap|business hours)\b/,
  salaryMin: /(?:[$€£₹¥]\s?\d|\b(?:salary|compensation|pay range|base pay|OTE|on-target|per hour|per year|annual(?:ly)?)\b)/i,
  compensationBasis: /\b(?:base (?:salary|pay)|OTE|on-target|total compensation|variable)\b/i,
  bonus: /\b(?:bonus\w*|commissions?|incentive\w*|variable (?:pay|compensation))\b/i,
  closingDate: /\b(?:deadline|apply by|applications? (?:close|will close|are accepted until|due)|closing date|until)\b/i,
  postingDate: /\b(?:posted|date posted|posting date)\b/i,
  atsRequisitionId: /\b(?:requisition|req(?:\.|uisition)? ?(?:id|#|number)|job id|reference (?:number|code))\b/i,
};
// Fields a cue pattern also covers.
export const cueOf: Partial<Record<ProductField, ProductField>> = {
  workArrangements: "remoteStatus", residencyRegions: "residencyRequirement", workAuthorizationRegions: "workAuthorizationRequirement",
  seniorityLabel: "seniority", salaryMax: "salaryMin", currency: "salaryMin", salaryText: "salaryMin", compensationTiers: "salaryMin",
};
export function cueSentences(item: ExpectedItem, field: ProductField): string[] {
  const pattern = cuePatterns[cueOf[field] ?? field];
  if (!pattern) return [];
  const text = item.specimen.artifacts.map((artifact) => decodeEntities(specimenSegment(artifact)).replace(/<[^>]*>/g, "\n")).join("\n");
  const sentences = text.split(/\n+|(?<=[.!?])\s+/).map((sentence) => sentence.replace(/\s+/g, " ").trim()).filter((sentence) => sentence.length > 3 && sentence.length < 600);
  return [...new Set(sentences.filter((sentence) => pattern.test(sentence) && !/^[{\["]/.test(sentence)))];
}
