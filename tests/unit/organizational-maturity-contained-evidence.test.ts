// Organizational Maturity v8: contained impact evidence (December 1, 2026).
// Live acceptance (evaluation 17f1f97b) failed with
// ORGANIZATIONAL_MATURITY_IMPACT_EVIDENCE_INVALID: the v7 provider schema let
// an assessment's evidence and its impact evidence be chosen independently,
// and the converter (correctly) rejects impact evidence outside the
// assessment's own evidence. The exact rejected live response was not
// retained, so these tests reproduce the demonstrated contract gap with
// synthetic responses (as the Codex diagnostic did: assessment e1, impact
// e2), not the live response itself.
import { z } from "zod";
import { describe, expect, it } from "vitest";
import {
  createSemanticOrganizationalMaturityContainedTransportSchema,
  createSemanticOrganizationalMaturityTransportSchema,
  customerSuccessOrganizationalMaturityHistoricalPromptVersions,
  customerSuccessOrganizationalMaturityPromptVersion,
  organizationalMaturityContainedTransportAsTransport,
  organizationalMaturityRelationshipCatalog,
  organizationalMaturitySemanticInstructions,
  responsibilityAreas,
  semanticOrganizationalMaturityContainedTransportSchema,
  semanticOrganizationalMaturityFromTransport,
  semanticOrganizationalMaturityTransportSchema,
} from "@ai-career/customer-success";

const available = ["e1", "e2", "e3", "team"].map((referenceId) => ({ referenceId, sourceType: "MANUAL" }));
const responsibilities = {
  areas: Object.fromEntries(responsibilityAreas.map((area) => [area, { prominence: "UNKNOWN", ownership: "UNKNOWN", evidenceReferences: [] }])),
  other: [],
} as never;
const noCatalog = organizationalMaturityRelationshipCatalog({ functions: {} } as never, available as never);
const salesCatalog = organizationalMaturityRelationshipCatalog(
  { functions: { sales: { relationship: "COLLABORATES", evidenceReferences: ["team"] } } } as never,
  available as never,
);

const neutral = (additional = ["e1"]) => ({ impact: "NEUTRAL" as const, finding: null, affirmativeEvidenceReferences: [] as string[], additionalEvidenceReferences: additional });
const positive = (affirmative = ["e1"], additional: string[] = []) => ({ impact: "SUPPORTED_POSITIVE" as const, finding: "A supported strength.", affirmativeEvidenceReferences: affirmative, additionalEvidenceReferences: additional });
const weakness = (affirmative = ["e1"], additional: string[] = []) => ({ impact: "SUPPORTED_WEAKNESS" as const, finding: "A supported weakness.", affirmativeEvidenceReferences: affirmative, additionalEvidenceReferences: additional });
const unknown = (code: string) => ({ code, description: "Not resolved.", materiality: "Completeness is reduced.", evidenceReferences: [] as string[] });
const dimension = (semanticImpact: ReturnType<typeof neutral | typeof positive | typeof weakness> = neutral()) => ({
  evidenceState: "SUPPORTED_PRESENT" as const,
  conclusion: "The boundary is supported.",
  semanticImpact,
  unknowns: [] as ReturnType<typeof unknown>[],
});
const notEstablished = (code: string) => ({
  evidenceState: "NOT_ESTABLISHED" as const,
  conclusion: null,
  evidenceReferences: [] as string[],
  semanticImpact: { impact: "NOT_ESTABLISHED" as const, finding: null, affirmativeEvidenceReferences: [] as string[] },
  unknowns: [unknown(code)],
});

function contained() {
  return {
    score: 70,
    scoreExplanation: "The holistic assessment is supported.",
    scoreEvidenceReferences: ["e1"],
    existingCustomerSuccessFunction: {
      classification: "ESTABLISHED" as const,
      explanation: "An established function is supported.",
      semanticImpact: positive(["e1"], ["e3"]) as ReturnType<typeof positive | typeof weakness | typeof neutral>,
      unknowns: [] as ReturnType<typeof unknown>[],
    },
    customerOperatingModel: {
      classification: "ADOPTION_FOCUSED" as const,
      explanation: "Adoption focused.",
      substantialPatterns: ["ADOPTION_FOCUSED" as const],
      semanticImpact: neutral(["e2"]) as ReturnType<typeof positive | typeof weakness | typeof neutral>,
      unknowns: [] as ReturnType<typeof unknown>[],
    },
    ownershipAndCrossFunctionalDesign: {
      summary: "Bounded.",
      roleBoundaries: dimension() as ReturnType<typeof dimension> | ReturnType<typeof notEstablished>,
      teamBoundaries: notEstablished("team-boundaries-unknown") as ReturnType<typeof dimension> | ReturnType<typeof notEstablished>,
      handoffs: dimension(weakness(["e2"])) as ReturnType<typeof dimension> | ReturnType<typeof notEstablished>,
      sharedOwnership: dimension(),
      crossFunctionalRelationships: notEstablished("relationships-unknown") as ReturnType<typeof dimension> | ReturnType<typeof notEstablished>,
      unrelatedResponsibilities: dimension(),
      scopeCreep: dimension(),
      multipleJobsCombined: dimension(),
      unrealisticOwnership: dimension(),
      evidenceReferences: ["e1"],
    },
    summary: "Supported structure.",
    evidenceReferences: ["e1"],
    contradictions: [],
  };
}

const convert = (value: unknown, catalog = noCatalog) =>
  semanticOrganizationalMaturityFromTransport(value, available as never, responsibilities, catalog);
const failureCode = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return { code: (error as { code?: string }).code, retryable: (error as { retryable?: boolean }).retryable };
  }
  return null;
};

describe("Organizational Maturity v8: contained impact evidence", () => {
  it("is the production prompt version; v7 stays historical", () => {
    expect(customerSuccessOrganizationalMaturityPromptVersion).toBe("cs-organizational-maturity-v8");
    expect(customerSuccessOrganizationalMaturityHistoricalPromptVersions).toEqual(["cs-organizational-maturity-v7"]);
    expect(organizationalMaturitySemanticInstructions).toContain("Together they are that assessment's complete evidence");
  });

  it("valid contained impact evidence: the assessment's evidence is exactly what its impact cites", () => {
    const schema = createSemanticOrganizationalMaturityContainedTransportSchema(responsibilities, noCatalog);
    const domain = convert(schema.parse(contained()));
    expect(domain.existingCustomerSuccessFunction.evidenceReferences).toEqual(["e1", "e3"]);
    expect(domain.customerOperatingModel.evidenceReferences).toEqual(["e2"]);
    expect(domain.ownershipAndCrossFunctionalDesign.handoffs).toEqual({ conclusion: "The boundary is supported.", unknown: false, evidenceReferences: ["e2"] });
    expect(domain.positiveSignals).toEqual([{ finding: "A supported strength.", evidenceReferences: ["e1"] }]);
    expect(domain.weakSignals).toEqual([{ finding: "A supported weakness.", evidenceReferences: ["e2"] }]);
  });

  it("converts to the same domain result as the equivalent v7 transport", () => {
    const v8 = contained();
    const v7 = organizationalMaturityContainedTransportAsTransport(semanticOrganizationalMaturityContainedTransportSchema.parse(v8));
    expect(semanticOrganizationalMaturityTransportSchema.safeParse(v7).success).toBe(true);
    expect(convert(v8)).toEqual(convert(v7));
  });

  it("the provider grammar cannot express impact evidence outside its assessment (the live failure class)", () => {
    // v7 could: assessment e1, impact e2 (Codex's offline reproduction).
    const v7 = organizationalMaturityContainedTransportAsTransport(semanticOrganizationalMaturityContainedTransportSchema.parse(contained())) as Record<string, any>;
    v7.existingCustomerSuccessFunction = {
      ...v7.existingCustomerSuccessFunction,
      evidenceReferences: ["e1"],
      semanticImpact: { impact: "SUPPORTED_POSITIVE", finding: "A supported strength.", affirmativeEvidenceReferences: ["e2"] },
    };
    expect(createSemanticOrganizationalMaturityTransportSchema(responsibilities, noCatalog).safeParse(v7).success).toBe(true);
    expect(failureCode(() => convert(v7))).toEqual({ code: "ORGANIZATIONAL_MATURITY_IMPACT_EVIDENCE_INVALID", retryable: false });
    // v8 has no separate assessment evidence list to disagree with.
    const v8Schema = createSemanticOrganizationalMaturityContainedTransportSchema(responsibilities, noCatalog);
    const withSeparateList = contained() as Record<string, any>;
    withSeparateList.existingCustomerSuccessFunction = { ...withSeparateList.existingCustomerSuccessFunction, evidenceReferences: ["e1"] };
    expect(v8Schema.safeParse(withSeparateList).success).toBe(false);
    const json = JSON.stringify(z.toJSONSchema(v8Schema, { unrepresentable: "any" }));
    const known = z.toJSONSchema(v8Schema, { unrepresentable: "any" }) as any;
    const knownFunction = known.properties.existingCustomerSuccessFunction.anyOf[0];
    expect(Object.keys(knownFunction.properties).sort()).toEqual(["classification", "explanation", "semanticImpact", "unknowns"]);
    expect(json).toContain("additionalEvidenceReferences");
  });

  it("impact evidence that belongs to another assessment stays with the assessment that cites it; nothing is moved or invented", () => {
    // e2 is the operating model's evidence. Citing it as the CS function's
    // impact evidence makes it (explicitly) the CS function's evidence too;
    // the operating model keeps its own.
    const value = contained();
    value.existingCustomerSuccessFunction.semanticImpact = positive(["e2"]);
    const domain = convert(value);
    expect(domain.existingCustomerSuccessFunction.evidenceReferences).toEqual(["e2"]);
    expect(domain.customerOperatingModel.evidenceReferences).toEqual(["e2"]);
    expect(domain.positiveSignals).toEqual([{ finding: "A supported strength.", evidenceReferences: ["e2"] }]);
  });

  it("a nonexistent reference fails closed (unavailable evidence), with no substitution", () => {
    for (const mutate of [
      (value: ReturnType<typeof contained>) => { value.existingCustomerSuccessFunction.semanticImpact = positive(["missing"]); },
      (value: ReturnType<typeof contained>) => { value.customerOperatingModel.semanticImpact = neutral(["missing"]); },
      (value: ReturnType<typeof contained>) => { value.ownershipAndCrossFunctionalDesign.handoffs = dimension(weakness(["e2"], ["missing"])); },
    ]) {
      const value = contained();
      mutate(value);
      expect(failureCode(() => convert(value))).toEqual({ code: "ORGANIZATIONAL_MATURITY_EVIDENCE_INVALID", retryable: false });
    }
  });

  it("empty and Unknown cases: supported impacts need affirmative evidence, neutral needs support but no impact evidence, not-established stays Unknown", () => {
    const schema = createSemanticOrganizationalMaturityContainedTransportSchema(responsibilities, noCatalog);
    const reject = (mutate: (value: ReturnType<typeof contained>) => void) => {
      const value = contained();
      mutate(value);
      expect(schema.safeParse(value).success).toBe(false);
    };
    reject((value) => { value.existingCustomerSuccessFunction.semanticImpact = positive([], ["e1"]); });
    reject((value) => { value.ownershipAndCrossFunctionalDesign.handoffs = dimension(weakness([], ["e2"])); });
    reject((value) => { value.customerOperatingModel.semanticImpact = neutral([]); });
    reject((value) => { value.customerOperatingModel.semanticImpact = { ...neutral(["e2"]), affirmativeEvidenceReferences: ["e2"] }; });
    // A not-established assessment keeps the v7 shape: no impact evidence,
    // at least one contextual Unknown.
    reject((value) => { value.ownershipAndCrossFunctionalDesign.teamBoundaries = { ...notEstablished("x"), unknowns: [] }; });
    const domain = convert(schema.parse(contained()));
    expect(domain.ownershipAndCrossFunctionalDesign.teamBoundaries).toEqual({ conclusion: null, unknown: true, evidenceReferences: [] });
    expect(domain.unknowns.map((item) => item.code)).toContain("team-boundaries-unknown");
    // Even past the provider grammar (a provider that ignored minItems, and
    // the executor's schema validation), the converter still fails closed.
    const unchecked = contained();
    unchecked.existingCustomerSuccessFunction.semanticImpact = positive([], ["e1"]);
    expect(() => convert(unchecked)).toThrow();
  });

  it("the catalog-bound relationship dimension accepts only catalog references in its impact", () => {
    const schema = createSemanticOrganizationalMaturityContainedTransportSchema(responsibilities, salesCatalog);
    const relationship = (semanticImpact: ReturnType<typeof neutral | typeof positive>) => {
      const value = contained();
      value.ownershipAndCrossFunctionalDesign.crossFunctionalRelationships = {
        evidenceState: "SUPPORTED_PRESENT",
        conclusion: "Cross-functional relationships: collaborates with Sales.",
        semanticImpact,
        unknowns: [],
      } as never;
      return value;
    };
    expect(schema.safeParse(relationship(neutral(["team"]))).success).toBe(true);
    expect(schema.safeParse(relationship(positive(["e1"]))).success).toBe(false);
    expect(schema.safeParse(relationship(neutral(["e1"]))).success).toBe(false);
    const domain = convert(schema.parse(relationship(positive(["team"]))), salesCatalog);
    expect(domain.ownershipAndCrossFunctionalDesign.crossFunctionalRelationships.evidenceReferences).toEqual(["team"]);
    expect(domain.positiveSignals).toContainEqual({ finding: "A supported strength.", evidenceReferences: ["team"] });
  });

  it("introduces no JSON Schema keyword the production provider schema did not already use", () => {
    const keywords = (schema: unknown) => {
      const found = new Set<string>();
      const walk = (node: unknown, parentKey?: string) => {
        if (Array.isArray(node)) return node.forEach((item) => walk(item));
        if (!node || typeof node !== "object") return;
        for (const [key, child] of Object.entries(node)) {
          if (parentKey !== "properties" && parentKey !== "$defs") found.add(key);
          walk(child, key);
        }
      };
      walk(schema);
      return found;
    };
    const v7 = keywords(z.toJSONSchema(createSemanticOrganizationalMaturityTransportSchema(responsibilities, salesCatalog), { unrepresentable: "any" }));
    const v8 = keywords(z.toJSONSchema(createSemanticOrganizationalMaturityContainedTransportSchema(responsibilities, salesCatalog), { unrepresentable: "any" }));
    expect([...v8].filter((keyword) => !v7.has(keyword))).toEqual([]);
  });

  it("historical v7 transports still convert, and still fail closed on uncontained impact evidence", () => {
    const v7 = organizationalMaturityContainedTransportAsTransport(semanticOrganizationalMaturityContainedTransportSchema.parse(contained()));
    expect(convert(v7).existingCustomerSuccessFunction.evidenceReferences).toEqual(["e1", "e3"]);
    const outside = structuredClone(v7) as Record<string, any>;
    outside.ownershipAndCrossFunctionalDesign.handoffs.semanticImpact.affirmativeEvidenceReferences = ["e1"];
    expect(failureCode(() => convert(outside))).toEqual({ code: "ORGANIZATIONAL_MATURITY_IMPACT_EVIDENCE_INVALID", retryable: false });
  });
});
