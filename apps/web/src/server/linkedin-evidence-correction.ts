import {
  linkedinEvidenceStatus,
  linkedinFieldsResolved,
  type LinkedinEvidenceField,
  type LinkedinEvidenceStatus,
  type NormalizedOpportunity,
} from "@ai-career/core";
import type { OpportunityOriginRow, StoredOpportunityFacts, StoredSourceVersionRead } from "@ai-career/database";
import { isLinkedInListing } from "@ai-career/normalization";
import { renormalizeStoredSourceVersion, type SourceVersionRenormalization } from "./source-version-check";
import { redactSecrets } from "./worker-diagnostics";

// LinkedIn public evidence correction (November 28, 2026). Shared by the
// read-only diagnostic (pnpm normalization:field-audit) and the historical
// correction (pnpm normalization:reapply): every saved opportunity is listed
// with the listing that created it; only a LinkedIn one is re-normalized, in
// memory, from its stored evidence by the current rules, and compared with
// its stored salary, work arrangement and employment type. Nothing here
// writes; the commands decide what is applied.

export const targetFieldGroups: Record<LinkedinEvidenceField, readonly string[]> = {
  salary: ["salaryMin", "salaryMax", "currency", "compensationBasis", "compensationTiers", "salaryText"],
  workArrangement: ["remoteStatus", "workArrangements"],
  employmentType: ["employmentType"],
};
export const targetFields = Object.values(targetFieldGroups).flat();

export type AuditReason = "STRUCTURED_LOST" | "RECOVERABLE" | "JD_SALARY_UNRESOLVED" | "CONFLICT" | "EVIDENCE_NOT_STORED" | "GENUINELY_ABSENT";
export type RecordClass = "UNCHANGED" | "CORRECTABLE" | "CONFLICTED" | "UNAVAILABLE" | "FAILED";

export interface EvidenceRecordPlan {
  opportunityId: string;
  sourceRecordId: string;
  sourceGroup: string;
  linkedIn: boolean;
  title: string | null;
  status: LinkedinEvidenceStatus;
  classes: RecordClass[];
  // Field groups the stored evidence corrects (Mode 1).
  correctable: LinkedinEvidenceField[];
  reasons: Array<{ reason: AuditReason; field: LinkedinEvidenceField; snippet?: string }>;
  // For the refresh request (Mode 2): what the existing worker needs.
  refresh: { externalId: string; sourceUrl: string; siteJobId: string | null; host: string; pairingId: string } | null;
  failure?: string;
}

export interface EvidencePlan {
  records: EvidenceRecordPlan[];
  bySource: Record<string, { records: number; correctable: number; unavailable: number; conflicted: number; failed: number; unchanged: number }>;
  correctable: EvidenceRecordPlan[];
  unavailable: EvidenceRecordPlan[];
}

// The source a record is counted under: the browser extension's site (its
// listing ID's prefix), else the source key.
export function sourceGroupOf(row: Pick<OpportunityOriginRow, "source" | "externalId" | "sourceUrl">): string {
  if (isLinkedInListing({ externalId: row.externalId, sourceUrl: row.sourceUrl })) return "linkedin";
  if (row.source === "browser-extension" && row.externalId?.includes(":")) return `browser-extension:${row.externalId.split(":")[0]}`;
  return row.source;
}

const amount = (value: unknown) => (value === null || value === undefined ? null : Number(value));
// Stored JSON (jsonb) keeps no key order: compared with keys sorted.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`).join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}
function storedGroup(field: LinkedinEvidenceField, facts: StoredOpportunityFacts): unknown {
  if (field === "salary") {
    return [amount(facts.salaryMin), amount(facts.salaryMax), facts.currency, facts.compensationBasis, canonical(facts.compensationTiers ?? []), facts.salaryText];
  }
  if (field === "workArrangement") return [facts.remoteStatus, [...(facts.workArrangements ?? [])].sort().join(",")];
  return [facts.employmentType];
}
function normalizedGroup(field: LinkedinEvidenceField, facts: NormalizedOpportunity): unknown {
  if (field === "salary") {
    return [facts.salaryMin, facts.salaryMax, facts.currency, facts.compensationBasis, canonical(facts.compensationTiers ?? []), facts.salaryText];
  }
  if (field === "workArrangement") return [facts.remoteStatus, [...(facts.workArrangements ?? [])].sort().join(",")];
  return [facts.employmentType];
}
// A read states a group when it gives a value the correction would write: a
// complete salary (amounts with a currency, or tiers), an arrangement or
// options, an employment type (the correction on re-read's own rule).
function states(field: LinkedinEvidenceField, facts: NormalizedOpportunity): boolean {
  if (field === "salary") return ((facts.salaryMin ?? null) !== null || (facts.salaryMax ?? null) !== null) && Boolean(facts.currency) || (facts.compensationTiers?.length ?? 0) > 0;
  if (field === "workArrangement") return facts.remoteStatus !== null || (facts.workArrangements?.length ?? 0) > 0;
  return facts.employmentType !== null;
}

const confirmedFor: Record<LinkedinEvidenceField, readonly string[]> = {
  salary: ["salaryRange", "applicableTier"],
  workArrangement: ["workArrangements"],
  employmentType: ["employmentType"],
};

// An employer base-salary statement in the description while the salary
// stays Unknown: a diagnostic detector only (never a normalization rule).
const salaryStatement = /\b(?:base\s+(?:salary|pay)|salary\s+range|pay\s+range|compensation\s+range)\b[^.\n]{0,140}?[$€£]\s?\d/i;
export function redactedSnippet(text: string, index: number, radius = 80): string {
  const start = Math.max(0, index - radius);
  const raw = text.slice(start, index + radius).replace(/\s+/g, " ").trim();
  return redactSecrets(raw)
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "<email>")
    .replace(/https?:\/\/\S+/g, "<url>");
}

export function planRecord(input: {
  row: OpportunityOriginRow;
  read: StoredSourceVersionRead | null;
  renormalized: SourceVersionRenormalization | null;
  failure?: string;
}): EvidenceRecordPlan {
  const { row, read, renormalized } = input;
  const sourceGroup = sourceGroupOf(row);
  const base = {
    opportunityId: row.opportunityId,
    sourceRecordId: row.currentId,
    sourceGroup,
    linkedIn: sourceGroup === "linkedin",
    title: row.title,
    correctable: [] as LinkedinEvidenceField[],
    reasons: [] as EvidenceRecordPlan["reasons"],
    refresh: null,
  };
  if (!base.linkedIn) return { ...base, status: { status: "NOT_LINKEDIN" }, classes: ["UNCHANGED"] };
  if (!read?.opportunity || !renormalized) {
    return { ...base, status: { status: "NOT_LINKEDIN" }, classes: ["FAILED"], failure: input.failure ?? "UNREADABLE" };
  }
  const stored = read.opportunity;
  const next = renormalized.opportunity;
  const fields: LinkedinEvidenceField[] = ["salary", "workArrangement", "employmentType"];
  const reasons: EvidenceRecordPlan["reasons"] = [];
  const correctable: LinkedinEvidenceField[] = [];
  const storedResolved = linkedinFieldsResolved({ salaryMin: stored.salaryMin, salaryMax: stored.salaryMax, remoteStatus: stored.remoteStatus, workArrangements: stored.workArrangements, employmentType: stored.employmentType });
  const nextResolved = linkedinFieldsResolved(next);
  for (const field of fields) {
    const differs = canonical(storedGroup(field, stored)) !== canonical(normalizedGroup(field, next));
    // Another listing's evidence owns the saved fact: never replaced by this
    // listing's re-reading (the repository applies the same rule).
    const ownedElsewhere = targetFieldGroups[field].some((name) => row.otherSourceFields.includes(name));
    if (differs && states(field, next) && !ownedElsewhere) correctable.push(field);
    if (!storedResolved[field] && nextResolved[field]) reasons.push({ reason: "RECOVERABLE", field });
  }
  // Structured or criteria evidence the stored fact does not show.
  const structured = (renormalized.raw.sourceMetadata?.structured ?? {}) as Record<string, unknown>;
  if (structured.workplaceType && !storedResolved.workArrangement) reasons.push({ reason: "STRUCTURED_LOST", field: "workArrangement" });
  if ((renormalized.raw.employmentType || structured.employmentType) && !storedResolved.employmentType) reasons.push({ reason: "STRUCTURED_LOST", field: "employmentType" });
  if ((structured.salaryMin ?? structured.salaryMax ?? null) !== null && !storedResolved.salary) reasons.push({ reason: "STRUCTURED_LOST", field: "salary" });
  const conflicts = renormalized.provenance.filter((row) => row.sourceField.startsWith("conflict:"));
  for (const conflict of conflicts) {
    reasons.push({ reason: "CONFLICT", field: conflict.fieldName.endsWith("employmentType") ? "employmentType" : "workArrangement" });
  }
  const description = renormalized.raw.description ?? "";
  const statement = !nextResolved.salary ? salaryStatement.exec(description) : null;
  if (statement) reasons.push({ reason: "JD_SALARY_UNRESOLVED", field: "salary", snippet: redactedSnippet(description, statement.index) });

  // Resolved for the evidence status: the corrected fact (or a saved one the
  // correction keeps), or a fact the user confirmed.
  const resolved = Object.fromEntries(
    fields.map((field) => [field, nextResolved[field] || storedResolved[field] || confirmedFor[field].some((name) => row.confirmedFields.includes(name))]),
  ) as Record<LinkedinEvidenceField, boolean>;
  const metadata = (read.version.sourceMetadata ?? {}) as Record<string, unknown>;
  const capture = (metadata.capture ?? {}) as Record<string, unknown>;
  const lastRead = (metadata.lastRead ?? {}) as Record<string, unknown>;
  const revision = Math.max(typeof capture.linkedinEvidence === "number" ? capture.linkedinEvidence : 0, typeof lastRead.linkedinEvidence === "number" ? lastRead.linkedinEvidence : 0);
  const status = linkedinEvidenceStatus({ site: "linkedin", linkedinEvidence: revision, resolved });
  if (status.status === "STALE_UNAVAILABLE") for (const field of status.unresolved) reasons.push({ reason: "EVIDENCE_NOT_STORED", field });
  if (status.status === "CURRENT") for (const field of status.unresolved) reasons.push({ reason: "GENUINELY_ABSENT", field });

  const classes: RecordClass[] = [];
  if (correctable.length) classes.push("CORRECTABLE");
  if (conflicts.length) classes.push("CONFLICTED");
  if (status.status === "STALE_UNAVAILABLE") classes.push("UNAVAILABLE");
  if (!classes.length) classes.push("UNCHANGED");
  const externalId = read.version.externalId;
  const refresh =
    status.status === "STALE_UNAVAILABLE" && externalId?.startsWith("linkedin:") && typeof capture.pairingId === "string" && read.version.sourceUrl
      ? {
          externalId,
          sourceUrl: read.version.sourceUrl,
          siteJobId: externalId.slice("linkedin:".length),
          host: typeof capture.host === "string" ? capture.host : "www.linkedin.com",
          pairingId: capture.pairingId,
        }
      : null;
  return { ...base, status, classes, correctable, reasons, refresh };
}

export async function planEvidenceCorrection(input: {
  rows: readonly OpportunityOriginRow[];
  read: (sourceRecordId: string) => Promise<StoredSourceVersionRead | null>;
  sourceFilter?: "linkedin";
}): Promise<EvidencePlan> {
  const records: EvidenceRecordPlan[] = [];
  for (const row of input.rows) {
    const linkedIn = sourceGroupOf(row) === "linkedin";
    if (!linkedIn) {
      records.push(planRecord({ row, read: null, renormalized: null }));
      continue;
    }
    try {
      const read = await input.read(row.currentId);
      const renormalized = read ? await renormalizeStoredSourceVersion(read.version) : null;
      records.push(planRecord({ row, read, renormalized }));
    } catch (error) {
      records.push(planRecord({ row, read: null, renormalized: null, failure: error instanceof Error ? error.name : "UnknownError" }));
    }
  }
  const bySource: EvidencePlan["bySource"] = {};
  for (const record of records) {
    const entry = (bySource[record.sourceGroup] ??= { records: 0, correctable: 0, unavailable: 0, conflicted: 0, failed: 0, unchanged: 0 });
    entry.records += 1;
    if (record.classes.includes("CORRECTABLE")) entry.correctable += 1;
    if (record.classes.includes("UNAVAILABLE")) entry.unavailable += 1;
    if (record.classes.includes("CONFLICTED")) entry.conflicted += 1;
    if (record.classes.includes("FAILED")) entry.failed += 1;
    if (record.classes.includes("UNCHANGED")) entry.unchanged += 1;
  }
  return {
    records,
    bySource,
    correctable: records.filter((record) => record.linkedIn && record.classes.includes("CORRECTABLE")),
    unavailable: records.filter((record) => record.linkedIn && record.classes.includes("UNAVAILABLE")),
  };
}

export function formatEvidencePlan(plan: EvidencePlan, options: { list: boolean; reasons: boolean }): string {
  const lines: string[] = [];
  const statuses = new Map<string, number>();
  for (const record of plan.records.filter((item) => item.linkedIn)) statuses.set(record.status.status, (statuses.get(record.status.status) ?? 0) + 1);
  lines.push(`Opportunities: ${plan.records.length}`);
  lines.push("By source (records / correctable / unavailable / conflicted / failed / unchanged):");
  for (const [source, entry] of Object.entries(plan.bySource).sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`  ${source}: ${entry.records} / ${entry.correctable} / ${entry.unavailable} / ${entry.conflicted} / ${entry.failed} / ${entry.unchanged}`);
  }
  lines.push(`LinkedIn evidence status: ${["CURRENT", "STALE_STORED", "STALE_UNAVAILABLE", "NOT_LINKEDIN"].map((status) => `${status} ${statuses.get(status) ?? 0}`).join(", ")}`);
  lines.push(`Correctable from stored evidence: ${plan.correctable.length}; evidence never stored (refresh): ${plan.unavailable.length}`);
  if (options.list) {
    for (const record of plan.records.filter((item) => item.linkedIn)) {
      const reasons = options.reasons ? record.reasons.map((item) => `${item.reason}:${item.field}${item.snippet ? ` "${item.snippet}"` : ""}`).join(" ") : "";
      lines.push(`${record.opportunityId}  ${record.status.status}  ${record.classes.join(",")}  ${record.correctable.length ? `correct:${record.correctable.join(",")}` : ""}  ${reasons}`.trimEnd());
    }
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------- arguments

function databaseName(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).pathname.replace(/^\//, "") || null;
  } catch {
    return null;
  }
}

export type ReapplyArguments =
  | { ok: false; problem: string }
  | { ok: true; database: string; mode: "dry-run"; list: boolean }
  | { ok: true; database: string; mode: "apply"; expect: number; limit: number | null }
  | { ok: true; database: string; mode: "request-refresh"; expect: number };

export const reapplyUsage =
  "Usage: pnpm normalization:reapply --database <name> --source linkedin [--list]\n" +
  "       pnpm normalization:reapply --database <name> --source linkedin --apply --expect <correctable count> [--limit <n>]\n" +
  "       pnpm normalization:reapply --database <name> --source linkedin --request-refresh --expect <unavailable count>";

export function parseReapplyArguments(args: readonly string[], environment: NodeJS.ProcessEnv): ReapplyArguments {
  const withValue = new Set(["--database", "--source", "--expect", "--limit"]);
  const flags = new Set([...withValue, "--apply", "--request-refresh", "--list"]);
  const values = new Map<string, string>();
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]!;
    if (!flags.has(arg)) return { ok: false, problem: `Unknown option ${arg}` };
    if (withValue.has(arg)) {
      const value = args[index + 1];
      if (value === undefined || value.startsWith("--")) return { ok: false, problem: `${arg} needs a value` };
      values.set(arg, value);
      index += 1;
    } else values.set(arg, "");
  }
  const database = values.get("--database");
  const named = databaseName(environment.DATABASE_URL);
  if (!named || !database) return { ok: false, problem: "DATABASE_URL and --database are required" };
  if (named !== database) return { ok: false, problem: `--database ${database} does not match the database DATABASE_URL points to (${named})` };
  const source = values.get("--source");
  if (source === undefined) return { ok: false, problem: "--source linkedin is required" };
  if (source !== "linkedin") return { ok: false, problem: `--source ${source} is not supported: this correction covers LinkedIn only` };
  const expectText = values.get("--expect");
  const expect = expectText !== undefined && /^\d+$/.test(expectText) ? Number(expectText) : undefined;
  if (expectText !== undefined && expect === undefined) return { ok: false, problem: "--expect takes a whole number" };
  const limitText = values.get("--limit");
  const limit = limitText !== undefined && /^[1-9]\d*$/.test(limitText) ? Number(limitText) : undefined;
  if (limitText !== undefined && limit === undefined) return { ok: false, problem: "--limit takes a positive whole number" };
  if (values.has("--apply") && values.has("--request-refresh")) return { ok: false, problem: "Use --apply or --request-refresh, not both" };
  if (values.has("--apply")) {
    if (expect === undefined) return { ok: false, problem: "--apply needs --expect <correctable count from the dry run>" };
    if (values.has("--list")) return { ok: false, problem: "--list goes with the dry run" };
    return { ok: true, database, mode: "apply", expect, limit: limit ?? null };
  }
  if (values.has("--request-refresh")) {
    if (expect === undefined) return { ok: false, problem: "--request-refresh needs --expect <unavailable count from the dry run>" };
    if (values.has("--list") || limit !== undefined) return { ok: false, problem: "--request-refresh takes only --database, --source and --expect" };
    return { ok: true, database, mode: "request-refresh", expect };
  }
  if (expect !== undefined || limit !== undefined) return { ok: false, problem: "--expect and --limit go with --apply or --request-refresh" };
  return { ok: true, database, mode: "dry-run", list: values.has("--list") };
}

export type AuditArguments = { ok: false; problem: string } | { ok: true; database: string; json: string | null; list: boolean };
export const auditUsage = "Usage: pnpm normalization:field-audit --database <name> [--source linkedin] [--list] [--json <new file>]";

export function parseAuditArguments(args: readonly string[], environment: NodeJS.ProcessEnv): AuditArguments {
  const withValue = new Set(["--database", "--source", "--json"]);
  const flags = new Set([...withValue, "--list"]);
  const values = new Map<string, string>();
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]!;
    if (!flags.has(arg)) return { ok: false, problem: `Unknown option ${arg}` };
    if (withValue.has(arg)) {
      const value = args[index + 1];
      if (value === undefined || value.startsWith("--")) return { ok: false, problem: `${arg} needs a value` };
      values.set(arg, value);
      index += 1;
    } else values.set(arg, "");
  }
  const database = values.get("--database");
  const named = databaseName(environment.DATABASE_URL);
  if (!named || !database) return { ok: false, problem: "DATABASE_URL and --database are required" };
  if (named !== database) return { ok: false, problem: `--database ${database} does not match the database DATABASE_URL points to (${named})` };
  const source = values.get("--source") ?? "linkedin";
  if (source !== "linkedin") return { ok: false, problem: `--source ${source} is not supported: the audit covers LinkedIn` };
  return { ok: true, database, json: values.get("--json") ?? null, list: values.has("--list") };
}

// ---------------------------------------------------------------- apply

export interface ApplySummary {
  corrected: Array<{ opportunityId: string; fields: string[] }>;
  unchanged: string[];
  failed: Array<{ opportunityId: string; problem: string }>;
}

// Mode 1: each correctable record is read and re-normalized again (a fresh
// check), then corrected through the repository's stored-evidence
// correction (one locked transaction per record), then its triage is
// reassessed through the established path when its inputs changed. A
// record whose stored facts already agree is left unchanged, so a rerun, or
// a run after an interruption, finishes the rest and changes nothing twice.
export async function applyEvidenceCorrections(input: {
  rows: readonly OpportunityOriginRow[];
  candidates: readonly EvidenceRecordPlan[];
  limit: number | null;
  read: (sourceRecordId: string) => Promise<StoredSourceVersionRead | null>;
  correct: (args: {
    opportunityId: string;
    sourceRecordId: string;
    renormalized: SourceVersionRenormalization;
    fields: readonly string[];
  }) => Promise<string[]>;
  assess: (opportunityId: string) => Promise<unknown>;
  onRecord?: (opportunityId: string, outcome: string) => void;
}): Promise<ApplySummary> {
  const summary: ApplySummary = { corrected: [], unchanged: [], failed: [] };
  const rows = new Map(input.rows.map((row) => [row.opportunityId, row]));
  const candidates = input.limit === null ? input.candidates : input.candidates.slice(0, input.limit);
  for (const candidate of candidates) {
    const row = rows.get(candidate.opportunityId);
    try {
      if (!row) throw new Error("NOT_FOUND");
      const read = await input.read(row.currentId);
      if (!read) throw new Error("UNREADABLE");
      const renormalized = await renormalizeStoredSourceVersion(read.version);
      const fresh = planRecord({ row, read, renormalized });
      if (!fresh.correctable.length) {
        summary.unchanged.push(candidate.opportunityId);
        input.onRecord?.(candidate.opportunityId, "UNCHANGED");
        continue;
      }
      const fields = await input.correct({ opportunityId: row.opportunityId, sourceRecordId: row.currentId, renormalized, fields: targetFields });
      if (!fields.length) {
        summary.unchanged.push(candidate.opportunityId);
        input.onRecord?.(candidate.opportunityId, "UNCHANGED");
        continue;
      }
      await input.assess(row.opportunityId);
      summary.corrected.push({ opportunityId: row.opportunityId, fields });
      input.onRecord?.(candidate.opportunityId, `CORRECTED ${fields.join(",")}`);
    } catch (error) {
      const problem = error instanceof Error ? error.message.slice(0, 80) : "UnknownError";
      summary.failed.push({ opportunityId: candidate.opportunityId, problem });
      input.onRecord?.(candidate.opportunityId, `FAILED ${problem}`);
    }
  }
  return summary;
}
