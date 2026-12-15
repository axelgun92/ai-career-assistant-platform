import {
  isAssessedJdLanguage,
  isAssessedLanguageRequirements,
  languageName,
  proficiencyLevelLabels,
  type AssessedLanguageRequirements,
  type LanguageRequirementNode,
} from "@ai-career/core";

// Plain-text renderings of the profile-independent language facts for the
// opportunity page (Language Eligibility Plan §3.7). `{}` is "Not assessed",
// which is distinct from any compatibility statement.

const coverageText: Record<string, string> = { COMPLETE: "complete version", PARTIAL: "partial", INCIDENTAL: "incidental" };
const stateText: Record<string, string | null> = {
  CONFIDENT: null,
  AMBIGUOUS: "language could not be told apart from a closely related one",
  MIXED: "mixed languages",
  UNRECOGNIZED: "language not recognized",
  UNCERTAIN: "detection uncertain",
  INSUFFICIENT: "too little text to detect the language reliably",
};
const roleText: Record<string, string> = { RESPONSIBILITIES: "responsibilities", QUALIFICATIONS: "qualifications" };

export function formatJdLanguage(value: unknown): string {
  if (!isAssessedJdLanguage(value)) return "Not assessed";
  const languages = value.languages.map((language) => {
    const name =
      language.code === "und"
        ? "Unrecognized language"
        : language.alternatives.length
          ? `Could be ${[language.code, ...language.alternatives].map(languageName).join(" or ")}`
          : languageName(language.code);
    const roles = language.roles.length ? `, covers ${language.roles.map((role) => roleText[role]).join(" and ")}` : "";
    return `${name} (${coverageText[language.coverage] ?? language.coverage}${roles})`;
  });
  const parts = [languages.length ? languages.join("; ") : "No substantive text"];
  if (stateText[value.state]) parts.push(`(${stateText[value.state]})`);
  if (value.structuredPostingLanguage) {
    parts.push(
      `· the listing states ${languageName(value.structuredPostingLanguage)}${value.structuredDisagreement ? ", which the text does not confirm" : ""}`,
    );
  }
  return parts.join(" ");
}

const strengthText: Record<string, string> = { REQUIRED: "required", PREFERRED: "preferred", OPTIONAL: "optional", NOT_REQUIRED: "not required" };
const modalityText: Record<string, string | null> = { ANY: null, WRITTEN: "written", SPOKEN: "spoken", BOTH: "written and spoken" };
const uncertainText: Record<string, string> = {
  UNPARSED: "could not be read reliably",
  CONFLICT: "conflicting statements",
  AMBIGUOUS_STRENGTH: "unclear whether required or preferred",
  AMBIGUOUS_LANGUAGE: "unclear which language",
  SPEAKER_POPULATION: "a customer population that speaks the language",
  UNNAMED_LANGUAGE: "a language the posting does not name (such as “the local language”)",
  UNRESOLVED: "wording that could not be read reliably",
};

type Proficiency = Extract<LanguageRequirementNode, { type: "LANGUAGE" }>["proficiency"];
function oneLevel(proficiency: Proficiency): string | null {
  if (proficiency.source === "NATIVE_CATEGORY") return "native";
  if (proficiency.source === "UNSPECIFIED") return null;
  if (proficiency.scale && proficiency.level) {
    const label = proficiency.scale === "ILR" ? `ILR ${proficiency.level}` : (proficiencyLevelLabels[proficiency.level] ?? proficiency.level);
    return `${label}${proficiency.minimum ? " or above" : ""}`;
  }
  return proficiency.term ?? proficiency.stated;
}
// Level alternatives (reader /5) read "native or near-native".
function levelText(node: Extract<LanguageRequirementNode, { type: "LANGUAGE" }>): string | null {
  const levels = [node.proficiency, ...(node.proficiencyAlternatives ?? [])].map(oneLevel).filter((level): level is string => !!level);
  return levels.length ? [...new Set(levels)].join(" or ") : null;
}

// A condition by its scope (reader /5): the canonical target when the posting
// establishes it, else the posting's own wording.
const regionNames: Record<string, string> = { dach: "DACH", benelux: "Benelux", latam: "LATAM", emea: "EMEA", apac: "APAC", nordics: "the Nordics", cee: "Central and Eastern Europe", mena: "MENA", "north-america": "North America", iberia: "Iberia" };
const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
const scopeLabel = (target: string) =>
  target
    .split("|")
    .map((part) => {
      const [kind, value = ""] = part.split(":");
      if (kind === "population") return `${languageName(value.replace(/-speaking$/, ""))}-speaking customers`;
      if (kind === "region") return regionNames[value] ?? value;
      if (kind === "country") return countryNames.of(value.toUpperCase()) ?? value.toUpperCase();
      return value;
    })
    .join(" or ");
function conditionText(condition: NonNullable<Extract<LanguageRequirementNode, { type: "LANGUAGE" }>["condition"]>): string {
  const scope = condition.scope;
  if (scope?.established) return `, only ${scope.negated ? "unless" : "if"} assigned to ${scopeLabel(scope.target)}`;
  return `, only ${condition.text.replace(/^(only\s+)/i, "")}`;
}

function renderNode(node: LanguageRequirementNode, evidence: Map<string, string>, nested: boolean): string {
  if (node.type === "ALL_OF" || node.type === "ANY_OF") {
    const text = node.children.map((child) => renderNode(child, evidence, true)).join(node.type === "ALL_OF" ? " and " : " or ");
    return nested && node.children.length > 1 ? `(${text})` : text;
  }
  if (node.type === "UNCERTAIN") {
    const quoted = node.evidenceIds.map((id) => evidence.get(id)).find(Boolean);
    return `unclear: ${uncertainText[node.reason] ?? node.reason}${quoted ? ` — “${quoted}”` : ""}`;
  }
  if (node.type !== "LANGUAGE") return "";
  const details = [strengthText[node.strength], levelText(node), modalityText[node.modality]].filter(Boolean);
  const condition = node.condition && node.condition.sourceApplicability !== "ALWAYS" ? conditionText(node.condition) : "";
  return `${languageName(node.language)} (${details.join(", ")}${condition})`;
}

// One requirement expression in plain text (nested groups in parentheses).
export function formatRequirementExpression(node: LanguageRequirementNode): string {
  return renderNode(node, new Map(), false);
}

export function formatLanguageRequirements(value: unknown): string {
  if (!isAssessedLanguageRequirements(value)) return "Not assessed";
  const facts: AssessedLanguageRequirements = value;
  const evidence = new Map(facts.evidence.map((item) => [item.id, item.text]));
  const parts: string[] = [];
  if (facts.summary === "NONE_STATED" || !facts.expression) parts.push("None stated");
  else parts.push(`${facts.summary === "CONFLICTING" ? "Conflicting: " : facts.summary === "AMBIGUOUS" ? "Unclear: " : ""}${renderNode(facts.expression, evidence, false)}`);
  for (const note of facts.notes) {
    parts.push(
      note.kind === "COMPANY_WORKING_LANGUAGE"
        ? `Company working language: ${note.language ? languageName(note.language) : "stated"} (not a requirement of the role)`
        : `${note.reason} — not a requirement`,
    );
  }
  for (const part of facts.uninterpreted) {
    if (part.coverage === "BOILERPLATE" || part.coverage === "INCIDENTAL") continue;
    const mentions = part.mentions.languages.length ? `; it mentions ${part.mentions.languages.map(languageName).join(", ")}` : "";
    const counterpart = part.counterpartOf ? ` (a translation of the ${languageName(part.counterpartOf)} version)` : "";
    parts.push(`Text in ${part.language === "und" ? "an unrecognized language" : languageName(part.language)}${counterpart} was not interpreted${mentions}`);
  }
  return parts.join(". ");
}
