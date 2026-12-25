import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const FEED = `data:image/jpeg;base64,${readFileSync(new URL("./fixtures/jra-feed.jpg", import.meta.url)).toString("base64")}`;

/** A fake OBS WebSocket server (v5, no password) whose "Teleport" source shows a JRA feed frame. */
async function fakeObs(page: Page) {
  const sent: { inputName: string; text: string }[] = [];
  await page.routeWebSocket("ws://127.0.0.1:4455", (ws) => {
    ws.send(JSON.stringify({ op: 0, d: { obsWebSocketVersion: "5.5.0", rpcVersion: 1 } }));
    ws.onMessage((m) => {
      const { op, d } = JSON.parse(String(m));
      if (op === 1) { ws.send(JSON.stringify({ op: 2, d: { negotiatedRpcVersion: 1 } })); return; }
      if (op !== 6) return;
      const data: Record<string, unknown> = {
        GetInputList: { inputs: [{ inputName: "Teleport", inputKind: "ffmpeg_source" }, { inputName: "Time text", inputKind: "text_ft2_source_v2" }] },
        GetSceneList: { scenes: [{ sceneName: "ota-marseng" }] },
        GetSourceScreenshot: { imageData: FEED },
        SetInputSettings: {},
      };
      if (d.requestType === "SetInputSettings") sent.push({ inputName: d.requestData.inputName, text: d.requestData.inputSettings.text });
      ws.send(JSON.stringify({ op: 7, d: { requestType: d.requestType, requestId: d.requestId, requestStatus: { result: true, code: 100 }, responseData: data[d.requestType] } }));
    });
  });
  return sent;
}

/** Drag on the source picture from one point to another, both as 0–1 of the picture. */
async function draw(dock: Page, x: number, y: number, w: number, h: number) {
  const box = (await dock.getByTestId("ocr-frame").boundingBox())!;
  await dock.mouse.move(box.x + x * box.width, box.y + y * box.height);
  await dock.mouse.down();
  await dock.mouse.move(box.x + (x + w) * box.width, box.y + (y + h) * box.height, { steps: 5 });
  await dock.mouse.up();
}

test("OCR tab: connect to OBS, draw boxes on a source and show what they read on #/ocr", async ({ context }) => {
  test.setTimeout(120_000);
  const dock = await context.newPage();
  const sent = await fakeObs(dock);
  await dock.setViewportSize({ width: 520, height: 1000 });
  await dock.goto("#/dock");
  await dock.getByRole("tab", { name: "OCR" }).click();
  await dock.getByRole("button", { name: "เชื่อมต่อ", exact: true }).click();
  await expect(dock.getByTestId("ocr-status")).toHaveText("เชื่อมต่อแล้ว");

  await dock.locator("#ocr-source").selectOption("Teleport");
  await dock.getByRole("button", { name: "ถ่ายภาพ" }).click();
  await expect(dock.getByAltText("ภาพจาก source")).toBeVisible();

  // the race time top left, and the speed bottom left
  await draw(dock, 0.06, 0.065, 0.085, 0.07);
  await draw(dock, 0.142, 0.925, 0.043, 0.045);
  const boxes = dock.getByTestId("ocr-box");
  await expect(boxes).toHaveCount(2);
  await boxes.nth(0).getByLabel("ชื่อกรอบ").fill("เวลา");
  await boxes.nth(1).getByLabel("ชื่อกรอบ").fill("ความเร็ว");
  await boxes.nth(0).getByLabel("ส่งเข้า text source").selectOption("Time text");

  await dock.getByRole("button", { name: "▶ เริ่มอ่าน" }).click();
  await expect(boxes.nth(0).getByTestId("ocr-value")).toHaveText("1.02", { timeout: 60_000 });
  await expect(boxes.nth(1).getByTestId("ocr-value")).toHaveText("58.7");
  await expect.poll(() => sent.at(-1)).toEqual({ inputName: "Time text", text: "1.02" });

  const overlay = await context.newPage();
  await overlay.setViewportSize({ width: 1920, height: 1080 });
  await overlay.goto("#/ocr");
  await expect(overlay.getByTestId("ocr-row")).toHaveText([/เวลา\s*1\.02/, /ความเร็ว\s*58\.7/]);
  await overlay.screenshot({ path: "test-results/ocr-overlay.png" });
  await dock.screenshot({ path: "test-results/ocr-dock.png", fullPage: true });

  // unticking "ขึ้นจอ" takes the row off the overlay; presets keep the boxes
  await boxes.nth(1).getByLabel("ขึ้นจอ").uncheck();
  await expect(overlay.getByTestId("ocr-row")).toHaveCount(1);
  await dock.getByRole("button", { name: "■ หยุดอ่าน" }).click();
  await dock.getByLabel("ชื่อชุดกรอบ").fill("ฟีด JRA");
  await dock.getByRole("button", { name: "บันทึก", exact: true }).click();
  await expect(dock.getByText("ฟีด JRA · 2 กรอบ · Teleport")).toBeVisible();
});
