// Real evidence for the product-wide coverage cells (Normalization Plan WP2),
// built through the production paths: adapter fixture listings (API, FEED,
// EMBEDDED, PUBLIC), real extension captures (Mode A "single", Mode B
// "batch") through the capture mapping, and real job-description text
// through the manual normalizer (manual entry, pasted posting). Nothing
// reaches the network.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { JSDOM } from "jsdom";
import { manualOpportunitySubmissionSchema, manualRawOpportunity, rawOpportunitySchema, type RawOpportunity } from "@ai-career/core";
import { buildCaptureEnvelope } from "../../apps/extension/src/envelope";
import { capturedListing, parseCapture } from "../../apps/web/src/server/extension-capture";
import { readJobPage } from "../../apps/web/src/server/page-capture-acquisition";
import { collectFixture, type FixtureAdapterKey } from "./adapter-fixture-harness";

export interface EvidenceItem {
  source: string;
  path: "API" | "FEED" | "EMBEDDED" | "PUBLIC" | "EXT_A" | "EXT_B" | "MANUAL" | "PASTE";
  label: string;
  evidencePath: string;
  normalizer: "retrieved" | "manual";
  raw: RawOpportunity;
}

const json = <T>(file: string) => JSON.parse(readFileSync(file, "utf8")) as T;
const round2File = "tests/fixtures/real-captures/feature-14b-live-round-2.json";
const linkedinPagesFile = "tests/fixtures/real-captures/linkedin-nov7-job-pages.json";
const salesforceFile = "tests/fixtures/real-captures/linkedin-nov28-salesforce.json";
const wttjPagesFile = "tests/fixtures/real-captures/wttj-e2-pages.json";
const modeBe4File = "tests/fixtures/real-captures/mode-b-e4-linkedin-nov5.json";
const modeBe5File = "tests/fixtures/real-captures/mode-b-e5-linkedin-nov7.json";
const modeAPagesDir = "tests/fixtures/pages/mode-a-2026-12-19";
const modeAPagesFile = `${modeAPagesDir}/pages.json`;
const pastedPostings = ["lever-1345438c"];

type StoredCapture = {
  sourceUrl: string; applicationUrl: string | null; externalId: string | null; requisitionId: string | null; rawTitle: string | null;
  rawCompany: string | null; rawLocation: string | null; rawSalaryText: string | null; rawEmploymentType: string | null;
  rawPostingDate: string | null; rawDescription: string; sourceMetadata: Record<string, unknown>; contentHash: string; createdAt: string;
};
// A stored Mode A capture as the listing it was ingested as.
function storedCapture(record: StoredCapture): RawOpportunity {
  const retrieval = {
    retrievalType: "BROWSER_ASSISTED", sourceCategory: /greenhouse|smartrecruiters|myworkdayjobs/.test(record.sourceUrl) ? "ATS" : "JOB_BOARD",
    retrievalSourceId: null, retrievalRunId: null, contentHash: record.contentHash,
  };
  return rawOpportunitySchema.parse({
    retrieval,
    source: "browser-extension", sourceType: "BROWSER_EXTENSION", sourceUrl: record.sourceUrl, applicationUrl: record.applicationUrl,
    domain: "customer-success", externalId: record.externalId, requisitionId: record.requisitionId, title: record.rawTitle, company: record.rawCompany,
    location: record.rawLocation, description: record.rawDescription, salaryText: record.rawSalaryText, employmentType: record.rawEmploymentType,
    postingDate: record.rawPostingDate, sourceMetadata: record.sourceMetadata, rawPayload: null, discoveredAt: new Date(record.createdAt),
  }) as RawOpportunity;
}

// A real page read by the production reader and capture mapping.
function pageCapture(html: string, url: string, method: "single" | "batch", capturedAt = new Date("2026-12-08T10:00:00Z")): RawOpportunity {
  const window = new JSDOM(html, { url, runScripts: "outside-only" }).window;
  try {
    const extraction = readJobPage(window.document);
    if (!extraction) throw new Error(`no posting on ${url}`);
    const built = buildCaptureEnvelope({ ...extraction, pageUrl: url }, "page", { extensionVersion: "0.4.0", capturedAt });
    if (!built.ok) throw new Error(`${url}: ${built.problems.join("; ")}`);
    return capturedListing(parseCapture(built.envelope), { pairingId: "coverage", domain: "customer-success", receivedAt: capturedAt, method }).raw;
  } finally {
    window.close();
  }
}

type ModeBListing = { sourceUrl: string; externalId: string; title: string; company: string; location: string; employmentType: string; postingDate: string; capturedAt: string; seniority: string[] | null; description: string };
// A Mode B read as the job-page reader's fields (the E4 replay).
function modeBCapture(listing: ModeBListing): RawOpportunity {
  const capturedAt = new Date(listing.capturedAt);
  const linkedin = listing.sourceUrl.includes("linkedin.com");
  const envelope = {
    schemaVersion: 1, pageUrl: listing.sourceUrl, extractor: linkedin ? "site:linkedin" : "structured-data", capturedAt: capturedAt.toISOString(),
    extensionVersion: "0.3.0", readerRevision: 1, notes: [], pageTitle: null, pageText: null,
    fields: {
      title: listing.title, company: listing.company, location: listing.location, description: listing.description, employmentType: listing.employmentType,
      postedAt: listing.postingDate, seniority: listing.seniority?.[0] ?? null, ...(linkedin ? { siteJobId: listing.externalId.split(":")[1] } : {}),
    },
  };
  return capturedListing(parseCapture(envelope), { pairingId: "coverage", domain: "customer-success", receivedAt: capturedAt, method: "batch" }).raw;
}

// The product's own manual submission: typed fields plus the description
// (manual entry), or the whole pasted posting with nothing typed (paste).
function manualRaw(submission: Record<string, unknown>): RawOpportunity {
  return manualRawOpportunity(manualOpportunitySubmissionSchema.parse({ domain: "customer-success", ...submission }), new Date("2026-12-08T00:00:00Z"));
}

const adapterPaths: Array<[FixtureAdapterKey, EvidenceItem["path"]]> = [
  ["greenhouse", "API"], ["lever", "API"], ["ashby", "API"], ["smartrecruiters", "API"], ["workable", "API"], ["remote-ok", "API"],
  ["himalayas", "API"], ["working-nomads", "API"], ["we-work-remotely", "FEED"], ["wellfound", "EMBEDDED"], ["workday", "PUBLIC"],
];
const adapterFixture: Record<string, string> = {
  greenhouse: "response.json", lever: "response.json", ashby: "response.json", smartrecruiters: "response.json", workable: "response.json",
  "remote-ok": "response.json", himalayas: "response.json", "working-nomads": "response.json", "we-work-remotely": "response.rss",
  wellfound: "response.html", workday: "response.json",
};

export async function coverageEvidence(): Promise<EvidenceItem[]> {
  const items: EvidenceItem[] = [];
  for (const [key, path] of adapterPaths) {
    for (const raw of await collectFixture(key)) {
      items.push({ source: key, path, label: `${key}:${raw.externalId}`, evidencePath: `tests/fixtures/sources/${key}/${adapterFixture[key]}`, normalizer: "retrieved", raw });
    }
  }
  const round2 = json<{ captures: Record<string, StoredCapture> }>(round2File).captures;
  const stored: Array<[string, string]> = [
    ["greenhouse", "safebreach-default"], ["smartrecruiters", "smartrecruiters-qad-default"], ["smartrecruiters", "smartrecruiters-servicenow-default"],
    ["workday", "servicetitan-default"], ["we-work-remotely", "wwr-dropbox-default"], ["we-work-remotely", "wwr-nlbm-default"],
    ["remote-ok", "remoteok-innergy-default"], ["remote-ok", "remoteok-renaissance-default"],
  ];
  for (const [source, name] of stored) {
    items.push({ source, path: "EXT_A", label: name, evidencePath: round2File, normalizer: "retrieved", raw: storedCapture(round2[name]!) });
  }
  const linkedinPages = json<{ pages: Record<string, { sourceUrl: string; html: string }> }>(linkedinPagesFile).pages;
  for (const [name, page] of Object.entries(linkedinPages)) {
    items.push({ source: "linkedin", path: "EXT_A", label: `linkedin-${name}`, evidencePath: linkedinPagesFile, normalizer: "retrieved", raw: pageCapture(page.html, page.sourceUrl, "single") });
  }
  const salesforce = json<{ sourceUrl: string; html: string }>(salesforceFile);
  items.push({ source: "linkedin", path: "EXT_A", label: "linkedin-salesforce", evidencePath: salesforceFile, normalizer: "retrieved", raw: pageCapture(salesforce.html, salesforce.sourceUrl, "single") });
  const wttjPages = json<{ pages: Record<string, { url: string; title: string; mainHTML: string }> }>(wttjPagesFile).pages;
  for (const [name, page] of Object.entries(wttjPages)) {
    const html = `<!doctype html><html><head><title>${page.title}</title></head><body>${page.mainHTML}</body></html>`;
    items.push({ source: "welcome-to-the-jungle", path: "EXT_A", label: `wttj-${name}`, evidencePath: wttjPagesFile, normalizer: "retrieved", raw: pageCapture(html, page.url, "single") });
  }
  const e4 = json<{ listings: Record<string, ModeBListing> }>(modeBe4File).listings;
  const e5 = json<{ listings: Record<string, ModeBListing> }>(modeBe5File).listings;
  for (const [file, listings] of [[modeBe4File, e4], [modeBe5File, e5]] as const) {
    for (const [name, listing] of Object.entries(listings)) {
      const source = listing.sourceUrl.includes("linkedin.com") ? "linkedin" : "welcome-to-the-jungle";
      items.push({ source, path: "EXT_B", label: `${source}-${name}`, evidencePath: file, normalizer: "retrieved", raw: modeBCapture(listing) });
    }
  }
  // Real pages captured on December 19, 2026 for the Mode A paths no retained
  // capture covered (Lever, Ashby, Workable, Wellfound), read by the
  // production page reader and capture mapping.
  const modeA = json<{ pages: Record<string, { source: string; url: string; capturedAt: string }> }>(modeAPagesFile).pages;
  for (const [name, page] of Object.entries(modeA)) {
    const file = `${modeAPagesDir}/${name}.html.gz`;
    const html = gunzipSync(readFileSync(file)).toString("utf8");
    items.push({ source: page.source, path: "EXT_A", label: name, evidencePath: file, normalizer: "retrieved", raw: pageCapture(html, page.url, "single", new Date(page.capturedAt)) });
  }
  // Manual entry: real job-description text with the title, company and
  // location typed as the listing states them (December 8 draft, retained).
  for (const [file, listings] of [[modeBe4File, e4], [modeBe5File, e5]] as const) {
    for (const [name, listing] of Object.entries(listings)) {
      items.push({ source: "manual", path: "MANUAL", label: `manual-${name}`, evidencePath: file, normalizer: "manual", raw: manualRaw({ title: listing.title, company: listing.company, location: listing.location, rawText: listing.description }) });
    }
  }
  // Paste: the authentic visible text of a real job page, pasted whole with
  // nothing typed. (The December 8 draft assembled pastes from listing
  // fields; that is not an authentic paste and was removed.)
  for (const name of pastedPostings) {
    const file = `tests/fixtures/real-evidence/pastes/${name}.txt`;
    items.push({ source: "manual", path: "PASTE", label: `paste-${name}`, evidencePath: file, normalizer: "manual", raw: manualRaw({ rawText: readFileSync(file, "utf8") }) });
  }
  return items;
}
