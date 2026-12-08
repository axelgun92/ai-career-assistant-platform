// Real-corpus normalization differential (December 8, 2026; permanent coverage
// infrastructure, Normalization Implementation Plan §D rule 5).
//
// Re-normalizes a corpus of recorded normalizer inputs (committed real and
// synthetic fixtures, optionally plus a read-only export of stored source
// versions) with the working tree's shared normalizers, and compares two such
// recordings field by field, provenance and pre-evaluator triage included.
// Every changed (entry, field) must match an entry of an "intended changes"
// file that cites a confirmed defect (S-id or DEF cell), an approved decision
// or an approved new-field coverage cell; anything else is UNINTENDED and
// blocking. Pure and read-only: it never touches a database, the network, a
// provider or the evaluator, and never writes a baseline.
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { rawOpportunitySchema, type NormalizedOpportunity, type RawOpportunity, type UserWorkEligibility } from "@ai-career/core";
import { defineCustomerSuccessPreferences, triageCustomerSuccessOpportunity } from "@ai-career/customer-success";
import type { StoredSourceVersion } from "@ai-career/database";
import { createManualOpportunityNormalizer, createRetrievedOpportunityNormalizer, linkedInEvidenceDiagnostics, readPositionEvidence } from "@ai-career/normalization";
import { storedRawOpportunity } from "./source-version-check";

export interface DifferentialCorpusEntry {
  id: string;
  fn: "retrieved.normalize" | "manual.normalize";
  evidence: "real" | "synthetic";
  source: string | null;
  input: unknown[];
}

export interface DifferentialRecord {
  id: string;
  evidence: "real" | "synthetic" | "stored";
  source: string | null;
  output: unknown;
  triage: { outcome: string; reasons: string[] } | null;
}

export interface TriageReferenceContext {
  preferences: unknown;
  eligibility: UserWorkEligibility | null;
}

export interface IntendedChange {
  // Why the change is intended: a confirmed defect (S1…S9, a DEF cell id),
  // an approved decision (D1…D11, X1, R1…R5, Q-L*) or a new-field cell id.
  reference: string;
  description: string;
  // Dotted output path prefix ("opportunity.jdLanguage", "triage.reasons").
  fieldPrefix: string;
  sources?: string[];
  entryIds?: string[];
}

const referencePattern = /^(S\d+|D\d+|X\d+|R\d+|Q-L\d+|WTTJ|cell:[A-Za-z0-9._:*-]+|DEF:[A-Za-z0-9._:-]+|L-[A-Z0-9-]+)$/;

export function validateIntended(changes: IntendedChange[]): string[] {
  return changes.flatMap((change, index) => [
    ...(referencePattern.test(change.reference) ? [] : [`intended[${index}]: reference "${change.reference}" is not a defect, decision or cell id`]),
    ...(change.fieldPrefix ? [] : [`intended[${index}]: fieldPrefix is required`]),
    ...(change.description?.trim() ? [] : [`intended[${index}]: description is required`]),
  ]);
}

const roundTrip = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;

function triageFor(output: unknown, context: TriageReferenceContext | null): DifferentialRecord["triage"] {
  if (!context) return null;
  const normalized = (output as { opportunity?: NormalizedOpportunity; provenance?: Array<{ fieldName: string; normalizedValue?: unknown }> }) ?? {};
  const opportunity = normalized.opportunity;
  if (!opportunity) return null;
  const remoteByException = (normalized.provenance ?? []).some(
    (row) => row.fieldName === "remoteStatus" && row.normalizedValue === "REMOTE_BY_EXCEPTION",
  );
  const description = [opportunity.jobDescription, opportunity.responsibilities, opportunity.requirements].filter(Boolean).join("\n\n");
  const assessment = triageCustomerSuccessOpportunity({
    opportunity: {
      ...opportunity,
      remoteByException,
      evidence: readPositionEvidence({ title: opportunity.title ?? null, description }),
    },
    preferences: defineCustomerSuccessPreferences(context.preferences as never),
    eligibility: context.eligibility,
  });
  return { outcome: assessment.outcome, reasons: assessment.reasons.map((reason) => reason.code).sort() };
}

const retrieved = createRetrievedOpportunityNormalizer(linkedInEvidenceDiagnostics);
const manual = createManualOpportunityNormalizer();

async function normalizeInput(fn: DifferentialCorpusEntry["fn"], input: unknown[]): Promise<unknown> {
  try {
    const raw = rawOpportunitySchema.parse(input[0]) as RawOpportunity;
    const normalizer = fn === "manual.normalize" ? manual : retrieved;
    return roundTrip(await (normalizer.normalize as (...args: unknown[]) => Promise<unknown>)(raw, ...input.slice(1)));
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

export async function recordCorpus(
  corpus: DifferentialCorpusEntry[],
  stored: StoredSourceVersion[],
  context: TriageReferenceContext | null,
): Promise<DifferentialRecord[]> {
  const records: DifferentialRecord[] = [];
  for (const entry of corpus) {
    const output = await normalizeInput(entry.fn, entry.input);
    records.push({ id: entry.id, evidence: entry.evidence, source: entry.source, output, triage: triageFor(output, context) });
  }
  for (const version of stored) {
    const raw = storedRawOpportunity(version);
    const fn = raw.sourceType === "MANUAL" ? "manual.normalize" : "retrieved.normalize";
    const output = await normalizeInput(fn, [raw]);
    const id = `stored:${createHash("sha256").update(JSON.stringify(raw)).digest("hex").slice(0, 16)}`;
    records.push({ id, evidence: "stored", source: raw.source, output, triage: triageFor(output, context) });
  }
  return records;
}

// The fields that differ between two values, as dotted paths. A key that did
// not exist before and is null or empty after is a new, unused field.
export function differingPaths(before: unknown, after: unknown, prefix = ""): string[] {
  if (isDeepStrictEqual(before, after)) return [];
  if (before === undefined && (after === null || (Array.isArray(after) && after.length === 0))) return [];
  if (before && after && typeof before === "object" && typeof after === "object" && !Array.isArray(before) && !Array.isArray(after)) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...keys].flatMap((key) =>
      differingPaths((before as Record<string, unknown>)[key], (after as Record<string, unknown>)[key], prefix ? `${prefix}.${key}` : key),
    );
  }
  return [prefix || "(value)"];
}

export interface DifferentialChange {
  id: string;
  source: string | null;
  evidence: DifferentialRecord["evidence"];
  path: string;
  classification: "INTENDED" | "UNINTENDED";
  reference: string | null;
}

export interface DifferentialReport {
  compared: number;
  missingAfter: string[];
  addedAfter: string[];
  changes: DifferentialChange[];
  bySourceAndField: Record<string, { intended: number; unintended: number }>;
  unintended: number;
}

// Provenance rows grouped by field, so a change is attributed to its field
// ("provenance.jdLanguage") rather than to the whole list.
function byField(output: unknown): unknown {
  if (!output || typeof output !== "object" || !Array.isArray((output as { provenance?: unknown }).provenance)) return output;
  const grouped: Record<string, unknown[]> = {};
  for (const row of (output as { provenance: Array<{ fieldName?: string }> }).provenance) (grouped[row.fieldName ?? "?"] ??= []).push(row);
  return { ...(output as object), provenance: grouped };
}

export function compareRecords(before: DifferentialRecord[], after: DifferentialRecord[], intended: IntendedChange[]): DifferentialReport {
  const afterById = new Map(after.map((record) => [record.id, record]));
  const beforeIds = new Set(before.map((record) => record.id));
  const changes: DifferentialChange[] = [];
  let compared = 0;
  const missingAfter: string[] = [];
  for (const record of before) {
    const next = afterById.get(record.id);
    if (!next) {
      missingAfter.push(record.id);
      continue;
    }
    compared += 1;
    const paths = [
      ...differingPaths(byField(record.output), byField(next.output)),
      ...differingPaths(record.triage, next.triage, "triage"),
    ];
    for (const path of paths) {
      const rule = intended.find(
        (change) =>
          (path === change.fieldPrefix || path.startsWith(`${change.fieldPrefix}.`) || path.startsWith(`${change.fieldPrefix}[`)) &&
          (!change.sources || change.sources.includes(record.source ?? "")) &&
          (!change.entryIds || change.entryIds.includes(record.id)),
      );
      changes.push({
        id: record.id,
        source: record.source,
        evidence: record.evidence,
        path,
        classification: rule ? "INTENDED" : "UNINTENDED",
        reference: rule?.reference ?? null,
      });
    }
  }
  const bySourceAndField: DifferentialReport["bySourceAndField"] = {};
  for (const change of changes) {
    const field = change.path.split(".").slice(0, 2).join(".");
    const key = `${change.source ?? "?"} :: ${field}`;
    const bucket = (bySourceAndField[key] ??= { intended: 0, unintended: 0 });
    if (change.classification === "INTENDED") bucket.intended += 1;
    else bucket.unintended += 1;
  }
  return {
    compared,
    missingAfter,
    addedAfter: after.filter((record) => !beforeIds.has(record.id)).map((record) => record.id),
    changes,
    bySourceAndField,
    unintended: changes.filter((change) => change.classification === "UNINTENDED").length,
  };
}
