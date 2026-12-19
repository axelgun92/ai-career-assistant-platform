import type { Prisma, PrismaClient } from "../generated/prisma/client";
import { readOnlyTransaction } from "./source-version-reader";

// normalization:field-audit and normalization:reapply (November 28, 2026):
// every opportunity with the listing that created it (its origin) and the
// current version of that listing, read in one READ ONLY transaction. The
// current version is the latest record of the origin's own source listing
// (as originatingVersion decides); a manual entry is its own. Also the
// fields the user confirmed (never changed by a correction; they resolve the
// field for the evidence status).
export interface OpportunityOriginRow {
  opportunityId: string;
  title: string | null;
  originId: string;
  source: string;
  sourceType: string;
  externalId: string | null;
  sourceUrl: string | null;
  currentId: string;
  confirmedFields: string[];
  // Fields whose current provenance cites another listing (another source's
  // evidence): a correction from this listing never replaces them, as the
  // correction on re-read decides.
  otherSourceFields: string[];
}

type ReadClient = Pick<PrismaClient, "$transaction">;

export function readOpportunityOrigins(client: ReadClient): Promise<OpportunityOriginRow[]> {
  return readOnlyTransaction(client, async (transaction: Prisma.TransactionClient) => {
    const records = await transaction.sourceRecord.findMany({
      where: { opportunityId: { not: null } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, opportunityId: true, source: true, sourceType: true, externalId: true, sourceUrl: true },
    });
    const opportunities = await transaction.opportunity.findMany({ select: { id: true, title: true } });
    const confirmed = await transaction.userConfirmedFact.findMany({ where: { revokedAt: null }, select: { opportunityId: true, fieldName: true } });
    const provenance = await transaction.fieldProvenance.findMany({
      where: { supersededAt: null, sourceRecordId: { not: null } },
      select: { opportunityId: true, fieldName: true, sourceRecord: { select: { source: true, externalId: true } } },
    });
    const titles = new Map(opportunities.map((row) => [row.id, row.title]));
    const byOpportunity = new Map<string, typeof records>();
    for (const record of records) {
      const list = byOpportunity.get(record.opportunityId!) ?? [];
      list.push(record);
      byOpportunity.set(record.opportunityId!, list);
    }
    const rows: OpportunityOriginRow[] = [];
    for (const [opportunityId, list] of byOpportunity) {
      const origin = list[0]!;
      const current =
        origin.sourceType === "MANUAL" || origin.externalId === null
          ? origin
          : list.filter((record) => record.source === origin.source && record.externalId === origin.externalId).at(-1) ?? origin;
      rows.push({
        opportunityId,
        title: titles.get(opportunityId) ?? null,
        originId: origin.id,
        source: origin.source,
        sourceType: origin.sourceType,
        externalId: origin.externalId,
        sourceUrl: origin.sourceUrl,
        currentId: current.id,
        confirmedFields: confirmed.filter((fact) => fact.opportunityId === opportunityId).map((fact) => fact.fieldName),
        otherSourceFields: [
          ...new Set(
            provenance
              .filter((row) => row.opportunityId === opportunityId && row.sourceRecord && (row.sourceRecord.source !== origin.source || row.sourceRecord.externalId !== origin.externalId))
              .map((row) => row.fieldName),
          ),
        ],
      });
    }
    return rows.sort((a, b) => a.opportunityId.localeCompare(b.opportunityId));
  });
}
