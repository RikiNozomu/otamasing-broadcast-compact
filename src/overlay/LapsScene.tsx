/**
 * The lap time page (1920x1080): every horse's time for each section (from the tracking sheet), with the
 * fastest of each column lit in yellow, the sums beside them (total, first 3F, 1000 m, last 4F/3F/2F),
 * top speed in each half, and the race's official furlong times as the last row.
 */
import { motion } from "motion/react";
import type { Race, Runner } from "../lib/model";
import { boxColors, boxExtra, drawOf, numberFont } from "@talkmazing/broadcast-shared/lib/colors";
import { cx } from "@talkmazing/broadcast-shared/lib/cx";
import { FitText } from "@talkmazing/broadcast-shared/components/FitText";
import { fmtTime, heat, lapRunners, sectionCount, sectionEnds, sums, SUMS, type SumKey } from "../lib/laps";
import { ordinal } from "../lib/labels";
import { EASE } from "./RacecardScene";
import { RaceBackground, RaceTitle, SIDE, TABLE_TOP, TABLE_W } from "./RaceBackdrop";

/** Colours of a horse's number: the JRA waku for JRA races (as on the gates), else the race's NO. colours; null = plain. */
export function horseColors(race: Race, h: Runner) {
  const S = race.style, n = race.runners.length;
  return S.drawScheme === "jra"
    ? boxColors("jra", drawOf(S, h.number, h.draw, n), h.number, n, S, false)
    : boxColors(S.numberScheme, h.number, h.number, n, S, true);
}

/** Yellow lights by heat level: 3 = best of the column (yellow), 2 = 2nd–3rd (pale yellow), 1 = 4th–5th (yellow text). */
const HEAT_BG = ["", "", "#FFF6A8", "var(--color-yellow)"];
const HEAT_INK = ["", "var(--color-yellow)", "var(--color-navy)", "var(--color-navy)"];

const SUM_KEYS = SUMS.map((s) => s.key);
const BOTTOM = 40;
/** Height of the header and of the official row (two lines each). */
const HEAD_H = 62, OFFICIAL_H = 74;

export function LapTag({ children }: { children: string }) {
  return <span data-testid="laps-tag" className="w-fit bg-yellow px-4 py-1.5 font-display text-[34px] leading-none font-bold tracking-[.08em] text-navy [text-shadow:none]">{children}</span>;
}

export function NumberDisc({ colors, value, size, className }: { colors: readonly [string, string] | null; value: number; size: number; className?: string }) {
  return (
    <span className={cx("grid flex-none place-items-center font-bold leading-none", !colors && "bg-scene text-white shadow-[inset_0_0_0_3px_#fff]", className)}
      style={{ ...numberFont, width: size, height: size, fontSize: size * 0.62, ...(colors && { background: colors[0], color: colors[1], ...boxExtra(colors) }) }}>
      {value}
    </span>
  );
}

/** Opacity of a horse that is not lit up while others are (lap and position pages). */
export const DIM_HL = 0.3;
/** The horses lit up from the dock, and whether a horse is dimmed (some are lit, this one is not). */
export function useLapHighlight(race: Race) {
  const hl = new Set(race.lapHighlight);
  return { hl, dim: (no: number) => hl.size > 0 && !hl.has(no) };
}

export function LapsScene({ race }: { race: Race }) {
  const runners = lapRunners(race);
  const { hl, dim } = useLapHighlight(race);
  const count = sectionCount(race);
  const ends = sectionEnds(race.distanceM ?? count * 200, count);
  const official = race.furlongs.length === count ? race.furlongs : null;
  const showSpeed = runners.some((r) => r.topSpeed);
  const showPos = runners.some((r) => r.finish != null);

  // per runner: sums; per column: heat levels
  const rowSums = runners.map((r) => sums(r.laps, ends));
  const lapHeat = ends.map((_, s) => heat(runners.map((r) => r.laps[s])));
  const sumHeat = Object.fromEntries(SUM_KEYS.map((k) => [k, heat(rowSums.map((x) => x[k]))])) as Record<SumKey, number[]>;
  const speedHeat = [0, 1].map((k) => heat(runners.map((r) => r.topSpeed?.[k] ?? null), false));
  const officialSums = official ? sums(official, ends) : null;
  const sumKeys = SUM_KEYS.filter((k) => rowSums.some((x) => x[k] != null));

  const rowH = Math.min(54, Math.floor((1080 - TABLE_TOP - BOTTOM - HEAD_H - (official ? OFFICIAL_H + 10 : 0)) / Math.max(runners.length, 1)) );
  const fs = Math.round(rowH * 0.6);
  const cols = [showPos ? "64px" : null, "64px", "minmax(0,300px)", `repeat(${count}, minmax(0,1fr))`, ...sumKeys.map((k) => (k === "time" ? "112px" : "84px")), ...(showSpeed ? ["92px", "92px"] : [])].filter(Boolean).join(" ");
  const cell = "flex h-full items-center justify-center whitespace-nowrap font-display font-semibold";
  const bandCell = cx(cell, "bg-band");
  const head = "flex h-full items-center justify-center text-center font-display text-[20px] leading-[1.05] font-bold tracking-[.04em] whitespace-pre-line text-white [text-shadow:0_2px_8px_rgb(0_0_0/.4)]";
  const lit = (lv: number) => ({ background: HEAT_BG[lv] || undefined, color: HEAT_INK[lv] || undefined });
  const sumLabel = (k: SumKey) => ({ time: "TIME", f3f: "FIRST\n3F", m1000: "1000M\nPASS", l4f: "LAST\n4F", l3f: "LAST\n3F", l2f: "LAST\n2F" })[k];

  return (
    <div className="absolute inset-0 bg-scene" data-testid="laps" data-race={race.id}>
      <RaceBackground />
      <RaceTitle race={race} tag={<LapTag>LAP TIME</LapTag>} />
      <div className="absolute grid content-start gap-y-[3px]" style={{ left: SIDE, top: TABLE_TOP, width: TABLE_W }}>
        <div data-testid="laps-head" className="grid gap-x-[3px]" style={{ gridTemplateColumns: cols, height: HEAD_H }}>
          {showPos && <span className={head}>POS</span>}<span className={head}>NO.</span><span className={cx(head, "justify-start px-4")}>HORSE</span>
          {ends.map((m) => <span key={m} className={head}>{m}M</span>)}
          {sumKeys.map((k) => <span key={k} className={head}>{sumLabel(k)}</span>)}
          {showSpeed && <><span className={head}>{"TOP KM/H\n1ST HALF"}</span><span className={head}>{"TOP KM/H\n2ND HALF"}</span></>}
        </div>
        {runners.map((r, i) => (
          <div key={r.number} className="transition-opacity duration-300" style={{ opacity: dim(r.number) ? DIM_HL : 1 }}>
          <motion.div data-no={r.number} data-hl={hl.has(r.number) ? "" : undefined} className="grid gap-x-[3px]" style={{ gridTemplateColumns: cols, height: rowH - 3, fontSize: fs }}
            initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0, transition: { duration: 0.3, ease: EASE, delay: 0.2 + i * 0.03 } }}>
            {showPos && <span className={cx(bandCell, "font-bold")}>{r.finish ? ordinal(r.finish) : "–"}</span>}
            <span className={cx(cell, "font-bold")}><NumberDisc colors={horseColors(race, r)} value={r.number} size={rowH - 3} className="!h-full !w-full" /></span>
            <span className={cx(bandCell, "justify-start px-4 font-bold transition-colors duration-300", hl.has(r.number) && "bg-yellow text-navy")}><FitText>{r.name.toUpperCase()}</FitText></span>
            {r.laps.map((x, s) => <span key={s} data-testid="lap" data-heat={lapHeat[s][i]} className={bandCell} style={lit(lapHeat[s][i])}>{x.toFixed(1)}</span>)}
            {sumKeys.map((k) => <span key={k} data-testid={`sum-${k}`} className={cx(bandCell, k === "time" && "font-bold")} style={lit(sumHeat[k][i])}>{fmtTime(rowSums[i][k])}</span>)}
            {showSpeed && [0, 1].map((k) => <span key={k} data-testid="speed" className={bandCell} style={lit(speedHeat[k][i])}>{r.topSpeed?.[k]?.toFixed(1) ?? "–"}</span>)}
          </motion.div>
          </div>
        ))}
        {official && officialSums && (
          <motion.div data-testid="official" className="mt-[7px] grid gap-x-[3px] border-t-[3px] border-yellow pt-[6px]" style={{ gridTemplateColumns: cols, height: OFFICIAL_H }}
            initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.4, delay: 0.3 + runners.length * 0.03 } }}>
            <span className={cx(head, "justify-start px-4 text-left")} style={{ gridColumn: `1 / span ${showPos ? 3 : 2}` }}>{"FURLONG TIME\n(OFFICIAL)"}</span>
            {official.map((x, s) => {
              const cum = official.slice(0, s + 1).reduce((a, b) => a + b, 0);
              return (
                <span key={s} data-testid="furlong" className="flex h-full flex-col items-center justify-center bg-white text-navy">
                  <span className="font-display text-[34px] leading-none font-bold">{x.toFixed(1)}</span>
                  <span className="font-display text-[18px] leading-tight font-semibold text-navy/70">{fmtTime(cum)}</span>
                </span>
              );
            })}
            {sumKeys.map((k) => <span key={k} className={cx(cell, "bg-white text-[30px] font-bold text-navy")}>{fmtTime(officialSums[k])}</span>)}
            {showSpeed && <span className="col-span-2" />}
          </motion.div>
        )}
      </div>
    </div>
  );
}
