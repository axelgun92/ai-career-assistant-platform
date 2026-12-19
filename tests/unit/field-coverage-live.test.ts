// WP2 Phase 0 (Codex WP2 reviews of 7e8df70 and f10e70b): live credit is bound
// to the exact specimen. A tier label alone, or a valid collection record of
// another specimen, source, path or posting, earns no live credit and is a
// structural problem. The records built here are test controls, not
// authentic live evidence.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  liveCreditProblem, loadLiveRecords, loadLiveSpecimens, loadMatrix, renderReport, validateMatrix,
  type CoverageMatrix, type LiveContext, type LiveRecord,
} from "../support/coverage-matrix";

const matrix = loadMatrix();
const specimens = loadLiveSpecimens();
const greenhouse = specimens.find((specimen) => specimen.key === "greenhouse.API")!;
const greenhouseArtifact = greenhouse.artifacts[0]!;
const wwrFeed = "tests/fixtures/real-evidence/wwr-apply-before-2026-12-19/remote-jobs.rss.gz";
const sha = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");
const record = (overrides: Partial<LiveRecord>): LiveRecord => ({
  url: "https://example.test/collected", source: "greenhouse", path: "API", specimenUrl: greenhouse.url!, collectedAt: "2026-12-19T12:00:00Z",
  httpStatus: 200, sha256: sha(greenhouseArtifact), acquisition: "PUBLIC_FETCH", operator: "test control",
  liveness: { published: true, checks: ["test control"] }, ...overrides,
});
const cellId = "greenhouse.API.title.FIELD";
const withEvidence = (path: string): CoverageMatrix => {
  const copy = structuredClone(matrix) as CoverageMatrix;
  const cell = copy.cells.find((entry) => entry.id === cellId)!;
  cell.evidence = [{ path, kind: "real", tier: "live" }];
  return copy;
};
const cell = matrix.cells.find((entry) => entry.id === cellId)!;
const liveRow = (report: string) => /\| PRODUCT_WIDE \| (\d+) \| (\d+) \| \d+ \|/.exec(report.slice(report.indexOf("## Live acceptance")))!.slice(1).map(Number);

describe("live credit is bound to the exact specimen", { timeout: 120_000 }, () => {
  it("the committed matrix has no live evidence without a verified binding", () => {
    expect(validateMatrix(matrix).structural).toEqual([]);
    expect(Object.keys(loadLiveRecords())).toEqual([]);
  });
  it("rejects an archived artifact relabelled live (no collection record)", () => {
    const flipped = withEvidence(greenhouseArtifact);
    const context: LiveContext = { records: {}, specimens };
    const problems = validateMatrix(flipped, undefined, undefined, context);
    expect(problems.structural.find((problem) => problem.startsWith(cellId))).toMatch(/labelled live but no collection record/);
    expect(liveRow(renderReport(flipped, problems, context))).toEqual([0, 0]);
  });
  it("rejects another specimen's valid record attached to this cell (Codex: the WWR feed on a Greenhouse title)", () => {
    const attached = withEvidence(wwrFeed);
    const context: LiveContext = { records: { [wwrFeed]: record({ source: "we-work-remotely", path: "FEED", specimenUrl: "https://weworkremotely.com/remote-jobs.rss", sha256: sha(wwrFeed) }) }, specimens };
    const problems = validateMatrix(attached, undefined, undefined, context);
    expect(problems.structural.find((problem) => problem.startsWith(cellId))).toMatch(/no specimen asserting this cell cites it/);
    expect(liveRow(renderReport(attached, problems, context))).toEqual([0, 0]);
  });
  it("rejects a record naming another source or path, another posting, or a historical specimen", () => {
    const live = specimens.map((specimen) => (specimen.key === "greenhouse.API" ? { ...specimen, tier: "live" as const } : specimen));
    const problem = (overrides: Partial<LiveRecord>, list = live) => liveCreditProblem(cell, greenhouseArtifact, { records: { [greenhouseArtifact]: record(overrides) }, specimens: list });
    expect(problem({ source: "lever" })).toMatch(/collection record is for lever\.API/);
    expect(problem({ path: "EXT_A" })).toMatch(/collection record is for greenhouse\.EXT_A/);
    expect(problem({ specimenUrl: "https://boards.greenhouse.io/other/jobs/1" })).toMatch(/names another posting/);
    expect(problem({}, specimens)).toMatch(/historical/);
    expect(problem({ sha256: "0".repeat(64) })).toMatch(/does not match/);
    expect(problem({ httpStatus: 404 })).toMatch(/HTTP 404/);
    expect(problem({ liveness: { published: false, checks: ["closed"] } })).toMatch(/not published/);
  });
  it("credits only the exact live specimen with its own record (positive control)", () => {
    const live = specimens.map((specimen) => (specimen.key === "greenhouse.API" ? { ...specimen, tier: "live" as const } : specimen));
    const context: LiveContext = { records: { [greenhouseArtifact]: record({}) }, specimens: live };
    const labelled = withEvidence(greenhouseArtifact);
    const problems = validateMatrix(labelled, undefined, undefined, context);
    expect(problems.structural.filter((entry) => entry.startsWith(cellId))).toEqual([]);
    const [fresh] = liveRow(renderReport(labelled, problems, context));
    expect(fresh).toBe(cell.status === "RT" ? 1 : 0);
  });
});
