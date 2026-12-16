// Language requirement verification oracle (P1): shared assertions and the
// per-construct result log. Every check compares production behaviour with
// the oracle's independently derived expectation and records each mismatch
// with its realisation and profile, so failures are reported per construct
// class, never as aggregate counts (K6).
import { appendFileSync } from "node:fs";
import { expectedOutcome, type Expected, type ReasonClass } from "./evaluate";
import { hasUnresolved, identityOf, normalizeSpec, type OracleProfile, type PostingSpec } from "./spec";
import { expressionOf, fingerprint, observe, project, read } from "./sut";

const reasonCode: Record<Exclude<ReasonClass, null>, string> = {
  unmet: "language-requirement-unmet",
  ambiguous: "language-requirement-ambiguous",
  "versions-differ": "language-requirement-versions-differ",
  "counterpart-unresolved": "language-requirements-not-interpreted",
};

export function eligibilityMismatches(spec: PostingSpec, realisations: Array<{ id: string; text: string }>, profiles: OracleProfile[]): string[] {
  const mismatches: string[] = [];
  for (const realisation of realisations) {
    const facts = read(realisation.text);
    for (const profile of profiles) {
      const expected: Expected = expectedOutcome(spec, profile);
      const observed = observe(facts, profile);
      if (observed.status !== expected.status) {
        mismatches.push(`${realisation.id} [${profile.name}]: expected ${expected.status}, got ${observed.status} (${observed.codes.join(",") || "no reasons"})`);
        continue;
      }
      // The reason class distinguishes an unresolved condition from an
      // ambiguity (§6.2); asserted where the spec establishes it.
      if (expected.status !== "COMPATIBLE" && expected.reason && !hasUnresolved(spec.root) && !observed.codes.includes(reasonCode[expected.reason])) {
        mismatches.push(`${realisation.id} [${profile.name}]: expected reason ${reasonCode[expected.reason]}, got ${observed.codes.join(",")}`);
      }
    }
  }
  return mismatches;
}

// Representation: the projected expression equals the spec. Condition scopes
// are not compared: a condition is not part of a requirement's identity
// since the policy of December 15, 2026.
export function representationMismatches(spec: PostingSpec, realisations: Array<{ id: string; text: string }>): string[] {
  const expected = identityOf(spec.root ? normalizeSpec(spec.root) : null, { abstractConditions: true });
  const mismatches: string[] = [];
  for (const realisation of realisations) {
    const projected = project(expressionOf(read(realisation.text)));
    const observed = identityOf(projected ? normalizeSpec(projected) : null, { abstractConditions: true });
    if (observed !== expected) mismatches.push(`${realisation.id}: expected ${expected}, got ${observed}`);
  }
  return mismatches;
}

export function fingerprintGroups(realisations: Array<{ id: string; text: string }>): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const realisation of realisations) {
    const value = fingerprint(read(realisation.text));
    groups.set(value, [...(groups.get(value) ?? []), realisation.id]);
  }
  return groups;
}

// Optional detail log for the baseline report (ORACLE_DETAIL=<file outside
// the repository>): one JSON line per check.
export function log(check: { suite: string; family: string; construct: string; id: string; property: string; mismatches: string[] }) {
  const target = process.env.ORACLE_DETAIL;
  if (target) appendFileSync(target, `${JSON.stringify({ ...check, pass: check.mismatches.length === 0 })}\n`);
}
