// Texts come from translations.json. Its first language is the default and fills gaps in the others.
// Text keys are checked by the compiler, so a typo or a missing text shows up before anyone sees it.

import translations from "./translations.json";

type Default = (typeof translations)["de"];
type WithoutPlural<K> = K extends `${infer Base}.${"one" | "other"}` ? Base : K;
/** "rounds.one" and "rounds.other" are used as "rounds". */
export type TextKey = WithoutPlural<Exclude<keyof Default, "ideas" | "_name">>;

type Values = Record<string, string | number>;
type Texts = Record<string, Record<string, string | string[]>>;

const texts: Texts = translations;
const fallback = Object.keys(texts)[0]!;
let language = fallback;
const listeners = new Set<() => void>();

export const languages = Object.entries(texts).map(([code, entries]) => ({
  code,
  name: String(entries._name ?? code),
}));
export const currentLanguage = () => language;

export function setLanguage(code: unknown) {
  if (typeof code !== "string" || !Object.hasOwn(texts, code) || code === language) return;
  language = code;
  listeners.forEach((listener) => listener());
}

export function onLanguageChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** With a value `n`, the text for that number is picked, such as "rounds.one" or "rounds.other". */
export function t(key: TextKey, values: Values = {}): string {
  const text = lookUp(language, key, values.n) ?? lookUp(fallback, key, values.n) ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));
}

function lookUp(code: string, key: string, n: unknown): string | undefined {
  const entries = texts[code] ?? {};
  const form = typeof n === "number" ? new Intl.PluralRules(code).select(n) : null;
  const text = (form && (entries[`${key}.${form}`] ?? entries[`${key}.other`])) || entries[key];
  return typeof text === "string" ? text : undefined;
}

export const formatNumber = (value: number) => value.toLocaleString(language, { maximumFractionDigits: 3 });

/** "Ana, Ben und Cem" */
export const formatList = (items: string[]) => new Intl.ListFormat(language).format(items);

export function questionIdeas(): string[] {
  const ideas = texts[language]?.ideas ?? texts[fallback]?.ideas;
  return Array.isArray(ideas) ? ideas : [];
}
