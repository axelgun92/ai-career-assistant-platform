"use client";

import { formatRequirementExpression } from "../language-facts";
import {
  allLanguages,
  languageName,
  proficiencyLevelLabels,
  proficiencyLevels,
  supportedLanguages,
  type LanguageRequirementNode,
  type ProficiencyScale,
} from "@ai-career/core";

// Language inputs shared by the confirmed-facts panel and the Work
// eligibility form (Amendment L; Language Eligibility Plan §8). A level is
// encoded as "NATIVE", "" (no level stated) or "<SCALE>:<LEVEL>"; the scale
// is kept, never converted.

export interface RequirementRow {
  language: string;
  strength: "REQUIRED" | "PREFERRED";
  level: string;
  modality: "ANY" | "WRITTEN" | "SPOKEN" | "BOTH";
}

export const emptyRequirementRow = (): RequirementRow => ({ language: "de", strength: "REQUIRED", level: "", modality: "ANY" });

const scaleNames: Record<ProficiencyScale, string> = { CEFR: "CEFR", ILR: "ILR", ILR_NAMED: "ILR (named)", ACTFL: "ACTFL" };

export const levelLabel = (scale: ProficiencyScale, level: string) =>
  scale === "CEFR" ? (proficiencyLevelLabels[level] ?? level) : scale === "ILR" ? `ILR ${level}` : (proficiencyLevelLabels[level] ?? level);

// The level options, grouped by scale, for a requirement or a profile entry.
export function LevelOptions({ withNative, withUnspecified }: { withNative: boolean; withUnspecified: boolean }) {
  return (
    <>
      {withUnspecified ? <option value="">No level stated</option> : null}
      {withNative ? <option value="NATIVE">Native or bilingual speaker</option> : null}
      {(["CEFR", "ILR_NAMED", "ILR", "ACTFL"] as const).map((scale) => (
        <optgroup key={scale} label={scaleNames[scale]}>
          {proficiencyLevels[scale].map((level) => (
            <option key={`${scale}:${level}`} value={`${scale}:${level}`}>
              {levelLabel(scale, level)}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}

export function parseLevel(value: string): { native: boolean; proficiency: { scale: ProficiencyScale; level: string } | null } {
  if (value === "NATIVE") return { native: true, proficiency: null };
  const [scale, level] = value.split(":");
  return scale && level ? { native: false, proficiency: { scale: scale as ProficiencyScale, level } } : { native: false, proficiency: null };
}

// Suggested requirements as editable rows, only when that loses nothing:
// simultaneous required or preferred languages, each with a native, scale or
// unstated level and no condition. Anything else is confirmed as read.
export function rowsFromExpression(node: LanguageRequirementNode): RequirementRow[] | null {
  // Simultaneous statements nest as groups of the same kind: flattened.
  const flat = (current: LanguageRequirementNode): LanguageRequirementNode[] => (current.type === "ALL_OF" ? current.children.flatMap(flat) : [current]);
  const leaves = flat(node);
  const rows: RequirementRow[] = [];
  for (const leaf of leaves) {
    // Level alternatives ("native or near-native") and conditions cannot be
    // rows without losing them: confirmed as read.
    if (leaf.type !== "LANGUAGE" || leaf.condition || leaf.proficiencyAlternatives?.length || (leaf.strength !== "REQUIRED" && leaf.strength !== "PREFERRED")) return null;
    const proficiency = leaf.proficiency;
    const level =
      proficiency.source === "NATIVE_CATEGORY"
        ? "NATIVE"
        : proficiency.source === "UNSPECIFIED"
          ? ""
          : proficiency.source === "SCALE" && proficiency.scale && proficiency.level && !proficiency.minimum
            ? `${proficiency.scale}:${proficiency.level}`
            : null;
    if (level === null) return null;
    rows.push({ language: leaf.language, strength: leaf.strength, level, modality: leaf.modality });
  }
  return rows;
}

export function hasUncertainPart(node: LanguageRequirementNode): boolean {
  if (node.type === "UNCERTAIN") return true;
  return node.type === "LANGUAGE" ? false : node.children.some(hasUncertainPart);
}

export function languageRequirementsValue(none: boolean, rows: RequirementRow[], expression?: LanguageRequirementNode | null) {
  if (!none && expression) return { none: false, requirements: [], expression };
  return {
    none,
    requirements: none
      ? []
      : rows.map((row) => ({ language: row.language, strength: row.strength, ...parseLevel(row.level), modality: row.modality })),
  };
}

export function languageRequirementsDraft(value: unknown): { none: boolean; requirements: RequirementRow[]; expression: LanguageRequirementNode | null } {
  const record = (value ?? {}) as { none?: boolean; requirements?: Array<Record<string, unknown>>; expression?: LanguageRequirementNode };
  const rows = (record.requirements ?? []).map((requirement) => {
    const proficiency = requirement.proficiency as { scale: string; level: string } | null;
    return {
      language: String(requirement.language ?? "de"),
      strength: requirement.strength === "PREFERRED" ? ("PREFERRED" as const) : ("REQUIRED" as const),
      level: requirement.native === true ? "NATIVE" : proficiency ? `${proficiency.scale}:${proficiency.level}` : "",
      modality: (requirement.modality as RequirementRow["modality"]) ?? "ANY",
    };
  });
  return { none: record.none === true, requirements: rows.length ? rows : [emptyRequirementRow()], expression: record.expression ?? null };
}

const modalityText: Record<string, string> = { WRITTEN: "written", SPOKEN: "spoken", BOTH: "written and spoken" };

export function describeConfirmedLanguageRequirements(value: unknown): string {
  const record = (value ?? {}) as { none?: boolean; requirements?: Array<Record<string, unknown>>; expression?: LanguageRequirementNode };
  if (record.expression) return formatRequirementExpression(record.expression);
  if (record.none || !record.requirements?.length) return "No language requirement stated";
  return record.requirements
    .map((requirement) => {
      const proficiency = requirement.proficiency as { scale: ProficiencyScale; level: string } | null;
      const level = requirement.native === true ? "native" : proficiency ? levelLabel(proficiency.scale, proficiency.level) : null;
      const details = [requirement.strength === "PREFERRED" ? "preferred" : "required", level, modalityText[String(requirement.modality)] ?? null].filter(Boolean);
      return `${languageName(String(requirement.language))} (${details.join(", ")})`;
    })
    .join("; ");
}

// A multiple choice of the detectable languages (for JD languages).
export function SupportedLanguageSelect({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string[];
  disabled: boolean;
  onChange: (value: string[]) => void;
}) {
  return (
    <label>
      {label}
      <select
        multiple
        size={6}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange([...event.target.selectedOptions].map((option) => option.value))}
      >
        {[...supportedLanguages]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((language) => (
            <option key={language.code} value={language.code}>
              {language.name}
              {language.endonym !== language.name ? ` (${language.endonym})` : ""}
            </option>
          ))}
      </select>
      <span className="field-help">Hold Ctrl (⌘ on a Mac) to choose more than one.</span>
    </label>
  );
}

export function LanguageSelect({ label, value, disabled, onChange }: { label: string; value: string; disabled: boolean; onChange: (value: string) => void }) {
  return (
    <label>
      {label}
      <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {[...allLanguages]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((language) => (
            <option key={language.code} value={language.code}>
              {language.name}
            </option>
          ))}
      </select>
    </label>
  );
}

// Confirmed requirements: each row is one requirement; all rows apply.
export function LanguageRequirementRows({
  rows,
  disabled,
  onChange,
}: {
  rows: RequirementRow[];
  disabled: boolean;
  onChange: (rows: RequirementRow[]) => void;
}) {
  const update = (index: number, change: Partial<RequirementRow>) => onChange(rows.map((row, at) => (at === index ? { ...row, ...change } : row)));
  return (
    <fieldset className="language-requirement-rows">
      <legend>Language requirements the job description states (all of them apply)</legend>
      {rows.map((row, index) => (
        <div key={index} className="language-requirement-row" data-row={index}>
          <LanguageSelect label={`Language ${index + 1}`} value={row.language} disabled={disabled} onChange={(language) => update(index, { language })} />
          <label>
            Required or preferred
            <select value={row.strength} disabled={disabled} onChange={(event) => update(index, { strength: event.target.value as RequirementRow["strength"] })}>
              <option value="REQUIRED">Required</option>
              <option value="PREFERRED">Preferred</option>
            </select>
          </label>
          <label>
            Level
            <select value={row.level} disabled={disabled} onChange={(event) => update(index, { level: event.target.value })}>
              <LevelOptions withNative withUnspecified />
            </select>
          </label>
          <label>
            Written or spoken
            <select value={row.modality} disabled={disabled} onChange={(event) => update(index, { modality: event.target.value as RequirementRow["modality"] })}>
              <option value="ANY">Not stated</option>
              <option value="WRITTEN">Written</option>
              <option value="SPOKEN">Spoken</option>
              <option value="BOTH">Written and spoken</option>
            </select>
          </label>
          {rows.length > 1 ? (
            <button type="button" className="secondary-button" disabled={disabled} onClick={() => onChange(rows.filter((_, at) => at !== index))}>
              Remove language {index + 1}
            </button>
          ) : null}
        </div>
      ))}
      {rows.length < 10 ? (
        <button type="button" className="secondary-button" disabled={disabled} onClick={() => onChange([...rows, emptyRequirementRow()])}>
          Add another language
        </button>
      ) : null}
    </fieldset>
  );
}
