// Language requirement reader verification gate (P1, December 15, 2026):
// the oracle-driven generated, bilingual, real-evidence and capture-path
// suites. Run on their own with `pnpm test:language-oracle`; from P8 they
// are also part of the default unit suite, as a binding gate
// (LANGUAGE_READER_VERIFICATION_DESIGN.md §I.1).
import { defineConfig } from "vitest/config";
import base from "./vitest.config";

export default defineConfig({
  ...base,
  test: {
    ...base.test,
    include: ["tests/language-oracle/**/*.test.ts"],
    testTimeout: 120_000,
  },
});
