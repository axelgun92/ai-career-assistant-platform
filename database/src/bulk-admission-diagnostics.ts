import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";

type Phase = { name: string; atMs: number; durationMs?: number; failed?: boolean };
type Trace = { start: number; phases: Phase[]; backendPid: number | null };
const context = new AsyncLocalStorage<Trace>();
const ms = (value: number) => Number(value.toFixed(2));

export function bulkAdmissionPoint(name: string) {
  const trace = context.getStore();
  if (trace) trace.phases.push({ name, atMs: ms(performance.now() - trace.start) });
}

export function bulkAdmissionTracking() {
  return context.getStore() !== undefined;
}

export function bulkAdmissionBackendPid(pid: number | undefined) {
  const trace = context.getStore();
  if (trace && Number.isSafeInteger(pid) && (pid ?? 0) > 0) trace.backendPid = pid!;
}

export function bulkAdmissionPhase<T>(name: string, work: () => Promise<T>): Promise<T> {
  const trace = context.getStore();
  if (!trace) return work();
  const start = performance.now();
  const phase: Phase = { name, atMs: ms(start - trace.start) };
  trace.phases.push(phase);
  return (async () => {
    try {
      return await work();
    } catch (error) {
      phase.failed = true;
      throw error;
    } finally {
      phase.durationMs = ms(performance.now() - start);
    }
  })();
}

const identifier = /^[A-Za-z_][A-Za-z0-9_.-]{0,119}$/;
const sqlState = /^[A-Z0-9]{5}$/;
const id = (value: unknown) => typeof value === "string" && identifier.test(value) ? value : undefined;
const pgCode = (value: unknown) => typeof value === "string" && sqlState.test(value) ? value : undefined;

function redactMessage(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  // Omit Prisma invocation/source snippets, which may contain argument values.
  const summary = value.trim().split(/\r?\n[\t ]*\r?\n/).at(-1) ?? "";
  return summary
    .replace(/(?:postgres(?:ql)?|https?):\/\/[^\s"'<>]+/gi, "[url redacted]")
    .replace(/\b(?:sk-[A-Za-z0-9_-]+|Bearer\s+[^\s,;]+)/gi, "[credential redacted]")
    .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, "[email redacted]")
    .replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi, "[id redacted]")
    .replace(/(Key\s*\([^)]*\)\s*=\s*)\([^)]*\)/gi, "$1([value redacted])")
    .replace(/(?:Failing row contains|Detail:|Parameters:|Query:)\s*[\s\S]*$/i, "[details redacted]")
    .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, "[quoted value redacted]")
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, 700);
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function safeErrorDetail(error: unknown) {
  const props = record(error);
  const code = typeof props.code === "string" && /^P\d{4}$/.test(props.code) ? props.code : null;
  const meta = record(props.meta);
  const driver = record(record(meta.driverAdapterError).cause);
  const constraint = record(driver.constraint);
  const firstAppFrame = typeof props.stack === "string"
    ? props.stack.split("\n").map((line) => line.match(/((?:database\/src|apps\/web\/src)\/[A-Za-z0-9_./-]+:\d+:\d+)/)?.[1]).find(Boolean) ?? null
    : null;
  const name = error instanceof Error ? id(error.name) ?? "Error" : "UnknownError";
  return {
    name, code, firstAppFrame,
    message: code ? redactMessage(props.message) ?? null : null,
    metadata: code ? {
      modelName: id(meta.modelName),
      target: Array.isArray(meta.target) ? meta.target.map(id).filter(Boolean) : id(meta.target),
      fieldName: id(meta.field_name),
      sqlState: pgCode(meta.code) ?? pgCode(driver.originalCode),
      driverKind: id(driver.kind),
      constraint: id(constraint.index) ?? id(driver.constraint),
      fields: Array.isArray(constraint.fields) ? constraint.fields.map(id).filter(Boolean) : undefined,
      ...(code === "P2010" ? { databaseMessage: redactMessage(meta.message) } : {}),
    } : null,
  };
}

export function withBulkAdmissionDiagnostics<T>(
  mode: "PREFLIGHT" | "SUBMIT",
  count: number,
  work: () => Promise<T>,
): Promise<T> {
  // The second branch is only for the existing local acceptance web process.
  if (process.env.AI_BULK_ADMISSION_DIAGNOSTICS !== "1" &&
      !(process.env.NODE_ENV === "development" && process.env.AI_LOCAL_ACCEPTANCE_HARD_CAP === "1")) return work();
  const trace: Trace = { start: performance.now(), phases: [], backendPid: null };
  const requestId = randomUUID();
  function log(outcome: string, code?: ReturnType<typeof safeErrorDetail>) {
    const summary = { requestId, mode, count, outcome, backendPid: trace.backendPid, elapsedMs: ms(performance.now() - trace.start), phases: trace.phases, ...(code ? { error: code } : {}) };
    if (code) console.error("[bulk-admission-diag] " + JSON.stringify(summary));
    else console.info("[bulk-admission-diag] " + JSON.stringify(summary));
  }
  return context.run(trace, async () => {
    try {
      const result = await work();
      log("RETURNED");
      return result;
    } catch (error) {
      log("THREW", safeErrorDetail(error));
      throw error;
    }
  });
}
