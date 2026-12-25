/**
 * Dock tab "OCR": connect to OBS, pick a source, draw boxes on its picture, and read their text live.
 * Values show on their own Browser Source (#/ocr) and can also go into OBS text sources.
 */
import { useRef, useState, type PointerEvent as PE } from "react";
import { cx } from "@talkmazing/broadcast-shared/lib/cx";
import { Button } from "@talkmazing/broadcast-shared/components/Button";
import { Section, hintClass } from "@talkmazing/broadcast-shared/components/Section";
import { Field, inputClass } from "../components/Field";
import { KIND_TH, MODE_TH, newBox, updateBox, updateOcr, useOcr, type OcrBox, type OcrKind, type OcrMode } from "../lib/ocr";
import { connect, disconnect, refreshSources, snapshot, start, stop, useOcrRuntime } from "../lib/ocrRunner";
import type { Toast } from "./Dock";

const EVERY = [[250, "0.25 วิ"], [500, "0.5 วิ"], [1000, "1 วิ"], [2000, "2 วิ"]] as const;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export function OcrTab({ toast }: { toast: Toast }) {
  const d = useOcr();
  const rt = useOcrRuntime();
  const [sel, setSel] = useState<string | null>(null);
  const [presetName, setPresetName] = useState("");
  const on = rt.status === "on";
  const run = (p: Promise<unknown>) => p.catch((e) => toast((e as Error).message, true));

  return (
    <div className="grid content-start gap-3 p-3" id="p-ocr" role="tabpanel" aria-labelledby="tab-ocr">
      <Section title="เชื่อมต่อ OBS">
        <Field id="ocr-url" label="WebSocket">
          <input id="ocr-url" className={inputClass} value={d.url} disabled={on} onChange={(e) => updateOcr((x) => ({ ...x, url: e.target.value }))} />
        </Field>
        <Field id="ocr-pw" label="รหัสผ่าน">
          <input id="ocr-pw" type="password" autoComplete="off" className={inputClass} value={d.password} disabled={on} onChange={(e) => updateOcr((x) => ({ ...x, password: e.target.value }))} />
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          {on ? <Button onClick={disconnect}>ตัดการเชื่อมต่อ</Button>
            : <Button variant="primary" disabled={rt.status === "connecting"} onClick={() => connect()}>{rt.status === "connecting" ? "กำลังเชื่อมต่อ…" : "เชื่อมต่อ"}</Button>}
          <span data-testid="ocr-status" className={cx("text-[13px]", on ? "text-ok" : "text-ink-muted")}>{on ? "เชื่อมต่อแล้ว" : "ยังไม่ได้เชื่อมต่อ"}</span>
        </div>
        {rt.error && <span role="alert" className="text-[13px] text-danger-ink">{rt.error}</span>}
        <span className={hintClass}>ใน OBS: Tools → WebSocket Server Settings → ติ๊ก Enable แล้วกด Show Connect Info เอาพอร์ตและรหัสผ่านมาใส่ รหัสเก็บไว้ในเครื่องนี้เท่านั้น</span>
      </Section>

      <Section title="Source และกรอบที่จะอ่าน">
        <Field id="ocr-source" label="Source">
          <span className="flex gap-1.5">
            <select id="ocr-source" className={inputClass} value={d.source} disabled={!on} onChange={(e) => updateOcr((x) => ({ ...x, source: e.target.value }))}>
              <option value="">— เลือก source —</option>
              {d.source && !rt.sources.includes(d.source) && <option value={d.source}>{d.source}</option>}
              {rt.sources.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <Button disabled={!on} onClick={() => run(refreshSources())} aria-label="โหลดรายชื่อ source ใหม่">↻</Button>
          </span>
        </Field>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button disabled={!on || !d.source} onClick={() => run(snapshot())}>ถ่ายภาพ</Button>
          {rt.running ? <Button onClick={stop}>■ หยุดอ่าน</Button>
            : <Button variant="primary" disabled={!on || !d.source || d.boxes.length === 0} onClick={start}>▶ เริ่มอ่าน</Button>}
        </div>
        <Field id="ocr-every" label="อ่านทุก">
          <select id="ocr-every" className={inputClass} value={d.every} onChange={(e) => updateOcr((x) => ({ ...x, every: +e.target.value }))}>
            {EVERY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <FrameEditor sel={sel} setSel={setSel} />
        <span className={hintClass}>กด "ถ่ายภาพ" แล้วลากบนภาพเพื่อวาดกรอบ ลากในกรอบเพื่อย้าย ลากมุมขวาล่างเพื่อปรับขนาด การวาดกรอบไม่ตัดภาพจริงของ source</span>
      </Section>

      {d.boxes.length > 0 && (
        <Section title={`กรอบ (${d.boxes.length})`}>
          {d.boxes.map((b) => <BoxRow key={b.id} b={b} selected={sel === b.id} onSelect={() => setSel(b.id)} />)}
        </Section>
      )}

      <Section title="ชุดกรอบ (preset)">
        <div className="flex gap-1.5">
          <input aria-label="ชื่อชุดกรอบ" placeholder="เช่น ฟีด JRA" className={inputClass} value={presetName} onChange={(e) => setPresetName(e.target.value)} />
          <Button disabled={!presetName.trim() || d.boxes.length === 0} onClick={() => {
            const name = presetName.trim();
            updateOcr((x) => ({ ...x, presets: [...x.presets.filter((p) => p.name !== name), { name, source: x.source, boxes: x.boxes }] }));
            setPresetName("");
            toast(`บันทึกชุด "${name}" แล้ว`);
          }}>บันทึก</Button>
        </div>
        {d.presets.map((p) => (
          <div key={p.name} className="flex items-center gap-1.5 text-[13px]">
            <span className="min-w-0 flex-1 truncate">{p.name} <span className="text-ink-muted">· {p.boxes.length} กรอบ{p.source ? ` · ${p.source}` : ""}</span></span>
            <Button onClick={() => { updateOcr((x) => ({ ...x, boxes: p.boxes, source: p.source || x.source })); toast(`ใช้ชุด "${p.name}" แล้ว`); }}>ใช้</Button>
            <Button onClick={() => updateOcr((x) => ({ ...x, presets: x.presets.filter((q) => q.name !== p.name) }))} aria-label={`ลบชุด ${p.name}`}>✕</Button>
          </div>
        ))}
        <span className={hintClass}>เก็บกรอบทั้งหมดไว้ใช้ซ้ำ เช่นทุกเรซที่ใช้ฟีดเดียวกัน</span>
      </Section>

      <Section title="ตำแหน่งบนจอ (#/ocr)">
        {([["ocr-x", "แนวนอน", "x", 0, 100, 1], ["ocr-y", "แนวตั้ง", "y", 0, 100, 1], ["ocr-scale", "ขนาด", "scale", 0.5, 2, 0.05]] as const).map(([id, label, k, min, max, step]) => (
          <Field key={id} id={id} label={label}>
            <span className="flex items-center gap-2">
              <input id={id} type="range" className="min-w-0 flex-1 accent-yellow" min={min} max={max} step={step} value={d.overlay[k]}
                onChange={(e) => updateOcr((x) => ({ ...x, overlay: { ...x.overlay, [k]: +e.target.value } }))} />
              <span className="w-11 text-right text-xs text-ink-muted tabular-nums">{k === "scale" ? `${Math.round(d.overlay[k] * 100)}%` : d.overlay[k]}</span>
            </span>
          </Field>
        ))}
        <span className={hintClass}>Browser Source แยก 1920×1080 URL อยู่ในแท็บภาพรวม แสดงเฉพาะกรอบที่ติ๊ก "ขึ้นจอ"</span>
      </Section>
    </div>
  );
}

/** The source picture with the boxes over it: drag on empty space to draw, drag a box to move, drag its corner to resize. */
function FrameEditor({ sel, setSel }: { sel: string | null; setSel: (id: string | null) => void }) {
  const d = useOcr();
  const rt = useOcrRuntime();
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: "draw" | "move" | "size"; id: string; x0: number; y0: number; box: OcrBox } | null>(null);
  const pt = (e: PE) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
  };
  const down = (e: PE, mode: "draw" | "move" | "size", box?: OcrBox) => {
    e.stopPropagation();
    ref.current!.setPointerCapture(e.pointerId);
    const p = pt(e);
    if (mode === "draw") {
      const b = newBox(d.boxes.length + 1, { x: p.x, y: p.y, w: 0, h: 0 });
      updateOcr((x) => ({ ...x, boxes: [...x.boxes, b] }));
      drag.current = { mode, id: b.id, x0: p.x, y0: p.y, box: b };
      setSel(b.id);
    } else if (box) {
      drag.current = { mode, id: box.id, x0: p.x, y0: p.y, box };
      setSel(box.id);
    }
  };
  const move = (e: PE) => {
    const g = drag.current;
    if (!g) return;
    const p = pt(e), b = g.box;
    if (g.mode === "draw") updateBox(g.id, { x: Math.min(g.x0, p.x), y: Math.min(g.y0, p.y), w: Math.abs(p.x - g.x0), h: Math.abs(p.y - g.y0) });
    else if (g.mode === "move") updateBox(g.id, { x: clamp(b.x + p.x - g.x0, 0, 1 - b.w), y: clamp(b.y + p.y - g.y0, 0, 1 - b.h) });
    else updateBox(g.id, { w: clamp(b.w + p.x - g.x0, 0.005, 1 - b.x), h: clamp(b.h + p.y - g.y0, 0.005, 1 - b.y) });
  };
  const up = () => {
    const g = drag.current;
    drag.current = null;
    // a click without a drag makes no box
    if (g?.mode === "draw") updateOcr((x) => ({ ...x, boxes: x.boxes.filter((b) => b.id !== g.id || (b.w > 0.005 && b.h > 0.005)) }));
  };
  return (
    <div ref={ref} data-testid="ocr-frame" className="relative w-full touch-none overflow-hidden border border-line bg-black select-none"
      style={{ aspectRatio: `${rt.frameW} / ${rt.frameH}` }}
      onPointerDown={(e) => down(e, "draw")} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {rt.frame ? <img src={rt.frame} alt="ภาพจาก source" className="pointer-events-none absolute inset-0 h-full w-full" draggable={false} />
        : <span className="absolute inset-0 grid place-items-center text-xs text-ink-muted">ยังไม่มีภาพ กด "ถ่ายภาพ"</span>}
      {d.boxes.map((b) => (
        <div key={b.id} data-box={b.name} onPointerDown={(e) => down(e, "move", b)}
          className={cx("absolute cursor-move border-2", sel === b.id ? "border-yellow" : "border-white/80")}
          style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }}>
          <span className="pointer-events-none absolute -top-[18px] left-0 bg-navy px-1 text-[11px] leading-[16px] whitespace-nowrap text-white">{b.name}</span>
          <span onPointerDown={(e) => down(e, "size", b)} aria-hidden className="absolute -right-[5px] -bottom-[5px] h-[10px] w-[10px] cursor-nwse-resize bg-yellow" />
        </div>
      ))}
    </div>
  );
}

function BoxRow({ b, selected, onSelect }: { b: OcrBox; selected: boolean; onSelect: () => void }) {
  const d = useOcr();
  const rt = useOcrRuntime();
  const read = rt.reads[b.id];
  const id = `ocr-${b.id}`;
  return (
    <div className={cx("grid gap-1.5 border p-2", selected ? "border-yellow" : "border-line")} onFocusCapture={onSelect} onPointerDown={onSelect} data-testid="ocr-box">
      <div className="flex items-center gap-1.5">
        <input aria-label="ชื่อกรอบ" className={cx(inputClass, "flex-1")} value={b.name} onChange={(e) => updateBox(b.id, { name: e.target.value })} />
        <label className="flex items-center gap-1 text-[13px] whitespace-nowrap">
          <input type="checkbox" className="accent-yellow" checked={b.show} onChange={(e) => updateBox(b.id, { show: e.target.checked })} />ขึ้นจอ
        </label>
        <button type="button" aria-label={`ลบ${b.name}`} className="px-1 text-ink-muted"
          onClick={() => updateOcr((x) => ({ ...x, boxes: x.boxes.filter((y) => y.id !== b.id) }))}>✕</button>
      </div>
      <div className="grid grid-cols-2 items-center gap-1.5">
        <select aria-label="ชนิด" className={inputClass} value={b.kind} onChange={(e) => updateBox(b.id, { kind: e.target.value as OcrKind })}>
          {Object.entries(KIND_TH).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <select aria-label="แปลงภาพ" className={inputClass} value={b.mode} onChange={(e) => updateBox(b.id, { mode: e.target.value as OcrMode })}>
          {Object.entries(MODE_TH).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      {b.mode === "white" && (
        <Field id={`${id}-th`} label="ความสว่างตัวอักษร">
          <span className="flex items-center gap-2">
            <input id={`${id}-th`} type="range" min={100} max={250} className="min-w-0 flex-1 accent-yellow" value={b.threshold} onChange={(e) => updateBox(b.id, { threshold: +e.target.value })} />
            <span className="w-11 text-right text-xs text-ink-muted tabular-nums">{b.threshold}</span>
          </span>
        </Field>
      )}
      <Field id={`${id}-text`} label="ส่งเข้า text source">
        <select id={`${id}-text`} className={inputClass} value={b.textSource} onChange={(e) => updateBox(b.id, { textSource: e.target.value })}>
          <option value="">— ไม่ส่ง —</option>
          {b.textSource && !rt.textSources.includes(b.textSource) && <option value={b.textSource}>{b.textSource}</option>}
          {rt.textSources.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </Field>
      <div className="flex items-center gap-2 text-[13px]">
        {read?.thumb && <img src={read.thumb} alt={`ภาพที่อ่านของ${b.name}`} className="h-7 max-w-[45%] border border-line bg-white object-contain" />}
        <span className="text-ink-muted">อ่านได้</span>
        <span data-testid="ocr-value" className="font-display text-lg font-bold text-yellow">{d.values[b.id]?.text || "–"}</span>
        {read && read.raw !== d.values[b.id]?.text && <span className="text-xs text-ink-muted">(ล่าสุด: {read.raw || "ว่าง"})</span>}
      </div>
    </div>
  );
}
