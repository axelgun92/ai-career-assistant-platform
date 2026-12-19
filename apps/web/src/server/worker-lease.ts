import type { SemanticExecutorConfig } from "@ai-career/evaluation";
import { minimumWorkerLeaseSeconds } from "./semantic-execution-config";

// The worker's startup lease check (December 1, 2026). Earlier it compared
// the lease with a whole evaluation's worst case (call budget × request
// timeout, for example 960 s) and warned that a long run "may show as
// stale". Since C4 the lease is renewed before every provider request and by
// every fenced write, so a long evaluation keeps its claim; what must fit in
// one lease is a single provider request (bounded by its timeout) plus the
// processing around it. A lease shorter than that can expire during one
// request: the task would then look stale and could be reclaimed, and the
// original claim's later writes would be refused by the fence (the run
// fails closed rather than double-writing).
export function workerLeaseWarning(leaseSeconds: number, config: SemanticExecutorConfig): string | null {
  const minimum = minimumWorkerLeaseSeconds(config);
  return leaseSeconds < minimum
    ? `the lease (${leaseSeconds}s) is shorter than one provider request plus processing (${minimum}s: the longest request timeout plus a margin). ` +
        `A request could outlast the lease; set EVALUATION_JOB_LEASE_SECONDS to at least ${minimum}. Run exactly one worker.`
    : null;
}
