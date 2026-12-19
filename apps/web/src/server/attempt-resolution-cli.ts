import "dotenv/config";
import { getDatabaseClient, PrismaAttemptResolutionRepository, type AttemptResolutionKind } from "@ai-career/database";

// pnpm evaluator:resolve-attempt (November 30, 2026). Resolves the charge of
// a semantic-operation attempt the provider never reported (an ambiguous send,
// or a response without usage). Runs with the operator's own DATABASE_URL
// credentials, like every other operator command, and records who resolved
// it. Without arguments it only lists unresolved attempts (read-only).
//
//   --attempt <id> --resolution NOT_BILLED --actor <name> --note "<confirmation>"
//   --attempt <id> --resolution BILLED_REPORTED --cost <amount> --output-tokens <n> --actor <name> --note "<source>"
//   --attempt <id> --resolution BILLED_WORST_CASE --actor <name> --note "<reason>"
//   add --correct to change an attempt that is already resolved (audited).

const usage =
  "Usage: pnpm evaluator:resolve-attempt [--attempt <id> --resolution NOT_BILLED|BILLED_REPORTED|BILLED_WORST_CASE " +
  "[--cost <amount> --output-tokens <n>] --actor <name> --note <text> [--correct]]";

function argument(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

async function main() {
  const args = process.argv.slice(2);
  const repository = new PrismaAttemptResolutionRepository();
  const attemptId = argument(args, "--attempt");
  if (!attemptId) {
    const unresolved = await repository.listUnresolved();
    if (unresolved.length === 0) {
      console.log("No unresolved attempts: every recorded attempt has a known or resolved charge.");
      return;
    }
    console.log(`${unresolved.length} attempt(s) with an unknown, unresolved charge (their reservations stay held):`);
    for (const item of unresolved) {
      console.log(
        `${item.id}  ${item.status}  ${item.operationId}  ${item.model}  sent ${item.sentAt?.toISOString() ?? "before migration 32"}` +
          `  worst case ${item.worstCaseCost === null ? "not recorded" : `${item.worstCaseCost.toFixed(6)} ${item.currency ?? ""}`}` +
          `  evaluation ${item.evaluationId}${item.errorCode ? `  (${item.errorCode})` : ""}`,
      );
    }
    console.log(`\n${usage}`);
    return;
  }
  const resolution = argument(args, "--resolution") as AttemptResolutionKind | undefined;
  if (!resolution || !["NOT_BILLED", "BILLED_REPORTED", "BILLED_WORST_CASE"].includes(resolution)) {
    console.error(`A --resolution is required.\n${usage}`);
    process.exitCode = 1;
    return;
  }
  const costText = argument(args, "--cost");
  const tokensText = argument(args, "--output-tokens");
  const result = await repository.resolve({
    attemptId,
    resolution,
    cost: costText === undefined ? undefined : Number(costText),
    outputTokens: tokensText === undefined ? undefined : Number(tokensText),
    actor: argument(args, "--actor") ?? "",
    note: argument(args, "--note") ?? "",
    correction: args.includes("--correct"),
  });
  if (!result.ok) {
    console.error(`Refused: ${result.problem}. Nothing was changed.`);
    process.exitCode = 1;
    return;
  }
  console.log(
    `Resolved ${result.attemptId} as ${result.resolution}: cost ${result.cost.toFixed(6)}, output tokens ${result.outputTokens} ` +
      `(previously cost ${result.previous.cost ?? "unknown"}, output tokens ${result.previous.outputTokens ?? "unreported"}` +
      `${result.previous.resolution ? `, resolution ${result.previous.resolution}` : ""}). The audit entry was recorded.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(`Failed: ${error instanceof Error ? error.message : "unknown error"}`);
    process.exitCode = 1;
  })
  .finally(() => getDatabaseClient().$disconnect().catch(() => undefined));
