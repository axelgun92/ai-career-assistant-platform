// Regenerates the WP2 product-wide coverage resources (see
// tests/support/build-field-coverage.ts). Skipped unless COVERAGE_BUILD=1:
//   pnpm coverage:build-fields   (then pnpm coverage:report)
// COVERAGE_DUMP=<file> instead writes every evidence item's normalized values
// for review, without changing anything in the repository.
import { writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { buildFieldCoverage, collectBlocks } from "../support/build-field-coverage";

it.runIf(process.env.COVERAGE_BUILD === "1")("rebuilds the product-wide field coverage", { timeout: 600_000 }, async () => {
  const result = await buildFieldCoverage();
  console.log(JSON.stringify(result));
  expect(result.blocks).toBeGreaterThan(0);
});

it.runIf(Boolean(process.env.COVERAGE_DUMP))("dumps normalized values for review", { timeout: 600_000 }, async () => {
  const blocks = await collectBlocks();
  writeFileSync(process.env.COVERAGE_DUMP!, JSON.stringify(blocks, null, 1));
  expect(Object.keys(blocks).length).toBeGreaterThan(0);
});
