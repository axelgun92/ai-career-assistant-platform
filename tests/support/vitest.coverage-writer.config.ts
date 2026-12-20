// pnpm coverage:field-tests: the unit-suite configuration (aliases, module
// handling), running only the coverage writer.
import base from "../../vitest.config";

const config = { ...base, test: { ...base.test, include: ["tests/support/coverage-writer.run.ts"] } };
export default config;
