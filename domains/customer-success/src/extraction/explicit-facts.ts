import { evaluatedSource, type CoreEvaluationContext } from "@ai-career/evaluation";
import type { EvidenceRecordDraft } from "@ai-career/evidence";
import { parseCompensation, readJobTextFacts } from "@ai-career/normalization";
import { geographyCountryNames, scanGeography } from "@ai-career/core";
import type {
  CustomerSuccessDomainData,
} from "../evaluator";
import {
  deterministicRequirementCriterionId,
  type CustomerSuccessJdReconstruction,
} from "../schemas/maps";

type ExplicitFacts = Pick<
  CustomerSuccessJdReconstruction,
  "location" | "salary" | "travel"
> & {
  requirements: CustomerSuccessJdReconstruction["requirements"];
  evidence: EvidenceRecordDraft[];
};

function sourceContext(context: CoreEvaluationContext<CustomerSuccessDomainData>) {
  // The source version this evaluation evaluates (never a position in the
  // list of every stored version).
  const source = evaluatedSource(context);
  const descriptionProvenance = context.provenance.find(
    (item) => item.fieldName === "jobDescription",
  );
  return { source, descriptionProvenance };
}

function evidence(input: {
  context: CoreEvaluationContext<CustomerSuccessDomainData>;
  referenceId: string;
  criterionId: string;
  claim: string;
  sourceField: string;
  sourceText: string;
  provenanceFieldName?: string;
  provenance?: CoreEvaluationContext<CustomerSuccessDomainData>["provenance"][number] | null;
  origin?: EvidenceRecordDraft["origin"];
}): EvidenceRecordDraft {
  const { source, descriptionProvenance } = sourceContext(input.context);
  const fieldProvenance =
    input.provenance ??
    (input.provenanceFieldName
      ? input.context.provenance.find(
          (item) => item.fieldName === input.provenanceFieldName,
        )
      : null);
  return {
    referenceId: input.referenceId,
    criterionId: input.criterionId,
    claim: input.claim,
    sourceType: source?.sourceType ?? "MANUAL",
    sourceRecordId: fieldProvenance?.sourceRecordId ?? source?.id ?? null,
    provenanceId: fieldProvenance?.id ?? descriptionProvenance?.id ?? null,
    sourceField: fieldProvenance?.sourceField ?? input.sourceField,
    sourceReference:
      fieldProvenance?.sourceReference ??
      source?.sourceUrl ??
      "manual-submission",
    sourceText: fieldProvenance?.sourceText ?? input.sourceText,
    evidenceType: "EXPLICIT_JOB_FACT",
    origin: input.origin ?? "EXPLICIT",
    evidenceLevel: "CONFIRMED",
    collectedAt: null,
  };
}

function parseSalary(
  context: CoreEvaluationContext<CustomerSuccessDomainData>,
  text: string,
): Pick<ExplicitFacts, "salary" | "evidence"> {
  const supplied = context.opportunity.salaryText;
  const candidate = supplied ?? text;
  const competitive = /\bcompetitive (?:salary|compensation|pay)\b/i.test(candidate);
  const fallback =
    context.opportunity.salaryMin === null &&
    context.opportunity.salaryMax === null &&
    context.opportunity.currency === null
      ? parseCompensation(candidate, null)
      : null;
  const minimum = context.opportunity.salaryMin ?? fallback?.minimum ?? null;
  const maximum = context.opportunity.salaryMax ?? fallback?.maximum ?? null;
  const currency = context.opportunity.currency ?? fallback?.currency ?? null;
  if (minimum === null && maximum === null && competitive) {
    const item = evidence({
      context,
      referenceId: "salary-competitive",
      criterionId: "salary",
      claim: "The job describes compensation only as competitive.",
      sourceField: supplied ? "salaryText" : "jobDescription",
      sourceText: supplied ?? "Competitive salary",
    });
    return {
      salary: {
        minimum: null,
        maximum: null,
        currency: null,
        disclosure: "COMPETITIVE",
        evidenceReferences: [item.referenceId],
      },
      evidence: [item],
    };
  }
  if (minimum === null && maximum === null) {
    return {
      salary: {
        minimum: null,
        maximum: null,
        currency: null,
        disclosure: "UNDISCLOSED",
        evidenceReferences: [],
      },
      evidence: [],
    };
  }
  const sourceText = supplied ?? candidate;
  const item = evidence({
    context,
    referenceId: "salary-disclosed",
    criterionId: "salary",
    claim: `The normalized annual salary is ${minimum ?? "Unknown"} to ${maximum ?? "Unknown"} ${currency ?? "with Unknown currency"}.`,
    sourceField: supplied ? "salaryText" : "jobDescription",
    sourceText,
    provenanceFieldName:
      minimum !== null ? "salaryMin" : maximum !== null ? "salaryMax" : undefined,
    origin: "DERIVED",
  });
  const currencyProvenance = context.provenance.find(
    (provenance) => provenance.fieldName === "currency",
  );
  const currencyEvidence =
    currency !== null && currencyProvenance
      ? evidence({
          context,
          referenceId: "salary-currency-normalized",
          criterionId: "salary",
          claim: `The normalized salary currency is ${currency}.`,
          sourceField: currencyProvenance.sourceField,
          sourceText: currencyProvenance.sourceText ?? currency,
          provenance: currencyProvenance,
          origin:
            currencyProvenance.kind === "DIRECT" ? "EXPLICIT" : "DERIVED",
        })
      : null;
  const basis = context.opportunity.compensationBasis;
  const basisProvenance = context.provenance.find(
    (provenance) => provenance.fieldName === "compensationBasis",
  );
  const basisEvidence =
    basis !== null
      ? evidence({
          context,
          referenceId: "salary-compensation-basis",
          criterionId: "salary",
          claim: `The normalized compensation basis is ${basis}.`,
          sourceField: basisProvenance?.sourceField ?? "compensationBasis",
          sourceText: basisProvenance?.sourceText ?? supplied ?? sourceText,
          provenance: basisProvenance,
          origin:
            basisProvenance?.kind === "DIRECT" ? "EXPLICIT" : "DERIVED",
        })
      : null;
  const evidenceRecords = [item, currencyEvidence, basisEvidence].filter(
    (record): record is EvidenceRecordDraft => record !== null,
  );
  return {
    salary: {
      minimum,
      maximum,
      currency,
      disclosure: "DISCLOSED",
      evidenceReferences: evidenceRecords.map((record) => record.referenceId),
    },
    evidence: evidenceRecords,
  };
}

function residencyEvidence(
  context: CoreEvaluationContext<CustomerSuccessDomainData>,
): EvidenceRecordDraft[] {
  const requirement = context.opportunity.residencyRequirement;
  if (requirement == null) return [];
  const residencyRegions = context.opportunity.residencyRegions ?? [];
  const provenance = context.provenance.filter((item) =>
    ["residencyRequirement", "residencyRegions"].includes(item.fieldName),
  );
  const candidates = provenance.length > 0 ? provenance : [null];
  return candidates.map((item, index) =>
    evidence({
      context,
      referenceId: `residency-normalized-${index + 1}`,
      criterionId: "residency",
      claim: `The normalized residency policy is ${requirement}; eligible regions are ${residencyRegions.join(", ") || "not stated"}.`,
      sourceField: item?.sourceField ?? "residencyRequirement",
      sourceText:
        item?.sourceText ??
        context.opportunity.location ??
        context.opportunity.jobDescription ??
        requirement,
      provenance: item,
      origin: item?.kind === "DIRECT" ? "EXPLICIT" : "DERIVED",
    }),
  );
}

function matchingSentence(text: string, pattern: RegExp): string | null {
  return (
    text
      .split(/(?<=[.!?])\s+|\r?\n/)
      .map((part) => part.trim())
      .find((part) => pattern.test(part)) ?? null
  );
}

// Explicit job-level geographic restrictions (November 30, 2026): "Full-time,
// remote within the United States", "US-remote", "Remote (US)", "Remote -
// Canada", "open to candidates located in the UK", "you must live in
// Germany". The place must read as countries (or parts of one); a city, a
// region such as "Europe" or anything ambiguous establishes nothing.
// Headquarters, offices, company-wide remote policies and prior remote
// experience are never read as a restriction on the candidate.
const restrictionPlace = "([^.,;:\\n()|]{2,48})";
const restrictionPatterns = [
  new RegExp(`\\bremote\\b(?:\\s+(?:role|position|job|opportunity))?\\s*,?\\s*(?:within|in|from|across|throughout)\\s+(?:the\\s+)?${restrictionPlace}`, "gi"),
  /\b(u\.?s\.?a?|united states|canada|uk|united kingdom)[- ]remote\b/gi,
  new RegExp(`\\bremote\\s*(?:[-–—,]\\s*|\\(\\s*)${restrictionPlace}`, "gi"),
  new RegExp(`\\b(?:open|available)\\s+(?:only\\s+)?to\\s+(?:candidates|applicants|residents)\\s+(?:who\\s+(?:live|reside)\\s+|located\\s+|based\\s+|living\\s+|residing\\s+)?in\\s+(?:the\\s+)?${restrictionPlace}`, "gi"),
  new RegExp(`\\b(?:candidates|applicants|you)\\s+must\\s+(?:live|reside|be\\s+located|be\\s+based)\\s+in\\s+(?:the\\s+)?${restrictionPlace}`, "gi"),
];
// Context that makes a sentence's place not a candidate restriction.
const notCandidateRestriction = /\b(?:headquarter(?:s|ed)?|hq|offices?|experience|previously|prior|worked|history|customers|clients)\b/i;

const countryNameOf = (code: string) =>
  code.startsWith("US-") ? geographyCountryNames.US! : geographyCountryNames[code] ?? null;

// The countries a stated place names, or null when it names none, names a
// non-country region, or is ambiguous.
function restrictionCountries(place: string): string[] | null {
  const scanned = scanGeography(place);
  if (scanned.ambiguous || scanned.codes.length === 0) return null;
  const names = scanned.codes.map(countryNameOf);
  if (names.some((name) => name === null)) return null;
  return [...new Set(names as string[])];
}

function statedCountryRestrictions(combined: string): { countries: string[]; sourceText: string | null } {
  const countries = new Set<string>();
  let sourceText: string | null = null;
  for (const sentence of combined.split(/(?<=[.!?])\s+|\r?\n/).map((part) => part.trim()).filter(Boolean)) {
    for (const pattern of restrictionPatterns) {
      pattern.lastIndex = 0;
      for (const match of sentence.matchAll(pattern)) {
        if (notCandidateRestriction.test(sentence.slice(0, match.index))) continue;
        const named = restrictionCountries(match[1] ?? "");
        if (!named) continue;
        named.forEach((name) => countries.add(name));
        sourceText ??= sentence;
      }
    }
  }
  return { countries: [...countries], sourceText };
}

// The countries the version-bound normalized residency facts establish
// (released evaluator input), or none when they are unknown or name a
// non-country region.
function normalizedCountryRestrictions(context: CoreEvaluationContext<CustomerSuccessDomainData>): string[] {
  const requirement = context.opportunity.residencyRequirement;
  const regions = context.opportunity.residencyRegions ?? [];
  if (requirement == null) return [];
  if (regions.length === 0) return requirement === "US_REQUIRED" ? [geographyCountryNames.US!] : [];
  const names = regions.map(countryNameOf);
  if (names.some((name) => name === null)) return [];
  return [...new Set(names as string[])];
}

// A sentence that mentions on-site or in-office presence without making it a
// condition of the role: optional or occasional attendance, visits, events,
// perks (December 1, 2026). "Office visits are optional", "quarterly on-site
// team gatherings" and "in-office lunches" state no on-site arrangement.
const optionalOrIncidentalAttendance =
  /\b(?:optional(?:ly)?|not required|if you (?:want|wish|like|prefer)|whenever you (?:want|like|wish)|occasional(?:ly)?|visits?|gatherings?|events?|off-?sites?|retreats?|meet-?ups?|lunch(?:es)?|perks?|celebrations?|social)\b/i;

const arrangementPreference = ["REMOTE", "HYBRID", "ONSITE"] as const;

// The role's work arrangement (December 1, 2026; cs-rules-v1.4). The shared
// job-text reader normalization uses decides first, on the bound version's
// own text, title and stated location: it reads what the posting says of the
// position (an optional office is not on-site, office attendance needs a
// flexibility cue to be Hybrid, statements that disagree leave it Unknown).
// Options the posting offers ("remote or hybrid") give the most flexible one.
// Only when it reads nothing does the earlier keyword reading apply, with an
// on-site or in-office mention counted only where attendance is not optional
// or incidental.
function statedWorkArrangement(
  context: CoreEvaluationContext<CustomerSuccessDomainData>,
  text: string,
  combined: string,
): { value: "REMOTE" | "HYBRID" | "ONSITE" | "UNKNOWN"; sourceText: string | null } {
  const facts = readJobTextFacts({
    text,
    title: context.opportunity.title ?? null,
    location: context.opportunity.location ?? null,
  });
  if (facts.remoteStatus) return { value: facts.remoteStatus.value, sourceText: facts.remoteStatus.sourceText };
  const options = facts.workArrangements?.value ?? [];
  const preferred = arrangementPreference.find((value) => options.includes(value));
  if (preferred) return { value: preferred, sourceText: facts.workArrangements!.sourceText };
  const sentences = combined.split(/(?<=[.!?])\s+|\r?\n/).map((part) => part.trim()).filter(Boolean);
  const hybrid = sentences.find((sentence) => /\bhybrid\b/i.test(sentence));
  if (hybrid) return { value: "HYBRID", sourceText: hybrid };
  const onsite = sentences.find(
    (sentence) => /\b(?:on[- ]site|in[- ]office)\b/i.test(sentence) && !optionalOrIncidentalAttendance.test(sentence),
  );
  if (onsite) return { value: "ONSITE", sourceText: onsite };
  const remote = sentences.find((sentence) => /\bremote\b/i.test(sentence));
  if (remote) return { value: "REMOTE", sourceText: remote };
  return { value: "UNKNOWN", sourceText: null };
}

function parseLocation(
  context: CoreEvaluationContext<CustomerSuccessDomainData>,
  text: string,
  residencyReferences: readonly string[] = [],
): Pick<ExplicitFacts, "location" | "evidence"> {
  const combined = `${context.opportunity.location ?? ""}\n${text}`;
  const sourceText = matchingSentence(
    combined,
    /remote|hybrid|on[- ]site|resid|country|time\s*zone|visa|relocat|employer of record|\bEOR\b|Deel|Oyster/i,
  );
  const arrangement = statedWorkArrangement(context, text, combined);
  const remoteStatus = arrangement.value;
  const usOnly = /(?:us|u\.s\.|united states)[ -]only|must (?:reside|be based) in (?:the )?(?:us|u\.s\.|united states)/i.test(
    combined,
  );
  const worldwide = /worldwide|anywhere in the world|international candidates (?:are )?(?:welcome|eligible)/i.test(
    combined,
  );
  const countryMatch = combined.match(
    /(?:may reside in|must reside in|must be based in|candidates? (?:located|based) in)\s+([A-Z][A-Za-z ]{2,30})/,
  );
  const timeZones = [
    ...combined.matchAll(/\b(?:EST|EDT|CST|CDT|MST|MDT|PST|PDT|UTC[+-]\d{1,2})\b/g),
  ].map((match) => match[0]);
  const item = sourceText
    ? evidence({
        context,
        referenceId: "location-facts",
        criterionId: "location",
        claim: "The job states location or work-arrangement information.",
        sourceField: "jobDescription",
        sourceText,
      })
    : null;
  // The job's country restrictions: its explicit statements, or the
  // version-bound normalized residency facts. Statements and normalized
  // facts that disagree are conservatively left Unknown (no restriction
  // established).
  const stated = statedCountryRestrictions(combined);
  const legacy = usOnly
    ? ["United States"]
    : countryMatch?.[1]
      ? restrictionCountries(countryMatch[1]) ?? [countryMatch[1].trim()]
      : [];
  const statedCountries = [...new Set([...legacy, ...stated.countries])];
  const normalizedCountries = normalizedCountryRestrictions(context);
  const conflicting =
    statedCountries.length > 0 &&
    normalizedCountries.length > 0 &&
    (statedCountries.length !== normalizedCountries.length ||
      statedCountries.some((country) => !normalizedCountries.includes(country)));
  const countryRestrictions = conflicting ? [] : statedCountries.length > 0 ? statedCountries : normalizedCountries;
  const restrictionItem =
    !item && stated.sourceText
      ? evidence({
          context,
          referenceId: "location-facts",
          criterionId: "location",
          claim: "The job states location or work-arrangement information.",
          sourceField: "jobDescription",
          sourceText: stated.sourceText,
        })
      : item;
  // The statement the work arrangement was read from, when it is not the
  // location evidence already cited (December 1, 2026).
  const arrangementItem =
    arrangement.sourceText && arrangement.sourceText !== restrictionItem?.sourceText
      ? evidence({
          context,
          referenceId: "work-arrangement",
          criterionId: "location",
          claim: `The job states its work arrangement (${arrangement.value}).`,
          sourceField: text.includes(arrangement.sourceText)
            ? "jobDescription"
            : context.opportunity.title && context.opportunity.title.includes(arrangement.sourceText)
              ? "title"
              : "location",
          sourceText: arrangement.sourceText,
        })
      : null;
  const references = [
    ...(restrictionItem ? [restrictionItem.referenceId] : []),
    ...(arrangementItem ? [arrangementItem.referenceId] : []),
    ...(!conflicting && statedCountries.length === 0 && normalizedCountries.length > 0 ? residencyReferences : []),
  ];
  return {
    location: {
      countryRestrictions,
      remoteStatus,
      timeZoneRequirements: [...new Set(timeZones)],
      internationalEligibility: worldwide
        ? "EXPLICITLY_ALLOWED"
        : usOnly
          ? "EXPLICITLY_NOT_ALLOWED"
          : "UNKNOWN",
      visaSponsorship: /visa sponsorship (?:is )?(?:available|provided)/i.test(combined)
        ? "AVAILABLE"
        : /no visa sponsorship|unable to sponsor/i.test(combined)
          ? "NOT_AVAILABLE"
          : "UNKNOWN",
      relocation: /relocation (?:is )?(?:available|provided)/i.test(combined)
        ? "AVAILABLE"
        : /relocation required/i.test(combined)
          ? "REQUIRED"
          : /no relocation/i.test(combined)
            ? "NOT_AVAILABLE"
            : "UNKNOWN",
      eor: /employer of record|\bEOR\b|\bDeel\b|\bOyster\b/i.test(combined)
        ? "AVAILABLE"
        : "UNKNOWN",
      evidenceReferences: references,
    },
    evidence: [restrictionItem, arrangementItem].filter((record): record is EvidenceRecordDraft => record !== null),
  };
}

function parseTravel(
  context: CoreEvaluationContext<CustomerSuccessDomainData>,
  text: string,
): Pick<ExplicitFacts, "travel" | "evidence"> {
  const sourceText = matchingSentence(text, /travel|on[- ]site|onsite|conference|retreat|kickoff/i);
  if (!sourceText) {
    return {
      travel: {
        statedPercentage: null,
        frequency: null,
        mandatory: null,
        scope: "UNKNOWN",
        purpose: "UNKNOWN",
        evidenceReferences: [],
      },
      evidence: [],
    };
  }
  const percentage = sourceText.match(/(\d{1,3})\s*%/);
  const purpose = /\b(?:no travel|travel (?:is )?not required|zero travel)\b/i.test(
    sourceText,
  )
    ? "NONE"
    : /field travel|territory travel/i.test(sourceText)
      ? "FIELD_TRAVEL"
      : /customer|client/i.test(sourceText)
        ? "CUSTOMER_ONSITE"
        : /retreat|kickoff|team gathering|company meeting/i.test(sourceText)
          ? "COMPANY_EVENT"
          : /conference/i.test(sourceText)
            ? "CONFERENCE"
            : "OTHER";
  const frequency = sourceText.match(
    /\b(weekly|monthly|quarterly|annually|annual|occasionally|occasional|rare|infrequent|frequent|recurring)\b/i,
  )?.[1] ?? null;
  const item = evidence({
    context,
    referenceId: "travel-facts",
    criterionId: "travel",
    claim: "The job states a travel expectation.",
    sourceField: "jobDescription",
    sourceText,
  });
  return {
    travel: {
      statedPercentage: percentage?.[1] ? Number(percentage[1]) : null,
      frequency,
      mandatory:
        purpose === "NONE"
          ? false
          : /required|must|will travel|travel is expected/i.test(sourceText)
            ? true
            : /optional/i.test(sourceText)
              ? false
              : null,
      scope: /domestic and international|international and domestic/i.test(sourceText)
        ? "BOTH"
        : /international/i.test(sourceText)
          ? "INTERNATIONAL"
          : /domestic/i.test(sourceText)
            ? "DOMESTIC"
            : "UNKNOWN",
      purpose,
      evidenceReferences: [item.referenceId],
    },
    evidence: [item],
  };
}

function requirementCategory(value: string) {
  if (/travel/i.test(value)) return "TRAVEL" as const;
  if (/location|reside|based in|time\s*zone/i.test(value)) return "LOCATION" as const;
  if (/degree|bachelor|master/i.test(value)) return "EDUCATION" as const;
  if (/certif/i.test(value)) return "CERTIFICATION" as const;
  if (/language|fluent|bilingual/i.test(value)) return "LANGUAGE" as const;
  if (/software|platform|tool|salesforce|gainsight|hubspot/i.test(value)) return "TOOL" as const;
  if (/technical|api|integration|data|analytics/i.test(value)) return "TECHNICAL_KNOWLEDGE" as const;
  if (/industry|saas|fintech|healthcare/i.test(value)) return "INDUSTRY" as const;
  if (/experience|years?/i.test(value)) return "EXPERIENCE" as const;
  return "CAPABILITY" as const;
}

// Section labels such as "Required" or "Nice to Have" match the candidate
// pattern but state no requirement. A line made only of these closed-set label
// words is a heading, not a requirement.
const requirementLabelWords = new Set([
  "required",
  "requirements",
  "preferred",
  "ideal",
  "ideally",
  "nice",
  "to",
  "have",
  "must",
  "qualifications",
  "bonus",
]);

function isRequirementLabel(value: string) {
  const words = value.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  return words.length > 0 && words.every((word) => requirementLabelWords.has(word));
}

function parseRequirements(
  context: CoreEvaluationContext<CustomerSuccessDomainData>,
  text: string,
): Pick<ExplicitFacts, "requirements" | "evidence"> {
  const candidates = text
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((value) => value.replace(/^[-*•]\s*/, "").trim())
    .filter(
      (value) =>
        value.length >= 8 &&
        !isRequirementLabel(value) &&
        /\brequired\b|\bmust have\b|\bpreferred\b|\bideal(?:ly)?\b|nice to have|\d+(?:\s*(?:-|–|—|to)\s*\d+)?\+?\s+years? of experience/i.test(
          value,
        ),
    );
  const requirements: ExplicitFacts["requirements"] = [];
  const evidenceItems: EvidenceRecordDraft[] = [];
  for (const [index, candidate] of candidates.entries()) {
    const strength = /nice to have/i.test(candidate)
      ? "NICE_TO_HAVE"
      : /\bpreferred\b/i.test(candidate)
        ? "PREFERRED"
        : /\bideal(?:ly)?\b/i.test(candidate)
          ? "IDEAL"
          : /\brequired\b|\bmust have\b/i.test(candidate)
            ? "REQUIRED"
            : "AMBIGUOUS";
    const referenceId = `requirement-${index + 1}`;
    const item = evidence({
      context,
      referenceId,
      criterionId: deterministicRequirementCriterionId,
      claim: "The job states a candidate requirement.",
      sourceField: "jobDescription",
      sourceText: candidate,
    });
    evidenceItems.push(item);
    const yearsRange = candidate.match(
      /(\d+)\s*(?:-|–|—|to)\s*(\d+)(\+)?\s+years?/i,
    );
    const singleYears = candidate.match(/(\d+)(\+)?\s+years?/i);
    const minimumYears = yearsRange?.[1] ?? singleYears?.[1];
    const maximumYears = yearsRange?.[2] ?? null;
    const openEnded = Boolean(yearsRange?.[3] ?? singleYears?.[2]);
    requirements.push({
      requirement: candidate,
      category: requirementCategory(candidate),
      strength,
      statedYears: minimumYears ? Number(minimumYears) : null,
      statedYearsMaximum: maximumYears ? Number(maximumYears) : null,
      statedYearsOpenEnded: openEnded,
      experienceSpecificity: /customer success/i.test(candidate)
        ? "Customer Success"
        : /experience/i.test(candidate)
          ? "Experience area stated in source text"
          : null,
      // Deterministic extraction asserts no experience-level or startup
      // semantics.
      requiresStartupExperience: false,
      evidenceReferences: [referenceId],
      ambiguity: {
        isAmbiguous: strength === "AMBIGUOUS",
        explanation:
          strength === "AMBIGUOUS"
            ? "The source states experience but does not label its strength."
            : null,
      },
    });
  }
  return { requirements, evidence: evidenceItems };
}

export function extractExplicitCustomerSuccessFacts(
  context: CoreEvaluationContext<CustomerSuccessDomainData>,
  text: string,
): ExplicitFacts {
  const salary = parseSalary(context, text);
  const residency = residencyEvidence(context);
  const location = parseLocation(context, text, residency.map((record) => record.referenceId));
  const travel = parseTravel(context, text);
  const requirements = parseRequirements(context, text);
  return {
    salary: salary.salary,
    location: location.location,
    travel: travel.travel,
    requirements: requirements.requirements,
    evidence: [
      ...salary.evidence,
      ...residency,
      ...location.evidence,
      ...travel.evidence,
      ...requirements.evidence,
    ],
  };
}
