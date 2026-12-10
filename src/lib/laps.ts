/**
 * Lap times (per-section splits) and the position map (time behind the leader), worked out from the
 * runners' `laps` and the race's official `furlongs`. Sections follow the JRA lap sheet: every section is
 * 200 m except the first when the distance is not a multiple of 200 (e.g. 2500 m = 100 m, then 200s).
 */
import type { Race, Runner } from "./model";

/** Distance (m) at the end of each section, e.g. 1800 m: [200, 400, ... 1800]. */
export function sectionEnds(distanceM: number, count: number): number[] {
  const first = distanceM > 0 ? distanceM % 200 || 200 : 200;
  return Array.from({ length: count }, (_, i) => first + i * 200);
}

/** Number of sections the race has: from its distance, else the longest lap list. */
export function sectionCount(race: Pick<Race, "distanceM" | "runners" | "furlongs">): number {
  if (race.distanceM) return Math.ceil(race.distanceM / 200);
  return Math.max(race.furlongs.length, ...race.runners.map((r) => r.laps.length), 0);
}

/** Sum of the sections from `fromM` to `toM` (both must fall on section ends, 0 = the start), or null. */
export function sumBetween(laps: number[], ends: number[], fromM: number, toM: number): number | null {
  const a = fromM === 0 ? 0 : ends.indexOf(fromM) + 1;
  const b = ends.indexOf(toM) + 1;
  if ((fromM !== 0 && a === 0) || b === 0 || b <= a || laps.length < b) return null;
  return round1(laps.slice(a, b).reduce((s, x) => s + x, 0));
}

export const round1 = (x: number) => Math.round(x * 10) / 10;

/** The figures beside the splits: total, first 3F, 1000 m pass, last 4F / 3F / 2F (null when they don't fit the sections). */
export const SUMS = [
  { key: "time", label: "TIME", from: (_: number) => 0, to: (d: number) => d },
  { key: "f3f", label: "FIRST 3F", from: () => 0, to: () => 600 },
  { key: "m1000", label: "1000M", from: () => 0, to: () => 1000 },
  { key: "l4f", label: "LAST 4F", from: (d: number) => d - 800, to: (d: number) => d },
  { key: "l3f", label: "LAST 3F", from: (d: number) => d - 600, to: (d: number) => d },
  { key: "l2f", label: "LAST 2F", from: (d: number) => d - 400, to: (d: number) => d },
] as const;
export type SumKey = (typeof SUMS)[number]["key"];

export function sums(laps: number[], ends: number[]): Record<SumKey, number | null> {
  const d = ends[ends.length - 1] ?? 0;
  return Object.fromEntries(SUMS.map((s) => [s.key, laps.length === ends.length && d ? sumBetween(laps, ends, s.from(d), s.to(d)) : null])) as Record<SumKey, number | null>;
}

/** 110.0 → "1:50.0", 36.2 → "36.2" */
export function fmtTime(x: number | null): string {
  if (x == null) return "–";
  const t = round1(x);
  if (t < 60) return t.toFixed(1);
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(1).padStart(4, "0")}`;
}

/**
 * How strongly to light each value of a column: 3 = best, 2 = 2nd–3rd, 1 = 4th–5th, 0 = rest (ties share a rank).
 * `low` = smaller is better (times); otherwise bigger is better (speeds).
 */
export function heat(values: (number | null)[], low = true): number[] {
  return values.map((v) => {
    if (v == null) return 0;
    const better = values.filter((o) => o != null && (low ? o < v : o > v)).length;
    return better === 0 ? 3 : better < 3 ? 2 : better < 5 ? 1 : 0;
  });
}

/** The runners on the lap pages: those with a full set of laps, finishers first in order, then by number. */
export function lapRunners(race: Pick<Race, "runners" | "distanceM" | "furlongs">): Runner[] {
  const n = sectionCount(race);
  return race.runners
    .filter((r) => !r.scratched && r.laps.length === n && n > 0)
    .sort((a, b) => (a.finish ?? 99) - (b.finish ?? 99) || a.number - b.number);
}

/** A race has lap data to show. */
export const hasLaps = (race: Pick<Race, "runners" | "distanceM" | "furlongs">) => lapRunners(race).length > 0;

/**
 * The runner (index) in front at each section end: one of those 0.0 behind, the one named in `leaders` if it is among them
 * (the tracking sheet tells ties apart), else the best finisher of them.
 */
export function leaderIndexes(runners: Pick<Runner, "number" | "finish">[], g: number[][], leaders: (number | null)[] = []): number[] {
  const n = g[0]?.length ?? 0;
  return Array.from({ length: n }, (_, s) => {
    const front = runners.map((_, i) => i).filter((i) => g[i][s] === 0);
    const named = front.find((i) => runners[i].number === leaders[s]);
    return named ?? front.sort((a, b) => (runners[a].finish ?? 99) - (runners[b].finish ?? 99) || runners[a].number - runners[b].number)[0];
  });
}

/** Time behind the leader at each section end, per runner (seconds, 0 = leading). */
export function gaps(runners: Pick<Runner, "laps">[]): number[][] {
  const cum = runners.map((r) => { let s = 0; return r.laps.map((x) => (s += x)); });
  const n = cum[0]?.length ?? 0;
  const lead = Array.from({ length: n }, (_, i) => Math.min(...cum.map((c) => c[i])));
  return cum.map((c) => c.map((x, i) => round1(x - lead[i])));
}
