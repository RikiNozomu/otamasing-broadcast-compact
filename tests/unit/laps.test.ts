import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fmtTime, gaps, hasLaps, heat, lapRunners, sectionEnds, sums } from "../../src/lib/laps";
import { lapsOf, parseActive, parseFile, positionOf } from "../../src/lib/model";

describe("lap pages", () => {
  it("sections are 200 m, the first shorter when the distance is not a multiple of 200", () => {
    expect(sectionEnds(1800, 9)).toEqual([200, 400, 600, 800, 1000, 1200, 1400, 1600, 1800]);
    expect(sectionEnds(2500, 13).slice(0, 3)).toEqual([100, 300, 500]);
  });

  it("works out the sums of the JRA sheet (Champions Cup 2026, Mikki Fight)", () => {
    const laps = [12.9, 10.9, 12.4, 12.4, 12.7, 12.9, 12.2, 11.4, 12.2];
    const s = sums(laps, sectionEnds(1800, 9));
    expect(s).toEqual({ time: 110, f3f: 36.2, m1000: 61.3, l4f: 48.7, l3f: 35.8, l2f: 23.6 });
    expect(fmtTime(s.time)).toBe("1:50.0");
    expect(fmtTime(s.m1000)).toBe("1:01.3");
    expect(fmtTime(null)).toBe("–");
    // 2500 m: first 600 m is not a section end, so no first 3F
    expect(sums(Array(13).fill(12), sectionEnds(2500, 13)).f3f).toBeNull();
  });

  it("lights the best of a column; ties share the rank", () => {
    expect(heat([12.0, 11.8, 11.8, 12.5, 12.1, 12.2, 13.0])).toEqual([2, 3, 3, 0, 1, 1, 0]);
    expect(heat([60, 70, null], false)).toEqual([2, 3, 0]);
  });

  it("gaps are the time behind the leader at each section end", () => {
    expect(gaps([{ laps: [12, 11, 12] }, { laps: [12.5, 10.8, 11.5] }])).toEqual([[0, 0, 0.2], [0.5, 0.3, 0]]);
  });

  it("the example file loads with laps, finishers first", () => {
    const res = parseFile(readFileSync("docs/example-laps.json", "utf8"));
    if (!res.ok) throw new Error(res.error);
    const race = { ...res.data.races[0], id: "cc" };
    expect(hasLaps(race)).toBe(true);
    expect(lapRunners(race).map((r) => r.number).slice(0, 3)).toEqual([11, 12, 4]);
    expect(race.furlongs).toHaveLength(9);
  });

  it("Active values for the two pages", () => {
    expect(parseActive(lapsOf("r1"))).toEqual({ view: "laps", raceId: "r1" });
    expect(parseActive(positionOf("r1"))).toEqual({ view: "position", raceId: "r1" });
    expect(parseActive("r1:result")).toEqual({ view: "result", raceId: "r1" });
    expect(parseActive("r1")).toEqual({ view: "card", raceId: "r1" });
  });
});

describe("typing laps in the dock", () => {
  it("reads times split by spaces or commas; anything else is refused", async () => {
    const { parseLaps } = await import("../../src/dock/LapsPanel");
    expect(parseLaps("12.9 10.9, 12.4")).toEqual([12.9, 10.9, 12.4]);
    expect(parseLaps("")).toEqual([]);
    expect(parseLaps("12.9 abc")).toBeNull();
    expect(parseLaps("0 12")).toBeNull();
  });
});

describe("the leader row", () => {
  it("is one horse per section: the named one when the times tie, else the best finisher", async () => {
    const { leaderIndexes } = await import("../../src/lib/laps");
    const runners = [{ number: 4, finish: 3 }, { number: 10, finish: 5 }, { number: 11, finish: 1 }];
    const g = [[0, 0], [0, 0.2], [0.3, 0]];
    expect(leaderIndexes(runners, g, [10, null])).toEqual([1, 2]);
    expect(leaderIndexes(runners, g)).toEqual([0, 2]);
    // a name that is not 0.0 behind is ignored
    expect(leaderIndexes(runners, g, [11])).toEqual([0, 2]);
    const { parseLeaders } = await import("../../src/dock/LapsPanel");
    expect(parseLeaders("10 4 - 0")).toEqual([10, 4, null, null]);
    expect(parseLeaders("10 x")).toBeNull();
  });
});
