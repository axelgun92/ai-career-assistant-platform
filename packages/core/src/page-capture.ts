import { z } from "zod";
import { cleanPageUrl, extensionCaptureLimits, isHttpUrl, linkedinEvidenceRevision } from "./extension-capture";
import { knownSiteForUrl } from "./known-sites";

// Bounded results-page capture ("Mode B", the browser extension's second
// mode beside single-job capture). On a supported results page, and only when
// the user asks, the extension reads at most 25 job cards that are already
// loaded in the page: no scrolling, paging, clicking or navigation. The cards
// are staged, then each job's full posting is read by the site's approved
// automatic detail-acquisition mechanism and goes through the normal
// ingestion path; only then can it be triaged and evaluated. A card alone is
// never an opportunity and is never evaluated.
//
// This file is data and validation only. It imports nothing but zod and Core
// helpers the extension already bundles.

export const pageCaptureSchemaVersion = 1;
export const pageCaptureMaxCards = 25;
export const pageCaptureMaxBytes = 48 * 1024;
export const pageCaptureLimits = {
  url: extensionCaptureLimits.url,
  title: extensionCaptureLimits.title,
  shortText: extensionCaptureLimits.shortText,
  siteJobId: extensionCaptureLimits.siteJobId,
  postedText: 80,
} as const;

// How the extension reads a site's results list. Plain JSON: it is passed as
// the only argument to the injected reader, so it can hold no functions.
// Patterns are regular-expression sources, case-insensitive.
export interface PageCaptureReaderSpec {
  // Absolute job-detail URLs that identify a card's job.
  jobLink: string;
  // Optional: attributes on a card (or its ancestors up to the card) that
  // hold the job ID, and the pattern whose first group is the ID; with
  // jobUrlTemplate ("{id}"), a card with an ID but no matching link still has
  // a job URL.
  jobIdAttributes: string[];
  jobIdPattern: string | null;
  jobUrlTemplate: string | null;
  // Optional selectors inside a card; without them the generic reading
  // applies (title from the job link or a heading; other fields Unknown).
  titleSelector: string | null;
  companySelector: string | null;
  locationSelector: string | null;
  postedSelector: string | null;
  // Containers whose cards are never read (a detail pane, recommendation
  // modules, side panels), in addition to the generic exclusions.
  excludeSelector: string | null;
}

export interface PageCaptureSiteSpec {
  key: string;
  name: string;
  // The known-site keys (Core known-sites) the spec covers; or, for the
  // synthetic end-to-end test site only, exact hosts.
  knownSiteKeys: string[];
  hosts: string[];
  // Pages where "Save jobs on this page" is offered (pathname pattern), and
  // paths never read (account, feed, messaging, profile).
  resultsPath: string;
  excludedPaths: string | null;
  reader: PageCaptureReaderSpec;
  // Evidence-based flags. Card reading is offered only when cardVerified; a
  // site's jobs are fetched for details only when detailVerified, set from the
  // bounded P1 verification experiment. Both are false until that evidence
  // exists; a site that is not detailVerified has an incomplete Mode B.
  cardVerified: boolean;
  detailVerified: boolean;
  detail: {
    // Seconds between detail page loads, sequential.
    minIntervalMs: number;
    // Cookies whose appearance means an account session (stop).
    authCookieNames: string[];
    // Whether the worker's server browser runs the job page's own scripts
    // (server-browser sites only; a site read in background tabs is read in
    // the user's Chrome as it is). "skip" (LinkedIn Option A, November 8,
    // 2026): JavaScript is off and only the job page's own document is
    // requested (its redirects followed); every script, stylesheet, image,
    // font, frame and other subresource is refused before it leaves the
    // browser, so one job costs one page request instead of the page plus
    // its subresources. A scriptless page must also pass a completeness
    // check, or it is never saved as a full read. The server setting
    // PAGE_CAPTURE_<SITE>_PAGE_SCRIPTS=run|skip overrides this.
    pageScripts: PageCapturePageScripts;
  };
  // The detail mechanism. Absent: the retrieval worker reads each job's page
  // in a fresh logged-out headless browser (server-browser, P1). Present: the
  // extension reads each job's page in the user's own Chrome, one background
  // tab at a time (extension-tabs, P2), started by the same "Save selected
  // jobs" action; the server never fetches that site's pages.
  tabAcquisition?: PageCaptureTabAcquisitionSpec;
  // When a job already saved is read again in a later save (selective
  // re-observation, November 5, 2026).
  refresh: PageCaptureRefreshPolicy;
  // Continuous capture (November 15, 2026): how more results are reached
  // after the loaded ones, and what of the results page's address is not part
  // of the search. Absent: continuous capture is not offered for the site.
  continuation?: PageCaptureContinuationSpec;
  // True only for the synthetic test site, enabled by the server's explicit
  // test setting; never matches a real host.
  testOnly: boolean;
}

// Selective re-observation (Workstream B, November 5, 2026). Mode B stays one
// action over at most 25 loaded jobs; a job already saved is read again only
// when one of these holds, never on every save:
// - its latest read is older than the site's reader revision (an extraction
//   fix shipped since: the November 4–5 records are corrected this way, once);
// - its latest read was incomplete (no page context, or no application route
//   or description) and was at least incompleteRefreshAfterHours ago, at most
//   maxIncompleteRefreshes times in a row (render and timing failures clear
//   within hours; a page that genuinely lacks a field is not re-fetched on
//   every save);
// - its latest read is at least staleAfterDays old (older than any posting
//   age the cards still show as current).
export interface PageCaptureRefreshPolicy {
  minReaderRevision: number;
  incompleteRefreshAfterHours: number;
  maxIncompleteRefreshes: number;
  staleAfterDays: number;
}
const defaultRefreshPolicy: PageCaptureRefreshPolicy = { minReaderRevision: 1, incompleteRefreshAfterHours: 24, maxIncompleteRefreshes: 3, staleAfterDays: 14 };

// ---------------------------------------------------------------- LinkedIn evidence
// (November 28, 2026; LinkedIn only.)

// The single workplace filter of a LinkedIn search results address (f_WT: 1
// On-site, 2 Remote, 3 Hybrid). It describes the requested result set, not
// the job (LinkedIn can return promoted or approximate results): weak
// search context, kept as evidence and never the job's arrangement on its
// own. Several values, or none, give null.
export function linkedInSearchWorkplaceFilter(resultsPageUrl: string | null | undefined): "ONSITE" | "REMOTE" | "HYBRID" | null {
  if (!resultsPageUrl) return null;
  let url: URL;
  try {
    url = new URL(resultsPageUrl);
  } catch {
    return null;
  }
  if (!/(?:^|\.)linkedin\.com$/i.test(url.hostname)) return null;
  const values = url.searchParams.getAll("f_WT").flatMap((value) => value.split(",")).map((value) => value.trim()).filter(Boolean);
  if (values.length !== 1) return null;
  return ({ "1": "ONSITE", "2": "REMOTE", "3": "HYBRID" } as const)[values[0] as "1" | "2" | "3"] ?? null;
}

// The three target fields of the LinkedIn evidence contract.
export const linkedinEvidenceFields = ["salary", "workArrangement", "employmentType"] as const;
export type LinkedinEvidenceField = (typeof linkedinEvidenceFields)[number];

// Which target fields a set of normalized facts resolves: a salary range
// (also the applicable tier of several), a work arrangement (or stated
// options), an employment type.
export function linkedinFieldsResolved(facts: {
  salaryMin: unknown;
  salaryMax: unknown;
  remoteStatus: string | null;
  workArrangements?: readonly string[] | null;
  employmentType: string | null;
}): Record<LinkedinEvidenceField, boolean> {
  return {
    salary: facts.salaryMin !== null || facts.salaryMax !== null,
    workArrangement: facts.remoteStatus !== null || (facts.workArrangements?.length ?? 0) > 0,
    employmentType: facts.employmentType !== null,
  };
}

// Whether a saved LinkedIn read still needs the public page read again for
// the evidence contract, field by field:
//   NOT_LINKEDIN       any other site: never evaluated further;
//   CURRENT            read at the current revision: every current public
//                      evidence source was checked, so a field may be
//                      genuinely Unknown and is never refreshed for it;
//   STALE_STORED       an older (or no) revision, but the stored evidence,
//                      re-normalized with the current rules, resolves all
//                      three fields: corrected from storage, no refresh;
//   STALE_UNAVAILABLE  an older (or no) revision and at least one field
//                      still Unknown: the old read cannot prove the current
//                      reader would find nothing (it may have missed a
//                      workplace label, a salary element or a criterion), so
//                      the public page is read once more.
// A complete stored description alone never proves the evidence sufficient.
export type LinkedinEvidenceStatus =
  | { status: "NOT_LINKEDIN" }
  | { status: "CURRENT"; unresolved: LinkedinEvidenceField[] }
  | { status: "STALE_STORED" }
  | { status: "STALE_UNAVAILABLE"; unresolved: LinkedinEvidenceField[] };

export function linkedinEvidenceStatus(input: {
  site: string | null;
  linkedinEvidence: number;
  resolved: Record<LinkedinEvidenceField, boolean>;
}): LinkedinEvidenceStatus {
  if (input.site !== "linkedin") return { status: "NOT_LINKEDIN" };
  const unresolved = linkedinEvidenceFields.filter((field) => !input.resolved[field]);
  if (input.linkedinEvidence >= linkedinEvidenceRevision) return { status: "CURRENT", unresolved };
  return unresolved.length ? { status: "STALE_UNAVAILABLE", unresolved } : { status: "STALE_STORED" };
}

export type PageCaptureRefreshReason = "OUTDATED_READER" | "INCOMPLETE" | "STALE" | "EVIDENCE_MISSING";

// Whether a saved job seen in a new save is read again, and why.
export function pageCaptureRefreshReason(input: {
  policy: PageCaptureRefreshPolicy;
  latestRead: { readerRevision: number; readQuality: "COMPLETE" | "PARTIAL" | null; lastReadAt: Date };
  hasApplicationRoute: boolean;
  hasDescription: boolean;
  incompleteRefreshes: number;
  now: Date;
  // LinkedIn only (November 28, 2026): the field-aware evidence status of
  // the saved read. Other sites never pass it.
  linkedinEvidence?: LinkedinEvidenceStatus | null;
}): PageCaptureRefreshReason | null {
  const { policy, latestRead } = input;
  if (latestRead.readerRevision < policy.minReaderRevision) return "OUTDATED_READER";
  const age = input.now.getTime() - latestRead.lastReadAt.getTime();
  const incomplete = latestRead.readQuality === "PARTIAL" || !input.hasApplicationRoute || !input.hasDescription;
  if (incomplete && input.incompleteRefreshes < policy.maxIncompleteRefreshes && age >= policy.incompleteRefreshAfterHours * 3_600_000) return "INCOMPLETE";
  if (age >= policy.staleAfterDays * 86_400_000) return "STALE";
  if (input.linkedinEvidence?.status === "STALE_UNAVAILABLE") return "EVIDENCE_MISSING";
  return null;
}

// A job's refresh state lives in its lastReason (no schema change):
//   REFRESH:<n>                    queued to be read again
//   REFRESHED:<CHANGED|UNCHANGED|CORRECTED|…>:<n>   read again (CORRECTED:
//                                  unchanged posting, saved facts corrected
//                                  by the current normalization; D1)
//   REFRESH_<UNAVAILABLE|DEFERRED|FAILED|STOPPED>:<n>   not read again; the
//                                  saved job is untouched
// where <n> counts the incomplete refreshes in a row.
export const pageCaptureRefreshMarker = /^REFRESH:(\d+)$/;
export function pageCaptureIncompleteRefreshes(lastReason: string | null | undefined): number {
  const match = /^(?:REFRESH|REFRESHED:[A-Z_]+|REFRESH_[A-Z]+):(\d+)$/.exec(lastReason ?? "");
  return match ? Number(match[1]) : 0;
}
export function isPageCaptureRefresh(lastReason: string | null | undefined): boolean {
  return pageCaptureRefreshMarker.test(lastReason ?? "");
}

// Continuous capture (November 15, 2026). One start reads successive batches
// of at most 25 jobs not captured before, until the search ends or a real
// stopping condition occurs. More results are reached only the way the site
// itself offers them:
// - "show-more" (LinkedIn's public search): the site's own "See more jobs"
//   button appends results to the same page; the end of the search is
//   confirmed only by the site's own end marker becoming visible.
// - "pages" (Welcome to the Jungle): numbered results pages, opened in the
//   same tab through the search address's own page parameter; the end is
//   confirmed only by the last page's own pagination (or a stated total that
//   the jobs seen have reached), read twice.
// Plain JSON (passed to the injected page functions).
export type PageCaptureContinuationSpec =
  | {
      kind: "show-more";
      buttonSelector: string;
      endSelector: string;
      // Query parameters the site rewrites without changing the search.
      volatileParams: string[];
      verified: boolean;
      // Synthetic test sites only: how often a batch in flight is checked
      // (the real sites use the extension's 30-second alarm period).
      pollMs?: number;
    }
  | {
      kind: "pages";
      pageParam: string;
      // Controls that lead to the next page, the active page's marker, and
      // the containers that hold the numbered page links.
      nextSelectors: string[];
      activePageSelectors: string[];
      paginationSelectors: string[];
      // A results heading that states the total number of jobs.
      totalPattern: string | null;
      // The page shown when a search has no results.
      emptySelectors: string[];
      volatileParams: string[];
      verified: boolean;
      pollMs?: number;
    };

// The address of a search without what the site rewrites without changing
// it (and without the fragment): two pages of one search have the same
// identity. Query parameters are sorted, so their order does not matter.
export function pageCaptureSearchIdentity(value: string, continuation: Pick<PageCaptureContinuationSpec, "volatileParams">): string | null {
  if (!isHttpUrl(value)) return null;
  const url = new URL(value);
  const params = [...url.searchParams.entries()].filter(([name]) => !continuation.volatileParams.includes(name)).sort(([a], [b]) => a.localeCompare(b));
  return `${url.origin}${url.pathname.replace(/\/+$/, "")}?${params.map(([name, item]) => `${name}=${item}`).join("&")}`;
}

// The results page a pages-kind search is on (1 when the address names none).
export function pageCapturePageNumber(value: string, pageParam: string): number | null {
  if (!isHttpUrl(value)) return null;
  const raw = new URL(value).searchParams.get(pageParam);
  if (raw === null) return 1;
  return /^\d{1,5}$/.test(raw) && Number(raw) >= 1 ? Number(raw) : null;
}

// The same search on another page.
export function pageCapturePageUrl(value: string, pageParam: string, page: number): string {
  const url = new URL(value);
  url.searchParams.set(pageParam, String(page));
  url.hash = "";
  return url.toString();
}

// How the extension reads a site's job pages in background tabs (P2).
export interface PageCaptureTabAcquisitionSpec {
  // The only hosts the extension may open and read for the site: its
  // optional host permissions, requested inside the Save click and equal to
  // the manifest's optional_host_permissions (checked by a unit test).
  hostPermissions: string[];
  // Longest wait for a tab to finish loading.
  loadTimeoutMs: number;
  // The single-job reader runs when the page has loaded, then again on the
  // same document after these delays (no reload) while no posting is found.
  rereadDelaysMs: number[];
}

export type PageCaptureDetailMechanism = "server-browser" | "extension-tabs";

export type PageCapturePageScripts = "run" | "skip";

// A scriptless read (pageScripts "skip") is saved only when the page held a
// complete posting: a title, and a description of at least this length from
// the job's own description area or its structured data. Anything less is an
// incomplete page, never a successful read (the shortest of the real logged-
// out LinkedIn descriptions read so far is 1,731 characters).
export const pageCaptureScriptlessMinDescriptionChars = 200;

// The server setting that overrides a server-browser site's pageScripts:
// PAGE_CAPTURE_<SITE KEY, upper case, "-" as "_">_PAGE_SCRIPTS=run|skip
// (for LinkedIn, PAGE_CAPTURE_LINKEDIN_PAGE_SCRIPTS). Any other value is
// ignored (the registry's value applies) and reported as invalid.
export const pageCapturePageScriptsSettingName = (siteKey: string) => `PAGE_CAPTURE_${siteKey.toUpperCase().replace(/-/g, "_")}_PAGE_SCRIPTS`;

export interface PageCapturePageScriptsSetting {
  mode: PageCapturePageScripts;
  source: "registry" | "setting" | "invalid-setting";
}

// How the worker's server browser treats a site's page scripts. A site read
// in the extension's background tabs always reads the page as the user's
// Chrome shows it ("run"); the setting has no effect there.
export function pageCaptureDetailPageScripts(
  site: Pick<PageCaptureSiteSpec, "key" | "detail" | "tabAcquisition">,
  environment: Readonly<Record<string, string | undefined>> = {},
): PageCapturePageScriptsSetting {
  if (pageCaptureDetailMechanism(site) !== "server-browser") return { mode: "run", source: "registry" };
  const value = environment[pageCapturePageScriptsSettingName(site.key)]?.trim().toLowerCase();
  if (!value) return { mode: site.detail.pageScripts, source: "registry" };
  if (value === "run" || value === "skip") return { mode: value, source: "setting" };
  return { mode: site.detail.pageScripts, source: "invalid-setting" };
}

export const pageCaptureDetailMechanism = (site: Pick<PageCaptureSiteSpec, "tabAcquisition">): PageCaptureDetailMechanism =>
  site.tabAcquisition ? "extension-tabs" : "server-browser";

// Whether a job URL is on a host the site's background-tab reading may open:
// https only, and only the hosts of its host permissions.
export function pageCaptureTabUrlAllowed(site: Pick<PageCaptureSiteSpec, "tabAcquisition">, value: string): boolean {
  if (!site.tabAcquisition || !isHttpUrl(value)) return false;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  return site.tabAcquisition.hostPermissions.some((pattern) => {
    const match = /^https:\/\/([^/*]+)\/\*$/.exec(pattern);
    return match !== null && match[1]!.toLowerCase() === url.hostname.toLowerCase();
  });
}

export const pageCaptureSites: readonly PageCaptureSiteSpec[] = [
  {
    key: "linkedin",
    name: "LinkedIn",
    knownSiteKeys: ["linkedin"],
    hosts: [],
    resultsPath: "^/jobs/(search|collections)(/|$)",
    excludedPaths: "^/(feed|in|messaging|mynetwork|notifications|company)(/|$)",
    reader: {
      jobLink: "^https://(www\\.)?linkedin\\.com/jobs/view/(?:[^/?#]*-)?(\\d{5,20})/?",
      jobIdAttributes: ["data-job-id", "data-occludable-job-id", "data-entity-urn"],
      jobIdPattern: "(?:^|:)(\\d{5,20})$",
      jobUrlTemplate: "https://www.linkedin.com/jobs/view/{id}",
      titleSelector: ".job-card-list__title, .job-card-list__title--link, .base-search-card__title, .artdeco-entity-lockup__title",
      companySelector: ".artdeco-entity-lockup__subtitle, .job-card-container__primary-description, .base-search-card__subtitle",
      locationSelector: ".job-card-container__metadata-item, .artdeco-entity-lockup__caption, .job-search-card__location",
      postedSelector: "time, .job-search-card__listdate",
      excludeSelector: ".jobs-search__job-details--container, .jobs-details, .job-view-layout, .scaffold-layout__detail, .jobs-home-recommendations, aside",
    },
    // Verified November 3, 2026. F0: 5 real logged-out public result cards,
    // read exactly by this reader (tests/unit/page-capture-linkedin.test.ts).
    // P1 at c946e1b: PASS, 5/5 job pages read in a fresh logged-out browser
    // (1,731–7,253 description characters), with no access restriction.
    // Approved for Mode B by Alex (D-A, November 4, 2026). Mode B for
    // LinkedIn stays incomplete until its targeted end-to-end acceptance.
    cardVerified: true,
    detailVerified: true,
    // pageScripts "skip" (Option A, approved November 8, 2026): the November
    // 7 evidence showed the page LinkedIn sends already holds the full job
    // description, identical to the rendered page, so the page's scripts and
    // subresources are not requested. PAGE_CAPTURE_LINKEDIN_PAGE_SCRIPTS=run
    // restores the earlier script-enabled reading.
    detail: { minIntervalMs: 5_000, authCookieNames: ["li_at"], pageScripts: "skip" },
    refresh: defaultRefreshPolicy,
    // The public search page's own controls (read-only evidence, November 15,
    // 2026; tests/fixtures/page-capture/linkedin-nov15-search-controls.json):
    // <button aria-label="See more jobs" class="infinite-scroller__show-more-button">
    // and the end marker, hidden until the end of the search:
    // <div class="… hidden … see-more-jobs__viewed-all">You've viewed all jobs
    // for this search</div>.
    continuation: {
      kind: "show-more",
      buttonSelector: "button.infinite-scroller__show-more-button",
      endSelector: ".see-more-jobs__viewed-all",
      volatileParams: ["position", "pageNum", "currentJobId", "trk", "refId", "trackingId"],
      verified: true,
    },
    testOnly: false,
  },
  {
    key: "welcome-to-the-jungle",
    name: "Welcome to the Jungle / Otta",
    knownSiteKeys: ["welcome-to-the-jungle", "otta"],
    hosts: [],
    // The search page, a company's jobs page, and the signed-in job feed
    // (/en/get-started/jobs-preview, where F0 was collected).
    resultsPath: "^/([a-z]{2}/)?(jobs|companies/[^/]+/jobs|get-started/jobs-preview)/?$",
    excludedPaths: "^/([a-z]{2}/)?(me|account|settings|profile|messages)(/|$)",
    reader: {
      jobLink: "^https://(www\\.|app\\.)?(welcometothejungle|otta)\\.com/(([a-z]{2}/)?companies/[^/]+/jobs/[^/?#]+|jobs/[A-Za-z0-9_-]+)/?(\\?|#|$)",
      jobIdAttributes: [],
      jobIdPattern: null,
      jobUrlTemplate: null,
      titleSelector: null,
      // Structural, from the real F0 cards (generated class names change):
      // the company name is the paragraph right after the job link (desktop
      // layout) or inside the block right after it (narrow layout). The
      // card's tags (contract, remote, salary, city, headcount) have no
      // stable structure for the location, which is read from the job page.
      companySelector: 'a[href*="/jobs/"] + p, a[href*="/jobs/"] + div > p',
      locationSelector: null,
      postedSelector: ".text-neutral-70",
      excludeSelector: "aside",
    },
    // F0 (November 4, 2026): 5 real cards from /en/get-started/jobs-preview,
    // read by this reader (tests/unit/page-capture-wttj.test.ts). P1 BLOCKED
    // (HTTP 403 on the first logged-out job page), and P3 is not viable (the
    // cards carry no job description), so the approved mechanism is P2:
    // background tabs in the user's Chrome. Both flags stay false until P2's
    // live acceptance; until then the site is enabled only by the server's
    // explicit acceptance setting (PAGE_CAPTURE_ACCEPTANCE_SITES).
    cardVerified: false,
    detailVerified: false,
    detail: { minIntervalMs: 12_000, authCookieNames: [], pageScripts: "run" },
    refresh: defaultRefreshPolicy,
    tabAcquisition: {
      hostPermissions: ["https://www.welcometothejungle.com/*", "https://app.welcometothejungle.com/*"],
      loadTimeoutMs: 30_000,
      // Re-reads of the same document while the page has not rendered its
      // body yet (November 5, 2026: a background tab may render after its
      // load completes); the last one is still inside the 12 s spacing.
      rereadDelaysMs: [2_000, 5_000, 10_000],
    },
    // Numbered results pages through the search address's own page parameter
    // (?…&page=N). The pagination markup itself could not be read outside the
    // user's Chrome (the server HTML holds no results; November 15, 2026), so
    // these selectors are generic and verified at live step L0 from the
    // run's own page diagnostics (describeResultsPage).
    continuation: {
      kind: "pages",
      pageParam: "page",
      nextSelectors: ['a[rel="next"]', 'a[aria-label*="next" i]', 'button[aria-label*="next" i]', '[data-testid*="pagination" i] [aria-label*="next" i]'],
      activePageSelectors: ['[aria-current="page"]', '[aria-current="true"]', '[data-testid*="pagination" i] [aria-selected="true"]'],
      paginationSelectors: ['nav[aria-label*="pagination" i]', '[data-testid*="pagination" i]', 'nav[role="navigation"]', "nav"],
      totalPattern: "^\\s*([\\d][\\d,.\\s]*)\\s+(?:jobs?|results?|offres?|postes?)\\b",
      emptySelectors: ['[data-testid*="no-result" i]', '[data-testid*="empty" i]'],
      volatileParams: ["page"],
      verified: false,
    },
    testOnly: false,
  },
  {
    // Synthetic site for the automated end-to-end tests only. Its host is in
    // the reserved .invalid domain, so it can never match a real site.
    key: "e2e-results",
    name: "Test results site",
    knownSiteKeys: [],
    hosts: ["jobs.e2e.invalid"],
    resultsPath: "^/search/?$",
    excludedPaths: null,
    reader: {
      jobLink: "^https://jobs\\.e2e\\.invalid/jobs/[a-z0-9-]+/?$",
      jobIdAttributes: ["data-job-id"],
      jobIdPattern: "^([a-z0-9-]+)$",
      jobUrlTemplate: "https://jobs.e2e.invalid/jobs/{id}",
      titleSelector: ".card-title",
      companySelector: ".card-company",
      locationSelector: ".card-location",
      postedSelector: ".card-posted",
      excludeSelector: ".detail-pane",
    },
    cardVerified: true,
    detailVerified: true,
    detail: { minIntervalMs: 0, authCookieNames: [], pageScripts: "run" },
    refresh: defaultRefreshPolicy,
    continuation: {
      kind: "show-more",
      buttonSelector: "button.show-more",
      endSelector: ".viewed-all",
      volatileParams: ["position"],
      verified: true,
      pollMs: 1_500,
    },
    testOnly: true,
  },
  {
    // The second synthetic site: numbered results pages (continuous capture's
    // "pages" kind), read like the first.
    key: "e2e-pages",
    name: "Test paged results site",
    knownSiteKeys: [],
    hosts: ["pages.e2e.invalid"],
    resultsPath: "^/search/?$",
    excludedPaths: null,
    reader: {
      jobLink: "^https://pages\\.e2e\\.invalid/jobs/[a-z0-9-]+/?$",
      jobIdAttributes: ["data-job-id"],
      jobIdPattern: "^([a-z0-9-]+)$",
      jobUrlTemplate: "https://pages.e2e.invalid/jobs/{id}",
      titleSelector: ".card-title",
      companySelector: ".card-company",
      locationSelector: ".card-location",
      postedSelector: ".card-posted",
      excludeSelector: ".detail-pane",
    },
    cardVerified: true,
    detailVerified: true,
    detail: { minIntervalMs: 0, authCookieNames: [], pageScripts: "run" },
    refresh: defaultRefreshPolicy,
    continuation: {
      kind: "pages",
      pageParam: "page",
      nextSelectors: ['a[rel="next"]'],
      activePageSelectors: ['[aria-current="page"]'],
      paginationSelectors: ['nav[aria-label="Pagination"]'],
      totalPattern: null,
      emptySelectors: [".no-results"],
      volatileParams: ["page"],
      verified: true,
      pollMs: 1_500,
    },
    testOnly: true,
  },
];

export function pageCaptureSiteByKey(key: string | null | undefined): PageCaptureSiteSpec | null {
  return key ? (pageCaptureSites.find((site) => site.key === key) ?? null) : null;
}

// The spec a page belongs to (by known site, or exact host for the test
// site), whether or not it is enabled.
export function pageCaptureSiteForUrl(value: string | null | undefined): PageCaptureSiteSpec | null {
  if (!value || !isHttpUrl(value)) return null;
  const host = new URL(value).hostname.toLowerCase();
  const known = knownSiteForUrl(value);
  return (
    pageCaptureSites.find((site) => (known && site.knownSiteKeys.includes(known.key)) || site.hosts.includes(host)) ?? null
  );
}

export type PageCaptureOfferReason = "OFFERED" | "UNSUPPORTED_SITE" | "NOT_VERIFIED" | "NOT_RESULTS_PAGE" | "EXCLUDED_PAGE";

// Whether "Save jobs on this page" is offered for a page, given the site keys
// the server enables (only verified sites, and the test site only under its
// test setting).
export function pageCaptureOffer(
  pageUrl: string | null | undefined,
  enabledSiteKeys: readonly string[],
): { offered: boolean; reason: PageCaptureOfferReason; site: PageCaptureSiteSpec | null } {
  const site = pageCaptureSiteForUrl(pageUrl);
  if (!site) return { offered: false, reason: "UNSUPPORTED_SITE", site: null };
  if (!enabledSiteKeys.includes(site.key)) return { offered: false, reason: "NOT_VERIFIED", site };
  const path = new URL(pageUrl!).pathname;
  if (site.excludedPaths && new RegExp(site.excludedPaths, "i").test(path)) return { offered: false, reason: "EXCLUDED_PAGE", site };
  if (!new RegExp(site.resultsPath, "i").test(path)) return { offered: false, reason: "NOT_RESULTS_PAGE", site };
  return { offered: true, reason: "OFFERED", site };
}

export interface PageCaptureEnableOptions {
  includeTestSite: boolean;
  // Real sites enabled for their targeted live acceptance before they are
  // verified, by the server's explicit acceptance setting only. Never the
  // test site; unknown keys are ignored.
  acceptanceSites?: readonly string[];
}

const acceptedForAcceptance = (site: PageCaptureSiteSpec, options: PageCaptureEnableOptions) =>
  !site.testOnly && (options.acceptanceSites ?? []).includes(site.key);

// The site keys the server enables for card reading: verified real sites, and
// the synthetic test site only when the test setting asks for it.
export function enabledPageCaptureSiteKeys(options: PageCaptureEnableOptions): string[] {
  return pageCaptureSites
    .filter((site) => (site.testOnly ? options.includeTestSite : site.cardVerified || acceptedForAcceptance(site, options)))
    .map((site) => site.key);
}

// The site keys whose jobs may be read for details automatically (by the
// site's mechanism: the retrieval worker, or the extension's background tabs).
export function detailEnabledPageCaptureSiteKeys(options: PageCaptureEnableOptions): string[] {
  return pageCaptureSites
    .filter((site) =>
      site.testOnly ? options.includeTestSite : (site.cardVerified && site.detailVerified) || acceptedForAcceptance(site, options),
    )
    .map((site) => site.key);
}

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().min(1).max(max).nullable().default(null);
const httpUrl = z.string().trim().max(pageCaptureLimits.url).refine(isHttpUrl, "Must be an http(s) URL");

export const pageCaptureCardSchema = z
  .object({
    url: httpUrl,
    title: text(pageCaptureLimits.title),
    siteJobId: z.string().trim().min(1).max(pageCaptureLimits.siteJobId).regex(/^\S+$/).nullable().default(null),
    company: optionalText(pageCaptureLimits.shortText),
    location: optionalText(pageCaptureLimits.shortText),
    postedText: optionalText(pageCaptureLimits.postedText),
    // The user deliberately chose this job although its title is outside
    // the target job titles (single-pass save only; November 22, 2026).
    titleOverride: z.boolean().optional(),
  })
  .strict();

export const pageCaptureBatchSchema = z
  .object({
    schemaVersion: z.literal(pageCaptureSchemaVersion),
    kind: z.literal("page-capture"),
    batchId: z.uuid(),
    site: z.string().trim().min(1).max(60),
    pageUrl: httpUrl,
    pageTitle: optionalText(pageCaptureLimits.title),
    capturedAt: z.iso.datetime(),
    extensionVersion: z.string().trim().min(1).max(40),
    counts: z
      .object({
        loaded: z.number().int().min(0).max(10_000),
        skippedUnloaded: z.number().int().min(0).max(10_000),
        overCap: z.number().int().min(0).max(10_000),
      })
      .strict(),
    cards: z.array(pageCaptureCardSchema).min(1).max(pageCaptureMaxCards),
    // A batch of a continuous capture run (November 15, 2026): a grouping
    // label for the capture history only; it changes nothing in staging.
    continuous: z.object({ runId: z.string().trim().min(1).max(64), batchNumber: z.number().int().min(1).max(1_000_000) }).strict().optional(),
  })
  .strict()
  .superRefine((batch, context) => {
    const seen = new Set<string>();
    batch.cards.forEach((card, index) => {
      const key = cleanPageUrl(card.url) ?? card.url;
      if (seen.has(key)) context.addIssue({ code: "custom", path: ["cards", index, "url"], message: "Duplicate card" });
      seen.add(key);
    });
  });

// Continuous capture's question before it fills a batch: which of these
// loaded cards are not captured yet (or are due to be read again). Read-only.
export const pageCaptureSelectionMaxCards = 200;
export const pageCaptureSelectionSchema = z
  .object({
    site: z.string().trim().min(1).max(60),
    cards: z
      .array(
        z
          .object({
            url: httpUrl,
            siteJobId: z.string().trim().min(1).max(pageCaptureLimits.siteJobId).regex(/^\S+$/).nullable().default(null),
            // The card's title (November 22, 2026), checked against the
            // target job titles exactly as staging checks it.
            title: z.string().trim().max(pageCaptureLimits.title).nullable().optional(),
          })
          .strict(),
      )
      .min(1)
      .max(pageCaptureSelectionMaxCards),
  })
  .strict();
export type PageCaptureSelectionInput = z.input<typeof pageCaptureSelectionSchema>;

// What staging would do with a card now, without staging it. Selectable:
// NEW (never captured), REFRESH_DUE (saved, and due to be read again by the
// site's refresh policy) and, for background-tab sites, AWAITING (waiting for
// details and never added: a new save reads it again). Never selectable:
// ALREADY_SAVED, IN_PROGRESS (queued or being read), DISMISSED, UNAVAILABLE,
// AWAITING on the worker's sites (its own retry rules apply) and REJECTED
// (not a job of this site). November 22, 2026: OUTSIDE_TARGET_TITLES (the
// card's title is outside the target job titles, or has none: never read or
// saved by automatic capture) and DELETED (the user permanently deleted this
// job), never selectable.
export const pageCaptureDispositionValues = [
  "NEW",
  "REFRESH_DUE",
  "AWAITING",
  "ALREADY_SAVED",
  "IN_PROGRESS",
  "DISMISSED",
  "UNAVAILABLE",
  "REJECTED",
  "OUTSIDE_TARGET_TITLES",
  "DELETED",
] as const;
export type PageCaptureDisposition = (typeof pageCaptureDispositionValues)[number];

export type PageCaptureCard = z.infer<typeof pageCaptureCardSchema>;
export type PageCaptureBatch = z.infer<typeof pageCaptureBatchSchema>;
export type PageCaptureBatchInput = z.input<typeof pageCaptureBatchSchema>;

// Staging states of a captured card (PageCaptureItem.status).
export const pageCaptureItemStatusValues = [
  "QUEUED",
  "ACQUIRING",
  "INGESTED",
  "AWAITING_DETAILS",
  "UNAVAILABLE",
  "ALREADY_SAVED",
  "DISMISSED",
  // Not read (November 22, 2026): its title is outside the target job
  // titles or missing (lastReason). Settled; stageable again.
  "SKIPPED",
] as const;
export type PageCaptureItemStatus = (typeof pageCaptureItemStatusValues)[number];

// Why a job is awaiting details (safe codes only, never page content).
export const pageCaptureReasonValues = [
  "NOT_SUPPORTED",
  "NO_BROWSER",
  "UNREADABLE",
  "ACCESS_STOPPED",
  "RATE_LIMITED",
  "FAILED_REPEATEDLY",
  "NOT_INGESTED",
  // Background-tab reading (extension-tabs) only.
  "INTERRUPTED",
  "IDENTITY_MISMATCH",
  "BATCH_STOPPED",
  "USER_STOPPED",
  "PERMISSION_MISSING",
  // November 22, 2026: skipped by the target job titles, or the user
  // permanently deleted the job.
  "OUTSIDE_TARGET_TITLES",
  "MISSING_TITLE",
  "DELETED_BY_USER",
] as const;
export type PageCaptureReason = (typeof pageCaptureReasonValues)[number];

// How many failed automatic attempts move a job to Awaiting details.
export const pageCaptureMaxAttempts = 3;
// After the site stops an acquisition pass (a refusal, sign-in wall,
// challenge or rate limit), it is not contacted again for at least a day.
export const pageCaptureFrictionBackoffMs = 24 * 60 * 60 * 1000;
// Per worker pass, at most this many job pages are read for one site.
export const pageCaptureDetailsPerPass = 25;

// Background-tab reading (extension-tabs): a job still queued this long after
// its save (or its last start) is no longer being read, because the browser
// or the extension stopped; it becomes Awaiting details (Interrupted) and is
// never reopened automatically.
export const pageCaptureTabStaleMs = 60 * 60 * 1000;

// What the extension reports for a job page it could not turn into a
// posting. BLOCKED (an access restriction) stops the batch and the site for
// at least a day; the others concern the one job. The server itself decides
// an identity mismatch (the page that opened is not the staged job), which
// stops the batch.
export const pageCaptureTabResultValues = ["UNREADABLE", "UNAVAILABLE", "INTERRUPTED", "BLOCKED"] as const;
export type PageCaptureTabResult = (typeof pageCaptureTabResultValues)[number];

// The access-restriction signals the extension's page check reports (safe
// codes only, never page content).
export const pageCaptureTabSignalValues = [
  "HTTP_401",
  "HTTP_403",
  "HTTP_429",
  "HTTP_999",
  "HTTP_5XX",
  "LOGIN_REDIRECT",
  "CHALLENGE",
  "CAPTCHA",
  "LOGIN_WALL",
  "LEFT_SITE",
  "HTTP_404",
  "HTTP_410",
  "LOAD_FAILED",
  "NO_POSTING",
  "TAB_CLOSED",
] as const;
export type PageCaptureTabSignal = (typeof pageCaptureTabSignalValues)[number];

// Why the extension stopped a run without a job-specific result.
export const pageCaptureTabStopValues = ["USER_STOPPED", "PERMISSION_MISSING", "BATCH_STOPPED"] as const;
export type PageCaptureTabStop = (typeof pageCaptureTabStopValues)[number];
