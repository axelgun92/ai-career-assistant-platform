// WP2 Phase 0 (Codex WP2 review of 7e8df70): changing an archived artifact's
// tier label to "live" earns no live credit and is a structural problem.
import { describe, expect, it } from "vitest";
import { liveEvidenceProblem, loadLiveRecords, loadMatrix, renderReport, validateMatrix, type CoverageMatrix } from "../support/coverage-matrix";

describe("live evidence needs a verified collection record", () => {
  it("rejects an archived artifact relabelled live and does not count it (Codex)", () => {
    const matrix = loadMatrix();
    const flipped = structuredClone(matrix) as CoverageMatrix;
    const cell = flipped.cells.find((entry) => entry.id === "greenhouse.API.title.FIELD")!;
    cell.evidence = cell.evidence.map((item) => ({ ...item, tier: "live" as const }));
    const problems = validateMatrix(flipped);
    expect(problems.structural.some((problem) => problem.startsWith("greenhouse.API.title.FIELD: evidence") && problem.includes("labelled live but no collection record"))).toBe(true);
    const report = renderReport(flipped, problems);
    expect(report).toMatch(/\| PRODUCT_WIDE \| 0 \| 0 \|/);
  });
  it("rejects a recorded artifact whose content no longer matches its record", () => {
    const records = loadLiveRecords();
    const [path] = Object.keys(records);
    expect(liveEvidenceProblem(path!, records)).toBeNull();
    expect(liveEvidenceProblem(path!, records, () => Buffer.from("edited"))).toMatch(/does not match/);
    expect(liveEvidenceProblem(path!, { [path!]: { ...records[path!]!, liveness: { published: false, checks: ["closed"] } } })).toMatch(/not published/);
  });
  it("the committed matrix has no unverified live evidence", () => {
    expect(validateMatrix(loadMatrix()).structural).toEqual([]);
  });
});
