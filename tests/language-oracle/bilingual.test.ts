// Layer 2 (generalized synthetic): complete parallel versions against the
// oracle (LE-01 amendment, generalized; K3). For every counterpart
// realisation and profile: the outcome, and the counterpart comparison
// state. Reordered equivalent counterparts must also keep one fingerprint.
// Evidence class: independently constructed synthetic cases (approved
// deferral: no complete real bilingual posting is retained).
import { describe, expect, it, vi } from "vitest";
import { expectedBilingual } from "../support/language-oracle/evaluate";
import { bilingualCases } from "../support/language-oracle/foreign";
import { log } from "../support/language-oracle/harness";
import { fingerprint, observe, read } from "../support/language-oracle/sut";

// The oracle suites run in the default unit suite (design §I.1); their
// generated checks take longer than the default per-test timeout.
vi.setConfig({ testTimeout: 120_000 });

for (const item of bilingualCases) {
  describe(`[BIL/${item.construct}] ${item.id}`, () => {
    it("outcome and counterpart state", () => {
      const mismatches: string[] = [];
      for (const realisation of item.realisations) {
        const facts = read(realisation.text);
        for (const profile of item.profiles) {
          const expected = expectedBilingual(item.english, realisation.counterpart, profile);
          const observed = observe(facts, profile);
          if (observed.status !== expected.status) {
            mismatches.push(`${realisation.id} [${profile.name}]: expected ${expected.status} (${expected.state}), got ${observed.status} [${observed.states.join(",") || "no counterpart"}] (${observed.codes.join(",") || "no reasons"})`);
            continue;
          }
          const state = observed.states[0];
          if (!state || !expected.acceptableStates.includes(state as never)) mismatches.push(`${realisation.id} [${profile.name}]: counterpart state ${state ?? "missing"}, expected ${expected.acceptableStates.join("/")}`);
        }
      }
      log({ suite: "bilingual", family: "BIL", construct: item.construct, id: item.id, property: "bilingual", mismatches });
      expect(mismatches).toEqual([]);
    });

    if (item.differentFingerprint?.length) {
      it("different comparisons with the same outcome keep different fingerprints", () => {
        const mismatches: string[] = [];
        for (const [a, b] of item.differentFingerprint!) {
          const text = (id: string) => item.realisations.find((realisation) => realisation.id === id)!.text;
          if (fingerprint(read(text(a!))) === fingerprint(read(text(b!)))) mismatches.push(`${a} / ${b}: one fingerprint`);
        }
        log({ suite: "bilingual", family: "BIL", construct: item.construct, id: item.id, property: "contrast", mismatches });
        expect(mismatches).toEqual([]);
      });
    }

    if (item.sameFingerprint?.length) {
      it("reordered equivalent counterparts keep one fingerprint", () => {
        const mismatches: string[] = [];
        for (const ids of item.sameFingerprint!) {
          const values = new Set(ids.map((id) => fingerprint(read(item.realisations.find((realisation) => realisation.id === id)!.text))));
          if (values.size !== 1) mismatches.push(`${ids.join(" / ")}: ${values.size} fingerprints`);
        }
        log({ suite: "bilingual", family: "BIL", construct: item.construct, id: item.id, property: "equivalence", mismatches });
        expect(mismatches).toEqual([]);
      });
    }
  });
}
