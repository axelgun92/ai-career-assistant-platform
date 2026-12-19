import {
  cleanCapturedText,
  cleanPageUrl,
  correctedFactLabels,
  extensionCaptureSchema,
  knownSiteForHost,
  listingExpiryValidThroughSites,
  normalizedSiteHost,
  linkedInJobIdFromUrl,
  RetrievedListingNormalizationError,
  titlePolicyAccepts,
  type ApplicationUrlBasis,
  type DiscoveryConfiguration,
  type ExtensionCapture,
  type RawOpportunity,
  type RetrievalIngestionService,
  type RetrievedListingOutcome,
  type SourceCategory,
  type TitlePolicy,
} from "@ai-career/core";
import type { ExtensionPairingRecord } from "@ai-career/database";
import { listingUrlKey } from "@ai-career/deduplication";
import { buildRetrievedListing, createTitleMatcher, linkedInJobUrl } from "@ai-career/discovery";
import {
  pageContextEvidence,
  seniorityFromTitle,
  structuredCompensationApplies,
  workArrangementFromLocation,
} from "@ai-career/normalization";
import type { ZodError } from "zod";

// Capture from the browser extension companion (feature 14B). One job page
// the user asked the extension to read becomes a retrieved listing with
// browser-extension provenance and goes through the existing retrieval
// ingestion: normalization, deduplication, re-observation and application
// link precedence, in the same capture transaction as every other source.
// A capture only saves. It never evaluates, queues or reserves budget;
// evaluation stays the user's explicit request through the existing path.

export const extensionSourceKey = "browser-extension";


export interface CaptureSite {
  host: string;
  key: string;
  name: string;
  category: SourceCategory;
  knownHost: boolean;
}

// The site a captured page belongs to, from the shared known-site table
// (Core known-sites). Category decides application-link precedence (ATS and
// employer links outrank job boards, which outrank aggregators); every other
// host is an aggregator, the lowest precedence, so a capture from an
// unrecognized site never replaces a stronger link.
export function classifyCaptureSite(pageUrl: string): CaptureSite {
  const host = normalizedSiteHost(new URL(pageUrl).hostname);
  const known = knownSiteForHost(host);
  if (known) return { host, key: known.key, name: known.name, category: known.category, knownHost: true };
  return { host, key: host, name: host, category: "AGGREGATOR", knownHost: false };
}

export class ExtensionCaptureError extends Error {
  constructor(
    readonly code: "INVALID_CAPTURE" | "UNSUPPORTED_PAGE",
    message: string,
    readonly issues: Array<{ path: string; message: string }> = [],
  ) {
    super(message);
    this.name = "ExtensionCaptureError";
  }
}

export interface CapturedPageIdentity {
  site: CaptureSite;
  // The listing URL stored as the source URL: LinkedIn's canonical job URL,
  // otherwise the page URL without tracking parameters.
  sourceUrl: string;
  // The source listing ID that makes a repeat capture of the same page a
  // re-observation: "<site>:<job ID>" when the site's URL carries one,
  // otherwise "<site>:<URL key>"; null for a page whose URL identifies no
  // listing (a site root).
  externalId: string | null;
  // A job ID read from the URL by a known site rule.
  urlJobId: string | null;
}

// LinkedIn is read only on a job page (D2): any other LinkedIn page is
// refused rather than captured.
export function capturedPageIdentity(pageUrl: string): CapturedPageIdentity {
  const cleaned = cleanPageUrl(pageUrl);
  if (!cleaned) throw new ExtensionCaptureError("UNSUPPORTED_PAGE", "Only http(s) pages can be captured");
  const site = classifyCaptureSite(cleaned);
  if (site.key === "linkedin") {
    const jobId = linkedInJobIdFromUrl(cleaned);
    if (!jobId) throw new ExtensionCaptureError("UNSUPPORTED_PAGE", "Open a LinkedIn job page to capture it");
    return { site, sourceUrl: linkedInJobUrl(jobId), externalId: `${site.key}:${jobId}`, urlJobId: jobId };
  }
  const key = listingUrlKey(cleaned);
  return { site, sourceUrl: cleaned, externalId: key ? `${site.key}:${key}` : null, urlJobId: null };
}

function issuesOf(error: ZodError) {
  return error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message }));
}

export function parseCapture(body: unknown): ExtensionCapture {
  const parsed = extensionCaptureSchema.safeParse(body);
  if (!parsed.success) throw new ExtensionCaptureError("INVALID_CAPTURE", "The capture is invalid", issuesOf(parsed.error));
  return parsed.data;
}

const cleanOptional = (value: string | null) => {
  if (value === null) return null;
  const cleaned = cleanCapturedText(value);
  return cleaned ? cleaned : null;
};

// The retrieved listing for one capture. Only the fields the extension read
// are used; nothing is inferred, and an application URL is kept only when
// the page stated one.
// Where to apply, from the page's own evidence. When the page holds the
// application form, or its structured data says it is applied to directly,
// the application page is the captured page itself, by its canonical
// address; the page never chooses that URL. An explicit apply link keeps its
// destination (without tracking parameters). Nothing else sets one.
function capturedApplication(
  fields: ExtensionCapture["fields"],
  capturedPageUrl: string,
): { applicationUrl: string | null; applicationUrlBasis: ApplicationUrlBasis | null } {
  if (fields.applicationUrlBasis === "PAGE_APPLICATION_FORM" || fields.applicationUrlBasis === "STRUCTURED_DIRECT_APPLY") {
    return { applicationUrl: capturedPageUrl, applicationUrlBasis: fields.applicationUrlBasis };
  }
  const link = fields.applicationUrl ? cleanPageUrl(fields.applicationUrl) : null;
  // A careers site's front page names no job: it is never an application
  // link (November 5, 2026).
  return link && !genericCareersPage(link) ? { applicationUrl: link, applicationUrlBasis: "PAGE_APPLY_LINK" } : { applicationUrl: null, applicationUrlBasis: null };
}

// A careers site's root or index ("/careers", "/jobs/", "/join-us", or a
// careers subdomain's front page), with no job in its path.
const careersIndexPath = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:company\/|about\/)?(?:careers?|jobs|join(?:-us)?|work-with-us|opportunities|open-positions|vacancies)?\/?$/i;
export function genericCareersPage(value: string): boolean {
  try {
    const url = new URL(value);
    if (!careersIndexPath.test(url.pathname)) return false;
    // The bare root is generic only on a careers or jobs host.
    return url.pathname.replace(/\/+$/, "") !== "" || /^(?:careers?|jobs|join)\./i.test(url.hostname);
  } catch {
    return false;
  }
}

export function capturedListing(
  capture: ExtensionCapture,
  // method: how the job was captured, kept as provenance only ("single" for
  // the single-job save, "batch" for a results-page job read later). It is
  // not a material field, so it never changes the listing's content hash.
  context: {
    pairingId: string;
    domain: string;
    receivedAt: Date;
    method?: "single" | "batch";
    // LinkedIn batches only: the single workplace filter (f_WT) of the search
    // the job was saved from: weak context, kept as evidence (November 28,
    // 2026).
    searchWorkplaceFilter?: "REMOTE" | "HYBRID" | "ONSITE" | null;
  },
): { raw: RawOpportunity; identity: CapturedPageIdentity } {
  const identity = capturedPageIdentity(capture.pageUrl);
  const fields = capture.fields;
  const title = cleanCapturedText(fields.title);
  const description = cleanCapturedText(fields.description);
  if (!title || !description) {
    throw new ExtensionCaptureError("INVALID_CAPTURE", "The capture needs a title and a description", [
      ...(!title ? [{ path: "fields.title", message: "Must contain visible text" }] : []),
      ...(!description ? [{ path: "fields.description", message: "Must contain visible text" }] : []),
    ]);
  }
  const validated = {
    title,
    description,
    company: cleanOptional(fields.company),
    location: cleanOptional(fields.location),
    salaryText: cleanOptional(fields.salaryText),
    salaryMin: fields.salaryMin,
    salaryMax: fields.salaryMax,
    salaryCurrency: fields.salaryCurrency?.toUpperCase() ?? null,
    salaryPeriod: fields.salaryPeriod,
    workplaceType: fields.workplaceType,
    employmentType: cleanOptional(fields.employmentType),
    postedAt: cleanOptional(fields.postedAt),
    // A structured validThrough that is the listing's expiry (Core's
    // listingExpiryValidThroughSites: WTTJ, Otta, LinkedIn) states no closing
    // date; a deadline the posting itself states is still read.
    closingDate: listingExpiryValidThroughSites.has(identity.site.key) ? null : cleanOptional(fields.closingDate),
    ...capturedApplication(fields, identity.sourceUrl),
    siteJobId: fields.siteJobId,
    remoteLocations: [...new Set(fields.remoteLocations.map(cleanCapturedText).filter(Boolean))],
    seniority: cleanOptional(fields.seniority),
  };
  const linkedIn = identity.site.key === "linkedin";
  const pageTitle = linkedIn || !capture.pageTitle ? null : cleanOptional(capture.pageTitle);
  const pageText = linkedIn || !capture.pageText ? null : cleanOptional(capture.pageText);
  const structured = {
    salaryMin: validated.salaryMin,
    salaryMax: validated.salaryMax,
    salaryCurrency: validated.salaryCurrency,
    salaryPeriod: validated.salaryPeriod,
    workplaceType: validated.workplaceType,
    employmentType: null,
  };
  // Change detection for the page context: the labelled evidence Core's
  // shared reader takes from it (and the employer the page title names), for
  // the facts the capture does not already supply at a higher precedence;
  // never the raw page text, so layout and widget noise is not a change.
  // Captures with no such evidence keep the content hash they always had.
  const postedAt = validated.postedAt ? new Date(validated.postedAt) : null;
  const evidence = pageContextEvidence(
    { text: validated.description, title: validated.title, pageTitle, pageText, location: validated.location },
    {
      companyName: validated.company !== null || capture.editedFields.includes("company"),
      location: validated.location !== null || capture.editedFields.includes("location"),
      remoteStatus: validated.workplaceType !== null || workArrangementFromLocation(validated.location) !== null,
      employmentType: validated.employmentType !== null,
      compensation: validated.salaryText !== null || structuredCompensationApplies(structured),
      postingDate: postedAt !== null && !Number.isNaN(postedAt.getTime()),
      seniority: seniorityFromTitle(validated.title) !== null || validated.seniority !== null,
    },
  );
  // The page's stated remote-hiring places and seniority label are material:
  // a changed one is a new version. (Captures without them keep the content
  // hash they always had.)
  const statedMaterial = {
    ...(validated.remoteLocations.length ? { remoteLocations: validated.remoteLocations } : {}),
    ...(validated.seniority ? { seniority: validated.seniority } : {}),
  };
  const built = buildRetrievedListing(
    {
      key: extensionSourceKey,
      name: `${identity.site.name} (browser extension)`,
      attribution: null,
      sourceType: "BROWSER_EXTENSION",
      retrievalType: "BROWSER_ASSISTED",
      sourceCategory: identity.site.category,
    },
    {
      externalId: identity.externalId,
      title: validated.title,
      company: validated.company,
      location: validated.location,
      description: validated.description,
      salaryText: validated.salaryText,
      employmentType: validated.employmentType,
      postingDate: validated.postedAt,
      sourceUrl: identity.sourceUrl,
      applicationUrl: validated.applicationUrl,
      // Stated in the page's structured data, for the shared normalizer; a
      // closing date is also material, so a changed one is a new version.
      sourceFacts: {
        closingDate: validated.closingDate,
        applicationUrlBasis: validated.applicationUrlBasis,
        remoteLocations: validated.remoteLocations,
        seniority: validated.seniority ? [validated.seniority] : [],
        // LinkedIn evidence contract (November 28, 2026): where the
        // employment type was read, and the search's workplace filter. Other
        // sites' facts keep their exact shape.
        ...(linkedIn && fields.employmentTypeBasis && validated.employmentType ? { employmentTypeBasis: fields.employmentTypeBasis } : {}),
        ...(linkedIn && context.searchWorkplaceFilter ? { searchWorkplaceFilter: context.searchWorkplaceFilter } : {}),
      },
      structured: {
        salaryMin: validated.salaryMin,
        salaryMax: validated.salaryMax,
        salaryCurrency: validated.salaryCurrency,
        salaryPeriod: validated.salaryPeriod,
        workplaceType: validated.workplaceType,
      },
      ...(evidence.length || validated.closingDate || Object.keys(statedMaterial).length
        ? {
            material: {
              ...(evidence.length ? { pageContext: evidence } : {}),
              ...(validated.closingDate ? { closingDate: validated.closingDate } : {}),
              ...statedMaterial,
            },
          }
        : {}),
      metadata: {
        // Neutral context for Core's shared normalization: the page's title
        // and the job's bounded page content (never LinkedIn's), and the
        // fields the user corrected, whose values are user-authoritative.
        pageTitle,
        pageText,
        userCorrectedFields: capture.editedFields,
        capture: {
          pairingId: context.pairingId,
          ...(context.method ? { method: context.method } : {}),
          extractor: capture.extractor,
          capturedAt: capture.capturedAt,
          extensionVersion: capture.extensionVersion,
          // Selective re-observation (November 5, 2026): which reader made
          // this read, and whether it read the rendered page (page context,
          // or LinkedIn's own job page) with a description.
          readerRevision: capture.readerRevision ?? 0,
          // LinkedIn reads only: the evidence revision (0 when the read
          // predates it), checked by selective refresh field by field.
          ...(linkedIn ? { linkedinEvidence: capture.linkedinEvidenceRevision ?? 0 } : {}),
          readQuality: (capture.pageText !== null || identity.site.key === "linkedin") && validated.description ? "COMPLETE" : "PARTIAL",
          pageUrl: cleanPageUrl(capture.pageUrl),
          host: identity.site.host,
          site: identity.site.key,
          knownHost: identity.site.knownHost,
          // Identifiers the page stated: kept as captured, not used as the
          // listing's identity (only an ID in a known site's URL is).
          siteJobId: validated.siteJobId,
          notes: capture.notes,
          // Fields the user corrected in the preview before saving.
          editedFields: capture.editedFields,
        },
      },
      sourceItem: validated,
    },
    { domain: context.domain, discoveredAt: context.receivedAt },
  );
  // LinkedIn (single-job or results-page capture alike): when the page
  // names no employer or ATS link, the job's own LinkedIn listing is where
  // the apply route starts (November 5, 2026 decision). It is set after the
  // content hash, which already covers the listing's identity, so it never
  // reads as a changed listing; precedence makes it the weakest link.
  const raw =
    linkedIn && !built.applicationUrl
      ? {
          ...built,
          applicationUrl: identity.sourceUrl,
          sourceMetadata: {
            ...built.sourceMetadata,
            sourceFacts: { ...((built.sourceMetadata?.sourceFacts as Record<string, unknown> | undefined) ?? {}), applicationUrlBasis: "LISTING_PAGE_FALLBACK" },
          },
        }
      : built;
  return { raw, identity };
}

export interface EvaluationSummary {
  evaluationId: string;
  status: string;
  queueState: unknown;
  recommendation: { decision: string; explanation: string | null } | null;
  // The latest completed evaluation evaluated an earlier version of the
  // posting than its current one (nothing is reevaluated automatically).
  evaluatedEarlierVersion?: boolean;
}

export interface CaptureResult {
  outcome: RetrievedListingOutcome;
  // UNCHANGED only (D1): the saved facts the current reading rules corrected
  // from the same, unchanged posting, as the product names them ("Salary",
  // "Work arrangement"); absent when nothing needed correcting.
  normalizationCorrected?: string[];
  decision: string | null;
  opportunityId: string;
  sourceRecordId: string;
  opportunityUrl: string;
  site: { host: string; name: string; knownHost: boolean };
  sourceCategory: SourceCategory;
  probableDuplicate: boolean;
  outsideRoleFamilies: boolean;
  evaluation: EvaluationSummary | null;
  // Present when triage at save is configured.
  triage?: CaptureTriage;
}

export interface LookupResult {
  found: boolean;
  supported: boolean;
  site: { host: string; name: string; knownHost: boolean } | null;
  opportunityId?: string;
  opportunityUrl?: string;
  title?: string | null;
  company?: string | null;
  evaluation?: EvaluationSummary | null;
}

export interface ExtensionCaptureDependencies {
  ingestion: RetrievalIngestionService;
  lookup: { findCapturedPage(input: { source: string; externalId: string | null; url: string }): Promise<{ opportunityId: string; title: string | null; companyName: string | null } | null> };
  // The persisted evaluation state, read through the existing
  // latest-evaluation path; null when the opportunity has none.
  latestEvaluation(opportunityId: string): Promise<EvaluationSummary | null>;
  // Pre-evaluator triage of the saved job (D2, November 5, 2026): triage
  // only, never admission or evaluation. Optional: without it no triage runs
  // at save, as before.
  triage?: (opportunityId: string) => Promise<CaptureTriage>;
  discovery: DiscoveryConfiguration;
  // The target job titles (November 22, 2026): informational only here (a
  // job captured deliberately is always kept). Without it the domain's
  // discovery title terms are used.
  titlePolicy?: () => Promise<TitlePolicy>;
  // A deliberate capture of a job the user permanently deleted clears its
  // tombstone, so automatic re-observation deduplicates into it again.
  clearDeleted?: (identity: { source: string; externalId: string | null; sourceUrl: string; pageCaptureExternalId: string | null }) => Promise<unknown>;
  now?: () => Date;
}

// The saved job's pre-evaluator triage, as the popup reports it: its outcome
// and reasons, or why it could not be triaged (no active profile, or a safe
// code). A save never fails because of triage.
export type CaptureTriage =
  | { status: "ASSESSED"; outcome: "EVALUATE" | "NEEDS_REVIEW" | "REJECT"; reasons: string[] }
  | { status: "NO_PROFILE" }
  | { status: "UNAVAILABLE"; reason: string };

const opportunityUrl = (id: string) => `/opportunities/${id}`;
const siteView = (site: CaptureSite) => ({ host: site.host, name: site.name, knownHost: site.knownHost });

export function createExtensionCaptureService(dependencies: ExtensionCaptureDependencies) {
  const now = dependencies.now ?? (() => new Date());
  const keepTitle = createTitleMatcher(dependencies.discovery.titleTerms);
  return {
    async capture(body: unknown, pairing: ExtensionPairingRecord): Promise<{ status: 200 | 201; result: CaptureResult }> {
      const capture = parseCapture(body);
      const { raw, identity } = capturedListing(capture, {
        pairingId: pairing.id,
        domain: dependencies.discovery.domain,
        receivedAt: now(),
        method: "single",
      });
      let ingested;
      try {
        if (dependencies.clearDeleted) {
          await dependencies.clearDeleted({
            source: raw.source,
            externalId: raw.externalId ?? null,
            sourceUrl: identity.sourceUrl,
            pageCaptureExternalId: identity.externalId,
          });
        }
        ingested = await dependencies.ingestion.ingest(raw);
      } catch (error) {
        if (error instanceof RetrievedListingNormalizationError) {
          throw new ExtensionCaptureError("INVALID_CAPTURE", "The captured fields could not be read as a job posting");
        }
        throw error;
      }
      const result: CaptureResult = {
        outcome: ingested.outcome,
        ...(ingested.normalizationCorrected?.length ? { normalizationCorrected: correctedFactLabels(ingested.normalizationCorrected) } : {}),
        decision: ingested.decision,
        opportunityId: ingested.opportunityId,
        sourceRecordId: ingested.sourceRecordId,
        opportunityUrl: opportunityUrl(ingested.opportunityId),
        site: siteView(identity.site),
        sourceCategory: identity.site.category,
        probableDuplicate: ingested.decision === "PROBABLE_MATCH",
        // Informational only: a capture is kept whatever its title.
        outsideRoleFamilies: dependencies.titlePolicy ? !titlePolicyAccepts((await dependencies.titlePolicy())(raw.title)) : !keepTitle(raw.title),
        evaluation: await dependencies.latestEvaluation(ingested.opportunityId),
      };
      if (dependencies.triage) {
        try {
          result.triage = await dependencies.triage(ingested.opportunityId);
        } catch {
          result.triage = { status: "UNAVAILABLE", reason: "TRIAGE_FAILED" };
        }
      }
      return { status: ingested.outcome === "CREATED" ? 201 : 200, result };
    },

    async lookup(url: string | null): Promise<LookupResult> {
      const cleaned = url ? cleanPageUrl(url) : null;
      if (!cleaned) throw new ExtensionCaptureError("UNSUPPORTED_PAGE", "Only http(s) pages can be captured");
      let identity: CapturedPageIdentity;
      try {
        identity = capturedPageIdentity(cleaned);
      } catch (error) {
        if (error instanceof ExtensionCaptureError && error.code === "UNSUPPORTED_PAGE") {
          return { found: false, supported: false, site: siteView(classifyCaptureSite(cleaned)) };
        }
        throw error;
      }
      const match = await dependencies.lookup.findCapturedPage({
        source: extensionSourceKey,
        externalId: identity.externalId,
        url: identity.sourceUrl,
      });
      if (!match) return { found: false, supported: true, site: siteView(identity.site) };
      return {
        found: true,
        supported: true,
        site: siteView(identity.site),
        opportunityId: match.opportunityId,
        opportunityUrl: opportunityUrl(match.opportunityId),
        title: match.title,
        company: match.companyName,
        evaluation: await dependencies.latestEvaluation(match.opportunityId),
      };
    },
  };
}

export type ExtensionCaptureService = ReturnType<typeof createExtensionCaptureService>;
