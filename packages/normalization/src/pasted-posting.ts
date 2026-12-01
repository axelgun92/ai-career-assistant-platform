// Facts read from a raw job posting the user pasted on the New Opportunity
// page (November 30, 2026), beyond what the shared job-text reader
// (job-text-facts.ts) already reads for every source: the advertised job
// title, the employer named around it, equity offered as pay, and links the
// posting labels as its own or as the way to apply.
//
// Manual entry only. The retrieved normalizer never calls this reader, so no
// other source's results change. Every value comes from an explicit
// statement and is returned with the statement it came from (provenance);
// statements that disagree leave the fact Unknown, and nothing is guessed:
// a title is never taken from a sentence about another role ("reporting to
// the Manager, Customer Success"), a company never from a single passing
// mention, and equity never from "diversity, equity and inclusion".
import type { TextFact } from "./job-text-facts";
import { jobTextReading } from "./job-text-facts";

const {
  agreed,
  collapse,
  collectCompany,
  labelledValues,
  namesSomethingElse,
  negation,
  plausibleCompany,
  sameText,
  textSource,
  trimEnd,
} = jobTextReading;

export const pastedPostingSourceFields = {
  labelledTitle: "rawText:labelled-title",
  titleStatement: "rawText:explicit-title-statement",
  leadingTitle: "rawText:leading-title-line",
  companyStatement: "rawText:explicit-company-statement",
  equityStatement: "rawText:explicit-equity-statement",
  labelledEquity: "rawText:labelled-equity",
  labelledSourceUrl: "rawText:labelled-source-url",
  leadingSourceUrl: "rawText:leading-source-url",
  labelledApplicationUrl: "rawText:labelled-application-url",
} as const;

export interface PastedPostingFacts {
  title: TextFact<string> | null;
  companyName: TextFact<string> | null;
  equity: TextFact<string> | null;
  sourceUrl: TextFact<string> | null;
  applicationUrl: TextFact<string> | null;
  // Facts left Unknown because the posting states them in ways that
  // disagree (shown to the user beside the blank field).
  conflicts: Array<"title" | "companyName" | "equity" | "sourceUrl" | "applicationUrl">;
}

// ------------------------------------------------------------------- titles

// The words a job title ends with or is built around. A run of capitalized
// words with none of these ("Customer Success", "Our Platform") is never a
// title.
const roleNouns = new Set([
  "manager", "specialist", "lead", "director", "engineer", "representative", "rep", "associate", "coordinator",
  "consultant", "analyst", "advisor", "adviser", "partner", "strategist", "executive", "administrator", "architect",
  "developer", "designer", "officer", "owner", "head", "president", "vp", "chief", "principal", "scientist",
  "researcher", "writer", "editor", "recruiter", "generalist", "agent", "technician", "trainer", "educator",
  "instructor", "coach", "advocate", "assistant", "accountant", "controller", "supervisor", "liaison", "expert",
  "ambassador", "intern", "apprentice", "producer", "operator", "programmer", "tester", "marketer", "planner",
  "steward", "guide", "champion", "counsel", "attorney", "paralegal", "nurse", "therapist", "teacher", "tutor",
]);
const connectorWords = new Set(["of", "and", "&", "for", "/", "-", "–", "—", "to", "in"]);
const capitalizedWord = /^(?:[A-Z][\w&'’+.-]*|[A-Z0-9]{2,}[\w+.-]*|\d+(?:st|nd|rd|th)?)$/;
const hasRoleNoun = (words: string[]) =>
  words.some((word) => roleNouns.has(word.toLowerCase().replace(/[^a-z]/g, "")));

// A job title written as words: capitalized words joined by at most a few
// connectors ("Head of Customer Success", "Customer Success Manager II",
// "Manager, Customer Success" when `commas`), naming a role.
function plausibleTitle(value: string, { commas = false } = {}): string | null {
  const title = trimEnd(collapse(value));
  if (!title || title.length > 80) return null;
  const bare = title.replace(/\s*\([^()]{1,40}\)/g, "").trim();
  const words = bare.replace(/,/g, " ").split(/\s+/).filter(Boolean);
  if (words.length < 2 || words.length > 10) return null;
  if (!commas && bare.includes(",")) return null;
  if (/[.!?;:]/.test(bare.replace(/\b(?:Sr|Jr|St)\./g, ""))) return null;
  for (const [index, word] of words.entries()) {
    if (connectorWords.has(word.toLowerCase())) {
      if (index === 0 || index === words.length - 1) return null;
      continue;
    }
    if (!capitalizedWord.test(word)) return null;
  }
  return hasRoleNoun(words) ? title : null;
}

// The capitalized run a statement names the role with, read up to the first
// comma, lowercase word or end of sentence ("a Customer Enablement Manager,
// reporting to the Manager, Customer Success" → "Customer Enablement
// Manager"). A short note in parentheses right after it ("(CSM)") is not
// part of it.
function titleRunAt(rest: string): string | null {
  const tokens = rest.split(/\s+/);
  const taken: string[] = [];
  for (const token of tokens) {
    const word = token.replace(/[,.;:!?)]+$/, "");
    const ended = word !== token;
    if (!word) break;
    if (capitalizedWord.test(word) || (taken.length && connectorWords.has(word.toLowerCase()))) taken.push(word);
    else break;
    if (ended) break;
  }
  while (taken.length && connectorWords.has(taken.at(-1)!.toLowerCase())) taken.pop();
  return taken.length ? plausibleTitle(taken.join(" ")) : null;
}

// Lowercase words a statement may put between the article and the title
// ("a talented and driven Customer Success Manager"), at most three.
const describingWords = /^(?:(?:[a-z][a-z-]*)\s+){0,3}/;
const notDescribing = /\b(?:to|who|that|which|with|in|at|for|on|from|by|reporting|of)\b/;
function titleAfterArticle(rest: string): string | null {
  const lead = describingWords.exec(rest)![0];
  if (notDescribing.test(lead)) return null;
  return titleRunAt(rest.slice(lead.length));
}

const hiringLead =
  /^(?:we(?:'|’)re|we\s+are|(?:[A-Z][\w&'’.+-]*(?:\s+[A-Z][\w&'’.+-]*){0,3})\s+(?:is|are))\s+(?:currently\s+|now\s+|actively\s+)?(?:hiring|looking\s+for|seeking|searching\s+for|recruiting)\s+(?:for\s+)?(?:an?|our|the|its|their)\s+(.+)$/i;
const joinAs = /^join\s+.{1,60}?\s+as\s+(?:an?|our|the|its|their)\s+(.+)$/i;
const asThe = /^as\s+(?:an?|our|the)\s+(.+)$/i;

function collectTitles(text: string): Array<TextFact<string> & { rank: number }> {
  const posting = textSource(text, "rawText");
  const candidates: Array<TextFact<string> & { rank: number }> = [];
  for (const { value, sourceText } of labelledValues(posting.lines, ["job title", "position title", "title", "position", "role", "job"])) {
    const title = plausibleTitle(value, { commas: true });
    if (title) candidates.push({ value: title, sourceField: pastedPostingSourceFields.labelledTitle, sourceText, rank: 0 });
  }
  for (const sentence of posting.sentences) {
    const text = collapse(sentence);
    const hiring = hiringLead.exec(text) ?? joinAs.exec(text);
    let title = hiring ? titleAfterArticle(hiring[1]!) : null;
    if (!title) {
      // "As a Customer Success Manager, you will …" / "As the Customer
      // Success Manager at Acme, …": the role this posting is about.
      const as = asThe.exec(text);
      const run = as ? titleRunAt(as[1]!) : null;
      const after = run ? as![1]!.slice(as![1]!.indexOf(run) + run.length) : "";
      if (run && /^\s*(?:,|at\b|on\b|with\b|for\b|you\b)/i.test(after)) title = run;
    }
    if (title) candidates.push({ value: title, sourceField: pastedPostingSourceFields.titleStatement, sourceText: sentence, rank: 1 });
  }
  // A heading that opens the posting ("Customer Enablement Manager",
  // "Customer Success Manager at Acme", "Senior CSM - Acme"), among its first
  // lines, ahead of any prose.
  const chrome = /^(?:back to (?:all )?(?:jobs|openings|careers)|all jobs|apply(?: now| for this job)?|share(?: this job)?|save(?: job)?|job details|job description|job posting|careers|open (?:positions|roles)|new)$/i;
  let seen = 0;
  for (const line of posting.lines) {
    if (seen >= 3) break;
    if (chrome.test(line) || /^https?:\/\/\S+$/i.test(line)) continue;
    seen += 1;
    if (line.length > 120 || /[.!?]$/.test(line) || /^about\b/i.test(line) || /[:：]/.test(line)) continue;
    const head = line.split(/\s+(?:at|@)\s+|\s+[|–—·]\s+|\s+-\s+(?=[A-Z])/)[0]!;
    const title = plausibleTitle(head, { commas: true });
    if (title) {
      candidates.push({ value: title, sourceField: pastedPostingSourceFields.leadingTitle, sourceText: line, rank: 2 });
      break;
    }
  }
  return candidates;
}

const titleWords = (value: string) =>
  collapse(value.replace(/\([^()]*\)/g, " ")).toLowerCase().replace(/[^a-z0-9&]+/g, " ").trim();

// Statements of one title agree; one that states the same title more
// precisely ("Senior Customer Enablement Manager" beside "Customer
// Enablement Manager") is kept. Titles that are not one inside the other
// conflict, and the title stays Unknown.
function chooseTitle(candidates: Array<TextFact<string> & { rank: number }>): { title: TextFact<string> | null; conflict: boolean } {
  if (!candidates.length) return { title: null, conflict: false };
  const ordered = [...candidates].sort((a, b) => a.rank - b.rank);
  const keys = [...new Set(ordered.map((candidate) => titleWords(candidate.value)))];
  if (keys.length === 1) return { title: strip(ordered[0]!), conflict: false };
  const widest = keys.filter((key) => keys.every((other) => ` ${key} `.includes(` ${other} `)));
  if (widest.length === 1) return { title: strip(ordered.find((candidate) => titleWords(candidate.value) === widest[0])!), conflict: false };
  return { title: null, conflict: true };
}
const strip = ({ value, sourceField, sourceText }: TextFact<string>): TextFact<string> => ({ value, sourceField, sourceText });

// ---------------------------------------------------------------- companies

// Section words a heading puts after "About" or "Why" that are not a name.
const sectionWords =
  /^(?:the|this|our|us|you|your|role|team|job|position|opportunity|company|benefits|compensation|perks|responsibilities|requirements|qualifications|culture|mission|values|interview|process|hiring|location|salary|pay|equity|we|series|seed|pre-seed|b2b|b2c|saas|profitable|bootstrapped|venture|fully|proudly|excited|thrilled|growing|building|looking|here|back|live|open|online)\b/i;
const occurrences = (name: string, text: string) =>
  (text.match(new RegExp(`(?<![\\w])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w])`, "g")) ?? []).length;

function companyFrom(raw: string, text: string, title: string | null): string | null {
  const name = plausibleCompany(trimEnd(raw.replace(/[?!]+$/, "")));
  if (!name || sectionWords.test(name) || hasRoleNoun(name.split(/\s+/))) return null;
  if (title && sameText(name, title)) return null;
  if (namesSomethingElse(name, [], text)) return null;
  // Named at least twice: a posting that is about this employer names it
  // more than once ("About Instrumentl", "At Instrumentl, we …").
  return occurrences(name, text) >= 2 ? name : null;
}

const nameRun = "([A-Z][\\w&'’.+-]*(?:\\s+(?:[A-Z0-9&][\\w&'’.+-]*|of|and|for|de|la)){0,4})";
const companySentences: RegExp[] = [
  new RegExp(`^At\\s+${nameRun}\\s*,\\s+(?:we|our|you|everyone|every|each)\\b`),
  new RegExp(`^Join\\s+${nameRun}(?=\\s+(?:and|as|in|to|on|today|now)\\b|\\s*[!.,]|$)`),
  new RegExp(`^${nameRun}\\s+is\\s+(?:currently\\s+|now\\s+)?(?:hiring|looking\\s+for|seeking|growing|on\\s+a\\s+mission)\\b`),
  new RegExp(`^${nameRun}(?:'s|’s)\\s+mission\\b`),
  // The posting introducing its employer in the first person ("Hello, we’re
  // Instrumentl. 👋", "We are Acme, a …"; November 30, 2026): the name ends
  // the clause, so "We’re hiring …" or "We are a team …" never count.
  new RegExp(`^(?:(?:[Hh]ello|[Hh]i|[Hh]ey|[Gg]reetings)(?:\\s+(?:there|all|everyone))?\\s*[,!]?\\s+)?[Ww]e(?:(?:'|’)re|\\s+are)\\s+${nameRun}(?=\\s*(?:[.!,;:—–(]|$))`),
];

function collectCompanyStatements(text: string, title: string | null): Array<TextFact<string>> {
  const posting = textSource(text, "rawText");
  const found: Array<TextFact<string>> = [];
  for (const line of posting.lines) {
    const heading = /^(?:About|Why)\s+(?:working\s+(?:at|for)\s+)?(.{2,60}?)\s*[:?]?$/.exec(line);
    const name = heading ? companyFrom(heading[1]!, text, title) : null;
    if (name) found.push({ value: name, sourceField: pastedPostingSourceFields.companyStatement, sourceText: line });
  }
  for (const sentence of posting.sentences) {
    for (const pattern of companySentences) {
      const match = pattern.exec(collapse(sentence));
      const name = match ? companyFrom(match[1]!, text, title) : null;
      if (name) found.push({ value: name, sourceField: pastedPostingSourceFields.companyStatement, sourceText: sentence });
    }
  }
  return found;
}

// ------------------------------------------------------------------- equity

const equityTerm = /\b(equity|stock\s+options?|RSUs?|restricted\s+stock(?:\s+units?)?|ownership\s+stake)\b/i;
// "Diversity, equity and inclusion", "pay equity", "home equity", "private
// equity": not pay.
const notEquityPay =
  /\b(?:diversity|inclusion|inclusive|inclusivity|belonging|accessibility|justice|racial|social|gender|health|educational|digital|pay|home|private|brand|sweat)\s*,?\s+equity\b|\bequity\s*(?:,\s*|\s+(?:and|&)\s+)(?:inclusion|belonging|diversity|access|justice)\b|\bDEI\b|\bDE&I\b|\bequity\s+(?:research|markets?|investors?|investments?|firms?|funds?|partners?|capital|financing|rounds?|analysts?|lens)\b/i;
const payContext = /\b(?:salary|salaries|base|compensation|pay|package|offer|offers|total\s+rewards|ote)\b|[$€£]\s?\d|\b\d{2,3}(?:,\d{3})+\b/i;
const joinedToPay = /(?:\+|\bplus\b|\band\b|\bwith\b|\bas\s+well\s+as\b|\binclud\w*\b|\beligible\s+for\b|&)\s*(?:an?\s+|the\s+)?(?:(?:generous|meaningful|competitive|significant|attractive|early[- ]stage)\s+)?(?:equity|stock\s+options?|RSUs?|restricted\s+stock)/i;
const equityBullet =
  /^(?:(?:generous|meaningful|competitive|significant|attractive)\s+)?(?:equity|stock\s+options?|RSUs?)(?:\s+(?:package|grants?|compensation|ownership|plan))?$/i;
const negatedEquity = /\bno\s+(?:equity|stock)|\bwithout\s+(?:equity|stock)|\bnot\s+(?:include|offer|eligible)\w*/i;

function equityName(term: string): string {
  const lower = term.toLowerCase();
  if (lower.startsWith("stock option")) return "Stock options";
  if (lower.startsWith("rsu") || lower.startsWith("restricted")) return "RSUs";
  if (lower.startsWith("ownership")) return "Equity";
  return "Equity";
}

function collectEquity(text: string): Array<TextFact<string>> {
  const posting = textSource(text, "rawText");
  const found: Array<TextFact<string>> = [];
  for (const { value, sourceText } of labelledValues(posting.lines, ["equity", "stock options", "equity range"])) {
    const stated = trimEnd(collapse(value));
    if (!stated || stated.length > 60 || negation.test(stated) || /^(?:n\/?a|none|no)$/i.test(stated)) continue;
    found.push({ value: /\d/.test(stated) ? stated : equityName(equityTerm.exec(stated)?.[1] ?? "equity"), sourceField: pastedPostingSourceFields.labelledEquity, sourceText });
  }
  for (const sentence of posting.sentences) {
    const term = equityTerm.exec(sentence);
    if (!term || sentence.length > 300 || notEquityPay.test(sentence) || negatedEquity.test(sentence)) continue;
    const bullet = equityBullet.test(trimEnd(collapse(sentence.replace(/^[-•*·]\s*/, ""))));
    if (bullet || (payContext.test(sentence) && joinedToPay.test(sentence))) {
      found.push({ value: equityName(term[1]!), sourceField: pastedPostingSourceFields.equityStatement, sourceText: sentence });
    }
  }
  return found;
}

// --------------------------------------------------------------------- links

const urlPattern = /https?:\/\/[^\s<>"'`)\]]+/gi;
function webUrl(value: string): string | null {
  const candidate = value.replace(/[.,;:!?]+$/, "");
  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:" ? candidate : null;
  } catch {
    return null;
  }
}
const urlsIn = (text: string) => [...text.matchAll(urlPattern)].map((match) => webUrl(match[0])).filter((url): url is string => url !== null);

const applicationLabels = ["apply", "apply here", "apply at", "apply now", "apply online", "how to apply", "to apply", "application", "application link", "application url", "apply link"];
const sourceLabels = ["job url", "job link", "posting url", "posting link", "job posting", "job posting url", "source", "source url", "original posting", "listing", "listing url", "link to posting"];

function collectLinks(text: string): { source: Array<TextFact<string>>; application: Array<TextFact<string>> } {
  const posting = textSource(text, "rawText");
  const source: Array<TextFact<string>> = [];
  const application: Array<TextFact<string>> = [];
  for (const { value, sourceText } of labelledValues(posting.lines, sourceLabels)) {
    const urls = urlsIn(value);
    if (urls.length === 1) source.push({ value: urls[0]!, sourceField: pastedPostingSourceFields.labelledSourceUrl, sourceText });
  }
  for (const { value, sourceText } of labelledValues(posting.lines, applicationLabels)) {
    const urls = urlsIn(value);
    if (urls.length === 1) application.push({ value: urls[0]!, sourceField: pastedPostingSourceFields.labelledApplicationUrl, sourceText });
  }
  for (const sentence of posting.sentences) {
    const stated = /\bapply\s+(?:here|now|online|at|via|through|using\s+(?:this|the)\s+link)\b\s*(?:at\s+)?[:：]?\s*(https?:\/\/\S+)/i.exec(sentence);
    const url = stated ? webUrl(stated[1]!) : null;
    if (url && !application.some((candidate) => candidate.value === url && candidate.sourceText === sentence)) {
      application.push({ value: url, sourceField: pastedPostingSourceFields.labelledApplicationUrl, sourceText: sentence });
    }
  }
  // A link pasted on its own line at the very top, above the posting: where
  // the posting was copied from.
  for (const line of posting.lines.slice(0, 2)) {
    const url = /^https?:\/\/\S+$/i.test(line) ? webUrl(line) : null;
    if (url && new URL(url).pathname.replace(/\/+$/, "")) source.push({ value: url, sourceField: pastedPostingSourceFields.leadingSourceUrl, sourceText: line });
  }
  return { source, application };
}

// -------------------------------------------------------------------- reader

export function readPastedPosting(input: {
  text: string;
  // What the user already entered: a stated title is never replaced, and
  // the employer is read around it.
  title?: string | null;
  company?: string | null;
}): PastedPostingFacts {
  const conflicts: PastedPostingFacts["conflicts"] = [];
  const titles = chooseTitle(collectTitles(input.text));
  if (titles.conflict) conflicts.push("title");
  const title = input.title ? collapse(input.title) : titles.title?.value ?? null;

  // The employer named around the title ("<title> at <Company>", "Join
  // <Company> as a <title>") first, as for every source; otherwise the
  // posting's own statements about itself.
  const posting = textSource(input.text, "rawText");
  const aroundTitle = title ? collectCompany(posting, title) : [];
  const statements = collectCompanyStatements(input.text, title);
  const company = aroundTitle.length ? agreed(aroundTitle) : agreed(statements);
  if (!company && (aroundTitle.length || statements.length)) conflicts.push("companyName");

  // Statements of equity agree whatever they call it; a stated grant ("Equity:
  // 0.05% – 0.10%") is the value, otherwise the kind the posting names.
  const equities = collectEquity(input.text);
  const grants = agreed(equities.filter((candidate) => /\d/.test(candidate.value)));
  const named = agreed(equities.filter((candidate) => !/\d/.test(candidate.value)), () => "equity");
  const equity = grants ?? (equities.some((candidate) => /\d/.test(candidate.value)) ? null : named);
  if (!equity && equities.length) conflicts.push("equity");

  const links = collectLinks(input.text);
  const sourceUrl = agreed(links.source, (value) => value);
  const applicationUrl = agreed(links.application, (value) => value);
  if (!sourceUrl && links.source.length) conflicts.push("sourceUrl");
  if (!applicationUrl && links.application.length) conflicts.push("applicationUrl");

  return {
    title: input.title ? null : titles.title,
    companyName: input.company ? null : company,
    equity,
    sourceUrl,
    applicationUrl,
    conflicts,
  };
}
