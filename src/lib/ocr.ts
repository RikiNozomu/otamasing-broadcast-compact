/**
 * OCR boxes: read text from parts of an OBS source (e.g. the JRA feed's time, speed and leaders).
 * Settings and the latest values live in their own localStorage key (not in the race JSON), shared by
 * the dock (which reads the source) and the #/ocr Browser Source (which shows the values), synced like store.ts.
 */
import { useSyncExternalStore } from "react";

export type OcrKind = "number" | "text";
/** How a box is cleaned before reading: as is, keep only bright (white) text, or invert. */
export type OcrMode = "plain" | "white" | "invert";

export type OcrBox = {
  id: string;
  name: string;
  /** Position in the source frame, 0–1. */
  x: number; y: number; w: number; h: number;
  kind: OcrKind;
  mode: OcrMode;
  /** Brightness 0–255 above which a pixel counts as text in "white" mode. */
  threshold: number;
  /** Show on #/ocr. */
  show: boolean;
  /** Also write the value into this OBS text source ("" = none). */
  textSource: string;
};

export type OcrValue = { text: string; at: number };

export type OcrData = {
  url: string;
  password: string;
  source: string;
  /** Pause between reads, ms. */
  every: number;
  /** Was reading when the dock closed: resume when it opens again. */
  running: boolean;
  boxes: OcrBox[];
  presets: { name: string; source: string; boxes: OcrBox[] }[];
  values: Record<string, OcrValue>;
  /** Where the #/ocr panel sits (0–100 of the free room) and its size. */
  overlay: { x: number; y: number; scale: number };
};

export const KIND_TH: Record<OcrKind, string> = { number: "ตัวเลข", text: "ข้อความ" };
export const MODE_TH: Record<OcrMode, string> = { plain: "ภาพปกติ", white: "ดึงตัวสีขาว", invert: "กลับสี" };

export const newOcr = (): OcrData => ({
  url: "ws://127.0.0.1:4455", password: "", source: "", every: 500, running: false,
  boxes: [], presets: [], values: {}, overlay: { x: 4, y: 8, scale: 1 },
});

export const newBox = (n: number, at: Pick<OcrBox, "x" | "y" | "w" | "h">): OcrBox => ({
  id: `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  name: `กรอบ ${n}`, ...at, kind: "number", mode: "white", threshold: 180, show: true, textSource: "",
});

// ---- storage (same sync pattern as store.ts, own key and channel) ----
export const OCR_KEY = "otamasing-broadcast-compact/ocr";
let raw: string | null | undefined;
let cache: OcrData | undefined;
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;
let started = false;

const safeGet = () => { try { return localStorage.getItem(OCR_KEY); } catch { return null; } };

export function getOcr(): OcrData {
  const r = safeGet();
  if (cache && r === raw) return cache;
  let d: Partial<OcrData> | null = null;
  try { d = r ? JSON.parse(r) : null; } catch { d = null; }
  raw = r;
  cache = { ...newOcr(), ...d, overlay: { ...newOcr().overlay, ...d?.overlay } };
  return cache;
}

export function setOcr(next: OcrData) {
  raw = JSON.stringify(next);
  cache = next;
  try { localStorage.setItem(OCR_KEY, raw); } catch { /* keep the in-memory copy */ }
  channel?.postMessage("changed");
  listeners.forEach((l) => l());
}

export const updateOcr = (fn: (d: OcrData) => OcrData) => setOcr(fn(getOcr()));
export const updateBox = (id: string, patch: Partial<OcrBox>) =>
  updateOcr((d) => ({ ...d, boxes: d.boxes.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));

function subscribe(l: () => void) {
  if (!started && typeof window !== "undefined") {
    started = true;
    const check = () => { if (safeGet() !== raw) listeners.forEach((x) => x()); };
    addEventListener("storage", (e) => { if (e.key === OCR_KEY) check(); });
    try { channel = new BroadcastChannel(OCR_KEY); channel.onmessage = check; } catch { channel = null; }
    setInterval(check, 1000);
  }
  listeners.add(l);
  return () => { listeners.delete(l); };
}

export const useOcr = () => useSyncExternalStore(subscribe, getOcr, getOcr);

// ---- pure helpers ----

/** Clean the cut-out in place so Tesseract sees dark text on white. */
export function prepare(px: Uint8ClampedArray, mode: OcrMode, threshold: number) {
  for (let i = 0; i < px.length; i += 4) {
    const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    const v = mode === "white" ? (lum >= threshold ? 0 : 255) : mode === "invert" ? 255 - lum : lum;
    px[i] = px[i + 1] = px[i + 2] = v;
  }
}

/** Tidy what Tesseract read: one line, and for numbers only digits and . , : - + %. */
export function cleanRead(text: string, kind: OcrKind) {
  const line = text.replace(/\s+/g, " ").trim();
  return kind === "number" ? line.replace(/[^0-9.,:\-+%]/g, "") : line;
}

export type Settle = { shown: string; last: string };
/** A new reading replaces the shown value only once it was read the same way twice in a row (stops flicker). Empty reads are ignored. */
export function settle(s: Settle, read: string): Settle {
  if (!read) return s;
  return { shown: read === s.last ? read : s.shown, last: read };
}
