// Runs the coverage writer (pnpm coverage:field-tests) under vitest, so the
// workspace packages and the web app's modules resolve as they do in the
// test suite: the writer replays reviewed cells through the production
// normalizers. Not part of the unit suite (vitest.config.ts includes only
// tests/unit and tests/language-oracle).
import { test } from "vitest";
import { writeCoverage } from "./field-coverage-writer";

test("write the generated field-coverage test and matrix cells", async () => {
  await writeCoverage();
}, 600_000);
