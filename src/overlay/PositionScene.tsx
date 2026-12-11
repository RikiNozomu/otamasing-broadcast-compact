/**
 * The position map (1920x1080): how far each horse was behind the leader (seconds) at every section end,
 * worked out from the lap times. Numbered discs per horse; the first three home have their own lines
 * (yellow solid, white dashed, white dotted), the rest a faint line. Finishing order on the right.
 */
import { motion } from "motion/react";
import type { Race } from "../lib/model";
import { cx } from "@talkmazing/broadcast-shared/lib/cx";
import { FitText } from "@talkmazing/broadcast-shared/components/FitText";
import { gaps, lapRunners, leaderIndexes, sectionCount, sectionEnds } from "../lib/laps";
import { ordinal } from "../lib/labels";
import { DIM_HL, horseColors, LapTag, NumberDisc, useLapHighlight } from "./LapsScene";
import { RaceBackground, RaceTitle, SIDE } from "./RaceBackdrop";

const LEGEND_W = 330;
/** The chart and the finishing order start just under the title and run to near the bottom edge. */
const TOP = 222;
const W = 1920 - 2 * SIDE - LEGEND_W - 24, H = 1080 - TOP - 24;
/** Plot area inside the chart box: room for the y labels on the left and the distances below. */
const PL = 96, PR = 40, PT = 70, PB = 64;
// 2R + the 1 px rings fits in 0.1 s of the tallest scale (+3.0), so discs one gap apart never overlap
const R = 9;
/** Gaps past this many seconds go on a row under the scale with their value beside them (JRA style). */
const MAX_GAP = 3;
/** Height of that row, and the room a disc + its small "+3.8" takes in it. */
const OVER_ROW = 2 * R + 14, OVER_SLOT = 2 * R + 40;
const LINES = [
  { stroke: "var(--color-yellow)", dash: undefined, label: "1ST" },
  { stroke: "#FFFFFF", dash: "14 9", label: "2ND" },
  { stroke: "#FFFFFF", dash: "3 7", label: "3RD" },
];

export function PositionScene({ race }: { race: Race }) {
  const runners = lapRunners(race);
  const { hl, dim } = useLapHighlight(race);
  const fade = (no: number) => ({ opacity: dim(no) ? DIM_HL : 1, transition: "opacity .3s" });
  const count = sectionCount(race);
  const ends = sectionEnds(race.distanceM ?? count * 200, count);
  const g = gaps(runners);
  const worst = Math.max(0.5, ...g.flat());
  const yMax = Math.min(MAX_GAP, Math.ceil(worst * 2) / 2);
  const x = (s: number) => PL + ((s + 0.5) / count) * (W - PL - PR);
  // the leader sits alone in the band on top; +0.0 (level with it, but not in front) is the next row down
  const ZERO = PT + 2 * R + 26;
  const bottom = H - PB - (worst > yMax ? OVER_ROW : 0);
  const y = (v: number) => (v > yMax ? bottom + OVER_ROW - R : ZERO + (v / yMax) * (bottom - ZERO));
  const lead = leaderIndexes(runners, g, race.leaders);
  const cyOf = (i: number, s: number) => (lead[s] === i ? PT : y(g[i][s]));
  const ticks = Array.from({ length: Math.round(yMax / 0.5) + 1 }, (_, i) => i * 0.5);
  const top3 = [1, 2, 3].map((p) => runners.findIndex((r) => r.finish === p));

  // horses level with each other (same gap) sit side by side, touching and centred on the section,
  // in number order (JRA style); a different gap keeps its own height even when the discs overlap a little
  const discs = ends.flatMap((_, s) => {
    const order = runners.map((_, i) => i).sort((a, b) => cyOf(a, s) - cyOf(b, s) || runners[a].number - runners[b].number);
    const groups: number[][] = [];
    for (const i of order) {
      const last = groups.at(-1);
      if (last && lead[s] !== last[0] && lead[s] !== i && Math.abs(cyOf(i, s) - cyOf(last[0], s)) < 0.5) last.push(i);
      else groups.push([i]);
    }
    // past the scale: one row, the disc on the section line and the next ones to its right, smallest gap first
    const past = order.filter((i) => lead[s] !== i && g[i][s] > yMax).sort((a, b) => g[a][s] - g[b][s] || runners[a].number - runners[b].number);
    return [...past.map((i, k) => ({ i, s, cx: x(s) + k * OVER_SLOT, cy: cyOf(i, s), over: g[i][s] as number | null })), ...groups.filter((grp) => !past.includes(grp[0])).flatMap((grp) => {
      const cy = cyOf(grp[0], s);
      return [...grp].sort((a, b) => runners[a].number - runners[b].number)
        .map((i, k) => ({ i, s, cx: x(s) + (k - (grp.length - 1) / 2) * (2 * R + 2), cy, over: null }));
    })];
  });
  const at = new Map(discs.map((d) => [`${d.i}-${d.s}`, d]));
  const path = (i: number) => g[i].map((_, s) => { const d = at.get(`${i}-${s}`)!; return `${s ? "L" : "M"}${d.cx.toFixed(1)},${d.cy.toFixed(1)}`; }).join(" ");
  const finished = [...runners].sort((a, b) => (a.finish ?? 99) - (b.finish ?? 99) || a.number - b.number);
  // the finishing order fills the chart height (row height includes the 4 px gap)
  const legendRow = Math.min(64, Math.floor((H + 4) / Math.max(finished.length, 1)));

  return (
    <div className="absolute inset-0 bg-scene" data-testid="position" data-race={race.id}>
      <RaceBackground />
      <RaceTitle race={race} tag={<LapTag>POSITION</LapTag>} />
      <div className="absolute bg-[rgb(10_5_107/.72)] shadow-[0_8px_30px_rgb(0_0_0/.35)]" style={{ left: SIDE, top: TOP, width: W, height: H }}>
        <svg width={W} height={H} className="absolute inset-0 overflow-visible font-display">
          {/* leader band */}
          <rect x={PL - 20} y={PT - R - 6} width={W - PL - PR + 40} height={2 * R + 12} fill="rgb(255 237 13 / .14)" />
          <text x={PL - 30} y={PT + 8} textAnchor="end" fill="var(--color-yellow)" fontSize={22} fontWeight={700} letterSpacing=".04em">LEADER</text>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PL - 20} x2={W - PR + 20} y1={y(t)} y2={y(t)} stroke="rgb(255 255 255 / .14)" strokeWidth={1.5} />
              <text x={PL - 30} y={y(t) + 8} textAnchor="end" fill="#FFFFFF" fontSize={24} fontWeight={600}>+{t.toFixed(1)}</text>
            </g>
          ))}
          {ends.map((m, s) => (
            <g key={m}>
              <line x1={x(s)} x2={x(s)} y1={PT - R} y2={H - PB + 10} stroke="rgb(255 255 255 / .1)" strokeWidth={1.5} />
              <text x={x(s)} y={H - 22} textAnchor="middle" fill="#FFFFFF" fontSize={26} fontWeight={700}>{m}M</text>
            </g>
          ))}
          <text x={22} y={(ZERO + H - PB) / 2} fill="rgb(255 255 255 / .7)" fontSize={20} fontWeight={600} letterSpacing=".06em" textAnchor="middle" transform={`rotate(-90 22 ${(ZERO + H - PB) / 2})`}>SECONDS BEHIND LEADER</text>
          {/* faint lines of every horse (a lit-up horse gets a solid white one), then the first three on top */}
          {runners.map((r, i) => !top3.includes(i) && (
            <g key={r.number} style={fade(r.number)}>
              <motion.path d={path(i)} fill="none" stroke={hl.has(r.number) ? "#FFFFFF" : "rgb(255 255 255 / .28)"} strokeWidth={hl.has(r.number) ? 4 : 2}
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, ease: "easeInOut", delay: 0.3 }} />
            </g>
          ))}
          {top3.map((i, p) => i >= 0 && (
            <g key={`top${p}`} style={fade(runners[i].number)}>
              <motion.path data-testid={`line-${p + 1}`} d={path(i)} fill="none" stroke={LINES[p].stroke} strokeWidth={p ? 4 : 6} strokeDasharray={LINES[p].dash} strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: 1.6, ease: "easeInOut", delay: 0.3 }} />
            </g>
          ))}
        </svg>
        {discs.map((d) => (
          <motion.div key={`${d.i}-${d.s}`} data-testid="disc" data-no={runners[d.i].number} data-section={d.s} className="absolute flex items-center"
            style={{ left: d.cx - R, top: d.cy - R, zIndex: hl.has(runners[d.i].number) ? 1 : undefined }}
            initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25, delay: 0.3 + (d.s / count) * 1.6 }}>
            <span className="flex items-center" style={fade(runners[d.i].number)}>
              <NumberDisc colors={horseColors(race, runners[d.i])} value={runners[d.i].number} size={2 * R} className="rounded-full shadow-[0_0_0_1px_#fff,0_2px_6px_rgb(0_0_0/.45)]" />
              {d.over != null && <span className="ml-1 font-display text-[15px] font-bold text-white/85">+{d.over.toFixed(1)}</span>}
            </span>
          </motion.div>
        ))}
        <div className="absolute top-[18px] right-[40px] flex gap-6 font-display text-[22px] font-bold text-white">
          {LINES.map((l, p) => top3[p] >= 0 && (
            <span key={p} className="flex items-center gap-2">
              <svg width="54" height="8"><line x1="2" x2="52" y1="4" y2="4" stroke={l.stroke} strokeWidth={p ? 4 : 6} strokeDasharray={l.dash} strokeLinecap="round" /></svg>{l.label}
            </span>
          ))}
        </div>
      </div>
      <div data-testid="position-legend" className="absolute grid content-start gap-y-[4px]" style={{ left: 1920 - SIDE - LEGEND_W, top: TOP, width: LEGEND_W }}>
        {finished.map((r, i) => (
          <motion.div key={r.number} data-hl={hl.has(r.number) ? "" : undefined} className={cx("flex items-center gap-2.5 px-3 font-display font-bold transition-colors duration-300", hl.has(r.number) ? "bg-yellow text-navy" : "bg-band text-white")} style={{ height: legendRow - 4, fontSize: legendRow * 0.52 }}
            initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: 0.2 + i * 0.03 }}>
            <span className="w-[52px] flex-none">{r.finish ? ordinal(r.finish) : "–"}</span>
            <NumberDisc colors={horseColors(race, r)} value={r.number} size={legendRow - 12} className="rounded-full" />
            <FitText>{r.name.toUpperCase()}</FitText>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
