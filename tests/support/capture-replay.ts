// The production capture and manual-entry paths, for replaying stored
// evidence offline (shared by coverage-evidence.ts and live-corpus.ts).
import { JSDOM } from "jsdom";
import { manualOpportunitySubmissionSchema, manualRawOpportunity, type RawOpportunity } from "@ai-career/core";
import { buildCaptureEnvelope } from "../../apps/extension/src/envelope";
import { capturedListing, parseCapture } from "../../apps/web/src/server/extension-capture";
import { readJobPage } from "../../apps/web/src/server/page-capture-acquisition";

// A real page read by the production reader and capture mapping.
export function pageCapture(html: string, url: string, method: "single" | "batch", capturedAt = new Date("2026-12-08T10:00:00Z")): RawOpportunity {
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

// The product's own manual submission: typed fields plus the description
// (manual entry), or the whole pasted posting with nothing typed (paste).
export function manualRaw(submission: Record<string, unknown>, submittedAt = new Date("2026-12-08T00:00:00Z")): RawOpportunity {
  return manualRawOpportunity(manualOpportunitySubmissionSchema.parse({ domain: "customer-success", ...submission }), submittedAt);
}
