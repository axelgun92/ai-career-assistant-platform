"use client";

import { languageName, type LanguageProfile } from "@ai-career/core";
import { LanguageSelect, LevelOptions, parseLevel, SupportedLanguageSelect } from "../confirmed-facts/language-fact-inputs";

// Profile → Work eligibility → Languages (Amendment L; Language Eligibility
// Plan §3.5, §3.7). Platform-level and outside the evaluation profile. The
// languages a job description may be written in are distinct from the
// languages you work in; "Native speaker" is a flag, never a level. Nothing
// is inferred: every value here is yours.

export interface LanguageEntryDraft {
  code: string;
  native: boolean;
  level: string; // "<SCALE>:<LEVEL>" or ""
  stated: string;
  written: string;
  spoken: string;
}

export interface LanguagePreferencesDraft {
  acceptedJdLanguages: string[];
  languages: LanguageEntryDraft[];
  rejectUnsupportedJdLanguage: boolean;
  rejectUnmetMandatory: boolean;
}

const levelOf = (value: { scale: string; level: string } | null | undefined) => (value ? `${value.scale}:${value.level}` : "");

export function languageDraftOf(profile: LanguageProfile | null): LanguagePreferencesDraft | null {
  if (!profile) return null;
  return {
    acceptedJdLanguages: [...profile.acceptedJdLanguages],
    languages: profile.languages.map((entry) => ({
      code: entry.code,
      native: entry.native,
      level: levelOf(entry.proficiency),
      stated: entry.proficiency?.stated ?? "",
      written: levelOf(entry.written),
      spoken: levelOf(entry.spoken),
    })),
    rejectUnsupportedJdLanguage: profile.rejectUnsupportedJdLanguage,
    rejectUnmetMandatory: profile.rejectUnmetMandatory,
  };
}

// A new configuration starts with no switch turned on and no language
// listed: you choose each one.
export const newLanguageDraft = (): LanguagePreferencesDraft => ({
  acceptedJdLanguages: ["en"],
  languages: [],
  rejectUnsupportedJdLanguage: false,
  rejectUnmetMandatory: false,
});

const proficiencyOf = (level: string, stated: string | null) => {
  const parsed = parseLevel(level).proficiency;
  return parsed ? { ...parsed, stated } : null;
};

// The profile the API validates (server-side validation is authoritative).
export function languageProfileOf(draft: LanguagePreferencesDraft) {
  return {
    schemaVersion: 2 as const,
    acceptedJdLanguages: draft.acceptedJdLanguages,
    languages: draft.languages.map((entry) => ({
      code: entry.code,
      native: entry.native,
      proficiency: proficiencyOf(entry.level, entry.stated.trim() || null),
      ...(entry.written ? { written: proficiencyOf(entry.written, null)! } : {}),
      ...(entry.spoken ? { spoken: proficiencyOf(entry.spoken, null)! } : {}),
    })),
    rejectUnsupportedJdLanguage: draft.rejectUnsupportedJdLanguage,
    rejectUnmetMandatory: draft.rejectUnmetMandatory,
  };
}

const emptyEntry = (): LanguageEntryDraft => ({ code: "en", native: false, level: "", stated: "", written: "", spoken: "" });

export function LanguagePreferences({
  draft,
  disabled,
  onChange,
}: {
  draft: LanguagePreferencesDraft;
  disabled: boolean;
  onChange: (draft: LanguagePreferencesDraft) => void;
}) {
  const update = (index: number, change: Partial<LanguageEntryDraft>) =>
    onChange({ ...draft, languages: draft.languages.map((entry, at) => (at === index ? { ...entry, ...change } : entry)) });
  return (
    <fieldset className="language-preferences" aria-describedby="language-preferences-help">
      <legend>Languages</legend>
      <p id="language-preferences-help" className="field-help">
        Used only to decide, before any paid evaluation, whether a job&apos;s language fits you. It never changes how jobs are read or
        evaluated.
      </p>
      <SupportedLanguageSelect
        label="Languages a job description may be written in"
        value={draft.acceptedJdLanguages}
        disabled={disabled}
        onChange={(acceptedJdLanguages) => onChange({ ...draft, acceptedJdLanguages })}
      />
      <fieldset className="language-entries">
        <legend>Languages you work in</legend>
        {draft.languages.length === 0 ? <p className="field-help">No languages listed.</p> : null}
        {draft.languages.map((entry, index) => {
          const name = languageName(entry.code);
          return (
            <fieldset key={index} className="language-entry" data-language={entry.code}>
              <legend>{name}</legend>
              <LanguageSelect label="Language" value={entry.code} disabled={disabled} onChange={(code) => update(index, { code })} />
              <label className="checkbox-label">
                <input type="checkbox" checked={entry.native} disabled={disabled} onChange={(event) => update(index, { native: event.target.checked })} />
                Native speaker
              </label>
              <label>
                Level{entry.native ? " (optional for a native speaker)" : ""}
                <select value={entry.level} disabled={disabled} onChange={(event) => update(index, { level: event.target.value })}>
                  <option value="">{entry.native ? "Not stated" : "Choose a level"}</option>
                  <LevelOptions withNative={false} withUnspecified={false} />
                </select>
              </label>
              <label>
                Your own wording (optional)
                <input value={entry.stated} maxLength={80} disabled={disabled} onChange={(event) => update(index, { stated: event.target.value })} placeholder="for example C1 certificate" />
              </label>
              <details>
                <summary>Different written and spoken levels</summary>
                <label>
                  Written
                  <select value={entry.written} disabled={disabled} onChange={(event) => update(index, { written: event.target.value })}>
                    <option value="">Same as above</option>
                    <LevelOptions withNative={false} withUnspecified={false} />
                  </select>
                </label>
                <label>
                  Spoken
                  <select value={entry.spoken} disabled={disabled} onChange={(event) => update(index, { spoken: event.target.value })}>
                    <option value="">Same as above</option>
                    <LevelOptions withNative={false} withUnspecified={false} />
                  </select>
                </label>
              </details>
              <button
                type="button"
                className="secondary-button"
                disabled={disabled}
                aria-label={`Remove ${name}`}
                onClick={() => onChange({ ...draft, languages: draft.languages.filter((_, at) => at !== index) })}
              >
                Remove
              </button>
            </fieldset>
          );
        })}
        {draft.languages.length < 20 ? (
          <button type="button" className="secondary-button" disabled={disabled} onClick={() => onChange({ ...draft, languages: [...draft.languages, emptyEntry()] })}>
            Add a language
          </button>
        ) : null}
      </fieldset>
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={draft.rejectUnsupportedJdLanguage}
          disabled={disabled}
          onChange={(event) => onChange({ ...draft, rejectUnsupportedJdLanguage: event.target.checked })}
          aria-describedby="reject-unsupported-help"
        />
        Reject jobs whose description is clearly written only in other languages
      </label>
      <span id="reject-unsupported-help" className="field-help">
        When off, such jobs are held for review instead. An uncertain detection is always held for review, never rejected.
      </span>
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={draft.rejectUnmetMandatory}
          disabled={disabled}
          onChange={(event) => onChange({ ...draft, rejectUnmetMandatory: event.target.checked })}
          aria-describedby="reject-unmet-help"
        />
        Reject jobs that require a language I do not have at the required level
      </label>
      <span id="reject-unmet-help" className="field-help">
        When off, such jobs are held for review instead. Preferred languages never reject a job.
      </span>
    </fieldset>
  );
}
