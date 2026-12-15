// The reassessment contract for stored (historical) language facts, as a
// pure check (revision 3; K2; design §J.3). For each pinned fact set and
// profile it compares the pinned assessment and fingerprint with the current
// ones, in both directions:
//   - facts without a complete counterpart: nothing may change, neither the
//     assessment nor the fingerprint;
//   - facts with a complete counterpart: the fingerprint changes exactly
//     when the assessment changes (status, reason codes or comparison
//     states). A changed comparison with an unchanged outcome must change
//     the fingerprint (INPUT_CHANGED); an unchanged assessment must keep it
//     (CURRENT). No blanket invalidation, no silent change.
// No production imports: the caller supplies the observations.

export interface Assessment {
  status: string;
  reasons: string[];
  counterparts: string[];
}
export interface Observation {
  profile: string;
  pinnedFingerprint: string;
  currentFingerprint: string;
  pinnedAssessment: Assessment;
  currentAssessment: Assessment;
}

const same = (a: Assessment, b: Assessment) => JSON.stringify(a) === JSON.stringify(b);

export function contractViolations(key: string, hasCompleteCounterpart: boolean, observations: Observation[]): string[] {
  const violations: string[] = [];
  for (const item of observations) {
    const assessmentChanged = !same(item.pinnedAssessment, item.currentAssessment);
    const fingerprintChanged = item.pinnedFingerprint !== item.currentFingerprint;
    const describe = () => `${JSON.stringify(item.pinnedAssessment)} → ${JSON.stringify(item.currentAssessment)}`;
    if (!hasCompleteCounterpart) {
      if (assessmentChanged) violations.push(`${key} [${item.profile}]: assessment changed without a complete counterpart: ${describe()}`);
      if (fingerprintChanged) violations.push(`${key} [${item.profile}]: fingerprint changed without a complete counterpart`);
      continue;
    }
    if (assessmentChanged && !fingerprintChanged) violations.push(`${key} [${item.profile}]: assessment changed behind an unchanged fingerprint (would stay CURRENT): ${describe()}`);
    if (!assessmentChanged && fingerprintChanged) violations.push(`${key} [${item.profile}]: fingerprint changed although the assessment did not (unnecessary INPUT_CHANGED)`);
  }
  return violations;
}
