import "dotenv/config";
import { writeFileSync } from "node:fs";
import { createReadOnlyDatabaseClient, readOpportunityOrigins, readStoredSourceVersion } from "@ai-career/database";
import { auditUsage, formatEvidencePlan, parseAuditArguments, planEvidenceCorrection } from "./linkedin-evidence-correction";

// pnpm normalization:field-audit (November 28, 2026): read-only. Lists every
// saved LinkedIn opportunity whose salary, work arrangement or employment
// type is Unknown although its stored evidence (structured fields, the
// visible criteria or the description) states it, or would be corrected by
// the current rules, with the reason, the LinkedIn evidence status and a
// short redacted excerpt; other sources are only counted. Every session is
// read-only (PostgreSQL refuses any write); no full description, URL with
// a query, e-mail address or credential is printed.

async function main() {
  const parsed = parseAuditArguments(process.argv.slice(2), process.env);
  if (!parsed.ok) {
    console.error(`${parsed.problem}.\n${auditUsage}`);
    process.exitCode = 1;
    return;
  }
  const reader = createReadOnlyDatabaseClient(process.env.DATABASE_URL!);
  try {
    const rows = await readOpportunityOrigins(reader);
    const plan = await planEvidenceCorrection({ rows, read: (sourceRecordId) => readStoredSourceVersion(reader, { sourceRecordId }) });
    console.log(formatEvidencePlan(plan, { list: true, reasons: true }));
    if (parsed.json) {
      const records = plan.records.filter((record) => record.linkedIn).map(({ refresh: _refresh, ...record }) => record);
      writeFileSync(parsed.json, `${JSON.stringify({ bySource: plan.bySource, records }, null, 2)}\n`, { flag: "wx", mode: 0o600 });
      console.log(`Written: ${parsed.json}`);
    }
  } finally {
    await reader.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(`normalization:field-audit failed (${error instanceof Error ? error.name : "UnknownError"})`);
  process.exitCode = 1;
});
