// WP2 Phase 1: the live corpus (tests/fixtures/live-corpus/manifest.json).
// Each specimen is an authentic artifact collected while the posting was
// published, stored as served, and replayed offline through the production
// path it was collected for: a saved adapter response through that adapter
// (with the product's own domain title filter), the saved page through the
// page reader and capture mapping, or the product's manual submission.
// Nothing reaches the network.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { RawOpportunity } from "@ai-career/core";
import { customerSuccessDiscoveryConfiguration } from "@ai-career/customer-success";
import { createFixtureTransport, defaultAdapterRegistry, fixtureRequestKey, workdayListBody, type CollectContext } from "@ai-career/discovery";
import { createKeepCs } from "./adapter-fixture-harness";
import { manualRaw, pageCapture } from "./capture-replay";
import type { EvidenceItem } from "./coverage-evidence";

export const liveManifestFile = "tests/fixtures/live-corpus/manifest.json";
export interface LiveCorpusSpecimen {
  source: string;
  path: EvidenceItem["path"];
  adapter?: string;
  config?: unknown;
  // Mode A: the page URL the capture was made on (the rendered DOM is the
  // artifact). Manual entry: the artifact is the submission (typed fields and
  // rawText); paste: the artifact is the pasted text.
  pageUrl?: string;
  // Workday: the list pages (by offset) and posting details the adapter
  // requests, each stored as served; the specimen cites its own detail.
  replay?: { list: Record<string, string>; details: Record<string, string> };
  artifact: string;
  listingId: string;
  employer: string;
  title: string;
  postingUrl: string;
  collectedAt: string;
  operator: string;
  method: string;
  depth: "core" | "class";
  selection: string;
}
export const loadLiveManifest = (): Record<string, LiveCorpusSpecimen> =>
  (JSON.parse(readFileSync(liveManifestFile, "utf8")) as { specimens: Record<string, LiveCorpusSpecimen> }).specimens;

const read = (file: string) => (file.endsWith(".gz") ? gunzipSync(readFileSync(file)) : readFileSync(file)).toString("utf8");

// A saved board response replayed through its adapter: the one listing the
// specimen names, as the adapter produced it.
async function adapterListing(key: string, specimen: LiveCorpusSpecimen): Promise<RawOpportunity> {
  const adapter = defaultAdapterRegistry.get(specimen.adapter!)!;
  const config = adapter.configSchema.parse(specimen.config);
  const json = (file: string) => ({ status: 200, contentType: "application/json", body: read(file) });
  const responses: Record<string, ReturnType<typeof json>> = {};
  if (specimen.replay) {
    const listUrl = adapter.verificationUrl(config);
    for (const [offset, file] of Object.entries(specimen.replay.list)) responses[fixtureRequestKey(listUrl, workdayListBody(Number(offset)))] = json(file);
    for (const [externalPath, file] of Object.entries(specimen.replay.details)) responses[`${listUrl.replace(/\/jobs$/, "")}${externalPath}`] = json(file);
  } else responses[adapter.verificationUrl(config)] = json(specimen.artifact);
  const context: CollectContext = {
    transport: createFixtureTransport(responses),
    discovery: customerSuccessDiscoveryConfiguration,
    keepTitle: createKeepCs(),
    env: {},
    now: () => new Date(specimen.collectedAt),
    maxPages: specimen.replay ? Object.keys(specimen.replay.list).length : 1,
    maxDetailRequests: specimen.replay ? Object.keys(specimen.replay.details).length : 1,
  };
  const result = await adapter.collect(context, config);
  const listing = result.listings.find((entry) => entry.externalId === specimen.listingId);
  if (!listing) throw new Error(`${key}: listing ${specimen.listingId} not produced by the ${specimen.adapter} adapter`);
  return listing;
}

export async function liveCorpusEvidence(): Promise<EvidenceItem[]> {
  const items: EvidenceItem[] = [];
  for (const [key, specimen] of Object.entries(loadLiveManifest())) {
    const at = new Date(specimen.collectedAt);
    const item = (normalizer: EvidenceItem["normalizer"], raw: RawOpportunity) => ({ source: specimen.source, path: specimen.path, label: `live:${key}`, evidencePath: specimen.artifact, normalizer, raw });
    if (specimen.adapter) items.push(item("retrieved", await adapterListing(key, specimen)));
    else if (specimen.path === "EXT_A") items.push(item("retrieved", pageCapture(read(specimen.artifact), specimen.pageUrl!, "single", at)));
    else if (specimen.path === "PASTE") items.push(item("manual", manualRaw({ rawText: read(specimen.artifact) }, at)));
    else if (specimen.path === "MANUAL") items.push(item("manual", manualRaw(JSON.parse(read(specimen.artifact)) as Record<string, unknown>, at)));
    else throw new Error(`${key}: no replay path for ${specimen.source}.${specimen.path}`);
  }
  return items;
}
