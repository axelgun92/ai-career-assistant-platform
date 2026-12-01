// Normalization characterization (November 28, 2026; test tooling only).
// Loaded only by vitest.characterization.config.ts. Wraps the shared
// normalization entry points so a unit-suite run records every input and
// output they see, per test, as JSON lines under CHARACTERIZE_OUT. A run
// before a change and a run after it are compared by
// tests/support/normalization-differential.ts. Nothing here changes what
// the normalizers return.
import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { expect, vi } from "vitest";

const outDirectory = process.env.CHARACTERIZE_OUT;
const counters = new Map<string, number>();

function record(fn: string, input: unknown, output: unknown) {
  if (!outDirectory) return;
  const state = expect.getState();
  const testFile = path.relative(process.cwd(), state.testPath ?? "unknown");
  const testName = state.currentTestName ?? "(outside a test)";
  const base = `${testFile}::${testName}::${fn}`;
  const index = (counters.get(base) ?? 0) + 1;
  counters.set(base, index);
  mkdirSync(outDirectory, { recursive: true });
  const file = path.join(outDirectory, `${testFile.replace(/[^A-Za-z0-9._-]+/g, "_")}.jsonl`);
  let line: string;
  try {
    line = JSON.stringify({ key: `${base}#${index}`, testFile, fn, input, output });
  } catch {
    line = JSON.stringify({ key: `${base}#${index}`, testFile, fn, input: "(unserializable)", output: "(unserializable)" });
  }
  appendFileSync(file, `${line}\n`);
}

function wrap<T extends (...args: never[]) => unknown>(name: string, original: T): T {
  return ((...args: Parameters<T>) => {
    const result = original(...args);
    if (result instanceof Promise) return result.then((value) => (record(name, args, value), value));
    record(name, args, result);
    return result;
  }) as T;
}

function wrapNormalizer<T extends (...args: never[]) => { normalize: (...args: never[]) => unknown }>(name: string, factory: T): T {
  return ((...args: Parameters<T>) => {
    const normalizer = factory(...args);
    return { ...normalizer, normalize: wrap(`${name}.normalize`, normalizer.normalize.bind(normalizer) as never) };
  }) as T;
}

vi.mock("@ai-career/normalization", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@ai-career/normalization")>();
  return {
    ...actual,
    createRetrievedOpportunityNormalizer: wrapNormalizer("retrieved", actual.createRetrievedOpportunityNormalizer),
    createManualOpportunityNormalizer: wrapNormalizer("manual", actual.createManualOpportunityNormalizer),
    readJobTextFacts: wrap("readJobTextFacts", actual.readJobTextFacts),
    standardizeEmploymentType: wrap("standardizeEmploymentType", actual.standardizeEmploymentType),
    workArrangementFromLocation: wrap("workArrangementFromLocation", actual.workArrangementFromLocation),
    parseCompensation: wrap("parseCompensation", actual.parseCompensation),
    readPositionEvidence: wrap("readPositionEvidence", actual.readPositionEvidence),
    parseResidency: wrap("parseResidency", actual.parseResidency),
  };
});
