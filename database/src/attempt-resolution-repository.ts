import { Prisma } from "../generated/prisma/client";
import { getDatabaseClient } from "./client";

// Audited resolution of semantic-operation attempts whose provider charge was
// never reported (November 30, 2026, migration 32). Until resolved such an
// attempt counts as unknown cost, its output at the route maximum, and its
// evaluation's reservation stays held for at least the attempt's worst-case
// cost. A resolution writes the resolved figures onto the attempt (so every
// usage, budget and analytics read counts them as known), appends an audit
// entry with what the attempt recorded before, and from then on a late
// provider response never overwrites it. A correction is a further audited
// resolution; no entry is ever removed.

export type AttemptResolutionKind = "NOT_BILLED" | "BILLED_REPORTED" | "BILLED_WORST_CASE";

export interface UnresolvedAttempt {
  id: string;
  evaluationId: string;
  opportunityId: string;
  operationId: string;
  model: string;
  status: string;
  sentAt: Date | null;
  createdAt: Date;
  errorCode: string | null;
  worstCaseCost: number | null;
  maximumOutputTokens: number | null;
  currency: string | null;
}

export interface AttemptResolutionInput {
  attemptId: string;
  resolution: AttemptResolutionKind;
  // BILLED_REPORTED only: the billed amount (attempt pricing currency) and
  // output tokens, as reported by the provider.
  cost?: number;
  outputTokens?: number;
  actor: string;
  note: string;
  // Required to change an attempt that is already resolved.
  correction?: boolean;
}

export type AttemptResolutionResult =
  | {
      ok: true;
      attemptId: string;
      resolution: AttemptResolutionKind;
      cost: number;
      outputTokens: number;
      previous: { cost: number | null; outputTokens: number | null; resolution: AttemptResolutionKind | null };
    }
  | { ok: false; problem: string };

const decimal = (value: Prisma.Decimal | null) => (value === null ? null : value.toNumber());

export class PrismaAttemptResolutionRepository {
  private readonly database = getDatabaseClient();

  // Attempts whose charge is unknown and unresolved, oldest first. An
  // IN_FLIGHT attempt is still being executed (or will become ambiguous when
  // its task is reclaimed or fails) and is not listed.
  async listUnresolved(): Promise<UnresolvedAttempt[]> {
    const rows = await this.database.semanticOperationAttempt.findMany({
      where: { estimatedCost: null, resolution: null, status: { not: "IN_FLIGHT" } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      include: { pricingConfiguration: { select: { currency: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      evaluationId: row.evaluationId,
      opportunityId: row.opportunityId,
      operationId: row.operationId,
      model: row.model,
      status: row.status,
      sentAt: row.sentAt,
      createdAt: row.createdAt,
      errorCode: row.errorCode,
      worstCaseCost: decimal(row.worstCaseCost),
      maximumOutputTokens: row.maximumOutputTokens,
      currency: row.pricingConfiguration?.currency ?? null,
    }));
  }

  async history(attemptId: string) {
    return this.database.semanticOperationAttemptResolution.findMany({
      where: { attemptId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
  }

  async resolve(input: AttemptResolutionInput): Promise<AttemptResolutionResult> {
    const actor = input.actor.trim();
    const note = input.note.trim();
    if (!actor) return { ok: false, problem: "An actor is required" };
    if (!note) return { ok: false, problem: "A note with the supporting information is required" };
    return this.database.$transaction(async (transaction) => {
      await transaction.$queryRaw(Prisma.sql`
        SELECT "id" FROM "SemanticOperationAttempt" WHERE "id" = ${input.attemptId}::uuid FOR UPDATE
      `);
      const attempt = await transaction.semanticOperationAttempt.findUnique({ where: { id: input.attemptId } });
      if (!attempt) return { ok: false as const, problem: "No such attempt" };
      if (attempt.status === "IN_FLIGHT") {
        return { ok: false as const, problem: "The attempt is still in flight; resolve it after its task finishes or is reclaimed" };
      }
      if (attempt.resolution !== null && !input.correction) {
        return { ok: false as const, problem: `The attempt is already resolved (${attempt.resolution}); pass the correction flag to change it` };
      }
      if (attempt.resolution === null && attempt.estimatedCost !== null) {
        return { ok: false as const, problem: "The attempt's cost was reported by the provider; there is nothing to resolve" };
      }
      let cost: number;
      let outputTokens: number;
      if (input.resolution === "NOT_BILLED") {
        cost = 0;
        outputTokens = 0;
      } else if (input.resolution === "BILLED_REPORTED") {
        if (input.cost === undefined || !Number.isFinite(input.cost) || input.cost < 0) {
          return { ok: false as const, problem: "BILLED_REPORTED needs the billed cost (zero or more)" };
        }
        if (input.outputTokens === undefined || !Number.isInteger(input.outputTokens) || input.outputTokens < 0) {
          return { ok: false as const, problem: "BILLED_REPORTED needs the billed output tokens (a whole number, zero or more)" };
        }
        cost = input.cost;
        outputTokens = input.outputTokens;
      } else {
        if (attempt.worstCaseCost === null || attempt.maximumOutputTokens === null) {
          return { ok: false as const, problem: "The attempt has no recorded worst case (recorded before migration 32); use BILLED_REPORTED" };
        }
        cost = attempt.worstCaseCost.toNumber();
        outputTokens = attempt.maximumOutputTokens;
      }
      const previous = {
        cost: decimal(attempt.estimatedCost),
        outputTokens: attempt.outputTokens,
        resolution: attempt.resolution,
      };
      const now = new Date();
      await transaction.semanticOperationAttemptResolution.create({
        data: {
          attemptId: attempt.id,
          resolution: input.resolution,
          cost: new Prisma.Decimal(cost.toFixed(12)),
          outputTokens,
          previousCost: attempt.estimatedCost,
          previousOutputTokens: attempt.outputTokens,
          previousResolution: attempt.resolution,
          actor,
          note,
          createdAt: now,
        },
      });
      await transaction.semanticOperationAttempt.update({
        where: { id: attempt.id },
        data: {
          estimatedCost: new Prisma.Decimal(cost.toFixed(12)),
          outputTokens,
          resolution: input.resolution,
          resolvedAt: now,
          resolvedBy: actor,
          resolutionNote: note,
        },
      });
      return { ok: true as const, attemptId: attempt.id, resolution: input.resolution, cost, outputTokens, previous };
    });
  }
}
