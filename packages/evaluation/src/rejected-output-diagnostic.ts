import { StageExecutionError } from "./errors";

// Rejected-output diagnostic (December 1, 2026). A provider response that
// passes the transport schema can still be rejected by the domain converter
// that runs after the executor returns (live acceptance, evaluation 17f1f97b:
// ORGANIZATIONAL_MATURITY_IMPACT_EVIDENCE_INVALID). The response text is not
// retained anywhere, so the rejection could not be diagnosed. The failure
// message, stored on the stage result and never rendered in the product, now
// carries a structural skeleton of the rejected output:
//   - object keys (schema-defined names);
//   - enum-like constants (e.g. ESTABLISHED, POSITIVE), numbers, booleans,
//     null;
//   - evidence identifiers, only under reference/index fields and only when
//     they look like identifiers (no whitespace);
//   - every other string replaced by its length ("<text:42>"), so no
//     explanation, quotation or profile text is stored;
//   - at most 25 items per array and 4,000 characters in total.
// Validation is unchanged: the evaluation still fails closed with the same
// code; nothing is retried, repaired or substituted.

export const rejectedOutputDiagnosticMaxCharacters = 4_000;
const maxArrayItems = 25;
const maxDepth = 12;
const enumLike = /^[A-Z][A-Z0-9_]{0,63}$/;
const identifierLike = /^[A-Za-z0-9][A-Za-z0-9:._/-]{0,119}$/;
const referenceKey = /(reference|references|referenceid|indexes|index)$/i;

function skeleton(value: unknown, key: string | null, depth: number): unknown {
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : String(value);
  if (typeof value === "string") {
    if (enumLike.test(value)) return value;
    if (key !== null && referenceKey.test(key) && identifierLike.test(value)) return value;
    return `<text:${value.length}>`;
  }
  if (depth >= maxDepth) return "<nested>";
  if (Array.isArray(value)) {
    const items = value.slice(0, maxArrayItems).map((item) => skeleton(item, key, depth + 1));
    return value.length > maxArrayItems ? [...items, `<+${value.length - maxArrayItems} more>`] : items;
  }
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([name, item]) => [name, skeleton(item, name, depth + 1)]),
    );
  }
  return `<${typeof value}>`;
}

export function rejectedOutputStructure(value: unknown): string {
  const text = JSON.stringify(skeleton(value, null, 0)) ?? "undefined";
  return text.length <= rejectedOutputDiagnosticMaxCharacters
    ? text
    : `${text.slice(0, rejectedOutputDiagnosticMaxCharacters)}…(truncated)`;
}

// Runs a domain conversion of a transport-valid provider output. A
// non-retryable contract rejection keeps its code and gains the structural
// skeleton of the rejected output; anything else is rethrown unchanged.
export function convertWithRejectedOutputDiagnostic<T>(output: unknown, convert: () => T): T {
  try {
    return convert();
  } catch (error) {
    if (error instanceof StageExecutionError && !error.retryable) {
      throw new StageExecutionError({
        code: error.code,
        message: `${error.message} [rejected output structure: ${rejectedOutputStructure(output)}]`,
        retryable: false,
      });
    }
    throw error;
  }
}
