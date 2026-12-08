// @vitest-environment jsdom
// Language eligibility, WP-L2 (Language Eligibility Plan §3.4, §3.5, §3.7):
// the eligibility API's partial saves, the Work eligibility → Languages
// fieldset, the opportunity-page renderings and note, the confirmed language
// facts and the read-only suggestion. Offline; nothing is persisted here.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyConfirmedFacts,
  confirmedFactInputSchema,
  languageEligibility,
  languageProfileSchema,
  type ConfirmableFacts,
  type LanguageProfile,
} from "@ai-career/core";
import { readLanguageFacts } from "@ai-career/normalization";

const { router } = vi.hoisted(() => ({ router: { push: vi.fn(), refresh: vi.fn() } }));
vi.mock("../../apps/web/node_modules/next/navigation.js", () => ({ useRouter: () => router }));
const { createEligibilityApiHandlers } = await import("../../apps/web/src/server/eligibility-api");
const { createConfirmedFactHandlers } = await import("../../apps/web/src/server/confirmed-fact-service");
const { WorkEligibilityForm } = await import("../../apps/web/src/components/eligibility/work-eligibility-form");
const { languageDraftOf, languageProfileOf } = await import("../../apps/web/src/components/eligibility/language-preferences");
const { LanguageEligibilityNote } = await import("../../apps/web/src/components/eligibility/language-eligibility-note");
const { formatJdLanguage, formatLanguageRequirements } = await import("../../apps/web/src/components/language-facts");
const { MissingInformation, describeConfirmedValue } = await import("../../apps/web/src/components/confirmed-facts/missing-information");
const { suggestedConfirmableFields } = await import("../../apps/web/src/components/confirmed-facts/suggested-fields");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const alex: LanguageProfile = languageProfileSchema.parse({
  schemaVersion: 2,
  acceptedJdLanguages: ["en"],
  languages: [{ code: "en", native: true, proficiency: null }],
  rejectUnsupportedJdLanguage: true,
  rejectUnmetMandatory: true,
});
const opportunityId = "0b1c3f0e-6a2f-4c55-9d7e-1f2a3b4c5d6e";

function memoryStore(initial: { authorizedRegions: string[]; citizenshipRegions: string[]; languageProfile: LanguageProfile | null } | null) {
  let row = initial ? { ...initial, updatedAt: new Date("2026-12-08T00:00:00Z") } : null;
  return {
    get: vi.fn(async () => row),
    save: vi.fn(async (input: { authorizedRegions?: string[]; citizenshipRegions?: string[]; languageProfile?: LanguageProfile | null }) => {
      const base = row ?? { authorizedRegions: [], citizenshipRegions: [], languageProfile: null, updatedAt: new Date() };
      row = {
        authorizedRegions: input.authorizedRegions ?? base.authorizedRegions,
        citizenshipRegions: input.citizenshipRegions ?? base.citizenshipRegions,
        languageProfile: input.languageProfile === undefined ? base.languageProfile : input.languageProfile,
        updatedAt: new Date("2026-12-08T01:00:00Z"),
      };
      return row;
    }),
  };
}
const put = (body: unknown) => new Request("http://localhost/api/eligibility", { method: "PUT", body: JSON.stringify(body) });

describe("/api/eligibility partial saves (§3.5)", () => {
  it("keeps the language profile on a geographic save and the countries on a language save; null clears", async () => {
    const store = memoryStore({ authorizedRegions: ["US"], citizenshipRegions: ["US"], languageProfile: alex });
    const handlers = createEligibilityApiHandlers(store);
    const geographic = await (await handlers.put(put({ authorizedRegions: "US, Canada", citizenshipRegions: "US" }))).json();
    expect(store.save).toHaveBeenLastCalledWith({ authorizedRegions: ["CA", "US"], citizenshipRegions: ["US"] });
    expect(geographic.languageProfile).toEqual(alex);
    const language = await (await handlers.put(put({ languageProfile: { ...alex, rejectUnmetMandatory: false } }))).json();
    expect(store.save).toHaveBeenLastCalledWith({ languageProfile: { ...alex, rejectUnmetMandatory: false } });
    expect(language.authorizedRegions).toEqual(["CA", "US"]);
    expect(language.languageProfile.rejectUnmetMandatory).toBe(false);
    const cleared = await (await handlers.put(put({ languageProfile: null }))).json();
    expect(cleared.languageProfile).toBeNull();
    expect(cleared.citizenshipRegions).toEqual(["US"]);
  });

  it("refuses an invalid profile with the field named, an empty body and unknown keys", async () => {
    const handlers = createEligibilityApiHandlers(memoryStore(null));
    const invalid = await handlers.put(put({ languageProfile: { ...alex, languages: [{ code: "en", native: false, proficiency: null }] } }));
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).fields).toEqual([{ field: "languageProfile", message: "A native speaker flag or a proficiency is required" }]);
    const level = await handlers.put(put({ languageProfile: { ...alex, languages: [{ code: "de", native: false, proficiency: { scale: "CEFR", level: "Z9", stated: null } }] } }));
    expect(level.status).toBe(400);
    expect((await handlers.put(put({}))).status).toBe(400);
    expect((await handlers.put(put({ languageProfile: alex, extra: 1 }))).status).toBe(400);
  });

  it("reports an unconfigured profile as null", async () => {
    const view = await (await createEligibilityApiHandlers(memoryStore(null)).get()).json();
    expect(view).toEqual({ authorizedRegions: [], citizenshipRegions: [], languageProfile: null, updatedAt: null });
  });
});

describe("Work eligibility → Languages (§3.7)", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn();
  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });
  const respond = (body: unknown) => fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status: 200 }));
  const sent = () => JSON.parse(String((fetchMock.mock.calls.at(-1)![1] as RequestInit).body)) as Record<string, unknown>;
  const submit = async () => {
    await act(async () => container.querySelector<HTMLButtonElement>("button[type=submit]")!.click());
  };

  it("sends no language key while preferences are not set, so saving countries never changes them", async () => {
    act(() => root.render(<WorkEligibilityForm initial={{ authorizedRegions: ["US"], citizenshipRegions: ["US"], languageProfile: null }} />));
    expect(container.querySelector(".language-preferences")).toBeNull();
    respond({ authorizedRegions: ["US"], citizenshipRegions: ["US"], languageProfile: null });
    await submit();
    expect(Object.keys(sent()).sort()).toEqual(["authorizedRegions", "citizenshipRegions"]);
  });

  it("shows the saved preferences accessibly and sends them with the countries", async () => {
    act(() => root.render(<WorkEligibilityForm initial={{ authorizedRegions: ["US"], citizenshipRegions: ["US"], languageProfile: alex }} />));
    const fieldset = container.querySelector(".language-preferences")!;
    expect(fieldset.querySelector("legend")!.textContent).toBe("Languages");
    expect(fieldset.getAttribute("aria-describedby")).toBe("language-preferences-help");
    expect(container.querySelector("[aria-label='Remove English']")).not.toBeNull();
    const native = [...fieldset.querySelectorAll("label")].find((label) => label.textContent === "Native speaker")!.querySelector("input")!;
    expect(native.checked).toBe(true);
    const switches = [...fieldset.querySelectorAll<HTMLInputElement>("input[aria-describedby^='reject-']")];
    expect(switches.map((input) => input.checked)).toEqual([true, true]);
    respond({ authorizedRegions: ["US"], citizenshipRegions: ["US"], languageProfile: alex });
    await submit();
    expect(languageProfileSchema.parse(sent().languageProfile)).toEqual(alex);
  });

  it("starts a new configuration with both switches off and clears a saved one with a language-only save", async () => {
    act(() => root.render(<WorkEligibilityForm initial={{ authorizedRegions: [], citizenshipRegions: [], languageProfile: null }} />));
    await act(async () => [...container.querySelectorAll("button")].find((button) => button.textContent === "Set language preferences")!.click());
    expect([...container.querySelectorAll<HTMLInputElement>("input[aria-describedby^='reject-']")].map((input) => input.checked)).toEqual([false, false]);
    act(() => root.render(<WorkEligibilityForm key="saved" initial={{ authorizedRegions: ["US"], citizenshipRegions: ["US"], languageProfile: alex }} />));
    vi.stubGlobal("confirm", () => true);
    respond({ authorizedRegions: ["US"], citizenshipRegions: ["US"], languageProfile: null });
    await act(async () => [...container.querySelectorAll("button")].find((button) => button.textContent === "Clear language preferences")!.click());
    expect(sent()).toEqual({ languageProfile: null });
    expect(container.querySelector(".language-preferences")).toBeNull();
  });

  it("round-trips a profile with scales, overrides and the user's own wording", () => {
    const profile = languageProfileSchema.parse({
      ...alex,
      languages: [
        { code: "en", native: true, proficiency: null },
        {
          code: "de",
          native: false,
          proficiency: { scale: "CEFR", level: "B2", stated: "Goethe B2" },
          written: { scale: "CEFR", level: "B1", stated: null },
        },
        { code: "es", native: false, proficiency: { scale: "ILR_NAMED", level: "PROFESSIONAL_WORKING", stated: null } },
      ],
    });
    expect(languageProfileSchema.parse(languageProfileOf(languageDraftOf(profile)!))).toEqual(profile);
  });
});

describe("opportunity page renderings (§3.7)", () => {
  it("distinguishes Not assessed from any assessed value", () => {
    expect(formatJdLanguage({})).toBe("Not assessed");
    expect(formatLanguageRequirements({})).toBe("Not assessed");
    const english = readLanguageFacts({
      description:
        "About the role\nYou will onboard and support our customers, run business reviews and drive renewals across a portfolio of mid-market accounts.\n\nRequirements\n3+ years of experience in customer success at a SaaS company. Excellent written and spoken communication skills.",
      observedAt: null,
    });
    expect(formatJdLanguage(english.jdLanguage)).toMatch(/^English \(complete version/);
    expect(formatLanguageRequirements(english.languageRequirements)).toBe("None stated");
  });

  it("renders the nested L1 example without flattening", () => {
    const facts = readLanguageFacts({
      description:
        "About the role\nYou will manage a portfolio of enterprise customers and lead their onboarding and adoption programs.\n\nRequirements\nNative English and written French at B2 level are required, or professional German is accepted instead of French.\n3+ years of customer success experience.",
      observedAt: null,
    });
    const text = formatLanguageRequirements(facts.languageRequirements);
    expect(text).toContain("English (required, native)");
    expect(text).toMatch(/French \(required, [^)]*B2[^)]*written\) or German/);
  });

  it("states a rejection or a review with its reasons; compatible and not configured show nothing", () => {
    const french = readLanguageFacts({
      description:
        "À propos du poste\nVous accompagnez nos clients dans l'adoption de notre plateforme, pilotez les renouvellements et animez les revues d'activité.\n\nProfil recherché\nAu moins trois ans d'expérience en customer success dans une entreprise SaaS, excellent relationnel.",
      observedAt: null,
    });
    const reject = languageEligibility({ jdLanguage: french.jdLanguage, languageRequirements: french.languageRequirements, profile: alex });
    const html = renderToStaticMarkup(<LanguageEligibilityNote result={reject} />);
    expect(html).toContain("Outside your language preferences.");
    expect(html).toContain('data-reason="language-jd-unsupported"');
    expect(renderToStaticMarkup(<LanguageEligibilityNote result={languageEligibility({ jdLanguage: french.jdLanguage, languageRequirements: french.languageRequirements, profile: null })} />)).toBe("");
    expect(renderToStaticMarkup(<LanguageEligibilityNote result={languageEligibility({ jdLanguage: {}, languageRequirements: {}, profile: alex })} />)).toBe("");
  });
});

describe("confirmed language facts (§3.4)", () => {
  const captured = {
    salaryMin: null, salaryMax: null, currency: null, compensationBasis: null, compensationTiers: [],
    residencyRequirement: null, residencyRegions: [], remoteStatus: null, workArrangements: [], employmentType: null,
    workAuthorizationRequirement: null, workAuthorizationRegions: [], visaSponsorship: null, seniority: null,
    jdLanguage: {}, languageRequirements: {},
  } satisfies ConfirmableFacts;
  const german = { type: "LANGUAGE", language: "de", strength: "REQUIRED", basis: "EXPLICIT", proficiency: { stated: "fluent", source: "EMPLOYER_TERM", scale: null, level: null, term: "fluent", context: "PROFESSIONAL", minimum: false, axis: [4, 4], mapping: "APPROXIMATE" }, modality: "ANY", condition: null, evidenceIds: ["e1"] } as const;

  it("validates confirmations: none, rows or an expression as read, never with an unclear part", () => {
    const ok = (value: unknown) => confirmedFactInputSchema.safeParse({ fieldName: "languageRequirements", value }).success;
    expect(ok({ none: true, requirements: [] })).toBe(true);
    expect(ok({ none: false, requirements: [] })).toBe(false);
    expect(ok({ none: false, requirements: [{ language: "de", strength: "REQUIRED", native: false, proficiency: { scale: "CEFR", level: "C1" }, modality: "SPOKEN" }] })).toBe(true);
    expect(ok({ none: false, requirements: [{ language: "de", strength: "REQUIRED", native: false, proficiency: { scale: "CEFR", level: "Z9" }, modality: "ANY" }] })).toBe(false);
    expect(ok({ none: false, requirements: [], expression: { type: "ANY_OF", children: [german, { ...german, language: "en" }], evidenceIds: [] } })).toBe(true);
    expect(ok({ none: false, requirements: [], expression: { type: "UNCERTAIN", reason: "UNPARSED", readings: [], evidenceIds: [] } })).toBe(false);
    expect(confirmedFactInputSchema.safeParse({ fieldName: "jdLanguages", value: { completeVersions: ["en", "fr"] } }).success).toBe(true);
    expect(confirmedFactInputSchema.safeParse({ fieldName: "jdLanguages", value: { completeVersions: [] } }).success).toBe(false);
    expect(confirmedFactInputSchema.safeParse({ fieldName: "jdLanguages", value: { completeVersions: ["xx"] } }).success).toBe(false);
  });

  it("overlays the assessed facts they stand for; posting languages alone leave requirements not assessed", () => {
    const jdOnly = applyConfirmedFacts(captured, [{ fieldName: "jdLanguages", value: { completeVersions: ["en"] } }]);
    const onlyJd = languageEligibility({ jdLanguage: jdOnly.jdLanguage, languageRequirements: jdOnly.languageRequirements, profile: alex });
    expect(onlyJd).toMatchObject({ status: "COMPATIBLE", jd: "COMPATIBLE", requirements: "NOT_ASSESSED" });
    const both = applyConfirmedFacts(captured, [
      { fieldName: "jdLanguages", value: { completeVersions: ["en"] } },
      { fieldName: "languageRequirements", value: { none: false, requirements: [], expression: { type: "ANY_OF", children: [german, { ...german, language: "en", proficiency: { ...german.proficiency, stated: null, source: "UNSPECIFIED", term: null, context: null, axis: null, mapping: "UNSPECIFIED" } }], evidenceIds: [] } } },
    ]);
    // English or German: met by English.
    expect(languageEligibility({ jdLanguage: both.jdLanguage, languageRequirements: both.languageRequirements, profile: alex }).status).toBe("COMPATIBLE");
    const unmet = applyConfirmedFacts(captured, [{ fieldName: "languageRequirements", value: { none: false, requirements: [{ language: "de", strength: "REQUIRED", native: false, proficiency: null, modality: "ANY" }] } }]);
    expect(languageEligibility({ jdLanguage: unmet.jdLanguage, languageRequirements: unmet.languageRequirements, profile: alex }).status).toBe("REJECT");
    expect(describeConfirmedValue("languageRequirements", { none: false, requirements: [{ language: "de", strength: "REQUIRED", native: false, proficiency: { scale: "CEFR", level: "C1" }, modality: "WRITTEN" }] })).toBe("German (required, C1, written)");
    expect(describeConfirmedValue("jdLanguages", { completeVersions: ["en", "fr"] })).toBe("Complete in English, French");
  });

  it("offers the language fields for language review reasons", () => {
    expect(suggestedConfirmableFields(["language-detection-uncertain", "language-requirement-ambiguous", "language-requirement-condition-unresolved", "language-jd-unsupported"]))
      .toEqual(["jdLanguages", "languageRequirements"]);
  });

  it("suggests from the stored description on request and persists nothing", async () => {
    const store = { list: vi.fn(async () => []), history: vi.fn(async () => []), save: vi.fn(), revoke: vi.fn() };
    const input = vi.fn(async (id: string) =>
      id === opportunityId ? { description: "Requirements\nFluent German is required for this customer success role. You will manage onboarding for enterprise accounts.", postingLanguage: "en", observedAt: new Date() } : null,
    );
    const handlers = createConfirmedFactHandlers({ store, captured: async () => captured, reassess: async () => null, languageSuggestionInput: input });
    const response = await handlers.languageSuggestion(opportunityId);
    const body = await response.json();
    expect(body.persisted).toBe(false);
    expect(body.jdLanguage.structuredPostingLanguage).toBe("en");
    expect(JSON.stringify(body.languageRequirements.expression)).toContain('"language":"de"');
    expect(store.save).not.toHaveBeenCalled();
    expect((await handlers.languageSuggestion("0b1c3f0e-6a2f-4c55-9d7e-000000000000")).status).toBe(404);
    expect((await handlers.languageSuggestion("not-an-id")).status).toBe(404);
    const empty = createConfirmedFactHandlers({ store, captured: async () => captured, reassess: async () => null, languageSuggestionInput: async () => ({ description: " ", postingLanguage: null, observedAt: new Date() }) });
    expect((await empty.languageSuggestion(opportunityId)).status).toBe(422);
  });
});

describe("Add missing information → languages", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn();
  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });
  const render = (suggestedFields: Array<"jdLanguages" | "languageRequirements">) =>
    act(() =>
      root.render(<MissingInformation opportunityId={opportunityId} facts={[]} history={[]} tierLabels={[]} needsReview suggestedFields={suggestedFields} />),
    );
  const click = async (text: string) => act(async () => [...container.querySelectorAll("button")].find((button) => button.textContent === text)!.click());

  it("fills requirement rows from a lossless suggestion and confirms them", async () => {
    render(["languageRequirements"]);
    await click("Add missing information");
    const facts = readLanguageFacts({ description: "Requirements\nGerman at C1 level is required. You will support enterprise customers through onboarding.", observedAt: null });
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements, persisted: false })));
    await click("Suggest from the job description");
    expect(fetchMock.mock.calls[0]![0]).toBe(`/api/opportunities/${opportunityId}/language-suggestion`);
    expect(container.querySelector("[role=status]")!.textContent).toContain("nothing is saved until you confirm");
    const row = container.querySelector(".language-requirement-row")!;
    expect(row.querySelector<HTMLSelectElement>("select")!.value).toBe("de");
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ facts: [], history: [], triage: null })));
    await click("Save and re-run triage");
    const body = JSON.parse(String((fetchMock.mock.calls[1]![1] as RequestInit).body));
    expect(body.fieldName).toBe("languageRequirements");
    expect(body.value).toEqual({ none: false, requirements: [{ language: "de", strength: "REQUIRED", native: false, proficiency: { scale: "CEFR", level: "C1" }, modality: "ANY" }] });
  });

  it("confirms nested alternatives as read instead of flattening them", async () => {
    render(["languageRequirements"]);
    await click("Add missing information");
    const facts = readLanguageFacts({ description: "Requirements\nFluent English or German is required for this customer-facing role. You will run onboarding for enterprise accounts.", observedAt: null });
    expect(facts.languageRequirements.expression?.type).not.toBe("UNCERTAIN");
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements, persisted: false })));
    await click("Suggest from the job description");
    expect(container.querySelector("[data-testid=confirmed-expression]")!.textContent).toContain(" or ");
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ facts: [], history: [], triage: null })));
    await click("Save and re-run triage");
    const body = JSON.parse(String((fetchMock.mock.calls[1]![1] as RequestInit).body));
    expect(body.value.requirements).toEqual([]);
    expect(confirmedFactInputSchema.safeParse(body).success).toBe(true);
  });
});
