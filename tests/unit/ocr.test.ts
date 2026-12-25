import { describe, expect, it } from "vitest";
import { cleanRead, prepare, settle } from "../../src/lib/ocr";
import { authString } from "../../src/lib/obsws";

describe("OCR helpers", () => {
  it("keeps only number characters for number boxes", () => {
    expect(cleanRead(" 1.02\n", "number")).toBe("1.02");
    expect(cleanRead("58.7km/h", "number")).toBe("58.7");
    expect(cleanRead("ASAHI  HAI\nFS ", "text")).toBe("ASAHI HAI FS");
  });

  it("changes the shown value only after the same read twice, and ignores empty reads", () => {
    let s = { shown: "1.01", last: "" };
    s = settle(s, "1.02"); expect(s.shown).toBe("1.01");
    s = settle(s, "1.02"); expect(s.shown).toBe("1.02");
    s = settle(s, "7.02"); expect(s.shown).toBe("1.02");
    s = settle(s, ""); expect(s).toEqual({ shown: "1.02", last: "7.02" });
  });

  it("white mode turns bright text black and the rest white", () => {
    const px = new Uint8ClampedArray([250, 250, 250, 255, 40, 120, 40, 255]);
    prepare(px, "white", 180);
    expect([...px]).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
    const inv = new Uint8ClampedArray([255, 255, 255, 255]);
    prepare(inv, "invert", 0);
    expect(inv[0]).toBe(0);
  });
});

describe("OBS WebSocket login", () => {
  // example from the obs-websocket v5 protocol docs
  it("builds the authentication string", async () => {
    expect(await authString("supersecretpassword", "lM1GncleQOaCu9lT1yeUZhFYnqhsLLP1G5lAGo3ixaI=", "+IxH4CnCiqpX1rM9scsNynZzbOe4KhDeYcTNS3PDaeY="))
      .toBe("1Ct943GAT+6YQUUX47Ia/ncufilbe6+oD6lY+5kaCu4=");
  });
});
