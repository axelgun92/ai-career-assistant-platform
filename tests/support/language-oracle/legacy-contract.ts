// The reassessment contract for stored (historical) language facts, as a
// pure check (revision 3; K2; design §J.3). For each pinned fact set and
// profile it compares the pinned assessment and fingerprint with the current
// ones, in both directions: the fingerprint changes exactly when the
// assessment changes (status, reason codes or comparison states). A changed
// comparison with an unchanged outcome must change the fingerprint
// (INPUT_CHANGED); an unchanged assessment must keep it (CURRENT). No
// blanket invalidation, no silent change.
// Revision 3 also required facts without a complete counterpart never to
// change at all; the policy of December 15, 2026 (a condition never decides
// eligibility) legitimately changes such facts too (a stored conditional
// requirement an applicant cannot meet now rejects), so the two-way rule
// applies to every fact. `hasCompleteCounterpart` is kept for the report.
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
    void hasCompleteCounterpart;
    if (assessmentChanged && !fingerprintChanged) violations.push(`${key} [${item.profile}]: assessment changed behind an unchanged fingerprint (would stay CURRENT): ${describe()}`);
    if (!assessmentChanged && fingerprintChanged) violations.push(`${key} [${item.profile}]: fingerprint changed although the assessment did not (unnecessary INPUT_CHANGED)`);
  }
  return violations;
}
