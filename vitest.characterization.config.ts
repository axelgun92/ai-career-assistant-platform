// Normalization characterization run (test tooling only): the unit suite
// with the normalization entry points recorded (see
// tests/support/normalization-characterization.setup.ts). Usage:
//   CHARACTERIZE_OUT=<directory outside the repository> pnpm vitest run --config vitest.characterization.config.ts
import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vitest.config";

export default mergeConfig(
  base,
  defineConfig({
    test: {
      setupFiles: ["./tests/support/normalization-characterization.setup.ts"],
    },
  }),
);
