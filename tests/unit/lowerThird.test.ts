import { describe, expect, it } from "vitest";
import { exportFile, mergeImport, parseFile, type AppData } from "../../src/lib/model";
import { sampleData } from "../../src/lib/sample";
import { boxColors } from "@talkmazing/broadcast-shared/lib/colors";
import { lowerThirdBox, runnerColors, lowerThirdRunner, signedChange } from "../../src/overlay/LowerThird";

const withLt = (patch: Partial<AppData["lowerThird"]>): AppData => {
  const d = sampleData();
  return { ...d, lowerThird: { ...d.lowerThird, ...patch } };
};

describe("lower third", () => {
  it("places the plate inside the screen at any size", () => {
    expect(lowerThirdBox({ x: 0, y: 0, scale: 1 })).toMatchObject({ left: 0, top: 0, w: 1200, h: 150 });
    expect(lowerThirdBox({ x: 100, y: 100, scale: 1 })).toMatchObject({ left: 720, top: 930 });
    expect(lowerThirdBox({ x: 100, y: 100, scale: 1.5 })).toMatchObject({ left: 120, top: 855 });
  });
  it("shows a runner only when it is picked, in a race that exists, and not scratched", () => {
    const d = sampleData();
    expect(lowerThirdRunner(d.races, { ...d.lowerThird, raceId: "sample-11", number: null })).toBeNull();
    expect(lowerThirdRunner(d.races, { ...d.lowerThird, raceId: "sample-11", number: 9 })?.runner.number).toBe(9);
    expect(lowerThirdRunner(d.races, { ...d.lowerThird, raceId: "sample-11", number: 6 })).toBeNull(); // scratched
    expect(lowerThirdRunner(d.races, { ...d.lowerThird, raceId: "gone", number: 1 })).toBeNull();
  });
  it("number box colours: by number = NO. colours; by draw = DRAW colours (JRA with no draw: waku from the number)", () => {
    const race = structuredClone(sampleData().races[0]);
    race.style.drawScheme = "jra"; race.style.numberScheme = "plain"; race.style.autoDraw = false;
    const n = race.runners.length, S = race.style;
    const r = { ...race.runners[0], number: 1, draw: 7 };
    expect(runnerColors(race, r, true)).toEqual(boxColors("jra", 7, 1, n, S, false));
    expect(runnerColors(race, { ...r, draw: null }, true)).toEqual(boxColors("jra", 1, 1, n, S, true));
    expect(runnerColors(race, r, false)).toBeNull(); // plain NO. box
  });
  it("writes the weight change with a sign", () => {
    expect([signedChange(4), signedChange(0), signedChange(-4), signedChange("n/a")]).toEqual(["+4", "±0", "−4", "n/a"]);
  });
  it("exports position and size but not the runner on screen; import keeps the runner if its race stays", () => {
    const d = withLt({ raceId: "sample-11", number: 3, x: 50, scale: 1.2 });
    const file = exportFile(d);
    expect(file.lowerThird).toEqual({ look: "brand", colors: "number", raceId: null, number: null, x: 50, y: 90, scale: 1.2 });
    const res = parseFile(JSON.stringify({ ...file, lowerThird: { look: "tv", x: 10, y: 20, scale: 0.8 } }));
    if (!res.ok) throw new Error(res.error);
    const replaced = mergeImport(d, res.data, "replace");
    expect(replaced.lowerThird).toEqual({ look: "tv", colors: "number", raceId: "sample-11", number: 3, x: 10, y: 20, scale: 0.8 });
    // the race went away: the plate is hidden
    const other = parseFile(JSON.stringify({ races: [{ date: "2026-01-01", name: "X", runners: [{ number: 1 }, { number: 2 }] }] }));
    if (!other.ok) throw new Error(other.error);
    expect(mergeImport(d, other.data, "replace").lowerThird).toMatchObject({ raceId: null, number: null, x: 50 });
    expect(mergeImport(d, other.data, "append").lowerThird).toMatchObject({ raceId: "sample-11", number: 3 });
  });
});
