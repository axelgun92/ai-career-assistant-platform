import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { readSemanticEnvironment } from "@ai-career/shared";
import { semanticExecutorConfigFromEnvironment } from "../../apps/web/src/server/semantic-execution-config";
import { createOpenAiResponsesTransport, createSemanticExecutor, type SemanticOperationAttempt } from "../../packages/evaluation/src/semantic-executor";
import { testSemanticPricing } from "../fixtures/semantic-pricing";

const operation = {
  operationId: "timing.operation", promptVersion: "v1", schema: z.object({ ok: z.boolean() }).strict(),
  systemRules: "PRIVATE RULE", domainInstructions: "PRIVATE INSTRUCTIONS",
  userConfiguration: { profile: "PRIVATE PROFILE" }, trustedContext: {},
};
const output = JSON.stringify({ status: "completed", output: [{ content: [{ type: "output_text", text: '{"ok":true}' }] }], extra: "PRIVATE BODY" });
const setup = (fetchImpl: typeof fetch) => {
  const attempts: SemanticOperationAttempt[] = [];
  const exec = createSemanticExecutor({
    config: { apiKey: "PRIVATE KEY", model: testSemanticPricing.model, maxOutputTokens: 100,
      retryLimit: 0, callBudget: 2, timeoutMs: 1000, pricing: testSemanticPricing },
    transport: createOpenAiResponsesTransport(fetchImpl),
    recorder: { async record(attempt) { attempts.push(attempt); } },
    now: () => 1, // wall clock is fixed; the timing trace must not depend on it
  });
  return { execute: () => exec.execute(operation), attempts };
};
const tracePrefix = "[evaluator-api-timing] ";
const capture = () => {
  const spy = vi.spyOn(console, "info").mockImplementation(() => {});
  return {
    lines: () => spy.mock.calls.map(([line]) => String(line)).filter((line) => line.startsWith(tracePrefix)),
    events: () => spy.mock.calls.map(([line]) => String(line)).filter((line) => line.startsWith(tracePrefix)).map((line) => JSON.parse(line.slice(tracePrefix.length))),
  };
};
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("opt-in OpenAI API timing", () => {
  it("does not abort Resume Match at 120 seconds and fails closed at 240 seconds", async () => {
    vi.stubEnv("AI_API_TIMING_DIAGNOSTICS", "1");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    const logs = capture();
    const config = semanticExecutorConfigFromEnvironment(readSemanticEnvironment({
      OPENAI_API_KEY: "fake-offline-key", AI_MODEL: "gpt-5.6-terra",
      AI_MAX_OUTPUT_TOKENS: "12000", AI_RETRY_LIMIT: "0", AI_CALL_BUDGET: "8",
      AI_REQUEST_TIMEOUT_MS: "120000",
    }));
    const fake = vi.fn((_url: unknown, opts?: RequestInit) => new Promise<Response>((_, reject) => {
      opts?.signal?.addEventListener("abort", () => reject(new DOMException("offline timer", "AbortError")), { once: true });
    }));
    const attempts: SemanticOperationAttempt[] = [];
    const exec = createSemanticExecutor({ config, transport: createOpenAiResponsesTransport(fake as typeof fetch),
      recorder: { async record(attempt) { attempts.push(attempt); } } });
    const result = expect(exec.execute({ ...operation, operationId: "customer-success.resume-match" }))
      .rejects.toMatchObject({ code: "PROVIDER_SEND_AMBIGUOUS", retryable: false });
    await vi.advanceTimersByTimeAsync(120_001);
    expect(attempts).toEqual([]);
    expect(fake.mock.calls[0]?.[1]?.signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(119_999);
    await result;
    expect(fake).toHaveBeenCalledTimes(1);
    expect(logs.events()).toEqual(expect.arrayContaining([
      expect.objectContaining({ event: "deadline-fired", elapsedMs: 240_000 }),
      expect.objectContaining({ event: "attempt-error", abortSource: "executor-deadline" }),
    ]));
    expect(attempts).toMatchObject([{ status: "SEND_AMBIGUOUS", errorCode: "PROVIDER_TIMEOUT" }]);
  });
  it("records headers before body completion, using monotonic timings and no sensitive fields", async () => {
    vi.stubEnv("AI_API_TIMING_DIAGNOSTICS", "1");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    const logs = capture();
    const response = new Response(output, { headers: {
      "x-request-id": "req_offline_test", "openai-processing-ms": "37.5", "Set-Cookie": "PRIVATE COOKIE",
    } });
    const body = JSON.parse(output);
    vi.spyOn(response, "json").mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return body;
    });
    const x = setup(vi.fn(async () => response));
    const result = x.execute();
    await vi.advanceTimersByTimeAsync(21);
    await expect(result).resolves.toEqual({ ok: true });
    const events = logs.events();
    expect(events.map((e) => e.event)).toEqual(["transport-dispatched", "fetch-start", "response-headers", "body-json-complete", "transport-returned"]);
    expect(events[2]).toMatchObject({ httpStatus: 200, requestId: "req_offline_test", providerProcessingMs: 37.5 });
    expect(events[3].elapsedMs - events[2].elapsedMs).toBeGreaterThanOrEqual(20);
    expect(new Set(events.map((e) => e.traceId)).size).toBe(1);
    expect(logs.lines().join(" ")).not.toContain("PRIVATE");
    expect(x.attempts[0]?.durationMs).toBe(0);
  });

  it("identifies the executor deadline and preserves one ambiguous attempt", async () => {
    vi.stubEnv("AI_API_TIMING_DIAGNOSTICS", "1");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    const logs = capture();
    const fake = vi.fn((_url: unknown, opts?: RequestInit) => new Promise<Response>((_, reject) => {
      opts?.signal?.addEventListener("abort", () => reject(new DOMException("PRIVATE error", "AbortError")), { once: true });
    }));
    const x = setup(fake as typeof fetch);
    const result = expect(x.execute()).rejects.toMatchObject({ code: "PROVIDER_SEND_AMBIGUOUS", retryable: false });
    await vi.advanceTimersByTimeAsync(1001);
    await result;
    const events = logs.events();
    expect(events).toEqual(expect.arrayContaining([
      expect.objectContaining({ event: "deadline-fired", elapsedMs: 1000 }),
      expect.objectContaining({ event: "attempt-error", errorKind: "abort", abortSource: "executor-deadline" }),
    ]));
    expect(events.some((e) => e.event === "response-headers")).toBe(false);
    expect(fake).toHaveBeenCalledTimes(1);
    expect(x.attempts).toMatchObject([{ status: "SEND_AMBIGUOUS", errorCode: "PROVIDER_TIMEOUT" }]);
  });

  it("distinguishes an unexplained transport abort from a fired deadline", async () => {
    vi.stubEnv("AI_API_TIMING_DIAGNOSTICS","1");
    const logs = capture();
    const x = setup(async () => { throw new DOMException("PRIVATE details", "AbortError"); });
    await expect(x.execute()).rejects.toMatchObject({ code: "PROVIDER_SEND_AMBIGUOUS" });
    expect(logs.events()).toEqual(expect.arrayContaining([
      expect.objectContaining({ event:"attempt-error", abortSource:"transport-or-runtime" }),
    ]));
    expect(logs.events().some((e) => e.event === "deadline-fired")).toBe(false);
  });

  it("records an interrupted body separately from the headers, without changing classification", async () => {
    vi.stubEnv("AI_API_TIMING_DIAGNOSTICS","1");
    const logs = capture();
    const response = new Response(output, { headers: { "x-request-id": "req_body_test" } });
    vi.spyOn(response,"json").mockRejectedValue(new DOMException("PRIVATE body error","AbortError"));
    const x = setup(async () => response);
    await expect(x.execute()).rejects.toMatchObject({ code: "PROVIDER_RESPONSE_INCOMPLETE" });
    expect(logs.events()).toEqual(expect.arrayContaining([
      expect.objectContaining({ event:"response-headers", requestId:"req_body_test" }),
      expect.objectContaining({ event:"body-json-failed", errorKind:"abort" }),
    ]));
    expect(logs.events().some((e) => e.event === "body-json-complete")).toBe(false);
  });

  it("is silent when disabled and does not change a result if the logger throws", async () => {
    vi.stubEnv("AI_API_TIMING_DIAGNOSTICS","0");
    const logs = capture();
    await expect(setup(async () => new Response(output)).execute()).resolves.toEqual({ok:true});
    expect(logs.lines()).toEqual([]);
    vi.stubEnv("AI_API_TIMING_DIAGNOSTICS","1");
    vi.mocked(console.info).mockImplementation(() => { throw new Error("failed output sink"); });
    await expect(setup(async () => new Response(output)).execute()).resolves.toEqual({ok:true});
  });
});
