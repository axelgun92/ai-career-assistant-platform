// Authentic job pages captured from employer and job-board sites that have no
// API adapter (tests/fixtures/real-evidence/language/pages): the complete
// page as served, read the way the product reads such a page — the
// extension's page reader running in the page, the capture envelope (with the
// user's selection and preview corrections, where recorded), the server's
// capture intake and the shared normalizer.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { customerSuccessDiscoveryConfiguration } from "@ai-career/customer-success";
import { createRetrievedOpportunityNormalizer } from "@ai-career/normalization";
import { buildCaptureEnvelope } from "../../apps/extension/src/envelope";
import { capturedListing } from "../../apps/web/src/server/extension-capture";
import { runExtractor } from "./extension-pages";

export interface AuthenticPage {
  file: string;
  provenance: "verified-authentic";
  capture: "page";
  employer: string;
  title: string;
  sourceUrl: string;
  html: string;
  captured: string;
  // The element the user selects when the page reader alone picks the wrong
  // block, and the preview fields the user corrects.
  select: string | null;
  edited: { title?: string; company?: string } | null;
  pageDates: Record<string, string>;
  note: string;
}

export const pagesDirectory = "tests/fixtures/real-evidence/language/pages";
export const authenticPages: AuthenticPage[] = readdirSync(pagesDirectory)
  .filter((file) => file.endsWith(".json"))
  .sort()
  .map((file) => ({ file, ...(JSON.parse(readFileSync(path.join(pagesDirectory, file), "utf8")) as Omit<AuthenticPage, "file">) }));
export const pageByEmployer = (employer: string) => {
  const found = authenticPages.find((page) => page.employer === employer);
  if (!found) throw new Error(`no authentic page for ${employer}`);
  return found;
};

const normalizer = createRetrievedOpportunityNormalizer();
export async function capturedPageFacts(page: AuthenticPage) {
  const html = gunzipSync(readFileSync(path.join(pagesDirectory, page.html))).toString("utf8");
  const capturedAt = new Date(`${page.captured}T12:00:00.000Z`);
  const extraction = runExtractor(html, page.sourceUrl, page.select ? { select: page.select } : {});
  const envelope = buildCaptureEnvelope(extraction, page.capture, { extensionVersion: "0.4.0", capturedAt }, page.edited ?? undefined);
  if (!envelope.ok) throw new Error(`${page.file}: ${envelope.problems.join("; ")}`);
  const { raw } = capturedListing(envelope.envelope, { pairingId: "00000000-0000-4000-8000-0000000a11ce", domain: customerSuccessDiscoveryConfiguration.domain, receivedAt: capturedAt, method: "single" });
  const { opportunity } = await normalizer.normalize(raw);
  return { raw, jdLanguage: opportunity.jdLanguage, languageRequirements: opportunity.languageRequirements };
}
