import { questionIdeas } from "../i18n";
export const packs = [
  "mix",
  "family",
  "office",
  "ice",
  "daily",
  "personality",
  "whatIf",
  "nostalgia",
  "friends",
  "chaos",
  "deep",
  "measure",
] as const;
export const modes = ["classic", "parallel", "predict"] as const;
export type Mode = (typeof modes)[number];
export type Pack = (typeof packs)[number];
type Theme = Exclude<Pack, "mix" | "family" | "office">;
type Unit = "minutes" | "hours" | "km" | "euros" | "degrees" | "seconds" | "days" | "metres";
export interface Idea {
  id: number;
  theme: Theme;
  level: 1 | 2 | 3;
  unit?: Unit;
  type: "integer" | "decimal" | "scale";
}
// IDs follow the append-only translated ideas lists. Never reuse an ID for a different question.
const themes: Record<Theme, number[]> = {
  ice: [2, 5, 8, 11, 16, 19, 23, 28, 36, 40, 42, 47],
  daily: [0, 1, 3, 4, 6, 10, 12, 14, 17, 21, 24, 25, 27, 29, 33, 34, 38, 41, 43, 44, 52, 54],
  personality: [7, 13, 26, 39, 45, 50, 57, 58],
  whatIf: [15, 22, 37, 48, 51, 60, 61, 62],
  nostalgia: [18, 31, 49, 63, 64, 65],
  friends: [20, 53, 66, 67, 68],
  chaos: [32, 55, 56, 59, 69, 70],
  deep: [71, 72, 73, 74, 75],
  measure: [9, 30, 35, 46, 76, 77, 78, 79],
};
const units: Partial<Record<number, Unit>> = {
  0: "minutes",
  9: "km",
  12: "minutes",
  15: "hours",
  17: "hours",
  22: "euros",
  24: "minutes",
  27: "degrees",
  35: "minutes",
  37: "metres",
  42: "days",
  43: "minutes",
  46: "km",
  48: "euros",
  54: "seconds",
  58: "minutes",
  60: "euros",
  61: "days",
  69: "days",
  76: "seconds",
  77: "seconds",
  78: "metres",
};
export const catalog = Object.entries(themes).flatMap(([theme, ids]) =>
  ids.map((id): Idea => {
    const unit = units[id];
    return {
      id,
      theme: theme as Theme,
      level:
        theme === "deep" ? 3 : ["friends", "whatIf", "chaos"].includes(theme) || [3, 7, 19, 50].includes(id) ? 2 : 1,
      unit,
      type: [7, 13, 19, 26, 32, 39, 45, 50, 57, 71, 72, 73, 74, 75].includes(id)
        ? "scale"
        : unit
          ? "decimal"
          : "integer",
    };
  }),
);
export const ideaFor = (id: unknown) => catalog.find((idea) => idea.id === id);
export function localized(id: number | null, fallback: string) {
  return id === null ? fallback : (questionIdeas()[id] ?? fallback);
}
export function fits(id: number | null, value: number) {
  if (!Number.isFinite(value)) return false;
  const idea = ideaFor(id);
  if (!idea) return true;
  return (
    (idea.unit === "degrees" || value >= 0) &&
    (idea.type === "decimal" || Number.isInteger(value)) &&
    (idea.type !== "scale" || value <= 100)
  );
}
export function suggestions(pack: Pack, round: number, used: number[], offset = 0) {
  const items = catalog.filter((q) =>
    pack === "mix"
      ? q.level <= Math.min(3, round + 1)
      : pack === "office"
        ? q.level === 1
        : pack === "family"
          ? q.level === 1 || q.theme === "chaos"
          : q.theme === pack,
  );
  const fresh = items.filter((q) => !used.includes(q.id));
  const pool = [
    ...fresh,
    ...items.filter((q) => used.includes(q.id)).sort((a, b) => used.indexOf(a.id) - used.indexOf(b.id)),
  ];
  const start = offset % Math.max(1, fresh.length || pool.length);
  const choices = fresh.length ? fresh : pool;
  return [...choices.slice(start), ...choices.slice(0, start), ...pool.slice(choices.length)].slice(0, 3);
}
