/** Tab "การแข่งขัน": pick any race, edit its data (ข้อมูล), its result (ผล), its lap times (แลป / ตำแหน่ง) or its own style (สไตล์). A scene that is not on screen shows a preview. */
import { WEATHERS, type Weather } from "@talkmazing/broadcast-shared/lib/weather";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { CLASSES, exportFile, parseActive, resultOf, lapsOf, positionOf, GRADES, MAX_RUNNERS, MIN_RUNNERS, SEXES, SEX_TH, SURFACES, type Grade, type Race, type RaceClass, type Runner, type Scheme, type Style } from "../lib/model";
import { customPair, US } from "@talkmazing/broadcast-shared/lib/colors";
import { ExportPanel } from "./ExportPanel";
import { cx } from "@talkmazing/broadcast-shared/lib/cx";
import { update, updateRace, useData } from "../lib/store";
import { RacecardScene } from "../overlay/RacecardScene";
import { ResultScene } from "../overlay/ResultScene";
import { ResultPanel } from "./ResultPanel";
import { LapsPanel } from "./LapsPanel";
import { LapsScene } from "../overlay/LapsScene";
import { PositionScene } from "../overlay/PositionScene";
import { Stage } from "../overlay/Stage";
import { Button } from "@talkmazing/broadcast-shared/components/Button";
import { Field, inputClass } from "../components/Field";
import { Section, hintClass } from "@talkmazing/broadcast-shared/components/Section";
import { Switch } from "@talkmazing/broadcast-shared/components/Switch";
import { FlagPicker } from "./FlagPicker";
import { CardPagesSection } from "./CardPagesSection";
import { pageOfHorse, showCardPage } from "../lib/cardPages";

const SCHEME_LABEL: Record<Scheme, string> = { jra: "JRA 8 สีตามซอง", us: "อเมริกา (Saddle towel)", hk: "ฮ่องกง (ขาว ตัวเลขเขียว)", gb: "อังกฤษ (เหลือง)", fr: "ฝรั่งเศส (เหลือง)", plain: "ไม่มีสี (กรอบขาว)", custom: "Custom" };
const NO_SCHEME_LABEL: Record<Scheme, string> = { ...SCHEME_LABEL, jra: "JRA ตามซองของม้า", gb: "อังกฤษ (น้ำเงิน)", fr: "ฝรั่งเศส (แดง)" };
const CLASS_LABEL: Record<RaceClass, string> = { "2YO": "2YO", "2YO_F": "2YO (ตัวเมีย)", "3YO": "3YO", FM: "F&M" };

export function EditTab({ editing, setEditing }: { editing: string | null; setEditing: (id: string) => void }) {
  const d = useData();
  const [sub, setSub] = useState<"data" | "result" | "laps" | "position" | "style">("data");
  /** The race whose export panel is open. */
  const [exporting, setExporting] = useState<string | null>(null);
  const race = d.races.find((r) => r.id === editing) ?? d.races[0];
  if (!race) return <div className="grid content-start gap-3 p-3" role="tabpanel" id="p-edit"><p className={hintClass}>ยังไม่มีรายการแข่งขัน เพิ่มหรือนำเข้าได้ที่แท็บภาพรวม</p></div>;
  const a = parseActive(d.active);
  // which scene of this race the open sub-tab is about, and whether that scene is on screen
  const view = sub === "result" || sub === "laps" || sub === "position" ? sub : "card";
  const activeOf = { card: race.id, result: resultOf(race.id), laps: lapsOf(race.id), position: positionOf(race.id) }[view];
  const what = { card: "การ์ด", result: "หน้าผล", laps: "หน้าแลป", position: "หน้าตำแหน่ง" }[view];
  const isAct = a.raceId === race.id && a.view === view;
  const set = (patch: Partial<Race>) => updateRace(race.id, (r) => ({ ...r, ...patch }));
  const setStyle = (fn: (s: Style) => Style) => updateRace(race.id, (r) => ({ ...r, style: fn(r.style) }));
  const setRunner = (i: number, patch: Partial<Runner>) =>
    updateRace(race.id, (r) => {
      const runners = r.runners.map((h, j) => (j === i ? { ...h, ...patch } : h));
      const h = runners[i];
      return { ...r, runners, highlight: h.scratched && r.highlight === h.number ? null : r.highlight };
    });
  const S = race.style;
  const n = race.runners.length;
  const showCustom = S.drawScheme === "custom" || S.numberScheme === "custom";
  const text = (k: "name" | "course" | "round" | "postTime" | "date", label: string, extra: Record<string, string> = {}) => (
    <Field id={`f-${k}`} label={label}>
      <input className={inputClass} id={`f-${k}`} value={race[k]} {...extra} onChange={(e) => set({ [k]: e.target.value } as Partial<Race>)} />
    </Field>
  );
  const select = (id: string, label: string, value: string, onChange: (v: string) => void, options: [string, string][]) => (
    <Field id={id} label={label}>
      <select id={id} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Field>
  );
  const subtabs = [["data", "ข้อมูล"], ["result", "ผล"], ["laps", "แลป"], ["position", "ตำแหน่ง"], ["style", "สไตล์"]] as const;

  return (
    <div className="grid content-start gap-3 p-3" role="tabpanel" id="p-edit" aria-labelledby="tab-edit">
      <div className="flex flex-wrap gap-1" role="tablist" aria-label="เลือกรายการที่จะแก้ไข">
        {d.races.map((x) => {
          const on = x.id === race.id;
          return (
            <button key={x.id} type="button" role="tab" data-e={x.id} aria-selected={on} onClick={() => setEditing(x.id)}
              className={cx("inline-flex items-center gap-1.5 border px-2.5 py-1 font-display text-base leading-[normal] font-bold", on ? "border-yellow bg-yellow text-navy" : "border-line bg-studio text-ink-muted")}>
              {parseActive(d.active).raceId === x.id && <span className="size-[7px] rounded-full bg-ok" title="Active" />}{x.round || x.name}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span>{isAct ? `${what}ของรายการนี้ Active อยู่ แก้แล้วขึ้นจอทันที` : `${what}นี้ไม่ได้ Active แก้ได้ แต่ยังไม่ขึ้นจอ (ดูพรีวิวด้านล่าง)`}</span>
        <span className="flex flex-wrap gap-1.5">
          {!isAct && <Button variant="primary" onClick={() => update((x) => ({ ...x, active: activeOf }))}>{view === "card" ? "ตั้งเป็น Active" : `ตั้ง${what}เป็น Active`}</Button>}
          <Button aria-expanded={exporting === race.id} onClick={() => setExporting((x) => (x === race.id ? null : race.id))}>ส่งออกรายการนี้</Button>
        </span>
      </div>
      <AnimatePresence>
        {exporting === race.id && (
          <ExportPanel key="export" onClose={() => setExporting(null)}
            job={{ name: `${race.date.replaceAll("-", "")}-${(race.round || race.name).replace(/\W+/g, "")}.json`, text: JSON.stringify(exportFile(d, race.id), null, 2), count: 1 }} />
        )}
      </AnimatePresence>
      {!isAct && <div className="relative aspect-video overflow-hidden border border-line" data-testid="preview"><Stage className="pointer-events-none">{view === "result" ? <ResultScene race={race} /> : view === "laps" ? <LapsScene race={race} /> : view === "position" ? <PositionScene race={race} /> : <RacecardScene race={race} />}</Stage></div>}

      <div className="grid grid-cols-5 border border-line" role="tablist" aria-label="ส่วนที่แก้ไข">
        {subtabs.map(([k, label]) => (
          <button key={k} type="button" role="tab" id={`sub-${k}`} aria-selected={sub === k} onClick={() => setSub(k)}
            className={cx("relative p-[7px] text-[13px]", sub === k ? "bg-raised text-ink" : "bg-studio text-ink-muted")}>
            {label}
            {sub === k && <motion.span layoutId="edit-subtab" className="absolute inset-x-0 bottom-0 h-[3px] bg-yellow" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
          </button>
        ))}
      </div>

      {sub === "data" ? (
        <div className="grid gap-3" role="tabpanel" aria-labelledby="sub-data">
          <Section title="ข้อมูลรายการ">
            {text("name", "ชื่อรายการ")}
            {text("date", "วันที่", { type: "date" })}
            {text("round", "เลขรอบ", { maxLength: "12", placeholder: "เช่น 11R, R11, Main" })}
            {text("postTime", "เวลาออกตัว", { placeholder: "15:40" })}
            {text("course", "สนาม")}
            {select("f-surface", "พื้น", race.surface, (v) => set({ surface: v as Race["surface"] }), SURFACES.map((x) => [x, x]))}
            <Field id="f-dist" label="ระยะ (เมตร)">
              <input className={inputClass} id="f-dist" type="number" min={800} max={7000} step={100} value={race.distanceM ?? ""} onChange={(e) => set({ distanceM: e.target.value ? Math.round(+e.target.value) : null })} />
            </Field>
            {select("f-weather", "สภาพอากาศ", race.weather ?? "", (v) => set({ weather: (v || null) as Weather | null }), [["", "ไม่ใส่"], ...(Object.keys(WEATHERS) as Weather[]).map((w): [string, string] => [w, WEATHERS[w]])])}
            {select("f-grade", "เกรด", race.grade ?? "", (v) => set({ grade: (v || null) as Grade | null }), [["", "ไม่มี"], ...GRADES.map((g): [string, string] => [g, g === "L" ? "Listed" : g === "OP" ? "Open (OP)" : g])])}
            <Switch on={race.jump} label="Jump race (ขึ้น J- หน้าเกรด)" onToggle={() => set({ jump: !race.jump })} />
            <Switch on={race.drawPending} testId="draw-pending" label="ยังไม่ประกาศเลขซอง (บนจอโชว์แค่รายชื่อม้า ไม่มีเบอร์/ซอง)" onToggle={() => set({ drawPending: !race.drawPending })} />
            {select("f-class", "Class", race.class ?? "", (v) => set({ class: (v || null) as RaceClass | null }), [["", "ไม่มี"], ...(Object.keys(CLASSES) as RaceClass[]).map((c): [string, string] => [c, CLASS_LABEL[c]])])}
          </Section>
          <CardPagesSection race={race} />
          <Section title="ไฮไลต์ม้าบนจอ (กดซ้ำเพื่อเอาออก)">
            <div className="grid grid-cols-8 gap-1">
              {race.runners.map((h) => {
                const on = race.highlight === h.number;
                return (
                  <button key={h.number} type="button" data-h={h.number} aria-pressed={on} disabled={h.scratched}
                    className={cx("border-2 py-[3px] font-display text-[17px] font-bold disabled:opacity-35", on ? "border-yellow bg-yellow text-navy" : "border-white bg-navy text-white")}
                    onClick={() => updateRace(race.id, (r) => ({ ...r, highlight: on ? null : h.number,
                      // turn the racecard to the page with the highlighted horse
                      card: on ? r.card : showCardPage(r, pageOfHorse(r, h.number)) }))}>{h.number}</button>
                );
              })}
            </div>
          </Section>
          <Section title={`ม้า ${n} ตัว (รองรับ ${MIN_RUNNERS}–${MAX_RUNNERS})`}>
            <div className="grid gap-1.5">
            <div className="runner-head text-[11px] text-ink-muted" aria-hidden="true"><span className="[grid-area:no]">No</span><span className="[grid-area:name]">ชื่อม้า / จ็อกกี้</span><span className="[grid-area:hflag]">ธง</span><span className="wide-only [grid-area:fav]">Fav</span><span className="wide-only [grid-area:scr]">ถอน</span></div>
            <div className="grid gap-1.5" data-testid="runner-rows">
              {race.runners.map((h, i) => (
                <div className="runner-row border-b border-line pb-1.5 text-xs" key={h.number}>
                  <span className="[grid-area:no] bg-navy py-[3px] text-center font-display text-[15px] font-bold">{h.number}</span>
                  <input className={cx(inputClass, "[grid-area:name]")} aria-label={`ชื่อม้าเบอร์ ${h.number}`} value={h.name} onChange={(e) => setRunner(i, { name: e.target.value })} />
                  <div className="[grid-area:hflag]"><FlagPicker label={`ธงม้าเบอร์ ${h.number}`} value={h.horseCountry} centers onChange={(c) => setRunner(i, { horseCountry: c })} /></div>
                  <span className="narrow-only text-center text-[10px] text-ink-muted [grid-area:favl]">Fav</span>
                  <input className={cx(inputClass, "[grid-area:fav]")} type="number" min={1} max={MAX_RUNNERS} aria-label={`อันดับตัวเต็งเบอร์ ${h.number}`} title="อันดับตัวเต็ง (Fav)" value={h.fav ?? ""} onChange={(e) => setRunner(i, { fav: e.target.value ? Math.max(1, Math.round(+e.target.value)) : null })} />
                  <label className="flex items-center justify-center gap-1 [grid-area:scr]">
                    <input type="checkbox" aria-label={`ถอนเบอร์ ${h.number}`} checked={h.scratched} onChange={(e) => setRunner(i, { scratched: e.target.checked })} />
                    <span className="narrow-only text-[10px] text-ink-muted" aria-hidden="true">ถอน</span>
                  </label>
                  {S.autoDraw ? null : <input className={cx(inputClass, "px-0.5 text-center [grid-area:draw]")} type="number" min={1} max={MAX_RUNNERS} aria-label={`ซองเบอร์ ${h.number}`} title="ซอง" placeholder="ซอง" value={h.draw ?? ""} onChange={(e) => setRunner(i, { draw: e.target.value ? Math.round(+e.target.value) : null })} />}
                  <input className={cx(inputClass, "[grid-area:jockey]")} aria-label={`จ็อกกี้เบอร์ ${h.number}`} placeholder="จ็อกกี้" value={h.jockey} onChange={(e) => setRunner(i, { jockey: e.target.value })} />
                  <div className="[grid-area:jflag]"><FlagPicker label={`ธงจ็อกกี้เบอร์ ${h.number}`} value={h.jockeyCountry} onChange={(c) => setRunner(i, { jockeyCountry: c })} /></div>
                  <input className={cx(inputClass, "px-0.5 text-center [grid-area:wt]")} type="number" min={30} max={80} step={0.5} aria-label={`น้ำหนักจ็อกกี้เบอร์ ${h.number}`} title="น้ำหนักจ็อกกี้ (กก.)" placeholder="กก." value={h.weight ?? ""} onChange={(e) => setRunner(i, { weight: e.target.value ? Math.round(+e.target.value * 2) / 2 : null })} />
                  <span className="text-center text-[10px] text-ink-muted [grid-area:asl]">อายุ</span>
                  <div className="flex min-w-0 items-center gap-1 [grid-area:as]">
                    <input className={cx(inputClass, "w-14 min-w-0")} type="number" min={1} max={30} aria-label={`อายุม้าเบอร์ ${h.number}`} title="อายุ (ปี)" placeholder="อายุ" value={h.age ?? ""} onChange={(e) => setRunner(i, { age: e.target.value ? Math.min(30, Math.max(1, Math.round(+e.target.value))) : null })} />
                    <select className={cx(inputClass, "w-auto min-w-0")} aria-label={`เพศม้าเบอร์ ${h.number}`} title="เพศ" value={h.sex ?? ""} onChange={(e) => setRunner(i, { sex: (e.target.value || null) as Runner["sex"] })}>
                      <option value="">เพศ –</option>
                      {SEXES.map((x) => <option key={x} value={x}>{x} · {SEX_TH[x]}</option>)}
                    </select>
                  </div>
                  <span className="text-center text-[10px] text-ink-muted [grid-area:hwl]">ตัวม้า</span>
                  <div className="flex min-w-0 items-center gap-1 [grid-area:hw]">
                    <input className={cx(inputClass, "w-20 min-w-0")} type="number" min={200} max={800} aria-label={`น้ำหนักตัวม้าเบอร์ ${h.number}`} title="น้ำหนักตัวม้า (กก.)" placeholder="น้ำหนักตัว กก." value={h.horseWeight ?? ""} onChange={(e) => setRunner(i, { horseWeight: e.target.value ? Math.round(+e.target.value) : null })} />
                    {h.horseWeightChange === "n/a" ? (
                      <input className={cx(inputClass, "w-16 min-w-0 text-ink-muted")} readOnly aria-label={`น้ำหนักตัวม้าเปลี่ยนเบอร์ ${h.number}`} value="n/a" />
                    ) : (
                      <input className={cx(inputClass, "w-16 min-w-0")} type="number" min={-99} max={99} aria-label={`น้ำหนักตัวม้าเปลี่ยนเบอร์ ${h.number}`} title="เพิ่ม/ลดจากครั้งก่อน (กก.)" placeholder="+/-" value={h.horseWeightChange ?? ""} onChange={(e) => setRunner(i, { horseWeightChange: e.target.value ? Math.round(+e.target.value) : null })} />
                    )}
                    <button type="button" className={cx("shrink-0 rounded px-1 text-[10px]", "border", h.horseWeightChange === "n/a" ? "border-yellow bg-yellow text-navy" : "border-line bg-studio text-ink-muted")} aria-pressed={h.horseWeightChange === "n/a"} aria-label={`ครั้งก่อนไม่ได้ชั่งน้ำหนัก เบอร์ ${h.number}`} title="ครั้งก่อนไม่ได้ชั่ง: แสดงส่วนต่างเป็น n/a" onClick={() => setRunner(i, { horseWeightChange: h.horseWeightChange === "n/a" ? null : "n/a" })}>n/a</button>
                  </div>
                </div>
              ))}
            </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button disabled={n >= MAX_RUNNERS} onClick={() => updateRace(race.id, (r) => ({ ...r, runners: [...r.runners, { number: Math.max(...r.runners.map((x) => x.number)) + 1, draw: null, name: "", jockey: "", horseCountry: "", jockeyCountry: "", fav: null, age: null, sex: null, horseWeight: null, horseWeightChange: null, weight: null, scratched: false, finish: null, outcome: null, time: "", margin: "", laps: [], topSpeed: null }] }))}>+ เพิ่มม้า</Button>
              <Button disabled={n <= MIN_RUNNERS} onClick={() => updateRace(race.id, (r) => { const runners = r.runners.slice(0, -1); return { ...r, runners, highlight: runners.some((x) => x.number === r.highlight) ? r.highlight : null }; })}>− ลบตัวท้าย</Button>
            </div>
          </Section>
        </div>
      ) : sub === "result" ? (
        <div className="grid gap-3">
          <ResultPanel race={race} />
        </div>
      ) : sub === "laps" || sub === "position" ? (
        <LapsPanel race={race} view={sub} />
      ) : (
        <div className="grid gap-3" role="tabpanel" aria-labelledby="sub-style">
          <Section title="สีช่อง DRAW (ซอง)">
            <select aria-label="สีช่อง DRAW" className={inputClass} value={S.drawScheme} onChange={(e) => setStyle((s) => ({ ...s, drawScheme: e.target.value as Scheme }))}>
              {(Object.keys(SCHEME_LABEL) as Scheme[]).map((k) => <option key={k} value={k}>{SCHEME_LABEL[k]}</option>)}
            </select>
            <Switch on={S.autoDraw} label="คำนวณเลขซองให้อัตโนมัติตามกฎ JRA" onToggle={() => setStyle((s) => ({ ...s, autoDraw: !s.autoDraw }))} />
          </Section>
          <Section title="สีช่อง NO. (เบอร์)">
            <select aria-label="สีช่อง NO." className={inputClass} value={S.numberScheme} onChange={(e) => setStyle((s) => ({ ...s, numberScheme: e.target.value as Scheme }))}>
              {(["plain", "jra", "us", "gb", "fr", "custom"] as Scheme[]).map((k) => <option key={k} value={k}>{NO_SCHEME_LABEL[k]}</option>)}
            </select>
          </Section>
          {showCustom && (
            <Section title="ชุดสี Custom (สีพื้น / สีตัวเลข)">
              <div className="grid grid-cols-6 gap-1">
                {Array.from({ length: Math.max(n, 8) }, (_, i) => i + 1).map((k) => {
                  const [bg, fg] = customPair(S, k);
                  const setPair = (p: [string, string]) => setStyle((s) => ({ ...s, customColors: { ...s.customColors, [k]: p } }));
                  const picker = "h-4 w-full cursor-pointer border-0 bg-transparent p-0";
                  return (
                    <div className="grid justify-items-center gap-0.5 text-[10px] text-ink-muted" key={k}>
                      <span className="grid h-[26px] w-full place-items-center font-display text-base font-bold" style={{ background: bg, color: fg }}>{k}</span>
                      <input type="color" className={picker} aria-label={`สีพื้นเบอร์ ${k}`} value={bg} onChange={(e) => setPair([e.target.value.toUpperCase(), fg])} />
                      <input type="color" className={picker} aria-label={`สีตัวเลขเบอร์ ${k}`} value={fg} onChange={(e) => setPair([bg, e.target.value.toUpperCase()])} />
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button onClick={() => setStyle((s) => ({ ...s, customColors: Object.fromEntries(Object.entries(US).map(([k, v]) => [k, [...v] as [string, string]])) }))}>เริ่มจากสีอเมริกา</Button>
              </div>
            </Section>
          )}
          <Section title="ป้ายเกรด">
            <select aria-label="รูปแบบป้ายเกรด" className={inputClass} value={S.gradeStyle} onChange={(e) => setStyle((s) => ({ ...s, gradeStyle: e.target.value as Style["gradeStyle"] }))}>
              <option value="jra">แบบญี่ปุ่น (GI / GII / GIII / LR)</option>
              <option value="intl">สากล (G1 / G2 / G3 / L)</option>
            </select>
          </Section>
          <Section title="แสดงบนการ์ด">
            {([["draw", "ช่อง DRAW (ซอง)"], ["grade", "ป้ายเกรด"], ["class", "ป้าย Class"], ["fav", "ป้าย Fav (อันดับตัวเต็ง)"], ["ageSex", "อายุ+เพศ (เช่น 3G)"], ["horseFlag", "ธงชาติม้า"], ["jockeyFlag", "ธงชาติจ็อกกี้"], ["horseWeight", "น้ำหนักตัวม้า"], ["weight", "น้ำหนักจ็อกกี้ (ที่ม้าแบก)"]] as const).map(([k, label]) => (
              <Switch key={k} on={S.show[k]} label={label} testId={`show-${k}`} onToggle={() => setStyle((s) => ({ ...s, show: { ...s.show, [k]: !s.show[k] } }))} />
            ))}
          </Section>
        </div>
      )}
    </div>
  );
}
