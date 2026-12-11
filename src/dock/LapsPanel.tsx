/** The lap and position sub-tabs of การแข่งขัน: highlight buttons, and the lap times typed in by hand. */
import type { Race, Runner } from "../lib/model";
import { updateRace } from "../lib/store";
import { lapRunners, sectionCount, sectionEnds } from "../lib/laps";
import { cx } from "@talkmazing/broadcast-shared/lib/cx";
import { Button } from "@talkmazing/broadcast-shared/components/Button";
import { Section, hintClass } from "@talkmazing/broadcast-shared/components/Section";
import { inputClass } from "../components/Field";

/** Under the race while its lap or position page is on: one button per horse to light it up (several at once), the rest dim. */
export function LapHighlightButtons({ race, className }: { race: Race; className?: string }) {
  const hl = race.lapHighlight;
  const set = (lapHighlight: number[]) => updateRace(race.id, (r) => ({ ...r, lapHighlight }));
  return (
    <div className={cx("grid gap-1", className)} data-testid="lap-hl">
      <span className="text-[13px]">ไฮไลต์ม้า (กดเปิด/ปิดทีละตัว ได้หลายตัว ตัวอื่นจะจางลง)</span>
      <div className="grid grid-cols-8 gap-1">
        {lapRunners(race).map((h) => {
          const on = hl.includes(h.number);
          return (
            <button key={h.number} type="button" data-lap-hl={h.number} aria-pressed={on} title={h.name}
              aria-label={on ? `เอาไฮไลต์เบอร์ ${h.number} ออก` : `ไฮไลต์เบอร์ ${h.number}`}
              className={cx("border-2 py-[3px] font-display text-[17px] font-bold", on ? "border-yellow bg-yellow text-navy" : "border-white bg-navy text-white")}
              onClick={() => set(on ? hl.filter((x) => x !== h.number) : [...hl, h.number])}>{h.number}</button>
          );
        })}
      </div>
      {hl.length > 0 && <Button className="w-max px-2.5 py-[3px] text-xs" onClick={() => set([])}>ล้างไฮไลต์</Button>}
    </div>
  );
}


/** "12.9 10.9 12.4" → [12.9, 10.9, 12.4]; null when a value is not a time (0–60 s). */
export function parseLaps(text: string): number[] | null {
  const parts = text.trim().split(/[\s,]+/).filter(Boolean);
  const nums = parts.map(Number);
  return nums.every((x) => Number.isFinite(x) && x > 0 && x <= 60) ? nums : null;
}

/** A box for a list of times: saved when it loses focus; a bad value turns the box red and is not saved. */
function TimesInput({ id, label, value, onSave }: { id: string; label: string; value: number[]; onSave: (v: number[]) => void }) {
  const text = value.map((x) => x.toFixed(1)).join(" ");
  return (
    <input key={text} id={id} aria-label={label} className={cx(inputClass, "font-mono text-xs")} defaultValue={text} placeholder="12.6 10.7 12.4 …"
      onBlur={(e) => { const v = parseLaps(e.target.value); e.target.classList.toggle("!border-danger-ink", v == null); if (v) onSave(v); }} />
  );
}

/** "10 4 4 -" → [10, 4, 4, null] (a dash or 0 = no pick for that section); null when something else is typed. */
export function parseLeaders(text: string): (number | null)[] | null {
  const parts = text.trim().split(/[\s,]+/).filter(Boolean);
  const out = parts.map((p) => (p === "-" || p === "0" ? null : /^\d{1,2}$/.test(p) ? +p : NaN));
  return out.every((x) => x === null || (Number.isInteger(x) && x >= 1 && x <= 30)) ? out : null;
}

export function LapsPanel({ race, view }: { race: Race; view: "laps" | "position" }) {
  const count = sectionCount(race);
  const ends = count ? sectionEnds(race.distanceM ?? count * 200, count) : [];
  const setRunner = (no: number, patch: Partial<Runner>) => updateRace(race.id, (r) => ({ ...r, runners: r.runners.map((h) => (h.number === no ? { ...h, ...patch } : h)) }));
  const speed = (h: Runner, k: 0 | 1, v: string) => {
    const t: [number | null, number | null] = [...(h.topSpeed ?? [null, null])] as [number | null, number | null];
    t[k] = v === "" ? null : Math.min(100, Math.max(0, +v)) || null;
    setRunner(h.number, { topSpeed: t[0] == null && t[1] == null ? null : t });
  };
  return (
    <div className="grid gap-3" role="tabpanel" aria-labelledby={`sub-${view}`}>
      <Section title="ไฮไลต์ม้า (ใช้ร่วมกันทั้งหน้าแลปและหน้าตำแหน่ง)">
        {lapRunners(race).length ? <LapHighlightButtons race={race} /> : <p className={hintClass}>ยังไม่มีม้าที่ใส่แลปครบทุกช่วง</p>}
      </Section>
      {view === "position" ? (
        <Section title="ผู้นำแต่ละช่วง">
          <p className={hintClass}>กราฟตำแหน่งคำนวณจากแลป (เวลาสะสมเทียบกับตัวนำ) แถวบนสุดคือผู้นำตัวเดียว ตัวที่เวลาเท่ากันแต่อยู่หลังลงไปแถว +0.0 · ถ้าเวลาเท่ากันหลายตัว ใส่เบอร์ผู้นำแต่ละช่วงตามใบ JRA คั่นด้วยเว้นวรรค (ช่วงที่ไม่ระบุใส่ -) ถ้าไม่ใส่จะเลือกตัวที่เข้าเส้นอันดับดีกว่า</p>
          <input key={race.leaders.join(" ")} id="lap-leaders" aria-label="เบอร์ผู้นำแต่ละช่วง" className={cx(inputClass, "font-mono text-xs")} placeholder="10 4 4 4 4 4 10 4 11"
            defaultValue={race.leaders.map((x) => x ?? "-").join(" ")}
            onBlur={(e) => { const v = parseLeaders(e.target.value); e.target.classList.toggle("!border-danger-ink", v == null); if (v) updateRace(race.id, (r) => ({ ...r, leaders: v })); }} />
        </Section>
      ) : (
        <Section title="แลปไทม์ (วินาที ช่วงละ 200 ม.)">
          <p className={hintClass}>
            {race.distanceM ? `ระยะ ${race.distanceM} ม. = ${count} ช่วง (${ends.map((m) => m).join(", ")})` : "ใส่ระยะในแท็บข้อมูลก่อน จะรู้จำนวนช่วง"} · พิมพ์เวลาคั่นด้วยเว้นวรรค ช่องจะบันทึกเมื่อคลิกออก ม้าที่ใส่ไม่ครบทุกช่วงจะไม่ขึ้นจอ
          </p>
          <label className="grid gap-1 text-xs" htmlFor="lap-official">ฮาลอนไทม์ทางการ
            <TimesInput id="lap-official" label="ฮาลอนไทม์ทางการ" value={race.furlongs} onSave={(furlongs) => updateRace(race.id, (r) => ({ ...r, furlongs }))} />
          </label>
          <div className="grid gap-1.5" data-testid="lap-rows">
            {race.runners.filter((h) => !h.scratched).map((h) => (
              <div key={h.number} className="grid grid-cols-[30px_minmax(0,1fr)_52px_52px] items-center gap-1 text-xs" data-lap-row={h.number}>
                <span className="grid h-7 place-items-center bg-navy font-display text-[15px] font-bold" title={h.name}>{h.number}</span>
                <span className="grid gap-0.5">
                  <span className={cx("truncate", h.laps.length && h.laps.length !== count ? "text-danger-ink" : "text-ink-muted")}>{h.name || `เบอร์ ${h.number}`}{h.laps.length && h.laps.length !== count ? ` · ${h.laps.length}/${count} ช่วง` : ""}</span>
                  <TimesInput id={`lap-${h.number}`} label={`แลปเบอร์ ${h.number}`} value={h.laps} onSave={(laps) => setRunner(h.number, { laps })} />
                </span>
                <input className={cx(inputClass, "px-1 text-xs")} type="number" step={0.1} aria-label={`ความเร็วสูงสุดครึ่งแรก เบอร์ ${h.number}`} placeholder="km/h" value={h.topSpeed?.[0] ?? ""} onChange={(e) => speed(h, 0, e.target.value)} />
                <input className={cx(inputClass, "px-1 text-xs")} type="number" step={0.1} aria-label={`ความเร็วสูงสุดครึ่งหลัง เบอร์ ${h.number}`} placeholder="km/h" value={h.topSpeed?.[1] ?? ""} onChange={(e) => speed(h, 1, e.target.value)} />
              </div>
            ))}
          </div>
          <p className={hintClass}>สองช่องขวา = ความเร็วสูงสุดครึ่งแรก / ครึ่งหลัง (km/h ไม่ใส่ก็ได้)</p>
        </Section>
      )}
    </div>
  );
}
