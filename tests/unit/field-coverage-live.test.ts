// WP2 Phase 0 (Codex WP2 reviews of 7e8df70, f10e70b and 8a844ae): live credit is bound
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
  });
  it("every committed collection record belongs to exactly one live specimen that cites its artifact (Phase 1)", () => {
    for (const [artifact, record] of Object.entries(loadLiveRecords())) {
      const owners = specimens.filter((specimen) => specimen.artifacts.includes(artifact));
      expect(owners.map((owner) => owner.key), artifact).toHaveLength(1);
      expect(owners[0]!.tier, artifact).toBe("live");
      expect([owners[0]!.source, owners[0]!.path, owners[0]!.url], artifact).toEqual([record.source, record.path, record.specimenUrl]);
    }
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
    expect(problem({ specimenUrl: "https://boards.greenhouse.io/other/jobs/1" })).toMatch(/names a posting that does not assert this cell/);
    expect(problem({}, specimens)).toMatch(/historical/);
    expect(problem({ sha256: "0".repeat(64) })).toMatch(/does not match/);
    expect(problem({ httpStatus: 404 })).toMatch(/HTTP 404/);
    expect(problem({ liveness: { published: false, checks: ["closed"] } })).toMatch(/not published/);
  });
  it("rejects a record of another posting in a shared artifact (Codex, 8a844ae: FIXD credited NLBM's title)", () => {
    // Both WWR specimens cite the same RSS file. FIXD asserts only its
    // compensation fields and the OTE_RANGE class, never the title.
    const fixd = specimens.find((specimen) => specimen.key === "we-work-remotely.FEED#fixd")!;
    const nlbm = specimens.find((specimen) => specimen.key === "we-work-remotely.FEED")!;
    const rss = fixd.artifacts[0]!;
    expect(nlbm.artifacts).toContain(rss);
    const live = specimens.map((specimen) => (specimen.key === fixd.key ? { ...specimen, tier: "live" as const } : specimen));
    const context: LiveContext = { records: { [rss]: record({ source: "we-work-remotely", path: "FEED", specimenUrl: fixd.url!, sha256: sha(rss) }) }, specimens: live };
    const titleId = "we-work-remotely.FEED.title.FIELD";
    const copy = structuredClone(matrix) as CoverageMatrix;
    const title = copy.cells.find((entry) => entry.id === titleId)!;
    title.evidence = [{ path: rss, kind: "real", tier: "live" }];
    expect(liveCreditProblem(title, rss, context)).toMatch(/does not assert this cell/);
    const problems = validateMatrix(copy, undefined, undefined, context);
    expect(problems.structural.find((problem) => problem.startsWith(titleId))).toMatch(/does not assert this cell/);
    expect(liveRow(renderReport(copy, problems, context))).toEqual([0, 0]);
    // The same record does credit the cells FIXD itself asserts.
    const salary = matrix.cells.find((entry) => entry.id === "we-work-remotely.FEED.salaryMin.FIELD")!;
    const ote = matrix.cells.find((entry) => entry.id === "*.*.compensationBasis.OTE_RANGE")!;
    expect(liveCreditProblem(salary, rss, context)).toBeNull();
    expect(liveCreditProblem(ote, rss, context)).toBeNull();
    // NLBM's record credits NLBM's title, not FIXD's class.
    const nlbmLive = specimens.map((specimen) => (specimen.key === nlbm.key ? { ...specimen, tier: "live" as const } : specimen));
    const nlbmContext: LiveContext = { records: { [rss]: record({ source: "we-work-remotely", path: "FEED", specimenUrl: nlbm.url!, sha256: sha(rss) }) }, specimens: nlbmLive };
    expect(liveCreditProblem(title, rss, nlbmContext)).toBeNull();
    expect(liveCreditProblem(ote, rss, nlbmContext)).not.toBeNull();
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
