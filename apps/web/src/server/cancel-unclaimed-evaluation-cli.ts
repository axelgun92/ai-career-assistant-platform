import "dotenv/config";
import { parseArgs } from "node:util";
import { getDatabaseClient, PrismaEvaluationTaskRepository } from "@ai-career/database";

const usage =
  'Usage: pnpm evaluator:cancel-unclaimed --database <configured-db-name> --evaluation <uuid> --actor <name> --reason "<reason>"';

async function main() {
  const { values } = parseArgs({
    options: {
      database: { type: "string" },
      evaluation: { type: "string" },
      actor: { type: "string" },
      reason: { type: "string" },
    },
  });
  const { database, evaluation, actor, reason } = values;
  if (!database || !evaluation || !actor?.trim() || !reason?.trim() ||
    !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(evaluation)) {
    console.error(usage);
    process.exitCode = 1;
    return;
  }

  const client = getDatabaseClient();
  try {
    const [connection] = await client.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
    if (connection?.name !== database) {
      console.error("Refused: the configured database does not match --database. Nothing changed.");
      process.exitCode = 1;
      return;
    }

    const result = await new PrismaEvaluationTaskRepository().cancelUnclaimed({
      evaluationId: evaluation, actor, reason,
    });
    console.log(JSON.stringify({ evaluationId: evaluation, ...result }));
    if (result.outcome !== "CANCELLED" && result.outcome !== "ALREADY_CANCELLED") process.exitCode = 1;
  } finally {
    await client.$disconnect();
  }
}

main().catch(() => {
  console.error(`Cancellation did not return a confirmed result. Inspect the task before continuing.\n${usage}`);
  process.exitCode = 1;
});
