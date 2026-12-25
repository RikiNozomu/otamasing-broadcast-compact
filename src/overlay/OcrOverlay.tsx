/**
 * Its own OBS Browser Source (1920x1080, #/ocr): the values read by the dock's OCR boxes, on a transparent page.
 * Only boxes ticked "ขึ้นจอ" show; position and size come from the dock.
 */
import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useOcr } from "../lib/ocr";
import { Stage } from "./Stage";

export function OcrOverlay() {
  useEffect(() => {
    document.body.classList.add("overflow-hidden", "bg-transparent");
    document.title = "สนทนาม้าซิ่ง Broadcast Compact · OCR";
  }, []);
  const d = useOcr();
  const shown = d.boxes.filter((b) => b.show);
  const { x, y, scale } = d.overlay;
  return (
    <div className="fixed inset-0 overflow-hidden" data-testid="ocr-page">
      <Stage>
        {shown.length > 0 && (
          // x/y place the panel inside the free room: 0 = left/top edge, 100 = right/bottom edge
          <div className="absolute grid border-l-[6px] border-yellow bg-navy/95 shadow-[0_8px_24px_rgb(0_0_0/.45)]"
            style={{ left: `${x}%`, top: `${y}%`, transform: `translate(-${x}%, -${y}%) scale(${scale})`, transformOrigin: `${x}% ${y}%` }}>
            {shown.map((b) => (
              <div key={b.id} className="flex items-baseline justify-between gap-8 border-b border-white/15 px-6 py-2.5 last:border-b-0" data-testid="ocr-row">
                <span className="font-body text-[24px] font-medium text-white/75">{b.name}</span>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={d.values[b.id]?.text ?? ""} className="min-w-[3ch] text-right font-display text-[52px] leading-none font-bold text-white tabular-nums"
                    initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.18 }}>
                    {d.values[b.id]?.text || "–"}
                  </motion.span>
                </AnimatePresence>
              </div>
            ))}
          </div>
        )}
      </Stage>
    </div>
  );
}
