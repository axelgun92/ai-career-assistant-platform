// The authentic language-eligibility corpus (December 17, 2026): complete
// public job postings from real employers, each kept as the unchanged job
// object the employer's applicant-tracking API returned, read through the
// production source adapter, the shared normalizer and the eligibility
// function. Nothing here constructs or edits job-description text; applicant
// profiles are the only variable (approved clarification 4).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  languageEligibility,
  languageProfileSchema,
  type LanguageProfile,
  type LanguageRequirementNode,
  type RawOpportunity,
} from "@ai-career/core";
import { customerSuccessDiscoveryConfiguration } from "@ai-career/customer-success";
import { createFixtureTransport, defaultAdapterRegistry, type CollectContext } from "@ai-career/discovery";
import { createRetrievedOpportunityNormalizer } from "@ai-career/normalization";

export type Outcome = "COMPATIBLE" | "REJECT" | "REVIEW";
export interface Deviation {
  kind: "representation" | "outcome";
  profile?: string;
  observed: unknown;
  explanation: string;
}
export interface AuthenticPosting {
  file: string;
  provenance: "verified-authentic";
  platform: "greenhouse" | "lever" | "ashby";
  board: string;
  employer: string;
  title: string;
  sourceUrl: string;
  sourceJobId: string;
  apiUrl: string;
  captured: string;
  note: string | null;
  languageWording: string[];
  expected: {
    // "en", a single non-English code, or "en+fr" for complete versions in both.
    // The complete posting versions ("en", "en+fr"); empty when there is none.
    postingLanguage: string;
    // Partial posting versions (a partial translation), where recorded.
    partial?: string[];
    required: string[];
    preferred: string[];
    ambiguous: string[];
    incidental: string[];
    // Non-English postings: the languages their uninterpreted statements name.
    uninterpreted?: string[];
    outcomes: Record<string, Outcome>;
  };
  deviations: Deviation[];
  raw: Record<string, unknown>;
}

export const postingsDirectory = "tests/fixtures/real-evidence/language/postings";
export const authenticPostings: AuthenticPosting[] = readdirSync(postingsDirectory)
  .filter((file) => file.endsWith(".json"))
  .sort()
  .map((file) => ({ file, ...(JSON.parse(readFileSync(path.join(postingsDirectory, file), "utf8")) as Omit<AuthenticPosting, "file">) }));
export const postingById = (id: string) => {
  const found = authenticPostings.find((posting) => posting.sourceJobId === id || posting.sourceJobId.startsWith(id));
  if (!found) throw new Error(`no authentic posting ${id}`);
  return found;
};

// The adapter configuration and the API response wrapper each platform's
// public board endpoint returns, holding only this job.
const sourceOf = (posting: AuthenticPosting) => {
  if (posting.platform === "greenhouse") return { config: { board: posting.board }, body: { jobs: [posting.raw], meta: { total: 1 } } };
  if (posting.platform === "lever") return { config: { site: posting.board, company: posting.employer }, body: [posting.raw] };
  return { config: { board: posting.board, company: posting.employer }, body: { apiVersion: "1", jobs: [posting.raw] } };
};

// The posting as the production adapter delivers it (API path).
export async function collectPosting(posting: AuthenticPosting): Promise<RawOpportunity> {
  const adapter = defaultAdapterRegistry.get(posting.platform)!;
  const { config: input, body } = sourceOf(posting);
  const config = adapter.configSchema.parse(input);
  const url = adapter.verificationUrl(config);
  if (url !== posting.apiUrl) throw new Error(`${posting.file}: adapter URL ${url} differs from the recorded ${posting.apiUrl}`);
  const context: CollectContext = {
    transport: createFixtureTransport({ [url]: { status: 200, contentType: "application/json", body: JSON.stringify(body) } }),
    discovery: customerSuccessDiscoveryConfiguration,
    keepTitle: () => true,
    env: {},
    now: () => new Date(`${posting.captured}T12:00:00.000Z`),
    maxPages: 1,
    maxDetailRequests: 1,
  };
  const result = await adapter.collect(context, config);
  if (result.issues.length) throw new Error(`${posting.file}: ${JSON.stringify(result.issues)}`);
  if (result.listings.length !== 1) throw new Error(`${posting.file}: ${result.listings.length} listings`);
  return result.listings[0]!;
}

const normalizer = createRetrievedOpportunityNormalizer();
export async function normalizedFacts(posting: AuthenticPosting) {
  const raw = await collectPosting(posting);
  const { opportunity } = await normalizer.normalize(raw);
  return { raw, jdLanguage: opportunity.jdLanguage, languageRequirements: opportunity.languageRequirements };
}

// Applicant profiles. "en": English only, native, accepting English
// postings (Alex's configuration). "en+xx": native English and native xx,
// accepting postings in either language.
export function applicant(name: string): LanguageProfile {
  const codes = name.split("+");
  return languageProfileSchema.parse({
    schemaVersion: 2,
    acceptedJdLanguages: codes,
    languages: codes.map((code) => ({ code, native: true, proficiency: null })),
    rejectUnsupportedJdLanguage: true,
    rejectUnmetMandatory: true,
  });
}

export function outcomeFor(facts: { jdLanguage: unknown; languageRequirements: unknown }, profile: LanguageProfile) {
  const result = languageEligibility({ jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements, profile });
  return { status: result.status as Outcome, reasons: result.reasons.map((reason) => reason.code) };
}

// The languages a requirement expression names, by what the employer stated:
// required (named in a mandatory statement, alternatives included; also
// where only the grouping of mandatory languages is unresolved), ambiguous
// (whether the language is mandatory is unresolved) and preferred
// (preferred, optional or not required only).
export function statedLanguages(expression: LanguageRequirementNode | null) {
  const required = new Set<string>();
  const ambiguous = new Set<string>();
  const named = new Set<string>();
  const strengths = (node: LanguageRequirementNode, into: Map<string, Set<string>>) => {
    if (node.type === "LANGUAGE") {
      named.add(node.language);
      into.set(node.language, new Set([...(into.get(node.language) ?? []), node.strength]));
    } else if (node.type === "UNCERTAIN") node.readings.forEach((reading) => strengths(reading, into));
    else node.children.forEach((child) => strengths(child, into));
  };
  const walk = (node: LanguageRequirementNode) => {
    if (node.type === "LANGUAGE") {
      named.add(node.language);
      if (node.strength === "REQUIRED") required.add(node.language);
    } else if (node.type === "UNCERTAIN") {
      const within = new Map<string, Set<string>>();
      node.readings.forEach((reading) => strengths(reading, within));
      for (const [language, set] of within) {
        if (set.size === 1 && set.has("REQUIRED")) required.add(language);
        else if (set.has("REQUIRED")) ambiguous.add(language);
      }
    } else node.children.forEach(walk);
  };
  if (expression) walk(expression);
  for (const language of required) ambiguous.delete(language);
  const sorted = (set: Set<string>) => [...set].sort();
  return {
    required: sorted(required),
    ambiguous: sorted(ambiguous),
    preferred: sorted(new Set([...named].filter((language) => !required.has(language) && !ambiguous.has(language)))),
  };
}

// Every profile a posting is checked against: English only, and English with
// each language the posting involves.
// The complete posting versions.
export const postingVersions = (expected: { postingLanguage: string }) => expected.postingLanguage.split("+").filter(Boolean);

export function profilesFor(posting: AuthenticPosting): string[] {
  const { expected } = posting;
  const involved = new Set([
    ...expected.required, ...expected.preferred, ...expected.ambiguous, ...expected.incidental, ...(expected.uninterpreted ?? []),
    ...postingVersions(expected), ...(expected.partial ?? []),
  ]);
  involved.delete("en");
  return ["en", ...[...involved].sort().map((code) => `en+${code}`)];
}
