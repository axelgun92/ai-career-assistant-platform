import "dotenv/config";
import {
  createReadOnlyDatabaseClient,
  PrismaManualOpportunityRepository,
  PrismaPageCaptureRepository,
  readOpportunityOrigins,
  readStoredSourceVersion,
} from "@ai-career/database";
import { getEvaluationService } from "./evaluation-service";
import { applyEvidenceCorrections, formatEvidencePlan, parseReapplyArguments, planEvidenceCorrection, reapplyUsage } from "./linkedin-evidence-correction";

// pnpm normalization:reapply (November 28, 2026; LinkedIn only). The
// historical correction of saved LinkedIn salary, work arrangement and
// employment type, from the evidence already stored:
//   (default)  a read-only dry run: counts by source and evidence status;
//              writes nothing (no correction, triage or refresh request);
//   --apply --expect <n>            corrects exactly the dry run's records
//              from their stored evidence (the correction on re-read's own
//              rules; one locked transaction each), then reassesses their
//              triage through the established path; idempotent, resumable
//              (--limit <n> stops after n records);
//   --request-refresh --expect <m>  queues exactly the dry run's records
//              whose evidence was never stored for one more public read by
//              the existing worker; nothing else.
// --source linkedin is required; no other source is ever modified. Never
// run on the acceptance database without separate approval.

async function main() {
  const parsed = parseReapplyArguments(process.argv.slice(2), process.env);
  if (!parsed.ok) {
    console.error(`${parsed.problem}.\n${reapplyUsage}`);
    process.exitCode = 1;
    return;
  }
  const reader = createReadOnlyDatabaseClient(process.env.DATABASE_URL!);
  try {
    const read = (sourceRecordId: string) => readStoredSourceVersion(reader, { sourceRecordId });
    const rows = await readOpportunityOrigins(reader);
    const plan = await planEvidenceCorrection({ rows, read });
    console.log(formatEvidencePlan(plan, { list: parsed.mode === "dry-run" && parsed.list, reasons: false }));
    if (parsed.mode === "dry-run") {
      console.log("\nNothing was changed.");
      console.log(`To correct from stored evidence: add --apply --expect ${plan.correctable.length}`);
      console.log(`To queue one public read for records whose evidence was never stored: add --request-refresh --expect ${plan.unavailable.length}`);
      return;
    }
    if (parsed.mode === "apply") {
      if (parsed.expect !== plan.correctable.length) {
        console.error(`\nRefused: --expect ${parsed.expect} differs from the ${plan.correctable.length} correctable records the dry run now finds. Nothing was changed.`);
        process.exitCode = 1;
        return;
      }
      const repository = new PrismaManualOpportunityRepository();
      const summary = await applyEvidenceCorrections({
        rows,
        candidates: plan.correctable,
        limit: parsed.limit,
        read,
        correct: ({ opportunityId, sourceRecordId, renormalized, fields }) =>
          repository.applyStoredEvidenceCorrection({
            opportunityId,
            sourceRecordId,
            rawOpportunity: renormalized.raw,
            opportunity: renormalized.opportunity,
            provenance: renormalized.provenance,
            fields,
            by: "normalization:reapply",
          }),
        assess: (opportunityId) => getEvaluationService().assessTriage(opportunityId, { onlyIfStale: true, trigger: "INPUT_CHANGED" }),
        onRecord: (opportunityId, outcome) => console.log(`${opportunityId}  ${outcome}`),
      });
      console.log(`\nCorrected ${summary.corrected.length}; unchanged ${summary.unchanged.length}; failed ${summary.failed.length}.`);
      if (summary.failed.length) process.exitCode = 1;
      return;
    }
    if (parsed.expect !== plan.unavailable.length) {
      console.error(`\nRefused: --expect ${parsed.expect} differs from the ${plan.unavailable.length} records the dry run now finds. Nothing was queued.`);
      process.exitCode = 1;
      return;
    }
    const entries = plan.unavailable.flatMap((record) => (record.refresh ? [{ opportunityId: record.opportunityId, title: record.title ?? "(no title)", ...record.refresh }] : []));
    const notRefreshable = plan.unavailable.length - entries.length;
    const result = await new PrismaPageCaptureRepository().queueEvidenceRefresh(entries, new Date());
    console.log(`\nQueued ${result.queued.length}; already queued ${result.alreadyQueued.length}; not refreshable (no browser-extension read to repeat) ${notRefreshable}.`);
  } finally {
    await reader.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(`normalization:reapply failed (${error instanceof Error ? error.name : "UnknownError"})`);
  process.exitCode = 1;
});
