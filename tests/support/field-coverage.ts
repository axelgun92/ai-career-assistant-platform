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
import { listingUrlKey } from "@ai-career/deduplication";
import { coverageEvidence, type EvidenceItem } from "./coverage-evidence";
import { contractFields } from "./coverage-matrix";

export const expectationsFile = "tests/fixtures/coverage/field-coverage-expectations.json";

// The two language fields keep their INTERIM_WORKSTREAM cells (WP-L4).
export const productFields = contractFields.filter((field) => field !== "jdLanguage" && field !== "languageRequirements");
export type ProductField = (typeof productFields)[number];

// How each contract field is compared.
//   exact        identical value (codes, amounts, identifiers, empty-by-design fields)
//   text         same canonical text (names stated by a source or the posting)
//   places       the same text after formatting; recognized state, province
//                and country abbreviations stand for their names in place;
//                ";"-, "|"- or line-separated alternatives in any order;
//                a comma-level reordering needs review (comparePlaces)
//   statements   the authored compensation statement(s) (§51: the whole
//                statement is the salary text), the same text after
//                formatting; several are joined by " / " as the reader does
//   url          same scheme, host, path (trailing slash aside) and query
//   clause       the authored core is present and nothing comes from outside
//                the sentence that states it (a requirement in the posting's words)
//   equity       the same instrument (RSUs, stock options, equity) or the same stated grant
//   set          the same members, any order; ordered: the same members in order
//   tiers        the same tiers in order: same amounts and currency, labels as places
//   instant      the same moment
//   description  every unit (paragraph, list item or sentence, however short)
//                of the posting text in the cited artifact, extracted by the
//                test itself, is present as whole words and in order;
//                HTML-to-text formatting is ignored
// Each comparison passes, is a MISMATCH or needs REVIEW (compare).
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
// listingId: the specimen's listing ID under its source's identifier contract
// (the adapter's externalId), for items that do not author externalListingId.
export interface Specimen { url: string | null; tier: "historical" | "live"; artifacts: Artifact[]; listingId?: string | null }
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
// The ID part of a listing ID: after its source prefix ("linkedin:4465315142"
// → "4465315142"; "workday/Workday:/job/…" → "/job/…").
const idPart = (listingId: string) => listingId.slice(listingId.lastIndexOf(":") + 1);
// Whether text states a token as a whole (not inside a longer identifier:
// "871617900" is not stated by "8716179002").
function statesToken(text: string, token: string): boolean {
  const form = canonical(token);
  for (let index = text.indexOf(form); index >= 0; index = text.indexOf(form, index + 1)) {
    const end = index + form.length;
    if ((index === 0 || !/[\p{L}\p{N}]/u.test(text[index - 1]!)) && (end >= text.length || !/[\p{L}\p{N}]/u.test(text[end]!))) return true;
  }
  return false;
}
// Null when a recorded listing ID names the specimen under the source's
// identifier contract: a URL-valued ID is the specimen URL; a path-shaped ID
// is the specimen URL's key as the product derives it (listingUrlKey,
// packages/deduplication/src/listing-identity.ts) or the URL's path ending
// (Workday "<tenant>/<site>:/job/…"); any other ID is stated by the cited
// specimen as a whole token.
function listingIdProblem(listingId: string, specimenUrl: string | null, cited: string): string | null {
  if (/^https?:\/\//i.test(listingId)) return specimenUrl && sameUrl(listingId, specimenUrl) ? null : `listing ID ${listingId} is not the specimen URL ${specimenUrl}`;
  const part = idPart(listingId);
  if (part.includes("/")) {
    const matches = specimenUrl !== null && (part === listingUrlKey(specimenUrl) || (part.startsWith("/") && new URL(specimenUrl).pathname.replace(/\/+$/, "").endsWith(part.replace(/\/+$/, ""))));
    return matches ? null : `listing ID ${listingId} does not name the specimen URL ${specimenUrl}`;
  }
  return statesToken(cited, part) ? null : `listing ID ${JSON.stringify(listingId)} is not stated by the cited specimen`;
}

// Replay binding (Codex WP2 reviews of 7e8df70, f10e70b and 8a844ae): the specimen the
// test normalizes must be the specimen its citations locate. Every replayed
// identifier (listing ID and URL path) must be found in the cited specimen,
// the replayed URL must be the specimen's recorded URL, and the title and
// opening posting text must be found there too; checking citations and
// replay separately would let them refer to different postings.
export function replayBindingProblem(item: ExpectedItem, raw: { externalId?: string | null; sourceUrl?: string | null; title?: string | null; description?: string | null }): string | null {
  const cited = item.specimen.artifacts.map((artifact) => canonical(specimenSegment(artifact))).join("\n");
  // 1. The replayed URL is the specimen's recorded URL (a matching listing ID
  //    never overrides a conflicting URL).
  if (raw.sourceUrl && !item.specimen.url) return `the specimen records no URL to check the replayed URL ${raw.sourceUrl} against`;
  if (raw.sourceUrl && item.specimen.url && !sameUrl(raw.sourceUrl, item.specimen.url)) return `replayed URL ${raw.sourceUrl} conflicts with the specimen URL ${item.specimen.url}`;
  // 2. The replayed listing ID is the specimen's listing ID, exactly
  //    (authored externalListingId, or specimen.listingId): never a part or
  //    a longer form of it. The recorded ID itself must name the specimen.
  const recorded = (item.expected.externalListingId as string | null | undefined) ?? item.specimen.listingId ?? null;
  const id = raw.externalId ?? null;
  if (id !== recorded) return `replayed listing ID ${JSON.stringify(id)} is not the specimen's listing ID ${JSON.stringify(recorded)}`;
  const listingProblem = recorded ? listingIdProblem(recorded, item.specimen.url, cited) : null;
  if (listingProblem) return listingProblem;
  // 3. The replayed URL is stated by the cited specimen, or built from an ID
  //    the specimen states (its last path segment, or the listing ID, as a
  //    whole token).
  if (raw.sourceUrl) {
    const url = new URL(raw.sourceUrl);
    const lastSegment = url.pathname.replace(/\/+$/, "").split("/").pop() ?? "";
    const plainId = recorded && !/^https?:\/\//i.test(recorded) && !idPart(recorded).includes("/") ? idPart(recorded) : null;
    const stated = statesToken(cited, raw.sourceUrl) || statesToken(cited, url.host + url.pathname);
    const built = (lastSegment.length >= 4 && statesToken(cited, lastSegment)) || (plainId !== null && statesToken(canonical(url.pathname), plainId));
    if (!stated && !built) return `replayed URL ${raw.sourceUrl} is not stated by the cited specimen`;
  }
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
// Comparison verdicts (Alex, December 19, 2026, after Codex's review of
// f10e70b). A comparison passes, is a material mismatch, or needs a person's
// review. The comparators are conservative: they ignore only formatting the
// contract does not fix. Anything they cannot safely call equivalent is a
// mismatch or a review, never a pass. They interpret no amounts, places or
// meanings: the structured fields (salary amounts, currency, basis, tiers,
// residency, arrangement) are asserted separately, each exactly.
export type Verdict = { verdict: "PASS" } | { verdict: "MISMATCH" | "REVIEW"; detail: string };
const pass: Verdict = { verdict: "PASS" };
const mismatch = (detail: string): Verdict => ({ verdict: "MISMATCH", detail });
const review = (detail: string): Verdict => ({ verdict: "REVIEW", detail });

// ---------------------------------------------------------------------------
// Places (location and tier labels): literal text after formatting. The only
// other equivalences:
//   - a recognized abbreviation standing in place for its name: a U.S. state
//     or Canadian province code, or a short form of the United States or the
//     United Kingdom, as a whole comma-separated part (nothing is moved);
//   - alternatives separated by ";", "|" or a line break, in another order,
//     each alternative kept whole.
// Text that differs only in the order of comma-separated parts within an
// alternative (or of a parenthesized list) may be reordered alternatives or
// a broken association (a region or qualifier moved to another place), so it
// needs review. Any other difference is a mismatch.
const stateNames: Record<string, string> = {
  al: "alabama", ak: "alaska", az: "arizona", ar: "arkansas", ca: "california", co: "colorado", ct: "connecticut", de: "delaware", fl: "florida", ga: "georgia",
  hi: "hawaii", id: "idaho", il: "illinois", in: "indiana", ia: "iowa", ks: "kansas", ky: "kentucky", la: "louisiana", me: "maine", md: "maryland",
  ma: "massachusetts", mi: "michigan", mn: "minnesota", ms: "mississippi", mo: "missouri", mt: "montana", ne: "nebraska", nv: "nevada", nh: "new hampshire",
  nj: "new jersey", nm: "new mexico", ny: "new york", nc: "north carolina", nd: "north dakota", oh: "ohio", ok: "oklahoma", or: "oregon", pa: "pennsylvania",
  ri: "rhode island", sc: "south carolina", sd: "south dakota", tn: "tennessee", tx: "texas", ut: "utah", vt: "vermont", va: "virginia", wa: "washington",
  wv: "west virginia", wi: "wisconsin", wy: "wyoming", dc: "district of columbia", "d.c.": "district of columbia", pr: "puerto rico",
  ab: "alberta", bc: "british columbia", mb: "manitoba", nb: "new brunswick", nl: "newfoundland and labrador", ns: "nova scotia", on: "ontario",
  pe: "prince edward island", qc: "quebec", sk: "saskatchewan", yt: "yukon", nu: "nunavut", nt: "northwest territories",
  us: "united states", usa: "united states", "u.s.": "united states", "u.s.a.": "united states", "united states of america": "united states",
  uk: "united kingdom", "u.k.": "united kingdom",
};
// One alternative in canonical form, abbreviations replaced in place.
function placeForm(alternative: string): string {
  return canonical(alternative)
    .split(/\s*([,()])\s*/)
    .map((part, index) => (index % 2 ? { ",": ", ", "(": " (", ")": ") " }[part]! : stateNames[part] ?? part))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}
const placeAlternatives = (text: string) => text.split(/[;|\n]/).map(placeForm).filter(Boolean);
// The same alternatives with their comma-separated parts (and any
// parenthesized list) in sorted order: equal only when the text differs by
// the order of those parts.
function looseAlternative(alternative: string): string {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of alternative) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else current += char;
  }
  parts.push(current);
  return parts
    .map((part) => part.trim().replace(/\(([^()]*)\)/g, (_whole, inner: string) => `(${inner.split(",").map((entry) => entry.trim()).sort().join(", ")})`))
    .sort()
    .join(" + ");
}
export function comparePlaces(observed: string, authored: string): Verdict {
  const got = placeAlternatives(observed);
  const want = placeAlternatives(authored);
  if (JSON.stringify([...got].sort()) === JSON.stringify([...want].sort())) return pass;
  const loose = (alternatives: string[]) => JSON.stringify(alternatives.map(looseAlternative).sort());
  if (loose(got) === loose(want)) return review(`same places in another order or grouping; whether every place keeps its region and qualifier needs review: expected ${JSON.stringify(authored)}, got ${JSON.stringify(observed)}`);
  return mismatch(`places differ: expected ${JSON.stringify(authored)}, got ${JSON.stringify(observed)}`);
}

// ---------------------------------------------------------------------------
// Salary text (§51: the whole compensation statement is the salary text):
// the normalized text must be the authored statement. Formatting only is
// ignored: canonical text, spacing around dashes, slashes and colons, and the
// final sentence punctuation. Several authored statements (regional tiers)
// are compared the way the shared reader writes them: in order, joined by
// " / " (packages/normalization/src/job-text-facts.ts, tier statements). No
// amount or wording is interpreted, so any added, removed or altered words
// (a correction, a bonus, another period or currency) are a mismatch.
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
// The units of a posting text: block-level elements and sentences, in order,
// in canonical form. Every unit with a letter or digit counts, however short
// ("No visa sponsorship.", "French required."): only HTML-to-text and
// presentation formatting (tags, entities, bullets, spacing) is ignored.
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
    .filter((unit) => /[\p{L}\p{N}]/u.test(unit));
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
// Statements the eligibility and triage facts are read from (work
// authorization, sponsorship, residency, location, arrangement, time zone,
// language): named first when missing, since losing one changes a decision.
const decisionCue = /\b(?:visa|sponsor\w*|resid\w*|citizen\w*|authori[sz]\w*|clearance|relocat\w*|on-?site|hybrid|remote|in[- ]office|time ?zones?|languages?|bilingual|fluen\w*|english|french|german|spanish|portuguese|italian|dutch|polish|japanese|mandarin|korean|only|required|must)\b/i;
// Spacing around dashes, slashes and colons is formatting (inline tags and
// HTML-to-text conversion move it).
const unitForm = (text: string) => text.replace(/\s*([-/:])\s*/g, "$1");
const wordChar = /[\p{L}\p{N}]/u;
// The next occurrence of a unit at or after a position, as whole words.
function findUnit(text: string, unit: string, from: number): number {
  for (let index = text.indexOf(unit, from); index >= 0; index = text.indexOf(unit, index + 1)) {
    const before = index === 0 || !wordChar.test(text[index - 1]!);
    const after = index + unit.length >= text.length || !wordChar.test(text[index + unit.length]!) || !wordChar.test(unit[unit.length - 1]!);
    if (before && after) return index;
  }
  return -1;
}
// Null when every unit is present in order; otherwise what is missing or out
// of order, decision-relevant statements first.
export function unitsProblem(observed: string, authoredUnits: string[]): string | null {
  const units = authoredUnits.map(unitForm);
  if (!units.length) return "no posting text found in the cited artifact";
  const text = unitForm(canonical(observed));
  let position = 0;
  const missing: string[] = [];
  const outOfOrder: string[] = [];
  for (const unit of units) {
    const index = findUnit(text, unit, position);
    if (index >= 0) position = index + unit.length;
    else if (findUnit(text, unit, 0) >= 0) outOfOrder.push(unit);
    else missing.push(unit);
  }
  const first = (list: string[]) => JSON.stringify((list.find((unit) => decisionCue.test(unit)) ?? list[0]!).slice(0, 120));
  const decisive = (list: string[]) => list.filter((unit) => decisionCue.test(unit)).length;
  if (missing.length) return `description lacks ${missing.length} of ${units.length} posting units (${decisive(missing)} decision-relevant), e.g. ${first(missing)}`;
  if (outOfOrder.length) return `description has ${outOfOrder.length} posting units out of order (${decisive(outOfOrder)} decision-relevant), e.g. ${first(outOfOrder)}`;
  return null;
}

// The verdict for an observed value against the authored value of a field.
export function compare(field: string, observed: unknown, authored: unknown): Verdict {
  const type = fieldTypes[field as ProductField];
  const differs = (what: string) => mismatch(`${what}: expected ${JSON.stringify(authored)}, got ${JSON.stringify(observed)}`);
  if (authored === null || observed === null) return authored === observed ? pass : differs("value differs");
  switch (type) {
    case "exact":
    case "ordered":
      return JSON.stringify(observed) === JSON.stringify(authored) ? pass : differs("value differs");
    case "text":
      return typeof observed === "string" && canonical(observed) === canonical(String(authored)) ? pass : differs("text differs");
    case "places":
      return typeof observed === "string" ? comparePlaces(observed, String(authored)) : differs("places differ");
    case "url":
      return typeof observed === "string" && sameUrl(observed, String(authored)) ? pass : differs("URL differs");
    case "statements": {
      if (typeof observed !== "string") return differs("expected compensation statements");
      const statements = (Array.isArray(authored) ? authored : [authored]).map(String);
      return statementForm(observed) === statementForm(statements.join(" / ")) ? pass : differs("salary text differs");
    }
    case "clause": {
      const clause = authored as Clause;
      if (typeof observed !== "string") return differs("expected the stated requirement");
      if (!trimClause(observed).includes(trimClause(clause.core))) return mismatch(`the stated requirement is missing: expected ${JSON.stringify(clause.core)}, got ${JSON.stringify(observed)}`);
      return canonical(clause.sentence).includes(trimClause(observed)) ? pass : mismatch(`text beyond the stating sentence: got ${JSON.stringify(observed)}`);
    }
    case "equity":
      return typeof observed === "string" && instrument(observed) === instrument(String(authored)) ? pass : differs("equity differs");
    case "set": {
      const sorted = (value: unknown) => (Array.isArray(value) ? value.map(String).sort() : value);
      return JSON.stringify(sorted(observed)) === JSON.stringify(sorted(authored)) ? pass : differs("set differs");
    }
    case "tiers": {
      const want = authored as Tier[];
      const got = observed as Tier[];
      if (!Array.isArray(got) || got.length !== want.length) return mismatch(`tier count differs: expected ${want.length}, got ${Array.isArray(got) ? got.length : "none"}`);
      let reviewed: Verdict | null = null;
      for (const [index, tier] of want.entries()) {
        const other = got[index]!;
        if (tier.minimum !== other.minimum || tier.maximum !== other.maximum || tier.currency !== other.currency) return mismatch(`tier ${index + 1} differs: expected ${JSON.stringify(tier)}, got ${JSON.stringify(other)}`);
        const label = comparePlaces(other.label, tier.label);
        if (label.verdict === "MISMATCH") return mismatch(`tier ${index + 1} label: ${label.detail}`);
        if (label.verdict === "REVIEW") reviewed ??= review(`tier ${index + 1} label: ${label.detail}`);
      }
      return reviewed ?? pass;
    }
    case "instant":
      return typeof observed === "string" && Date.parse(observed) === Date.parse(String(authored)) ? pass : differs("date differs");
    case "description": {
      if (typeof observed !== "string") return mismatch("no description");
      const units = (authored as { units?: string[] }).units;
      if (!units) return mismatch("description check needs the posting units of its artifact (use itemDifference)");
      const problem = unitsProblem(observed, units);
      return problem ? mismatch(problem) : pass;
    }
    default:
      return mismatch(`no comparator for ${field}`);
  }
}

// Null when the comparison passes; otherwise the verdict and why
// ("MISMATCH: …" or "REVIEW: …").
export function difference(field: string, observed: unknown, authored: unknown): string | null {
  const verdict = compare(field, observed, authored);
  return verdict.verdict === "PASS" ? null : `${verdict.verdict}: ${verdict.detail}`;
}

export const equals = (field: string, observed: unknown, authored: unknown) => difference(field, observed, authored) === null;

// Manual review (Codex WP2 review of 8a844ae). A comparison that needs REVIEW
// passes only with a person's approval recorded under that exact cell
// ("<item key>.<field>" in expectations.reviews), which must state the
// expected and observed values it approved, the reviewer, the date
// (YYYY-MM-DD) and the reason. A missing part, or a change to either value,
// voids it; an approval of another specimen or field is under another key and
// never applies.
export interface ReviewApproval { expected: unknown; observed: unknown; reviewer: string; date: string; reason: string }
export function reviewApprovalProblem(approval: unknown, expected: unknown, observed: unknown): string | null {
  if (!approval || typeof approval !== "object") return "no recorded review approval for this cell";
  const record = approval as Record<string, unknown>;
  for (const part of ["expected", "observed", "reviewer", "date", "reason"]) if (!(part in record)) return `review approval lacks ${part}`;
  if (typeof record.reviewer !== "string" || !record.reviewer.trim()) return "review approval names no reviewer";
  if (typeof record.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(record.date) || Number.isNaN(Date.parse(`${record.date}T00:00:00Z`))) return "review approval has no valid date (YYYY-MM-DD)";
  if (typeof record.reason !== "string" || record.reason.trim().length < 10) return "review approval gives no reason";
  if (JSON.stringify(record.expected) !== JSON.stringify(expected)) return "review approval was for another expected value";
  if (JSON.stringify(record.observed) !== JSON.stringify(observed)) return "review approval was for another observed value";
  return null;
}
// The outcome of one cell's comparison in the generated test: null when it
// passes; a REVIEW passes only with a valid approval for that exact cell.
export function reviewedProblem(cell: string, found: string | null, reviews: Record<string, unknown> | undefined, expected: unknown, observed: unknown): string | null {
  if (!found?.startsWith("REVIEW:")) return found;
  const problem = reviewApprovalProblem(reviews?.[cell], expected, observed);
  return problem ? `${found} (${problem})` : null;
}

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
