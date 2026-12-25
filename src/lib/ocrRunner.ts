/**
 * Runs in the dock: keeps the OBS connection, grabs the chosen source's picture, reads every box with
 * Tesseract (in this page, nothing leaves the computer) and stores the settled values for #/ocr.
 * Lives outside React so switching dock tabs does not stop reading.
 */
import { useSyncExternalStore } from "react";
import { createWorker, PSM, type Worker } from "tesseract.js";
import { ObsSocket } from "./obsws";
import { cleanRead, getOcr, prepare, settle, updateOcr, type OcrBox, type Settle } from "./ocr";

export type OcrRuntime = {
  status: "off" | "connecting" | "on";
  error: string;
  running: boolean;
  sources: string[];
  textSources: string[];
  /** Last picture of the source (data URL) and its size. */
  frame: string;
  frameW: number;
  frameH: number;
  /** Per box: the raw reading and the cleaned cut-out Tesseract saw. */
  reads: Record<string, { raw: string; thumb: string }>;
};

let rt: OcrRuntime = { status: "off", error: "", running: false, sources: [], textSources: [], frame: "", frameW: 1920, frameH: 1080, reads: {} };
const listeners = new Set<() => void>();
const set = (patch: Partial<OcrRuntime>) => { rt = { ...rt, ...patch }; listeners.forEach((l) => l()); };
export const useOcrRuntime = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => rt, () => rt);

let obs: ObsSocket | null = null;
let worker: Promise<Worker> | null = null;
const settled = new Map<string, Settle>();
const sentText = new Map<string, string>();

export async function connect() {
  const d = getOcr();
  obs?.close();
  set({ status: "connecting", error: "" });
  try {
    obs = await ObsSocket.connect(d.url, d.password);
    obs.onClose = () => { obs = null; set({ status: "off", running: false, error: "หลุดการเชื่อมต่อ OBS" }); };
    set({ status: "on" });
    await refreshSources();
  } catch (e) {
    obs = null;
    set({ status: "off", running: false, error: (e as Error).message });
  }
}

export function disconnect() {
  stop();
  const o = obs;
  obs = null;
  o?.close();
  set({ status: "off", error: "" });
}

export async function refreshSources() {
  if (!obs) return;
  const [inputs, scenes] = await Promise.all([
    obs.call<{ inputs: { inputName: string; inputKind: string }[] }>("GetInputList"),
    obs.call<{ scenes: { sceneName: string }[] }>("GetSceneList"),
  ]);
  set({
    sources: [...inputs.inputs.map((i) => i.inputName), ...scenes.scenes.map((s) => s.sceneName).reverse()],
    textSources: inputs.inputs.filter((i) => i.inputKind.startsWith("text_")).map((i) => i.inputName),
  });
}

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error("อ่านภาพจาก OBS ไม่ได้"));
  img.src = src;
});

/** Grab one picture of the source (also used by the "ถ่ายภาพ" button before drawing boxes). */
export async function snapshot(): Promise<HTMLImageElement | null> {
  const d = getOcr();
  if (!obs || !d.source) return null;
  const shot = await obs.call<{ imageData: string }>("GetSourceScreenshot", { sourceName: d.source, imageFormat: "png" });
  const img = await loadImage(shot.imageData);
  set({ frame: shot.imageData, frameW: img.naturalWidth, frameH: img.naturalHeight });
  return img;
}

/** Cut one box out of the picture, scaled so its height is ~80px (Tesseract likes ~35px letters), cleaned, with a white margin. */
function cut(img: HTMLImageElement, b: OcrBox): HTMLCanvasElement {
  const sx = b.x * img.naturalWidth, sy = b.y * img.naturalHeight;
  const sw = Math.max(1, b.w * img.naturalWidth), sh = Math.max(1, b.h * img.naturalHeight);
  const k = Math.min(6, Math.max(1, 80 / sh));
  const w = Math.round(sw * k), h = Math.round(sh * k), pad = 12;
  const c = document.createElement("canvas");
  c.width = w + pad * 2; c.height = h + pad * 2;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, sx, sy, sw, sh, pad, pad, w, h);
  const px = g.getImageData(pad, pad, w, h);
  prepare(px.data, b.mode, b.threshold);
  g.putImageData(px, pad, pad);
  return c;
}

async function readAll() {
  const img = await snapshot();
  if (!img) return;
  // shortcut: worker, core and English data load from the jsDelivr CDN (needs internet); self-host them under public/ if the stream PC goes offline
  worker ??= createWorker("eng");
  const w = await worker;
  const d = getOcr();
  const reads: OcrRuntime["reads"] = {};
  const changed: Record<string, string> = {};
  for (const b of d.boxes) {
    const c = cut(img, b);
    await w.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
      tessedit_char_whitelist: b.kind === "number" ? "0123456789.,:-+%" : "",
    });
    const raw = cleanRead((await w.recognize(c)).data.text, b.kind);
    reads[b.id] = { raw, thumb: c.toDataURL() };
    const prev = settled.get(b.id) ?? { shown: d.values[b.id]?.text ?? "", last: "" };
    const next = settle(prev, raw);
    settled.set(b.id, next);
    if (next.shown !== (d.values[b.id]?.text ?? "")) changed[b.id] = next.shown;
  }
  set({ reads });
  if (Object.keys(changed).length) {
    const at = Date.now();
    updateOcr((x) => ({ ...x, values: { ...x.values, ...Object.fromEntries(Object.entries(changed).map(([id, text]) => [id, { text, at }])) } }));
  }
  // write into OBS text sources only when the value changed
  for (const b of getOcr().boxes) {
    const text = getOcr().values[b.id]?.text ?? "";
    if (!b.textSource || sentText.get(b.id) === `${b.textSource}\n${text}`) continue;
    sentText.set(b.id, `${b.textSource}\n${text}`);
    obs?.call("SetInputSettings", { inputName: b.textSource, inputSettings: { text } }).catch(() => {});
  }
}

let loop = 0;
export function start() {
  if (rt.running) return;
  const id = ++loop;
  set({ running: true, error: "" });
  updateOcr((d) => ({ ...d, running: true }));
  (async () => {
    while (loop === id && obs) {
      try { await readAll(); } catch (e) { set({ error: (e as Error).message }); }
      await new Promise((r) => setTimeout(r, getOcr().every));
    }
  })();
}

export function stop() {
  loop++;
  set({ running: false });
  updateOcr((d) => ({ ...d, running: false }));
}

/** Dock opened: if it was reading before, connect and carry on. */
export async function resume() {
  if (!getOcr().running || rt.status !== "off") return;
  await connect();
  if (obs) start();
}
