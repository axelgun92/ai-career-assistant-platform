// TEMPORARY, local integrated acceptance only. Remove after the acceptance run.
// The cap is cumulative across the acceptance DB, not a calendar-period setting.
import { Prisma } from "../generated/prisma/client";

export const acceptanceSpendGuardSwitch = "AI_LOCAL_ACCEPTANCE_HARD_CAP";
const cap = new Prisma.Decimal("3.000000000000");

export class AcceptanceSpendGuardError extends Error {
  constructor(readonly reason: "WRONG_DATABASE" | "UNBOUNDED_SPEND" | "CAP_REACHED") {
    super("LOCAL_ACCEPTANCE_SPEND_GUARD_" + reason);
    this.name = "AcceptanceSpendGuardError";
  }
}

export function assertAcceptanceSpendAllowance(
  ledger: { dollars: Prisma.Decimal; unbounded: bigint },
  upcoming: { worstCaseCost: number; pricingConfiguration: { currency: string } },
): void {
  if (upcoming.pricingConfiguration.currency !== "USD" ||
      !Number.isFinite(upcoming.worstCaseCost) || upcoming.worstCaseCost < 0 ||
      !ledger.dollars.isFinite() || ledger.dollars.isNegative() || ledger.unbounded !== 0n) {
    throw new AcceptanceSpendGuardError("UNBOUNDED_SPEND");
  }
  // The production estimator rounds to 12 decimal places. Reserve a full
  // last-place unit against an outward rounding discrepancy.
  const upper = new Prisma.Decimal(upcoming.worstCaseCost).plus("0.000000000001");
  if (ledger.dollars.plus(upper).gt(cap)) throw new AcceptanceSpendGuardError("CAP_REACHED");
}

export async function guardLocalAcceptanceSpend(
  transaction: Pick<Prisma.TransactionClient, "$queryRaw">,
  upcoming: { worstCaseCost: number; pricingConfiguration: { currency: string } },
): Promise<void> {
  const [identity] = await transaction.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS "name"`;
  if (identity?.name !== "ai_career_assistant_acceptance") throw new AcceptanceSpendGuardError("WRONG_DATABASE");
  // Serialize the ledger check and durable IN_FLIGHT insert. Under the
  // caller's read-committed isolation a waiter sees the first committed hold.
  await transaction.$queryRaw`SELECT pg_advisory_xact_lock(1279345745, 1130)::text`;
  const [ledger] = await transaction.$queryRaw<Array<{ dollars: Prisma.Decimal; unbounded: bigint }>>`
    WITH charges AS (
      SELECT CASE
        WHEN p.currency IS DISTINCT FROM 'USD' THEN NULL
        WHEN a.resolution IS NOT NULL THEN a."estimatedCost"
        WHEN a.status IN ('IN_FLIGHT', 'SEND_AMBIGUOUS') THEN
          CASE WHEN a."worstCaseCost" IS NOT NULL
            THEN GREATEST(a."worstCaseCost", COALESCE(a."estimatedCost", 0))
          END
        ELSE COALESCE(a."estimatedCost", a."worstCaseCost")
      END AS charge
      FROM "SemanticOperationAttempt" a
      LEFT JOIN "AiModelPricingConfiguration" p ON p.id = a."pricingConfigurationId"
    )
    SELECT COALESCE(SUM(charge), 0) AS dollars, COUNT(*) FILTER
      (WHERE charge IS NULL OR charge < 0) AS unbounded FROM charges
  `;
  if (!ledger) throw new AcceptanceSpendGuardError("UNBOUNDED_SPEND");
  assertAcceptanceSpendAllowance(ledger, upcoming);
}
