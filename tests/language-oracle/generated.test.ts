// Layer 2 (generalized synthetic): every generated English construct case
// checked against the independent oracle (P1.3, P1.5). Properties:
//   eligibility    — the oracle's outcome for every realisation × profile;
//   representation — the projected requirement expression equals the spec
//                    (unambiguous specs);
//   equivalence    — every realisation of one spec has one fingerprint;
//   invariance     — meaning-preserving incidental additions change neither
//                    the outcome nor (when no language is named) the
//                    fingerprint;
//   contrast       — specs with different semantic identities in one contrast
//                    group have different fingerprints.
// Evidence class: independently constructed synthetic cases.
import { describe, expect, it, vi } from "vitest";
import { englishCases, type Case } from "../support/language-oracle/english";
import { conditionScopeMismatches, eligibilityMismatches, fingerprintGroups, log, representationMismatches } from "../support/language-oracle/harness";
import { hasUnresolved, identityOf, normalizeSpec } from "../support/language-oracle/spec";
import { expressionOf, fingerprint, observe, project, read } from "../support/language-oracle/sut";

// The oracle suites run in the default unit suite (design §I.1); their
// generated checks take longer than the default per-test timeout.
vi.setConfig({ testTimeout: 120_000 });

const record = (item: Case, property: string, mismatches: string[]) => {
  log({ suite: "generated", family: item.family, construct: item.construct, id: item.id, property, mismatches });
  expect(mismatches).toEqual([]);
};

const unnamedAddition = "\n\nAbout us\nWe have offices in Berlin, Paris and Madrid, and our team works across six time zones.";
const namedCompany = "\n\nAbout us\nOur platform is available in Spanish, Italian and Portuguese.";
const namedBenefits = "\n\nPerks\n- Free Dutch language classes";

for (const item of englishCases) {
  describe(`[${item.family}/${item.construct}] ${item.id}`, () => {
    it("eligibility", () => record(item, "eligibility", eligibilityMismatches(item.spec, item.realisations, item.profiles)));

    if (item.checkRepresentation && !hasUnresolved(item.spec.root)) {
      it("representation", () => record(item, "representation", representationMismatches(item.spec, item.realisations)));
    }

    if (item.realisations.length > 1 && item.checkRepresentation && item.checkEquivalence !== false && !hasUnresolved(item.spec.root)) {
      it("equivalence: one fingerprint for every realisation", () => {
        const groups = fingerprintGroups(item.realisations);
        record(item, "equivalence", groups.size === 1 ? [] : [...groups.values()].map((ids) => `fingerprint group: ${ids.join(", ")}`));
      });
    }

    if (item.family !== "INC" && item.family !== "POL") {
      // Three separate additions, recorded separately so each mechanism is
      // visible: text naming no language, a company/product sentence naming
      // languages, and a benefits item naming a language. All three are
      // genuinely incidental in an English-only posting: outcome,
      // representation and fingerprint stay unchanged (C4). A note or a
      // mention is a fingerprint input only where a decision reads it: notes
      // in a counterpart comparison, mentions of uninterpreted non-English
      // content (fingerprint-inputs.test.ts); neither applies here.
      const base = item.realisations[0]!;
      const identity = (facts: ReturnType<typeof read>) => {
        const projected = project(expressionOf(facts));
        return identityOf(projected ? normalizeSpec(projected) : null);
      };
      for (const [property, addition, fingerprintInvariant] of [
        ["invariance-unnamed", unnamedAddition, true],
        ["invariance-named-company", namedCompany, true],
        ["invariance-named-benefits", namedBenefits, true],
      ] as const) {
        it(property, () => {
          const mismatches: string[] = [];
          const before = read(base.text);
          const after = read(base.text + addition);
          if (fingerprintInvariant && fingerprint(after) !== fingerprint(before)) mismatches.push(`${base.id}: fingerprint changed`);
          if (identity(after) !== identity(before)) mismatches.push(`${base.id}: requirement changed: ${identity(before)} → ${identity(after)}`);
          for (const profile of item.profiles) {
            const was = observe(before, profile).status;
            const now = observe(after, profile).status;
            if (was !== now) mismatches.push(`${base.id} [${profile.name}]: ${was} → ${now}`);
          }
          record(item, property, mismatches);
        });
      }
    }
  });
}

// Contrast: within a group, different meaning → different fingerprint.
const groups = new Map<string, Case[]>();
for (const item of englishCases) if (item.group) groups.set(item.group, [...(groups.get(item.group) ?? []), item]);
describe("[contrast] different semantic identity → different fingerprint", () => {
  for (const [group, members] of groups) {
    it(group, () => {
      const mismatches: string[] = [];
      for (let i = 0; i < members.length; i += 1) {
        for (let j = i + 1; j < members.length; j += 1) {
          const a = members[i]!;
          const b = members[j]!;
          if (identityOf(a.spec.root ? normalizeSpec(a.spec.root) : null) === identityOf(b.spec.root ? normalizeSpec(b.spec.root) : null)) continue;
          const factsA = read(a.realisations[0]!.text);
          const factsB = read(b.realisations[0]!.text);
          if (fingerprint(factsA) !== fingerprint(factsB)) continue;
          // Cause: the reader collapsed the difference (both read alike), or
          // the fingerprint dropped a difference the representation holds.
          const projectedA = project(expressionOf(factsA));
          const projectedB = project(expressionOf(factsB));
          const collapsed = identityOf(projectedA ? normalizeSpec(projectedA) : null) === identityOf(projectedB ? normalizeSpec(projectedB) : null);
          mismatches.push(`${a.id} and ${b.id} share a fingerprint (${collapsed ? "representation collapse" : "fingerprint collapse"})`);
        }
      }
      log({ suite: "generated", family: "CONTRAST", construct: group.split(".")[0]!, id: group, property: "contrast", mismatches });
      expect(mismatches).toEqual([]);
    });
  }
});

// Condition scope identity (C3): one stored scope per specified condition,
// across every conditional case and realisation.
describe("[CND/condition-scope-identity] conditions keep target, kind, negation and relationship", () => {
  it("one-to-one between specified conditions and stored scopes", () => {
    const mismatches = conditionScopeMismatches(englishCases.filter((item) => item.family === "CND" || item.id === "POL.german-one-of-markets"));
    log({ suite: "generated", family: "CND", construct: "condition-scope-identity", id: "CND", property: "condition-identity", mismatches });
    expect(mismatches).toEqual([]);
  });
});
