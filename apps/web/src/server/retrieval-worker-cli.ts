import "dotenv/config";
import { createRetrievalIngestionService, pageCaptureDetailPageScripts, pageCaptureSiteByKey, pageReaderRevision, type PageCapturePageScripts } from "@ai-career/core";
import { customerSuccessDiscoveryConfiguration } from "@ai-career/customer-success";
import {
  getDatabaseClient,
  PrismaManualOpportunityRepository,
  PrismaOpportunityTombstoneRepository,
  PrismaPageCaptureRepository,
  PrismaRetrievalSourceRepository,
  PrismaTitlePolicyRepository,
  RetrievalWorkerLock,
} from "@ai-career/database";
import { createFetchTransport, createPoliteTransport, defaultAdapterRegistry } from "@ai-career/discovery";
import { createRetrievedOpportunityNormalizer, linkedInEvidenceDiagnostics } from "@ai-career/normalization";
import { readRetrievalWorkerEnvironment, readServerEnvironment } from "@ai-career/shared";
import { ZodError } from "zod";
import { getEvaluationService } from "./evaluation-service";
import { enabledSitesFromEnvironment } from "./page-capture";
import { createPageCaptureAcquisition, evaluationHandoff, type PageCaptureAcquisition } from "./page-capture-acquisition";
import { createPageCaptureEvidence } from "./page-capture-evidence";
import { createAutomaticTriage } from "./automatic-triage";
import { createProductionTriageRouting } from "./triage-routing";
import { reassessStaleTriage } from "./triage-reassessment";
import { createRetrievalWorker, runRetrievalWorkerLoop, type RetrievalWorker } from "./retrieval-worker";
import { createAcquisitionTitlePolicyLoader, createTitlePolicyLoader } from "./title-policy-service";
import { gitHead, workerDiagnosticsFromEnvironment, type WorkerDiagnostics } from "./worker-diagnostics";
import { formatWorkerError } from "./worker-errors";

// pnpm worker:retrieval [--once] — runs enabled retrieval sources on their
// schedule and Run-now requests from /sources. Exactly one retrieval worker
// runs at a time. It contacts only the sources the user has enabled, and
// it never starts an evaluation for them. When no source run is due, it
// also reads the details of jobs the browser extension saved from a results
// page (Mode B), only for sites whose automatic detail acquisition is
// verified, and hands each newly ingested job to the existing evaluation
// request, whose pre-evaluator triage decides before anything is admitted.

// The page-capture pass runs only when no retrieval run was due.
function withPageCaptureAcquisition(worker: RetrievalWorker, acquisition: PageCaptureAcquisition): RetrievalWorker {
  return {
    ...worker,
    async runOnce() {
      const outcome = await worker.runOnce();
      if (outcome) return outcome;
      const pass = await acquisition.runOnce();
      if (pass) {
        log.info(
          `page capture site=${pass.site} claimed=${pass.claimed} ingested=${pass.ingested} awaitingDetails=${pass.awaitingDetails} ` +
            `unavailable=${pass.unavailable} incomplete=${pass.incomplete} stopped=${pass.stopped ?? "-"} pageScripts=${pass.pageScripts} ` +
            `pages=${pass.requests.pages} documentRequests=${pass.requests.documentRequests} sentRequests=${pass.requests.sentRequests} blockedRequests=${pass.requests.blockedRequests}`,
        );
      }
      return null;
    },
  };
}

// Stale triage reassessment (November 25, 2026): when the worker is idle,
// at most every 30 minutes, jobs whose triage inputs changed (a profile or
// eligibility change made elsewhere, a rule change after an upgrade) are
// assessed again. Never routed; a failure never stops the worker.
const reassessmentIntervalMs = 30 * 60_000;
function withTriageReassessment(worker: RetrievalWorker): RetrievalWorker {
  let lastAt = 0;
  return {
    ...worker,
    async runOnce() {
      const outcome = await worker.runOnce();
      if (outcome || Date.now() - lastAt < reassessmentIntervalMs) return outcome;
      lastAt = Date.now();
      try {
        const summary = await reassessStaleTriage({ log });
        if (summary.reassessed || summary.failed) {
          log.info(`triage reassessment checked=${summary.checked} reassessed=${summary.reassessed} unchanged=${summary.unchanged} failed=${summary.failed}`);
        }
      } catch (error) {
        log.warn(`triage reassessment could not run ${formatWorkerError(error)}`);
      }
      return null;
    },
  };
}

const log = {
  info: (message: string) => console.info(`[retrieval] ${message}`),
  warn: (message: string) => console.warn(`[retrieval] ${message}`),
  error: (message: string) => console.error(`[retrieval] ${message}`),
};

// worker.crash / worker.exit: written synchronously, so an uncaught error or
// an unexpected exit still leaves its last line in the diagnostics file.
let activeDiagnostics: WorkerDiagnostics | null = null;
function recordProcessEnd(diagnostics: WorkerDiagnostics) {
  activeDiagnostics = diagnostics;
  let ended = false;
  process.on("uncaughtException", (error) => {
    diagnostics.event("worker.crash", { kind: "uncaughtException", error });
    ended = true;
    log.error(`uncaught error; exiting ${formatWorkerError(error)}`);
    process.exit(1);
  });
  process.on("unhandledRejection", (reason) => {
    diagnostics.event("worker.crash", { kind: "unhandledRejection", error: reason });
    ended = true;
    log.error(`unhandled rejection; exiting ${formatWorkerError(reason)}`);
    process.exit(1);
  });
  process.on("exit", (code) => {
    if (!ended) diagnostics.event("worker.exit", { code });
  });
}

function readConfiguration() {
  try {
    readServerEnvironment();
    return readRetrievalWorkerEnvironment();
  } catch (error) {
    const names =
      error instanceof ZodError
        ? [...new Set(error.issues.map((issue) => String(issue.path[0] ?? "configuration")))].join(", ")
        : "configuration";
    log.error(`configuration error: ${names}. Run pnpm app:doctor for details.`);
    return null;
  }
}

// Feature 14: browser-assisted sources get a fresh logged-out Chromium per
// run. The browser package loads only when a browser is configured. Mode B
// passes the site's pageScripts (LinkedIn Option A); feature 14's sources
// launch with the page's scripts on, as before.
function browserLauncher(executablePath: string) {
  const loaded = import("@ai-career/browser-retrieval");
  let parse: ((html: string, url: string) => Document) | null = null;
  return {
    async launch(options: { pageScripts?: PageCapturePageScripts } = {}) {
      const browser = await loaded;
      parse = browser.parseHtml;
      return browser.launchBrowserDriver({ executablePath, ...(options.pageScripts ? { pageScripts: options.pageScripts } : {}) });
    },
    parse(html: string, url: string) {
      if (!parse) throw new Error("The browser has not been launched");
      return parse(html, url);
    },
  };
}

async function main(): Promise<number> {
  const settings = readConfiguration();
  if (!settings) return 1;
  const once = process.argv.includes("--once");

  let stopping = false;
  let wake: (() => void) | null = null;
  const onSignal = () => {
    if (stopping) {
      log.warn("second stop signal; exiting immediately");
      process.exit(130);
    }
    stopping = true;
    log.info("stopping after the current run (press Ctrl-C again to exit immediately)");
    wake?.();
  };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);

  log.info(`starting pollMs=${settings.RETRIEVAL_WORKER_POLL_MS}${once ? " once" : ""}`);
  const diagnostics = workerDiagnosticsFromEnvironment(process.env, log.warn);
  recordProcessEnd(diagnostics);
  const evidenceDays = Number(process.env.PAGE_CAPTURE_EVIDENCE_RETENTION_DAYS ?? 7);
  const evidence = createPageCaptureEvidence({
    directory: process.env.PAGE_CAPTURE_EVIDENCE_DIR?.trim() || null,
    sessionId: diagnostics.sessionId,
    retentionDays: Number.isFinite(evidenceDays) && evidenceDays > 0 ? evidenceDays : 7,
    warn: log.warn,
  });
  const head = gitHead();
  // The effective page-scripts setting of each server-browser detail site.
  const pageScripts = (siteKey: string) => {
    const site = pageCaptureSiteByKey(siteKey);
    return site ? pageCaptureDetailPageScripts(site, process.env) : { mode: "run" as const, source: "registry" as const };
  };
  diagnostics.event("worker.start", {
    pollMs: settings.RETRIEVAL_WORKER_POLL_MS,
    once,
    gitSha: head.sha,
    gitBranch: head.branch,
    pageReaderRevision,
    node: process.version,
    platform: process.platform,
    browserConfigured: Boolean(settings.RETRIEVAL_BROWSER_EXECUTABLE),
    detailSites: enabledSitesFromEnvironment().details,
    detailPageScripts: Object.fromEntries(enabledSitesFromEnvironment().details.map((key) => [key, pageScripts(key)])),
    evidenceEnabled: Boolean(evidence.directory),
  });
  for (const key of enabledSitesFromEnvironment().details) {
    const site = pageCaptureSiteByKey(key);
    if (!site || site.tabAcquisition) continue;
    const setting = pageScripts(key);
    if (setting.source === "invalid-setting") log.warn(`page capture ${key}: the page-scripts setting is not "run" or "skip"; the default (${setting.mode}) applies`);
    else log.info(`page capture ${key}: pageScripts=${setting.mode} (${setting.source === "setting" ? "server setting" : "default"})`);
  }
  if (diagnostics.file) log.info(`diagnostics session=${diagnostics.sessionId} file=${diagnostics.file}`);
  if (evidence.directory) log.warn(`page evidence is ON (may hold personal data): ${evidence.directory}`);
  const lock = new RetrievalWorkerLock();
  const sources = new PrismaRetrievalSourceRepository();
  const captureRepository = new PrismaManualOpportunityRepository();
  const ingestion = createRetrievalIngestionService({
    repository: captureRepository,
    normalizer: createRetrievedOpportunityNormalizer(linkedInEvidenceDiagnostics),
  });
  const browser = settings.RETRIEVAL_BROWSER_EXECUTABLE ? browserLauncher(settings.RETRIEVAL_BROWSER_EXECUTABLE) : null;
  // The target job titles, read afresh for each run and pass (November 22,
  // 2026), and the tombstones of jobs the user permanently deleted.
  const titlePolicy = createTitlePolicyLoader(new PrismaTitlePolicyRepository());
  // Discovery also skips titles the Customer Success hard requirements
  // clearly rule out (November 25, 2026); routing reads the plain policy.
  const acquisitionTitlePolicy = createAcquisitionTitlePolicyLoader(new PrismaTitlePolicyRepository());
  const tombstones = new PrismaOpportunityTombstoneRepository();
  const acquisition = createPageCaptureAcquisition({
    repository: new PrismaPageCaptureRepository(),
    ingestion,
    handoff: evaluationHandoff(getEvaluationService()),
    discovery: customerSuccessDiscoveryConfiguration,
    titlePolicy,
    skipTitlePolicy: acquisitionTitlePolicy,
    route: createProductionTriageRouting(titlePolicy, log),
    reassess: (opportunityId) => getEvaluationService().assessTriage(opportunityId, { onlyIfStale: true, trigger: "CAPTURE_CHANGED" }),
    detailSites: () => enabledSitesFromEnvironment().details,
    probeCapture: () => captureRepository.probeCaptureLock(),
    pageScripts,
    ...(browser ? { browser } : {}),
    log,
    diagnostics,
    evidence,
  });
  const retrievalWorker = createRetrievalWorker({
    store: sources,
    ingestion,
    registry: defaultAdapterRegistry,
    transport: (options) => createPoliteTransport(createFetchTransport({ userAgent: settings.RETRIEVAL_USER_AGENT }), options),
    discovery: customerSuccessDiscoveryConfiguration,
    titlePolicy: acquisitionTitlePolicy,
    isDeletedListing: (listing) => tombstones.isDeleted({ source: listing.source, externalId: listing.externalId ?? null, sourceUrl: listing.sourceUrl ?? null }),
    // Triage only (November 23, 2026): configured sources never request an
    // evaluation; Mode B keeps its own evaluation hand-off above.
    triage: createAutomaticTriage({
      assess: (opportunityId, options) => getEvaluationService().assessTriage(opportunityId, options),
      existing: (opportunityId) => getEvaluationService().getTriage(opportunityId),
      // REJECT and off-title jobs go to Dismissed (November 25, 2026).
      route: createProductionTriageRouting(titlePolicy, log),
      log,
    }),
    env: () => process.env,
    now: () => new Date(),
    log,
    lastChecked: (source, externalIds) => sources.lastCheckedListings(source, externalIds),
    pendingListings: (sourceId, trackingScopeKey, since) => sources.pendingListings(sourceId, trackingScopeKey, since),
    ...(browser ? { browser } : {}),
  });
  const worker = withTriageReassessment(withPageCaptureAcquisition(retrievalWorker, acquisition));
  try {
    return await runRetrievalWorkerLoop({
      worker,
      lock,
      sleep: (ms) =>
        new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, ms);
          wake = () => {
            clearTimeout(timer);
            resolve();
          };
        }),
      shouldStop: () => stopping,
      log,
      pollMs: settings.RETRIEVAL_WORKER_POLL_MS,
      once,
      events: diagnostics,
    });
  } finally {
    await lock.release();
  }
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    log.error(`fatal error; exiting ${formatWorkerError(error)}`);
    activeDiagnostics?.event("worker.fatal", { classification: "fatal", decision: "EXIT", stage: "main", error });
    process.exitCode = 1;
  })
  .finally(() => getDatabaseClient().$disconnect().catch(() => undefined));
