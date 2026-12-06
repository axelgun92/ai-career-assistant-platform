import type { PreEvaluatorTriageReason } from "@ai-career/core";

// The read-only report of the November 30, 2026 title-rule change (C2): the
// dismissed jobs whose title-related triage would now be decided differently
// (seniority and people-management reasons only). Nothing is restored,
// dismissed or reassessed; the user decides any re-triage.

export interface TitleRuleDryRunRow {
  opportunityId: string;
  title: string | null;
  storedOutcome: string;
  storedRulesVersion: string | null;
  newOutcome: string;
  storedTitleReasons: string[];
  newTitleReasons: string[];
}

const titleReason = (reason: PreEvaluatorTriageReason) => reason.code.startsWith("seniority-");
const describe = (reason: PreEvaluatorTriageReason) => `${reason.code}:${reason.disposition}`;

export function titleRuleChange(input: {
  opportunityId: string;
  title: string | null;
  stored: { outcome: string; reasons: PreEvaluatorTriageReason[] };
  next: { outcome: string; reasons: PreEvaluatorTriageReason[] };
  storedRulesVersion?: string | null;
}): TitleRuleDryRunRow | null {
  const storedTitleReasons = input.stored.reasons.filter(titleReason).map(describe).sort();
  const newTitleReasons = input.next.reasons.filter(titleReason).map(describe).sort();
  if (JSON.stringify(storedTitleReasons) === JSON.stringify(newTitleReasons)) return null;
  return {
    opportunityId: input.opportunityId,
    title: input.title,
    storedOutcome: input.stored.outcome,
    storedRulesVersion: input.storedRulesVersion ?? null,
    newOutcome: input.next.outcome,
    storedTitleReasons,
    newTitleReasons,
  };
}

export function formatTitleRuleDryRun(rows: TitleRuleDryRunRow[], scanned: number): string {
  const lines = [
    `Title-rule dry run (cs-triage-2026-11-30), read-only: ${scanned} dismissed job(s) with a stored triage assessment scanned; ` +
      `${rows.length} would have different title-related reasons.`,
  ];
  for (const row of rows) {
    lines.push(
      `${row.opportunityId}  ${row.title ?? "(no title)"}  ${row.storedOutcome} -> ${row.newOutcome}  ` +
        `[${row.storedTitleReasons.join(", ") || "none"}] -> [${row.newTitleReasons.join(", ") || "none"}]`,
    );
  }
  lines.push("Nothing was changed. Restore or re-triage any of these from the Opportunities page if you decide to.");
  return lines.join("\n");
}
