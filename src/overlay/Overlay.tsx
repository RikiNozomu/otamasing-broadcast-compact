/** The one OBS Browser Source (1920x1080): shows whatever is Active in the dock, on a transparent page.
 * The runner lower third is not here: it has its own Browser Source, #/lower-third.
 */
import { useEffect } from "react";
import { LiveScene } from "./LiveScene";
import { Stage } from "./Stage";

export function Overlay() {
  useEffect(() => {
    document.body.classList.add("overflow-hidden", "bg-transparent");
    document.title = "สนทนาม้าซิ่ง Broadcast Compact · Overlay";
  }, []);
  return (
    <div className="fixed inset-0 overflow-hidden">
      <Stage><LiveScene /></Stage>
    </div>
  );
}
