// WP2 Phase 0 (Codex WP2 review, finding 3): every product-wide defect the
// unaccepted holding branch recorded is either reproduced by a recorded
// DEFECT on an authentic specimen or explicitly reassessed; a defect is never
// dropped because the primary specimen changed.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { expectations } from "../support/field-coverage";

const trace = JSON.parse(readFileSync("tests/fixtures/coverage/holding-defect-trace.json", "utf8")) as {
  cells: Record<string, { outcome: "RETAINED_DEF" | "REASSESSED"; reproduced_by?: string[]; reason?: string }>;
};

describe("holding-branch defect trace", () => {
  it("accounts for all 41 holding-branch product-wide defects", () => {
    expect(Object.keys(trace.cells)).toHaveLength(41);
  });
  it("every retained defect is reproduced by a recorded DEFECT on that source and path", () => {
    for (const [cell, entry] of Object.entries(trace.cells)) {
      if (entry.outcome !== "RETAINED_DEF") continue;
      const [source, path, field] = cell.split(".");
      expect(entry.reproduced_by?.length, cell).toBeGreaterThan(0);
      for (const ref of entry.reproduced_by ?? []) {
        expect(expectations.deviations[ref]?.disposition, `${cell} ← ${ref}`).toBe("DEFECT");
        expect(ref.startsWith(`${source}.${path}`) && ref.endsWith(`.${field}`), `${cell} ← ${ref}`).toBe(true);
      }
    }
  });
  it("every reassessment states its reason", () => {
    for (const [cell, entry] of Object.entries(trace.cells)) if (entry.outcome === "REASSESSED") expect(entry.reason?.length ?? 0, cell).toBeGreaterThan(40);
  });
});
