// @vitest-environment jsdom
// New Opportunity automatic field population (November 30, 2026): the
// read-only extraction preview (POST /api/opportunities/extract) and the
// form that fills its fields from it without overwriting what the user
// entered, corrected or cleared.
import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { router } = vi.hoisted(() => ({ router: { push: vi.fn(), refresh: vi.fn() } }));
vi.mock("../../apps/web/node_modules/next/navigation.js", () => ({ useRouter: () => router }));
const { ManualOpportunityForm, manualPayload } = await import("../../apps/web/src/components/manual-opportunity-form");
const { extractManualOpportunity } = await import("../../apps/web/src/server/manual-extraction");
const { POST: extractRoute } = await import("../../apps/web/src/app/api/opportunities/extract/route");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const instrumentl = readFileSync("tests/fixtures/manual-postings/instrumentl-customer-enablement-manager.txt", "utf8");

describe("extraction preview (server)", () => {
  it("maps the Instrumentl posting onto the form, with the statements, and nothing it does not state", async () => {
    const result = await extractManualOpportunity({ rawText: instrumentl, domain: "customer-success" });
    expect(Object.keys(result.fields).sort()).toEqual(["company", "compensationCurrency", "compensationText", "title"]);
    expect(result.fields.title).toMatchObject({ value: "Customer Enablement Manager", sourceField: "rawText:explicit-title-statement" });
    expect(result.fields.title!.sourceText).toContain("reporting to the Manager, Customer Success");
    expect(result.fields.company).toMatchObject({ value: "Instrumentl", sourceField: "rawText:explicit-company-statement" });
    expect(result.fields.compensationText!.value).toContain("$70,000–$85,000 USD");
    expect(result.fields.compensationCurrency!.value).toBe("USD");
    // Work arrangement and residency stay Unknown (not filled in).
    expect(result.fields.workArrangement).toBeUndefined();
    expect(result.fields.residencyRequirement).toBeUndefined();
    expect(result.alsoRead).toContainEqual(expect.objectContaining({ label: "Additional compensation", value: "equity", sourceText: expect.stringContaining("plus equity") }));
    expect(result.conflicts).toEqual([]);
  });

  it("never returns a field the request states or the user cleared", async () => {
    const result = await extractManualOpportunity({
      rawText: instrumentl,
      title: "Enablement Manager",
      notStatedFields: ["compensationText"],
    });
    expect(result.fields.title).toBeUndefined();
    expect(result.fields.compensationText).toBeUndefined();
    expect(result.fields.compensationCurrency).toBeUndefined();
    expect(result.fields.company?.value).toBe("Instrumentl");
  });

  it("keeps reading when a half-typed field does not validate, and refuses an empty posting", async () => {
    const result = await extractManualOpportunity({ rawText: instrumentl, sourceUrl: "jobs.example" });
    expect(result.fields.title?.value).toBe("Customer Enablement Manager");
    const refused = await extractRoute(new Request("http://localhost/api/opportunities/extract", { method: "POST", body: JSON.stringify({ rawText: "  " }) }));
    expect(refused.status).toBe(400);
    const read = await extractRoute(new Request("http://localhost/api/opportunities/extract", { method: "POST", body: JSON.stringify({ rawText: instrumentl }) }));
    expect(read.status).toBe(200);
    expect((await read.json()).fields.title.value).toBe("Customer Enablement Manager");
  });

  it("fills in an explicit residency statement in a form the form's own validation reads back", async () => {
    const { parseGeographyList } = await import("@ai-career/core");
    const result = await extractManualOpportunity({ rawText: "Customer Success Manager at Peachline\nThis role is open to candidates residing in the United States or Canada." });
    expect(result.fields).toMatchObject({
      title: { value: "Customer Success Manager", sourceField: "rawText:leading-title-line" },
      company: { value: "Peachline" },
      residencyRequirement: { value: "NON_US", sourceField: "rawText:explicit-residency-statement" },
      residencyRegions: { value: "United States, Canada" },
    });
    expect(parseGeographyList(result.fields.residencyRegions!.value)?.sort()).toEqual(["CA", "US"]);
  });
});

describe("payload", () => {
  it("leaves out values still as filled in, keeps corrections, and sends cleared fields as not stated", () => {
    const form = new FormData();
    form.set("rawText", "posting");
    form.set("title", "Customer Enablement Manager");
    form.set("company", "Instrumentl Inc.");
    form.set("compensationText", "");
    form.set("domain", "customer-success");
    const payload = manualPayload(
      form,
      new Map([["title", "Customer Enablement Manager"], ["company", "Instrumentl"]]),
      new Set(["compensationText"]),
    );
    expect(payload).toMatchObject({ rawText: "posting", title: undefined, company: "Instrumentl Inc.", domain: "customer-success", notStatedFields: ["compensationText"] });
  });
});

describe("form (client)", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn();

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    router.push.mockReset();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
  const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  const field = (name: string) => container.querySelector<HTMLInputElement & HTMLSelectElement & HTMLTextAreaElement>(`[name="${name}"]`)!;
  function type(name: string, value: string) {
    const element = field(name);
    const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    act(() => {
      Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(element, value);
      element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
    });
  }
  async function paste(text: string) {
    type("rawText", text);
    await act(async () => {
      field("rawText").dispatchEvent(new Event("paste", { bubbles: true }));
    });
    await flush();
    await flush();
  }
  const calls = (url: string) => fetchMock.mock.calls.filter(([called]) => called === url);
  const extraction = (fields: Record<string, string>, extra: Record<string, unknown> = {}) => ({
    fields: Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, { value, sourceText: `stated: ${value}`, sourceField: "rawText:x" }])),
    alsoRead: [{ label: "Additional compensation", value: "equity", sourceText: "plus equity" }],
    conflicts: [],
    ...extra,
  });

  it("fills in the fields the posting states when it is pasted, marked with their statements", async () => {
    fetchMock.mockImplementation(() => json(extraction({ title: "Customer Enablement Manager", company: "Instrumentl", compensationText: "$70,000–$85,000 USD", compensationCurrency: "USD" })));
    act(() => root.render(<ManualOpportunityForm />));
    await paste(instrumentl);

    expect(calls("/api/opportunities/extract")).toHaveLength(1);
    expect(JSON.parse(calls("/api/opportunities/extract")[0]![1].body)).toMatchObject({ rawText: instrumentl });
    expect(field("title").value).toBe("Customer Enablement Manager");
    expect(field("company").value).toBe("Instrumentl");
    expect(field("compensationCurrency").value).toBe("USD");
    expect(field("workArrangement").value).toBe("");
    expect(container.querySelector('[data-extracted="title"]')?.textContent).toContain("From the posting");
    expect(container.textContent).toContain("Filled in 4 fields from the posting");
    expect(container.textContent).toContain("Additional compensation");
    // Nothing is saved or evaluated by reading the posting.
    expect(calls("/api/opportunities")).toHaveLength(0);
  });

  it("never overwrites what the user typed, corrected or cleared, and saves corrections as stated", async () => {
    fetchMock.mockImplementation((url: string) =>
      url === "/api/opportunities/extract"
        ? json(extraction({ title: "Customer Enablement Manager", company: "Instrumentl", location: "Remote" }))
        : url === "/api/opportunities/duplicate-check"
          ? json({ decision: "NO_MATCH", canonicalOpportunityId: null, matches: [] })
          : json({ opportunity: { id: "6f1c9c3e-1d55-4a3b-9b9f-0d2b8a1e4c11" }, deduplication: { outcome: "CREATED", decision: "NO_MATCH" } }, 201),
    );
    act(() => root.render(<ManualOpportunityForm />));
    type("company", "Instrumentl, Inc."); // typed before pasting
    await paste(instrumentl);
    expect(field("company").value).toBe("Instrumentl, Inc.");
    expect(JSON.parse(calls("/api/opportunities/extract")[0]![1].body)).toMatchObject({ company: "Instrumentl, Inc." });

    type("title", "Enablement Manager"); // a correction
    type("location", ""); // cleared: not stated
    expect(container.querySelector('[data-extracted="title"]')).toBeNull();

    // Reading again (the button) changes neither.
    await act(async () => [...container.querySelectorAll("button")].find((button) => button.textContent === "Fill in details from the posting")!.click());
    await flush();
    expect(field("title").value).toBe("Enablement Manager");
    expect(field("location").value).toBe("");

    await act(async () => container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    await flush();
    const saved = JSON.parse(calls("/api/opportunities")[0]![1].body);
    expect(saved).toMatchObject({ rawText: instrumentl, title: "Enablement Manager", company: "Instrumentl, Inc.", notStatedFields: ["location"] });
    expect(saved.location).toBeUndefined();
  });

  it("an unchanged filled-in value is left for the server to read from the posting (its provenance)", async () => {
    fetchMock.mockImplementation((url: string) =>
      url === "/api/opportunities/extract"
        ? json(extraction({ title: "Customer Enablement Manager", company: "Instrumentl" }))
        : url === "/api/opportunities/duplicate-check"
          ? json({ decision: "NO_MATCH", canonicalOpportunityId: null, matches: [] })
          : json({ opportunity: { id: "6f1c9c3e-1d55-4a3b-9b9f-0d2b8a1e4c11" }, deduplication: { outcome: "CREATED", decision: "NO_MATCH" } }, 201),
    );
    act(() => root.render(<ManualOpportunityForm />));
    await paste(instrumentl);
    await act(async () => container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    await flush();
    const saved = JSON.parse(calls("/api/opportunities")[0]![1].body);
    expect(saved.title).toBeUndefined();
    expect(saved.company).toBeUndefined();
    expect(saved.notStatedFields).toBeUndefined();
  });

  it("a new posting replaces values filled in from the previous one, and a failed read leaves the form usable", async () => {
    fetchMock.mockImplementationOnce(() => json(extraction({ title: "Customer Enablement Manager", location: "Remote" })));
    act(() => root.render(<ManualOpportunityForm />));
    await paste("first posting");
    expect(field("location").value).toBe("Remote");
    fetchMock.mockImplementationOnce(() => json(extraction({ title: "Account Manager" }, { conflicts: ["company"] })));
    await paste("second posting");
    expect(field("title").value).toBe("Account Manager");
    expect(field("location").value).toBe("");
    expect(container.textContent).toContain("The posting names more than one company");
    fetchMock.mockImplementationOnce(() => json({ error: "x" }, 500));
    await paste("third posting");
    expect(container.textContent).toContain("could not be read automatically");
    expect(field("title").value).toBe("Account Manager");
  });
});
