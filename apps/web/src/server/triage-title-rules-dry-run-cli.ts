import "dotenv/config";
import { getDatabaseClient, PrismaPreEvaluatorTriageRepository } from "@ai-career/database";
import { createPreEvaluatorTriageService } from "./pre-evaluator-triage-service";
import { formatTitleRuleDryRun, titleRuleChange, type TitleRuleDryRunRow } from "./triage-title-rules-dry-run";

// pnpm triage:title-rules-dry-run (November 30, 2026). Read-only: lists the
// dismissed jobs whose title-related triage the new rules would decide
// differently. It only reads (stored assessments, their inputs and profile
// versions); it writes nothing.
async function main() {
  const database = getDatabaseClient();
  const repository = new PrismaPreEvaluatorTriageRepository();
  const triage = createPreEvaluatorTriageService({ repository });
  const dismissed = await database.opportunity.findMany({
    where: { status: "REJECTED_BY_USER", domain: "customer-success", preEvaluatorTriage: { isNot: null } },
    select: { id: true, title: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  const rows: TitleRuleDryRunRow[] = [];
  let scanned = 0;
  for (const opportunity of dismissed) {
    const stored = await repository.get(opportunity.id);
    if (!stored?.userProfileId || stored.userProfileVersion === null) continue;
    scanned += 1;
    try {
      const next = await triage.preview({
        opportunityId: opportunity.id,
        domain: "customer-success",
        profile: { id: stored.userProfileId, version: stored.userProfileVersion },
      });
      const row = titleRuleChange({ opportunityId: opportunity.id, title: opportunity.title, stored, next });
      if (row) rows.push(row);
    } catch {
      console.warn(`${opportunity.id}: its triage inputs are unavailable (skipped)`);
    }
  }
  console.log(formatTitleRuleDryRun(rows, scanned));
}

main()
  .catch((error: unknown) => {
    console.error(`Failed: ${error instanceof Error ? error.message : "unknown error"}`);
    process.exitCode = 1;
  })
  .finally(() => getDatabaseClient().$disconnect().catch(() => undefined));
