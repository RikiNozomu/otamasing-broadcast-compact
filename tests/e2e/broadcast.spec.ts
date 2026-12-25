import { expect, test, type BrowserContext, type Page } from "@playwright/test";

/** Dock and overlay open side by side in one browser profile, like OBS. */
async function open(context: BrowserContext): Promise<{ dock: Page; overlay: Page }> {
  const overlay = await context.newPage();
  await overlay.setViewportSize({ width: 1920, height: 1080 });
  await overlay.goto("#/overlay");
  const dock = await context.newPage();
  await dock.setViewportSize({ width: 420, height: 900 });
  await dock.goto("#/dock");
  return { dock, overlay };
}

test("first open seeds the sample and the overlay shows the Active race", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await expect(dock.getByTestId("active-tag")).toHaveText("Active: 11R");
  await expect(dock.getByRole("tab")).toHaveText(["ภาพรวม", "การแข่งขัน", "ม้า", "OCR"]);
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-name]")).toHaveText("Sample Cup");
  // 18 runners: 10 a page (pages are turned by hand by default, so page 1 stays)
  await expect(overlay.locator("[data-layer][data-active] [data-no]")).toHaveCount(10);
  await expect(overlay.locator("[data-layer][data-active] [data-no][data-hl=on]")).toHaveAttribute("data-no", "9");
  // the title is on top: name with the grade badge after it, then date · round · course · distance
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-facts]")).toHaveText(/2026\.11\.29.*11R.*Tokyo.*2400/i);
});

test("an Open race shows a grey OP badge next to its class", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  await dock.locator("#f-grade").selectOption({ label: "Open (OP)" });
  await dock.locator("#f-class").selectOption("2YO");
  const grade = overlay.locator("[data-layer][data-active] [data-testid=grade]");
  await expect(grade).toHaveText("OP");
  await expect(grade).toHaveCSS("background-color", "rgb(142, 142, 142)");
});

test("setting home or another race Active switches the overlay with a transition", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByRole("button", { name: "ตั้งหน้าแรกเป็น Active" }).click();
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-list]")).toBeVisible();
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-list-row]")).toHaveCount(3);
  await expect(overlay.locator("[data-layer]")).toHaveCount(1, { timeout: 3000 });
  // the course column, switched off and on again in the dock
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-course]").first()).toHaveText("TOKYO");
  await dock.getByTestId("home-show-course").click();
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-course]")).toHaveCount(0);
  await dock.getByTestId("home-show-course").click();
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-course]")).toHaveCount(3);
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-date]").first()).toHaveText("2026.11.29");
  await dock.getByTestId("home-show-date").click();
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-date]")).toHaveCount(0);
  await dock.getByLabel("ทรานซิชัน").selectOption("none");
  await dock.getByRole("button", { name: /ตั้ง 12R .* เป็น Active/ }).click();
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-name]")).toHaveText("Sample Juvenile");
  await expect(dock.getByTestId("active-tag")).toHaveText("Active: 12R");
});

test("edits in the dock reach the overlay: name, round, highlight, toggles, flags", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  await dock.getByLabel("ชื่อรายการ").fill("Edited Cup");
  await dock.getByLabel("เลขรอบ").fill("Main");
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-name]")).toHaveText("Edited Cup");
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-facts]")).toContainText(/Main.*Tokyo/);
  await dock.locator("[data-h='3']").click();
  await expect(overlay.locator("[data-layer][data-active] [data-no][data-hl=on]")).toHaveAttribute("data-no", "3");
  await expect(overlay.locator("[data-layer][data-active] [data-no][data-hl=out]")).toHaveAttribute("data-no", "9");
  await dock.getByRole("button", { name: "ธงม้าเบอร์ 1: ญี่ปุ่น" }).click();
  await dock.getByLabel("ค้นหาประเทศ").fill("nzl");
  await dock.getByRole("option", { name: /นิวซีแลนด์/ }).click();
  await expect(overlay.locator("[data-layer][data-active] [data-no='1'] [data-testid=horse] img")).toHaveAttribute("alt", "NZ");
  // the JRA training centres are offered for the horse flag only, drawn as a pill badge
  await dock.getByRole("button", { name: "ธงม้าเบอร์ 1: นิวซีแลนด์" }).click();
  await dock.getByLabel("ค้นหาประเทศ").fill("miho");
  await dock.getByRole("option", { name: /มิโฮะ/ }).click();
  await expect(overlay.locator("[data-layer][data-active] [data-no='1'] [data-testid=horse] [data-center]")).toHaveAttribute("data-center", "MIHO");
  await dock.getByRole("button", { name: "ธงม้าเบอร์ 2: ญี่ปุ่น" }).click();
  await dock.getByRole("option", { name: /ริตโต/ }).click();
  await expect(overlay.locator("[data-layer][data-active] [data-no='2'] [data-testid=horse] [data-center]")).toHaveAttribute("data-center", "RITTO");
  await dock.getByRole("button", { name: /^ธงจ็อกกี้เบอร์ 1:/ }).click();
  await dock.getByLabel("ค้นหาประเทศ").fill("miho");
  await expect(dock.getByText("ไม่พบประเทศ")).toBeVisible();
  await dock.keyboard.press("Escape");
  await dock.getByRole("tab", { name: "สไตล์" }).click();
  // every DRAW / NO. box sets its number in IBM Plex Mono
  const drawBox = overlay.locator("[data-layer][data-active] [data-no='1'] > span").first();
  await expect(drawBox).toHaveCSS("font-family", /IBM Plex Mono/);
  // Hong Kong draw: white box, dark green number
  await dock.getByLabel("สีช่อง DRAW").selectOption("hk");
  await expect(drawBox).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(drawBox).toHaveCSS("color", "rgb(19, 91, 51)");
  await expect(drawBox).toHaveCSS("font-family", /IBM Plex Mono/);
  await expect(overlay.locator("[data-layer][data-active] [data-no='1'] > span").nth(1)).toHaveCSS("font-family", /IBM Plex Mono/);
  // Britain / France: yellow draw, NO. navy / red with a white frame
  await dock.getByLabel("สีช่อง DRAW").selectOption("gb");
  await expect(drawBox).toHaveCSS("background-color", "rgb(255, 237, 13)");
  await dock.getByLabel("สีช่อง NO.").selectOption("fr");
  const noBox = overlay.locator("[data-layer][data-active] [data-no='1'] > span").nth(1);
  await expect(noBox).toHaveCSS("background-color", "rgb(192, 15, 12)");
  await expect(noBox).toHaveCSS("box-shadow", /255, 255, 255/);
  await dock.getByTestId("show-draw").click();
  await expect(overlay.locator("[data-layer][data-active] [data-testid=table-head] span")).toHaveText(["NO.", "HORSE", "AGE", "HORSE WT.", "JOCKEY", "WEIGHT"]);
});

test("draw not announced yet: the racecard and lower third show only the horses, no NO. / DRAW boxes", async ({ context }) => {
  const { dock, overlay } = await open(context);
  const head = overlay.locator("[data-layer][data-active] [data-testid=table-head] span");
  await expect(head).toHaveText(["DRAW", "NO.", "HORSE", "AGE", "HORSE WT.", "JOCKEY", "WEIGHT"]);
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  await dock.getByTestId("draw-pending").click();
  await expect(head).toHaveText(["HORSE", "AGE", "HORSE WT.", "JOCKEY", "WEIGHT"]);
  await expect(overlay.locator("[data-layer][data-active] [data-testid=racecard]")).toHaveAttribute("data-draw-pending", "true");
  // the row starts with the horse name, and the highlight bar starts there too
  const row = overlay.locator("[data-layer][data-active] [data-no='9']");
  await expect(row.locator("> span:not([data-testid=highlight-bar])").first()).toHaveAttribute("data-testid", "horse");
  await expect(row.getByTestId("highlight-bar")).toHaveAttribute("style", /left: 0px/);
  // the saved data (and so the JSON) carries it
  const saved = await dock.evaluate(() => JSON.parse(localStorage.getItem("otamasing-broadcast-compact/v1")!));
  expect(saved.races.find((r: { round: string }) => r.round === "11R").drawPending).toBe(true);
  // the lower third of that race has no number box, in both looks
  const lt = await context.newPage();
  await lt.setViewportSize({ width: 1920, height: 1080 });
  await lt.goto("#/lower-third");
  await dock.getByRole("tab", { name: "ภาพรวม" }).click();
  await dock.locator("[data-lt='3']").click();
  const plate = lt.getByTestId("lower-third");
  await expect(plate.getByTestId("lt-horse")).toHaveText("NORTHERN LANTERN");
  await expect(plate.getByText("3", { exact: true })).toHaveCount(0);
  await dock.getByRole("tab", { name: "การแข่งขัน" }).click();
  await dock.getByTestId("draw-pending").click();
  await expect(head).toHaveText(["DRAW", "NO.", "HORSE", "AGE", "HORSE WT.", "JOCKEY", "WEIGHT"]);
});

test("a moving highlight bar is never hidden behind the row backgrounds", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  // page 1 (pages are turned by hand by default)
  await dock.getByTestId("card-pages").getByRole("button", { name: "หน้า 1" }).click();
  await expect(overlay.locator("[data-layer][data-active] [data-testid=racecard]")).toHaveAttribute("data-page", "1");
  await expect(overlay.locator("[data-layer][data-active] [data-no='9']")).toHaveAttribute("data-hl", "on");
  await overlay.waitForTimeout(1000); // rows finished sliding in
  // Sample every frame while the bar grows on row 3 and shrinks on row 9: wherever a bar reaches, it must be the
  // topmost element at the left edge of the horse cell (a cell animating its opacity used to be painted over it).
  const result = overlay.evaluate(() => new Promise<{ samples: Record<string, number>; hidden: number }>((resolve) => {
    const samples: Record<string, number> = { "3": 0, "9": 0 };
    let hidden = 0, start = 0;
    const tick = (t: number) => {
      const live = document.querySelector("[data-layer][data-active]");
      if (live?.querySelector("[data-no='3'] [data-testid=highlight-bar]")) start ||= t;
      if (start) {
        for (const no of ["3", "9"]) {
          const row = live!.querySelector<HTMLElement>(`[data-no='${no}']`)!;
          const bar = row.querySelector<HTMLElement>("[data-testid=highlight-bar]");
          const cell = row.querySelector<HTMLElement>("[data-testid=horse]")!.getBoundingClientRect();
          const x = cell.left + 3, y = cell.top + cell.height / 2;
          if (bar && bar.getBoundingClientRect().right > x + 1) {
            samples[no]++;
            if (document.elementFromPoint(x, y) !== bar) hidden++;
          }
        }
        if (t - start > 600) return resolve({ samples, hidden });
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }));
  await dock.locator("[data-h='3']").click();
  const res = await result;
  expect(res.samples["3"]).toBeGreaterThan(5);
  expect(res.samples["9"]).toBeGreaterThan(5);
  expect(res.hidden).toBe(0);
});

test("home page settings and race highlight", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByRole("button", { name: "ตั้งหน้าแรกเป็น Active" }).click();
  await dock.getByLabel("Title", { exact: true }).fill("Kyoto Races");
  await dock.getByLabel("Sub title (วันที่)").fill("2026.12.06");
  await dock.locator("[data-lh='sample-12']").click();
  const live = overlay.locator("[data-layer][data-active]");
  await expect(live.locator("[data-testid=home-title]")).toHaveText("Kyoto Races");
  await expect(live.locator("[data-testid=home-subtitle]")).toHaveText("2026.12.06");
  await expect(live.locator("[data-testid=race-list-row][data-hl=on]")).toHaveAttribute("data-race", "sample-12");
});

test("import JSON (append / replace), reject a bad file, delete with confirm", async ({ context }) => {
  const { dock, overlay } = await open(context);
  const file = { name: "races.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ races: [{ date: "2026-12-06", course: "Kyoto", round: "11R", name: "Imported Stakes", runners: [{ number: 1, name: "A" }, { number: 2, name: "B" }] }] })) };
  await dock.getByTestId("import-file").setInputFiles(file);
  await dock.getByRole("button", { name: "เพิ่มต่อ" }).click();
  await expect(dock.getByRole("status")).toContainText("นำเข้า 1 รายการแล้ว");
  await expect(dock.getByTestId("race-row")).toHaveCount(4);

  await dock.getByTestId("import-file").setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{ nope") });
  await expect(dock.getByRole("alert")).toContainText("นำเข้าไม่ได้");

  await dock.getByRole("button", { name: /ลบ 11R Sample Cup/ }).click();
  await dock.getByRole("button", { name: "ลบ", exact: true }).click();
  await expect(dock.getByTestId("race-row")).toHaveCount(3);
  // the deleted race was Active, so the overlay falls back to the home page
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-list]")).toBeVisible();

  await dock.getByTestId("import-file").setInputFiles(file);
  // a file of races replaces the races only: the horses stay
  await dock.getByRole("button", { name: "แทนที่รายการแข่งทั้งหมด" }).click();
  await expect(dock.getByTestId("race-row")).toHaveCount(1);
  await dock.getByRole("tab", { name: "ม้า" }).click();
  await expect(dock.getByRole("tab", { name: "Sample Star" })).toBeVisible();
});

test("import race data only: results come in, horses and the screen on air stay", async ({ context }) => {
  const { dock, overlay } = await open(context);
  const runners = Array.from({ length: 18 }, (_, i) => ({ number: i + 1, name: `Runner ${i + 1}`, fav: i + 1, finish: i + 1, scratched: i === 17 }));
  const day = { races: [
    { date: "2026-11-29", course: "TOKYO", round: "11R", name: "Sample Cup Updated", runners },
    { date: "2026-12-06", course: "Kyoto", round: "11R", name: "Not Here Yet", runners: [{ number: 1 }, { number: 2 }] },
  ], horses: [{ name: "Other Horse" }] };
  await dock.getByTestId("import-file").setInputFiles({ name: "day.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(day)) });
  const box = dock.getByRole("alertdialog", { name: "ยืนยันการนำเข้า" });
  await expect(box.getByRole("button", { name: "อัปเดตข้อมูลแข่งเท่านั้น" })).toBeVisible();
  await box.getByRole("button", { name: "อัปเดตข้อมูลแข่งเท่านั้น" }).click();
  await expect(dock.getByRole("status")).toContainText("อัปเดตข้อมูลแข่ง 1 รายการแล้ว ข้อมูลม้าไม่เปลี่ยน · ข้าม 1 รายการที่ยังไม่มีในเครื่อง");
  // the race list is the same 3 races, and the race on air stays on air (no jump to the home page)
  await expect(dock.getByTestId("race-row")).toHaveCount(3);
  await expect(dock.getByTestId("active-tag")).toHaveText("Active: 11R");
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-name]")).toHaveText("Sample Cup Updated");
  // horses untouched: the sample horse is still there, the file's horse was not added
  await dock.getByRole("tab", { name: "ม้า" }).click();
  await expect(dock.getByRole("tab", { name: "Sample Star" })).toBeVisible();
  await expect(dock.getByRole("tab", { name: "Other Horse" })).toHaveCount(0);
});

test("export inside OBS: copy the JSON and paste it back in", async ({ context }) => {
  // OBS's browser sets window.obsstudio, and its docks ignore downloads
  await context.addInitScript(() => { (window as unknown as { obsstudio: object }).obsstudio = {}; });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const { dock } = await open(context);
  await dock.getByRole("button", { name: "ส่งออก", exact: true }).click();
  const panel = dock.getByTestId("export-panel");
  await expect(panel).toContainText("3 รายการ");
  await expect(panel).toContainText("dock ใน OBS บันทึกไฟล์ไม่ได้");
  // OBS's save dialog leaves an empty file, so saving is not offered there
  await expect(panel.getByRole("button", { name: "บันทึกไฟล์…" })).toHaveCount(0);
  expect(JSON.parse(await dock.getByTestId("export-text").inputValue()).races).toHaveLength(3);
  await panel.getByRole("button", { name: "คัดลอก JSON" }).click();
  await expect(panel.getByRole("status")).toContainText("คัดลอกแล้ว");
  const copied = await dock.evaluate(() => navigator.clipboard.readText());
  expect(JSON.parse(copied).races.map((r: { name: string }) => r.name)).toContain("Sample Cup");
  await panel.getByRole("button", { name: "ปิด" }).click();
  await expect(panel).toHaveCount(0);

  // the copied text goes back in through "วาง JSON"
  await dock.getByRole("button", { name: /ลบ 11R Sample Cup/ }).click();
  await dock.getByRole("button", { name: "ลบ", exact: true }).click();
  await expect(dock.getByTestId("race-row")).toHaveCount(2);
  await dock.getByRole("button", { name: "วาง JSON" }).click();
  await dock.getByTestId("paste-text").fill("{ nope");
  await dock.getByRole("button", { name: "นำเข้าข้อความนี้" }).click();
  await expect(dock.getByRole("alert")).toContainText("นำเข้าไม่ได้");
  await dock.getByTestId("paste-text").fill(copied);
  await dock.getByRole("button", { name: "นำเข้าข้อความนี้" }).click();
  await dock.getByRole("button", { name: "แทนที่ทั้งหมด" }).click();
  await expect(dock.getByTestId("race-row")).toHaveCount(3);

  // one race from the edit tab
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  await dock.getByRole("button", { name: "ส่งออกรายการนี้" }).click();
  expect(JSON.parse(await dock.getByTestId("export-text").inputValue()).races.map((r: { name: string }) => r.name)).toEqual(["Sample Cup"]);
});

test("export outside OBS downloads the file", async ({ context }) => {
  // no "Save as" dialog in this browser, so it falls back to a download
  await context.addInitScript(() => { delete (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker; });
  const { dock } = await open(context);
  await dock.getByRole("button", { name: "ส่งออก", exact: true }).click();
  const [download] = await Promise.all([dock.waitForEvent("download"), dock.getByRole("button", { name: "บันทึกไฟล์…" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^talkmazing-broadcast-compact-.*\.json$/);
  await expect(dock.getByTestId("export-panel").getByRole("status")).toContainText("ดาวน์โหลด");
});

test("a save that leaves an empty file is reported, and an empty file is named on import", async ({ context }) => {
  // a "Save as" dialog that makes the file but fails to write it, like OBS's browser
  await context.addInitScript(() => {
    (window as unknown as { showSaveFilePicker: unknown }).showSaveFilePicker = async () => ({
      createWritable: async () => ({ write: async () => {}, close: async () => { throw new DOMException("aborted", "AbortError"); } }),
      getFile: async () => new File([], "x.json"),
    });
  });
  const { dock } = await open(context);
  await dock.getByRole("button", { name: "ส่งออก", exact: true }).click();
  await dock.getByRole("button", { name: "บันทึกไฟล์…" }).click();
  await expect(dock.getByTestId("export-panel").getByRole("alert")).toContainText("บันทึกไฟล์ไม่สำเร็จ");
  await dock.getByTestId("import-file").setInputFiles({ name: "empty.json", mimeType: "application/json", buffer: Buffer.alloc(0) });
  await expect(dock.getByRole("alert").last()).toContainText("ไฟล์ว่างเปล่า");
});

test("a name too long for its box is squeezed sideways, not cut with an ellipsis", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  // keep horse 1 on screen (pages are turned by hand by default)
  await dock.getByTestId("card-pages").getByRole("button", { name: "หน้า 1" }).click();
  await dock.getByLabel("ชื่อม้าเบอร์ 1", { exact: true }).fill("Onesmoothoperator Extraordinaire Of The Northern Lantern Valley");
  const cell = overlay.locator("[data-layer][data-active] [data-no='1'] [data-testid=horse]");
  const text = cell.locator("[data-fit]");
  await expect(text).toHaveText("ONESMOOTHOPERATOR EXTRAORDINAIRE OF THE NORTHERN LANTERN VALLEY");
  const k = Number(await text.getAttribute("data-fit"));
  expect(k).toBeGreaterThan(0.3);
  expect(k).toBeLessThan(1);
  // the whole name is inside the cell
  const [c, t] = await Promise.all([cell.boundingBox(), text.boundingBox()]);
  expect(t!.x + t!.width).toBeLessThanOrEqual(c!.x + c!.width);
  // a short name is left as it is
  await dock.getByLabel("ชื่อม้าเบอร์ 1", { exact: true }).fill("Short");
  await expect(cell.locator("[data-fit]")).toHaveCount(0);
});

test("racecard: 10 horses a page, turned from the dock or by itself, and a highlight opens its page", async ({ context }) => {
  const { dock, overlay } = await open(context);
  const live = overlay.locator("[data-layer][data-active] [data-testid=racecard]");
  const nos = () => live.locator("[data-no]").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-no"))));
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  // pages are turned by hand by default
  await expect(dock.getByTestId("card-auto")).toHaveAttribute("aria-checked", "false");
  await dock.getByTestId("card-pages").getByRole("button", { name: "หน้า 2" }).click();
  await expect(live).toHaveAttribute("data-page", "2");
  await expect.poll(nos).toEqual([11, 12, 13, 14, 15, 16, 17, 18]);
  // DNF is a result: on the racecard 17 stays at full opacity; only a scratched horse is faded
  const opacity = (no: number) => live.locator(`[data-no='${no}']`).evaluate((e) => Number(getComputedStyle(e).opacity));
  await expect.poll(() => opacity(17)).toBe(1);
  await dock.getByLabel("ถอนเบอร์ 16").check();
  await expect.poll(() => opacity(16)).toBeCloseTo(0.5);
  await dock.getByLabel("ถอนเบอร์ 16").uncheck();
  // more horses: a third page
  for (let i = 0; i < 4; i++) await dock.getByRole("button", { name: "+ เพิ่มม้า" }).click();
  await expect(dock.getByTestId("card-pages").getByRole("button")).toHaveCount(3);
  // highlighting a horse turns to its page
  await dock.locator("[data-h='4']").click();
  await expect(live).toHaveAttribute("data-page", "1");
  await expect(live.locator("[data-no][data-hl=on]")).toHaveAttribute("data-no", "4");
  // the quick page buttons under the Active race in the races tab
  await dock.getByRole("tab", { name: "ภาพรวม" }).click();
  await dock.getByTestId("quick-card-pages").getByRole("button", { name: "หน้ารายชื่อ 3" }).click();
  await expect(live).toHaveAttribute("data-page", "3");
  await expect.poll(nos).toEqual([21, 22]);
  // auto: every second
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  await dock.getByLabel("เปลี่ยนหน้าทุกกี่วินาที").fill("1");
  await dock.getByTestId("card-auto").click();
  await expect(live).toHaveAttribute("data-page", "1", { timeout: 4000 });
  await expect(live).toHaveAttribute("data-page", "2", { timeout: 4000 });
});

test("result page: 10 rows a page, locked horses stay on top with the yellow bar", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByLabel("ตั้งผล 11R Sample Cup เป็น Active").click();
  await expect(dock.getByTestId("active-tag")).toHaveText("Active: 11R ผล");
  const live = overlay.locator("[data-layer][data-active] [data-testid=result]");
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  await dock.getByRole("tab", { name: "ผล" }).click();
  // pages are stepped by hand by default
  await dock.locator("[data-page='1']").click();
  const rows = live.locator("[data-no]");
  await expect(rows).toHaveCount(10);
  await expect(live.locator("[data-testid=pos]")).toHaveText(["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th"]);
  await expect(live.locator("[data-no='9'] [data-testid=time]")).toHaveText("2:24.1");
  await expect(live.locator("[data-no='3'] [data-testid=margin]")).toHaveText("1¼");

  for (const no of [9, 3, 12]) await dock.getByLabel(`ล็อคเบอร์ ${no}`).click();
  await expect(live.locator("[data-locked] [data-testid=highlight-bar]")).toHaveCount(6); // two bars per locked row
  await dock.locator("[data-page='2']").click();
  await expect(live.locator("[data-testid=pos]")).toHaveText(["1st", "2nd", "3rd", "11th", "12th", "13th", "14th", "15th", "16th", "DNF"]);
  await expect(live.locator("[data-locked]")).toHaveCount(3);
  await expect(live.locator("[data-no='17'] [data-testid=time]")).toHaveText("");
  // DNF / DQ / SCR rows are at half opacity
  for (const no of [17]) await expect.poll(() => live.locator(`[data-no='${no}']`).evaluate((e) => Number(getComputedStyle(e).opacity))).toBeCloseTo(0.5);
  expect(await live.locator("[data-no='9']").evaluate((e) => Number(getComputedStyle(e).opacity))).toBe(1);

  // a new position from the dock reaches the screen; unlocking puts the horse back in the paged rows
  await dock.getByLabel("ล็อคเบอร์ 12").click();
  await expect(live.locator("[data-testid=pos]")).toHaveText(["1st", "2nd", "11th", "12th", "13th", "14th", "15th", "16th", "DNF", "SCR"]);
  await expect.poll(() => live.locator("[data-no='6']").evaluate((e) => Number(getComputedStyle(e).opacity))).toBeCloseTo(0.5);
  // a disqualified horse leaves the finishers and goes after DNF
  await dock.getByLabel("สถานะเบอร์ 11").selectOption("dq");
  await expect(live.locator("[data-testid=pos]")).toHaveText(["1st", "2nd", "12th", "13th", "14th", "15th", "16th", "DNF", "DQ", "SCR"]);
  await dock.getByLabel("เวลาเบอร์ 9").fill("2:23.9");
  await expect(live.locator("[data-no='9'] [data-testid=time]")).toHaveText("2:23.9");
  // fraction buttons type into the margin field in use, at the caret
  await expect(dock.getByRole("button", { name: "ใส่ ½" })).toBeDisabled();
  const margin = dock.getByLabel("ระยะห่างเบอร์ 9", { exact: true });
  await margin.fill("2");
  await dock.getByRole("button", { name: "ใส่ ½" }).click();
  await expect(margin).toHaveValue("2½");
  await expect(margin).toBeFocused();
  await margin.press("Home");
  await dock.getByRole("button", { name: "ใส่ ¾" }).click();
  await expect(margin).toHaveValue("¾2½");
  await expect(live.locator("[data-no='9'] [data-testid=margin]")).toHaveText("¾2½");
});

test("result page: the FINAL board under the logo lights up with its switch", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByLabel("ตั้งผล 11R Sample Cup เป็น Active").click();
  const live = overlay.locator("[data-layer][data-active] [data-testid=result]");
  const board = live.locator("[data-testid=final]");
  await expect(board).toHaveCount(1);
  await expect(board).not.toHaveAttribute("data-on");
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  await dock.getByRole("tab", { name: "ผล" }).click();
  await dock.getByTestId("result-final").click();
  await expect(dock.getByTestId("result-final")).toHaveAttribute("aria-checked", "true");
  await expect(board).toHaveAttribute("data-on", "");
  await dock.getByTestId("result-final").click();
  await expect(board).not.toHaveAttribute("data-on");
});

test("result pages take turns by themselves every x seconds", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByLabel("ตั้งผล 11R Sample Cup เป็น Active").click();
  const first = overlay.locator("[data-layer][data-active] [data-testid=result] [data-testid=pos]").first();
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  await dock.getByRole("tab", { name: "ผล" }).click();
  // off by default; turned on, every second
  await expect(dock.getByTestId("result-auto")).toHaveAttribute("aria-checked", "false");
  await dock.getByLabel("เปลี่ยนหน้าทุกกี่วินาที").fill("1");
  await dock.getByTestId("result-auto").click();
  await expect(first).toHaveText("11th", { timeout: 4000 });
  await expect(dock.locator("[data-page='2']")).toHaveAttribute("aria-pressed", "true");
  await expect(first).toHaveText("1st", { timeout: 4000 });
  await expect(first).toHaveText("11th", { timeout: 4000 });
  // off: stays on the page on screen
  await dock.getByTestId("result-auto").click();
  await overlay.waitForTimeout(1200); // let the rows finish sliding
  const now = await first.textContent();
  await overlay.waitForTimeout(2500);
  await expect(first).toHaveText(now!);
});

test("the blank page takes everything off the screen, with or without a transition", async ({ context }) => {
  const { dock, overlay } = await open(context);
  for (const t of ["wipe", "slide", "fade", "none"]) {
    await dock.getByLabel("ทรานซิชัน").selectOption(t);
    await dock.getByRole("button", { name: "ตั้งหน้าเปล่าเป็น Active" }).click();
    await expect(dock.getByTestId("active-tag")).toHaveText("Active: หน้าเปล่า");
    await expect(overlay.locator("[data-layer]")).toHaveCount(1, { timeout: 3000 });
    await expect(overlay.locator("[data-layer][data-active=blank] [data-testid=blank]")).toHaveCount(1);
    await dock.getByRole("button", { name: "ตั้งหน้าแรกเป็น Active" }).click();
    await expect(overlay.locator("[data-layer]")).toHaveCount(1, { timeout: 3000 });
    await expect(overlay.locator("[data-layer][data-active] [data-testid=race-list]")).toBeVisible();
  }
});

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");
const png = (name: string) => ({ name, mimeType: "image/png", buffer: PNG });

test("every scene, Race Now and the lower third stand on the moving tiles; no background picture settings", async ({ context }) => {
  const { dock, overlay } = await open(context);
  const layer = overlay.locator("[data-layer][data-active]");
  await expect(layer.getByTestId("bg-video")).toHaveCount(1);
  // no <video> (OBS frame rate): a strip of tiles moved by a running transform animation
  await expect(layer.locator("[data-testid=bg-video] video")).toHaveCount(0);
  const strip = layer.locator("[data-testid=bg-video] > div");
  await expect.poll(() => strip.evaluate((el) => el.getAnimations().some((a) => a.playState === "running"))).toBe(true);
  // home, result and horse pages too
  await dock.getByRole("button", { name: "ตั้งหน้าแรกเป็น Active" }).click();
  await expect(layer.getByTestId("race-list").getByTestId("bg-video")).toHaveCount(1);
  await dock.getByRole("tab", { name: "ม้า" }).click();
  await dock.getByRole("button", { name: "ตั้งเป็น Active" }).click();
  await expect(layer.getByTestId("horse").getByTestId("bg-video")).toHaveCount(1);
  // the picture settings for the race pages and the home page are gone
  await dock.getByRole("tab", { name: "ภาพรวม" }).click();
  await expect(dock.locator("#l-bg")).toHaveCount(0);
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  await expect(dock.getByTestId("add-photos-card")).toHaveCount(0);
  // Race Now (logo + clock) and the lower third
  const rn = await context.newPage();
  await rn.goto("#/race-now");
  await expect(rn.getByTestId("race-now-idle").getByTestId("bg-video")).toHaveCount(1);
  const lt = await context.newPage();
  await lt.goto("#/lower-third");
  await dock.getByRole("tab", { name: "ภาพรวม" }).click();
  await dock.locator("[data-lt='3']").click();
  await expect(lt.getByTestId("lower-third").getByTestId("bg-video")).toHaveCount(1);
});

test("weather: picked in the dock, shown as the weather logo on the racecard title and in Race Now", async ({ context }) => {
  const { dock, overlay } = await open(context);
  const title = overlay.locator("[data-layer][data-active] [data-testid=race-weather]");
  // the sample 11R is sunny
  await expect(title).toHaveAttribute("data-weather", "sunny");
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  await dock.getByLabel("สภาพอากาศ").selectOption("drizzle");
  await expect(title).toHaveAttribute("data-weather", "drizzle");
  await expect(title).toHaveAttribute("src", /rain/);
  await expect.poll(() => title.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  const rn = await context.newPage();
  await rn.goto("#/race-now");
  await dock.getByRole("tab", { name: "ภาพรวม" }).click();
  await dock.locator("[data-rn='sample-11']").click();
  await expect(rn.getByTestId("race-now-weather")).toHaveAttribute("data-weather", "drizzle");
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  await dock.getByLabel("สภาพอากาศ").selectOption("");
  await expect(title).toHaveCount(0);
  await expect(rn.getByTestId("race-now-weather")).toHaveCount(0);
});

test("the home page shows 8 races a page; the dock turns the page", async ({ context }) => {
  const { dock, overlay } = await open(context);
  const races = Array.from({ length: 10 }, (_, i) => ({ date: "2026-12-06", course: "Kyoto", round: `${i + 1}R`, name: `Race ${i + 1}`, runners: [{ number: 1 }, { number: 2 }] }));
  await dock.getByTestId("import-file").setInputFiles({ name: "day.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ races })) });
  await dock.getByRole("button", { name: "เพิ่มต่อ" }).click();
  await dock.getByRole("button", { name: "ตั้งหน้าแรกเป็น Active" }).click();
  const rows = overlay.locator("[data-layer][data-active] [data-testid=race-list-row]");
  await expect(rows).toHaveCount(8);
  await dock.getByTestId("quick-home-pages").getByRole("button", { name: /2$/ }).click();
  await expect(rows).toHaveCount(5); // 13 races: 8 + 5
  await expect(rows.first()).toHaveAttribute("data-race", /.+/);
  // highlighting a race on page 1 turns back to page 1
  await dock.locator("[data-lh='sample-11']").click();
  await expect(rows).toHaveCount(8);
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-list-row][data-hl=on]")).toHaveAttribute("data-race", "sample-11");
});

test("horse tab: put a horse on screen, profile then past races newest first, currency choice", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByRole("tab", { name: "ม้า" }).click();
  await expect(dock.getByTestId("horse-preview")).toBeVisible();
  await dock.getByRole("button", { name: "ตั้งเป็น Active" }).click();
  await expect(dock.getByTestId("active-tag")).toHaveText("Active: Sample Star");
  const scene = overlay.locator("[data-layer][data-active] [data-testid=horse]");
  await expect(scene.getByTestId("horse-name")).toHaveText("Sample Star");
  await expect(scene.getByTestId("pedigree")).toHaveText(/Example Sire – Paper Princess.*\(by Old Champion\)/i);
  await expect(scene.getByTestId("fact-record")).toContainText("10 (5-2-1-2)");
  await expect(scene.getByTestId("fact-earnings")).toContainText("¥812,345,000");
  await expect(scene.getByTestId("fact-born")).toContainText("Japan");
  // the owner's silks from the shared list; another name swaps the picture, none takes it off the screen
  await expect(scene.getByTestId("silks")).toHaveAttribute("data-silks", "Godolphin");
  await dock.getByTestId("silks-picker").selectOption("Kitasan");
  await expect(scene.getByTestId("silks")).toHaveAttribute("data-silks", "Kitasan");
  await expect(dock.getByTestId("silks-preview")).toHaveAttribute("data-silks", "Kitasan");
  await dock.getByTestId("silks-picker").selectOption("");
  await expect(scene.getByTestId("silks")).toHaveCount(0);
  // no picture: the text takes the whole screen
  await expect(scene).toHaveAttribute("data-full", "");
  // several horse pictures take turns
  await dock.getByTestId("add-photos-horse").setInputFiles([png("a.png"), png("b.png")]);
  await dock.getByRole("button", { name: "แสดงรูปที่ 1" }).click();
  await expect(dock.getByTestId("photo-pos-horse")).toHaveText("1 / 2");
  await dock.getByRole("button", { name: "รูปม้าถัดไป" }).click();
  await expect(dock.getByTestId("photo-pos-horse")).toHaveText("2 / 2");
  await expect(scene.getByTestId("horse-photo")).toHaveAttribute("data-has", "");
  await expect(scene).not.toHaveAttribute("data-full", "");
  // a photo credit shows inside the picture's frame, for that picture only
  await dock.getByTestId("photo-credit-horse").fill("Photo: Cake6 / CC BY-SA 3.0");
  await expect(scene.getByTestId("horse-photo").getByTestId("photo-credit")).toHaveText("Photo: Cake6 / CC BY-SA 3.0");
  // a long credit wraps onto at most 3 lines inside the frame, its last line still on the frame's bottom edge
  await dock.getByTestId("photo-credit-horse").fill("Photo: " + "Very Long Photographer Name / ".repeat(12) + "CC BY-SA 4.0");
  const credit = scene.getByTestId("photo-credit");
  const [cb, pb] = [(await credit.boundingBox())!, (await scene.getByTestId("horse-photo").boundingBox())!];
  expect(cb.height).toBeGreaterThan(40);
  expect(cb.height).toBeLessThan(80);
  expect(cb.x + cb.width).toBeLessThan(pb.x + pb.width);
  expect(cb.y + cb.height).toBeLessThanOrEqual(pb.y + pb.height);
  await dock.getByTestId("photo-credit-horse").fill("Photo: Cake6 / CC BY-SA 3.0");
  await dock.getByRole("button", { name: "รูปม้าก่อนหน้า" }).click();
  await expect(scene.getByTestId("photo-credit")).toHaveCount(0);
  await dock.getByRole("button", { name: "รูปม้าถัดไป" }).click();
  await expect(scene.getByTestId("horse-page-title").filter({ hasText: "PROFILE" })).toHaveCount(1);
  // a very long owner stays on one line (squeezed) and never reaches the PROFILE heading; the trainer stays on one line too
  await dock.locator("#h-owner").fill("OGMA Investments LLC, Al Otaibi, Saleh, TCC Stables LLC, YNG Stables LLC, High Step Racing and JR Ranch");
  await dock.locator("#h-trainer").fill("Gustavo Delgado");
  await expect(scene.getByTestId("owner").locator("[data-fit]")).toHaveCount(1);
  const box = async (id: string) => (await scene.getByTestId(id).first().boundingBox())!;
  const [owner, trainer, title] = [await box("owner"), await box("trainer"), await box("horse-page-title")];
  expect(owner.height).toBeLessThan(60);
  expect(trainer.height).toBeLessThan(60);
  expect(owner.y + owner.height).toBeLessThan(title.y);
  expect(owner.x + owner.width).toBeLessThanOrEqual(trainer.x);
  // the dock picks the prize money currency for every horse
  await dock.getByTestId("horse-currency").selectOption("USD");
  await expect(scene.getByTestId("fact-earnings")).toContainText("≈ $5,361,477");
  // the sex after the name and between foaled and colour
  await expect(scene.getByTestId("horse-sex")).toHaveText("COLT");
  await expect(scene.getByTestId("fact-sex")).toContainText("COLT");
  // page 2: the pedigree, three generations, male side light blue, female side light red
  await dock.getByRole("button", { name: "หน้า 2" }).click();
  await expect(scene).toHaveAttribute("data-page", "2");
  await expect(scene.getByTestId("horse-page-title").filter({ hasText: "PEDIGREE" })).toHaveCount(1);
  await expect(scene.getByTestId("ped-sire")).toContainText("Example Sire");
  await expect(scene.getByTestId("ped-sire")).toHaveAttribute("data-sex", "M");
  await expect(scene.getByTestId("ped-damDam")).toContainText("Paper Queen");
  await expect(scene.getByTestId("ped-damDam")).toHaveAttribute("data-sex", "F");
  await expect(scene.getByTestId("ped-damSire")).toContainText("Old Champion");
  // page 3: the newest 7 races; a win shows the runner-up in brackets, 1st/2nd/3rd in gold/silver/bronze
  await dock.getByRole("button", { name: "หน้า 3" }).click();
  await expect(scene.getByTestId("career-row")).toHaveCount(7);
  await expect(scene.getByTestId("horse-page-title").filter({ hasText: "RACE RECORD 1/2" })).toHaveCount(1);
  await expect(scene.getByTestId("career-pos").first()).toHaveText("1/18");
  await expect(scene.getByTestId("career-pos").first()).toHaveAttribute("data-medal", "1");
  await expect(scene.getByTestId("career-pos").nth(2)).toHaveAttribute("data-medal", "2");
  await expect(scene.getByTestId("career-pos").nth(3)).toHaveAttribute("data-medal", "3");
  await expect(scene.getByTestId("career-winner").first()).toHaveText("(Morning Gallop)");
  await dock.getByRole("button", { name: "หน้า 4" }).click();
  await expect(scene.getByTestId("career-row")).toHaveCount(3);
  // a past race's grade is picked from a list, jump grades included
  await dock.getByTestId("career-list").getByRole("button").first().click();
  await expect(dock.getByTestId("career-edit").getByLabel("เกรด").locator("option")).toHaveText(["–", "G1", "G2", "G3", "Jpn1", "Jpn2", "Jpn3", "L", "OP", "JG-1", "JG-2", "JG-3"]);
  await dock.getByTestId("career-edit").getByLabel("เกรด").selectOption("JG-1");
  await dock.getByRole("button", { name: "หน้า 3" }).click();
  await expect(scene.getByTestId("career-grade").first()).toHaveText("JG-1");
  // a new horse; deleting the Active horse puts the home page back
  await dock.getByRole("button", { name: "+ เพิ่มม้า" }).click();
  await dock.locator("#h-name").fill("Brand New");
  await expect(dock.getByRole("tab", { name: "Brand New" })).toBeVisible();
  await dock.getByRole("tab", { name: "Sample Star" }).click();
  await dock.getByRole("button", { name: "ลบ", exact: true }).click();
  await dock.getByRole("button", { name: "ลบเลย" }).click();
  await expect(overlay.locator("[data-layer][data-active] [data-testid=race-list]")).toBeVisible();
});

test("horse tab: the name search filters the horse picker", async ({ context }) => {
  const { dock } = await open(context);
  await dock.getByRole("tab", { name: "ม้า" }).click();
  const picker = dock.getByRole("tablist", { name: "เลือกม้า" }).getByRole("tab");
  // one horse: no search box yet
  await expect(dock.getByTestId("horse-search")).toHaveCount(0);
  for (const name of ["Cosmo Kuranda", "Café Pharoah", "Do Deuce"]) {
    await dock.getByRole("button", { name: "+ เพิ่มม้า" }).click();
    await dock.locator("#h-name").fill(name);
  }
  await expect(picker).toHaveText(["Sample Star", "Cosmo Kuranda", "Café Pharoah", "Do Deuce"]);
  const search = dock.getByTestId("horse-search");
  // part of the name, any case, spaces and accents ignored
  await search.fill("KURA");
  await expect(picker).toHaveText(["Cosmo Kuranda"]);
  await expect(dock.getByTestId("horse-search-count")).toHaveText(/พบ 1 จาก 4 ตัว/);
  await search.fill("cafe pha");
  await expect(picker).toHaveText(["Café Pharoah"]);
  // Enter picks the first match
  await search.press("Enter");
  await expect(dock.locator("#h-name")).toHaveValue("Café Pharoah");
  await search.fill("zzz");
  await expect(picker).toHaveCount(0);
  await expect(dock.getByTestId("horse-search-count")).toHaveText('ไม่พบม้าชื่อ "zzz"');
  // Esc or ✕ brings every horse back
  await search.press("Escape");
  await expect(picker).toHaveCount(4);
  await search.fill("o");
  await expect(picker).toHaveText(["Cosmo Kuranda", "Café Pharoah", "Do Deuce"]);
  await dock.getByRole("button", { name: "ล้างคำค้นหา" }).click();
  await expect(picker).toHaveCount(4);
});

test("horse tab: the race group shows only that race's horses, in number order", async ({ context }) => {
  const { dock } = await open(context);
  await dock.getByRole("tab", { name: "ม้า" }).click();
  const picker = dock.getByRole("tablist", { name: "เลือกม้า" }).getByRole("tab");
  for (const name of ["Silver Paddock", "Morning Gallop", "Not In Any Race"]) {
    await dock.getByRole("button", { name: "+ เพิ่มม้า" }).click();
    await dock.locator("#h-name").fill(name);
  }
  const group = dock.getByTestId("horse-race-group");
  await expect(group.locator("option").first()).toHaveText("ม้าทุกตัว (4)");
  await group.selectOption({ label: "2026.11.29 · 11R · Sample Cup (2)" });
  await expect(picker).toHaveText(["Morning Gallop", "Silver Paddock"]);
  // the name search works inside the group
  await dock.getByTestId("horse-search").fill("silver");
  await expect(picker).toHaveText(["Silver Paddock"]);
  await dock.getByTestId("horse-search").fill("");
  await group.selectOption("");
  await expect(picker).toHaveCount(4);
});

test("pictures are named image/<date-time>.<ext>, the JSON carries the names, a missing one is reported and taken out", async ({ context }) => {
  context.addInitScript(() => { (window as unknown as { obsstudio: object }).obsstudio = {}; });
  const { dock } = await open(context);
  const stored = () => dock.evaluate(() => new Promise<string[]>((res) => {
    const req = indexedDB.open("otamasing-broadcast-compact", 1);
    req.onsuccess = () => { const all = req.result.transaction("images").objectStore("images").getAllKeys(); all.onsuccess = () => res(all.result as string[]); };
  }));
  await dock.getByRole("tab", { name: "ม้า" }).click();
  await dock.getByTestId("add-photos-horse").setInputFiles([png("a.png"), png("b.png")]);
  await expect(dock.getByTestId("thumbs-horse").locator("[data-thumb]")).toHaveCount(2);
  await expect.poll(stored).toHaveLength(2);
  const names = await stored();
  for (const n of names) expect(n).toMatch(/^image\/\d{17}\.png$/);
  // the export names the pictures
  await dock.getByRole("button", { name: "ส่งออกม้าตัวนี้" }).click();
  const file = JSON.parse(await dock.getByTestId("export-text").inputValue());
  expect([...file.horses[0].photos.keys].sort()).toEqual([...names].sort());
  await dock.getByTestId("export-panel").getByRole("button", { name: "ปิด" }).click();
  // removing a picture in the dock deletes it from the browser too
  await dock.getByRole("button", { name: "ลบรูปที่ 2" }).click();
  await expect.poll(stored).toHaveLength(1);
  // importing the earlier JSON: the deleted picture and a made-up one are reported and taken out
  const kept = (await stored())[0];
  file.horses[0].photos.keys.push("image/20990101000000000.jpg");
  await dock.getByRole("tab", { name: "ภาพรวม" }).click();
  await dock.getByRole("button", { name: "วาง JSON" }).click();
  await dock.getByTestId("paste-text").fill(JSON.stringify(file));
  await dock.getByRole("button", { name: "นำเข้าข้อความนี้" }).click();
  await dock.getByRole("button", { name: "เพิ่มต่อ" }).click();
  const alert = dock.getByRole("alert");
  await expect(alert).toContainText("ไม่พบรูปในเครื่องนี้หรือไฟล์รูปเสีย 2 รูป");
  await expect(alert).toContainText("image/20990101000000000.jpg");
  expect(await alert.textContent()).not.toContain(kept);
  await dock.getByRole("tab", { name: "ม้า" }).click();
  await expect(dock.getByTestId("thumbs-horse").locator("[data-thumb]")).toHaveCount(1);
  // the danger button clears every stored picture, after a warning
  await dock.getByRole("tab", { name: "ภาพรวม" }).click();
  await expect(dock.getByTestId("stored-count")).toHaveText("1 รูป");
  await dock.getByRole("button", { name: "ลบรูปทั้งหมดในเครื่อง…" }).click();
  await expect(dock.getByRole("alertdialog")).toContainText("รูปทุกรูปที่เก็บไว้ในเครื่องนี้จะหายไปหมด");
  await dock.getByRole("button", { name: "ลบรูปทั้งหมดเลย" }).click();
  await expect.poll(stored).toHaveLength(0);
  await expect(dock.getByTestId("stored-count")).toHaveText("0 รูป");
  await dock.getByRole("tab", { name: "ม้า" }).click();
  await expect(dock.getByTestId("thumbs-horse")).toHaveCount(0);
});

test("a .zip with the JSON and its pictures moves pictures to another browser (e.g. into OBS)", async ({ browser, baseURL }) => {
  // Chrome: no "Save as" dialog here, so the .zip is downloaded
  const chrome = await browser.newContext({ baseURL });
  await chrome.addInitScript(() => { delete (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker; });
  const { dock } = await open(chrome);
  await dock.getByRole("tab", { name: "ม้า" }).click();
  await dock.getByTestId("add-photos-horse").setInputFiles([png("a.png")]);
  await expect(dock.getByTestId("thumbs-horse").locator("[data-thumb]")).toHaveCount(1);
  await dock.getByRole("tab", { name: "ภาพรวม" }).click();
  await dock.getByRole("button", { name: "ส่งออก", exact: true }).click();
  const [download] = await Promise.all([dock.waitForEvent("download"), dock.getByRole("button", { name: "บันทึก .zip พร้อมรูป…" }).click()]);
  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  await expect(dock.getByTestId("export-panel").getByRole("status")).toContainText("พร้อมรูป 1 รูป");
  const zipPath = test.info().outputPath("bundle.zip");
  await download.saveAs(zipPath);
  await chrome.close();

  // OBS: its own storage, no pictures until the .zip comes in
  const obs = await browser.newContext({ baseURL });
  const o = await open(obs);
  await o.dock.getByTestId("import-file").setInputFiles(zipPath);
  await expect(o.dock.getByText(/รูป 1 รูป/)).toBeVisible();
  await o.dock.getByRole("button", { name: "แทนที่ทั้งหมด" }).click();
  await expect(o.dock.getByRole("status")).toContainText("นำเข้า 3 รายการ");
  await expect(o.dock.getByRole("alert")).toHaveCount(0);
  await o.dock.getByRole("tab", { name: "ม้า" }).click();
  await expect(o.dock.getByTestId("thumbs-horse").locator("[data-thumb]")).toHaveCount(1);
  // after an import the home page is on screen, so look at the horse's preview in the dock
  await expect(o.dock.getByTestId("horse-preview").getByTestId("horse-photo-img")).toHaveCount(1);
  await obs.close();
});

/** A wide picture (1600x900), so it hangs over the side of the horse picture's slot and can be moved left and right. */
const WIDE = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="800" height="900" fill="#c33"/><rect x="800" width="800" height="900" fill="#36c"/></svg>`);

test("horse tab: each horse picture is moved and zoomed in the dock, and the broadcast follows", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByRole("tab", { name: "ม้า" }).click();
  await dock.getByRole("button", { name: "ตั้งเป็น Active" }).click();
  const scene = overlay.locator("[data-layer][data-active] [data-testid=horse]");
  await dock.getByTestId("add-photos-horse").setInputFiles([
    { name: "wide1.svg", mimeType: "image/svg+xml", buffer: WIDE },
    { name: "wide2.svg", mimeType: "image/svg+xml", buffer: WIDE },
  ]);
  await dock.getByRole("button", { name: "แสดงรูปที่ 1" }).click();
  const shown = scene.getByTestId("horse-photo-img").last();
  await expect(shown).toHaveAttribute("data-frame", "50 50 1");
  // drag the picture left in the box: more of its right side shows, on the broadcast too
  const box = (await dock.getByTestId("photo-frame-box").boundingBox())!;
  await dock.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await dock.mouse.down();
  await dock.mouse.move(box.x + box.width / 2 - 40, box.y + box.height / 2, { steps: 5 });
  await dock.mouse.up();
  await expect.poll(async () => +(await shown.getAttribute("data-frame"))!.split(" ")[0]).toBeGreaterThan(55);
  // zoom with the slider; the overlay's picture is scaled from the same point
  await dock.getByTestId("photo-zoom").fill("200");
  await expect(dock.getByTestId("photo-zoom-value")).toHaveText("200%");
  await expect(shown).toHaveAttribute("data-frame", / 2$/);
  await expect(shown.locator("img")).toHaveCSS("transform", "matrix(2, 0, 0, 2, 0, 0)");
  // buttons nudge it: picture up = more of its bottom shows
  await dock.getByRole("button", { name: "ขยับรูปขึ้น" }).click();
  await expect(shown).toHaveAttribute("data-frame", /^\S+ 55 2$/);
  // the second picture keeps its own frame (centred)
  await dock.getByRole("button", { name: "แสดงรูปที่ 2" }).click();
  await expect(dock.getByTestId("photo-frame")).toContainText("จัดตำแหน่งรูปที่ 2");
  await expect(scene.getByTestId("horse-photo-img").last()).toHaveAttribute("data-frame", "50 50 1");
  // back on picture 1, reset puts it back in the middle
  await dock.getByRole("button", { name: "แสดงรูปที่ 1" }).click();
  await expect(scene.getByTestId("horse-photo-img").last()).toHaveAttribute("data-frame", /^\S+ 55 2$/);
  await dock.getByRole("button", { name: "กลับไปตรงกลาง" }).click();
  await expect(scene.getByTestId("horse-photo-img").last()).toHaveAttribute("data-frame", "50 50 1");
  await expect(dock.getByRole("button", { name: "กลับไปตรงกลาง" })).toBeDisabled();
});

test("a narrow dock keeps the horse and jockey name boxes wide: Fav, jockey kg and ถอน move to their own line", async ({ page }) => {
  await page.setViewportSize({ width: 260, height: 900 });
  await page.goto("#/dock");
  await page.getByRole("tab", { name: "การแข่งขัน" }).click();
  const name = await page.getByLabel("ชื่อม้าเบอร์ 1", { exact: true }).boundingBox();
  const jockey = await page.getByLabel("จ็อกกี้เบอร์ 1", { exact: true }).boundingBox();
  const fav = await page.getByLabel("อันดับตัวเต็งเบอร์ 1", { exact: true }).boundingBox();
  expect(name!.width).toBeGreaterThan(110);
  expect(jockey!.width).toBeGreaterThan(110);
  expect(fav!.y).toBeGreaterThan(jockey!.y + jockey!.height);
  await expect(page.locator("#f-name")).toHaveCSS("width", /^(2\d\d|1[5-9]\d)/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(260);
});

test("lower third: its own page (#/lower-third), run from the overview; a number button shows the runner, again hides it", async ({ context }) => {
  const { dock, overlay: main } = await open(context);
  // the lower third has its own Browser Source page; the main overlay never shows it
  const overlay = await context.newPage();
  await overlay.setViewportSize({ width: 1920, height: 1080 });
  await overlay.goto("#/lower-third");
  await expect(overlay.getByTestId("lower-third-page")).toBeAttached();
  await expect(dock.getByTestId("url-lower-third")).toHaveText(/#\/lower-third$/);
  const plate = overlay.getByTestId("lower-third");
  await expect(plate).toHaveCount(0);
  // the buttons follow the race on screen (11R); 6 is scratched
  await expect(dock.locator("#lt-race")).toHaveValue("sample-11");
  await expect(dock.locator("[data-lt='6']")).toBeDisabled();
  await dock.locator("[data-lt='3']").click();
  await expect(plate).toHaveAttribute("data-no", "3");
  await expect(plate.getByTestId("lt-horse")).toHaveText("NORTHERN LANTERN");
  await expect(plate.getByTestId("lt-jockey")).toHaveText("C. RIDER");
  await expect(plate.getByTestId("lt-body")).toHaveText(/514kg\s*\+2/);
  await expect(plate.getByTestId("lt-weight")).toHaveText(/57\.0\s*kg/);
  await expect(main.locator("[data-layer][data-active] [data-testid=race-name]")).toHaveText("Sample Cup");
  await expect(main.getByTestId("lower-third")).toHaveCount(0);
  // it stays through a scene change on the main overlay, blank included
  await dock.getByRole("button", { name: "ตั้งหน้าเปล่าเป็น Active" }).click();
  await expect(main.getByTestId("blank")).toBeVisible();
  await expect(plate).toHaveAttribute("data-no", "3");
  // another horse swaps the plate
  await dock.locator("[data-lt='9']").click();
  await expect(plate).toHaveAttribute("data-no", "9");
  await expect(dock.locator("[data-lt='9']")).toHaveAttribute("aria-pressed", "true");
  // position and size
  const box = overlay.getByTestId("lower-third-box");
  await dock.getByRole("button", { name: "ล่างกลาง" }).click();
  await expect(box).toHaveAttribute("style", /left: 360px; top: 837px;/);
  await dock.locator("#lt-x").fill("100");
  await dock.locator("#lt-y").fill("100");
  await dock.locator("#lt-scale").fill("0.5");
  await expect(box).toHaveAttribute("style", /left: 1320px; top: 1005px;.*scale\(0\.5\)/);
  // the second look, like the Japanese TV graphic: same runner, weight carried written as the TV does
  await dock.locator("button[data-look='tv']").click();
  await expect(plate).toHaveAttribute("data-look", "tv");
  await expect(plate.getByTestId("lt-horse")).toHaveText("Final Furlong");
  await expect(plate.getByTestId("lt-weight")).toHaveText("55.5");
  // pressed again: gone
  await dock.locator("[data-lt='9']").click();
  await expect(plate).toHaveCount(0);
});

test("race now: its own page (#/race-now), run from the overview; logo + clock until a race is picked, then every runner", async ({ context }) => {
  // 10 minutes before the sample 11R (2026-11-29 15:40 Japan time)
  await context.clock.setFixedTime(new Date("2026-11-29T06:30:00Z"));
  const { dock, overlay: main } = await open(context);
  const page = await context.newPage();
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("#/race-now");
  await expect(page.getByTestId("race-now-page")).toBeAttached();
  await expect(dock.getByTestId("url-race-now")).toHaveText(/#\/race-now$/);
  // nothing picked: logo and the clock (no time zone label)
  await expect(page.getByTestId("race-now-idle")).toBeVisible();
  await expect(page.getByTestId("race-now-time")).toHaveText(/^\d\d:\d\d:\d\d$/);
  await expect(page.getByTestId("race-now-clock")).not.toContainText("TIME");
  await expect(dock.locator("button[data-status='live']")).toBeDisabled();
  await expect(dock.locator("[data-rn='']")).toHaveAttribute("aria-pressed", "true");
  // pick 11R: all 18 names, 3 columns of 6, the scratched one marked
  await dock.locator("[data-rn='sample-11']").click();
  const box = page.getByTestId("race-now");
  await expect(box).toHaveAttribute("data-race", "sample-11");
  await expect(box.getByTestId("race-now-name")).toHaveText("Sample Cup");
  await expect(box.getByTestId("race-now-facts")).toHaveText(/11R.*TOKYO.*TURF 2400M/i);
  await expect(box.locator("[data-no]")).toHaveCount(18);
  await expect(box.locator("[data-no='6']")).toHaveAttribute("data-scratched", "true");
  // waiting: a countdown to the post time (Japan time by default), SOON once it is reached
  await expect(box.getByTestId("race-now-status")).toHaveAttribute("data-status", "waiting");
  await expect(box.getByTestId("race-now-count")).toHaveText("10:00");
  await dock.locator("button[data-tz='th']").click();
  await expect(box.getByTestId("race-now-count")).toHaveText("2:10:00");
  await dock.locator("button[data-tz='jp']").click();
  await context.clock.setFixedTime(new Date("2026-11-29T06:41:00Z"));
  await expect(box.getByTestId("race-now-count")).toHaveText("SOON");
  // the main overlay does not show it
  await expect(main.getByTestId("race-now")).toHaveCount(0);
  // live, then finished
  await dock.locator("button[data-status='live']").click();
  await expect(box.getByTestId("race-now-count")).toHaveText("LIVE");
  await dock.locator("button[data-status='result']").click();
  await expect(box.getByTestId("race-now-count")).toHaveText("WAITING RESULT");
  await dock.locator("button[data-status='finished']").click();
  await expect(box.getByTestId("race-now-count")).toHaveText("FINISHED");
  // each race keeps its own status: another race starts at Waiting, coming back brings FINISHED back
  const other = await dock.locator("[data-rn]:not([data-rn=''])").evaluateAll((els) => els.map((e) => e.getAttribute("data-rn")).find((id) => id !== "sample-11"));
  await dock.locator(`[data-rn='${other}']`).click();
  await expect(box.getByTestId("race-now-status")).toHaveAttribute("data-status", "waiting");
  await dock.locator("[data-rn='sample-11']").click();
  await expect(box.getByTestId("race-now-count")).toHaveText("FINISHED");
  // highlight horses: lit up, the rest dim; scratched ones cannot be picked
  await expect(dock.locator("[data-rn-hl='6']")).toBeDisabled();
  await dock.locator("[data-rn-hl='3']").click();
  await dock.locator("[data-rn-hl='9']").click();
  await expect(box.locator("[data-hl=on]")).toHaveCount(2);
  await expect(box.locator("[data-no='9']")).toHaveAttribute("data-hl", "on");
  await dock.locator("[data-rn-hl='3']").click();
  await expect(box.locator("[data-hl=on]")).toHaveCount(1);
  // number box colours: by number (the race's plain NO. scheme) or by gate (JRA waku)
  const box18 = box.locator("[data-no='18'] > span").first();
  await expect(box18).not.toHaveCSS("background-color", "rgb(230, 114, 168)");
  await dock.locator("[data-rn-colors='draw']").click();
  await expect(box18).toHaveCSS("background-color", "rgb(230, 114, 168)");
  await expect(box.locator("[data-no='1'] > span").first()).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await dock.locator("[data-rn-colors='number']").click();
  await expect(box18).not.toHaveCSS("background-color", "rgb(230, 114, 168)");
  // hide the graphic and bring it back
  await dock.getByTestId("rn-hide").click();
  await expect(page.getByTestId("race-now")).toHaveCount(0);
  await dock.getByTestId("rn-hide").click();
  await expect(page.getByTestId("race-now")).toHaveAttribute("data-race", "sample-11");
  await expect(page.getByTestId("race-now").locator("[data-hl=on]")).toHaveCount(1);
  // another race swaps the names; pressing it again empties the box
  await dock.locator("[data-rn='sample-12']").click();
  await expect(box).toHaveAttribute("data-race", "sample-12");
  await expect(page.getByTestId("race-now-status")).toHaveAttribute("data-status", "waiting");
  await expect(page.getByTestId("race-now").locator("[data-hl=on]")).toHaveCount(0);
  await expect(page.getByTestId("race-now").locator("[data-no]")).toHaveCount(12);
  await dock.locator("[data-rn='sample-12']").click();
  await expect(page.getByTestId("race-now-idle")).toBeVisible();
  // place and size
  await dock.locator("#rn-y").fill("0");
  await dock.locator("#rn-scale").fill("0.5");
  await expect(page.getByTestId("race-now-box")).toHaveAttribute("style", /left: 520px; top: 0px;.*scale\(0\.5\)/);
});

test("racecard: age + sex column between the horse and its body weight, coloured by sex; body weight change red / blue", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByRole("button", { name: "แก้ไข 11R Sample Cup" }).click();
  const row = (no: number) => overlay.locator(`[data-layer][data-active] [data-no='${no}']`);
  await expect(overlay.locator("[data-layer][data-active] [data-testid=table-head] span")).toHaveText(["DRAW", "NO.", "HORSE", "AGE", "HORSE WT.", "JOCKEY", "WEIGHT"]);
  await dock.getByLabel("อายุม้าเบอร์ 1", { exact: true }).fill("5");
  await dock.getByLabel("เพศม้าเบอร์ 1", { exact: true }).selectOption("M");
  await expect(row(1).getByTestId("age-sex")).toHaveText("5M");
  await expect(row(1).locator("[data-testid=age-sex] span")).toHaveCSS("background-color", "rgb(244, 169, 182)");
  await dock.getByLabel("เพศม้าเบอร์ 1", { exact: true }).selectOption("H");
  await expect(row(1).locator("[data-testid=age-sex] span")).toHaveCSS("background-color", "rgb(156, 200, 242)");
  await dock.getByLabel("เพศม้าเบอร์ 1", { exact: true }).selectOption("G");
  await expect(row(1).locator("[data-testid=age-sex] span")).toHaveCSS("background-color", "rgb(185, 192, 207)");
  await dock.getByLabel("น้ำหนักตัวม้าเปลี่ยนเบอร์ 1", { exact: true }).fill("6");
  await expect(row(1).locator("[data-testid=horse-weight] span").nth(1)).toHaveCSS("color", "rgb(255, 107, 107)");
  await dock.getByLabel("น้ำหนักตัวม้าเปลี่ยนเบอร์ 1", { exact: true }).fill("-4");
  await expect(row(1).locator("[data-testid=horse-weight] span").nth(1)).toHaveCSS("color", "rgb(124, 196, 255)");
  await overlay.screenshot({ path: "test-results/age-sex-racecard.png" });
  await dock.locator("[data-testid=runner-rows] .runner-row").first().screenshot({ path: "test-results/age-sex-dock.png" });
  await dock.getByRole("tab", { name: "สไตล์" }).click();
  await dock.getByTestId("show-ageSex").click();
  await expect(row(1).getByTestId("age-sex")).toHaveCount(0);
});

test("lap time and position pages come from the runners' laps", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByTestId("import-file").setInputFiles("docs/example-laps.json");
  await dock.getByRole("button", { name: "แทนที่รายการแข่งทั้งหมด" }).click();
  await dock.getByRole("button", { name: "ตั้งแลปไทม์ 11R Champions Cup เป็น Active" }).click();
  await expect(dock.getByTestId("active-tag")).toHaveText("Active: 11R แลป");
  const laps = overlay.locator("[data-layer][data-active] [data-testid=laps]");
  await expect(laps.locator("[data-no]")).toHaveCount(16);
  // winner first; its total and last 3F are worked out from the laps
  await expect(laps.locator("[data-no]").first()).toHaveAttribute("data-no", "11");
  await expect(laps.locator("[data-no='11'] [data-testid=sum-time]")).toHaveText("1:50.0");
  await expect(laps.locator("[data-no='11'] [data-testid=sum-l3f]")).toHaveText("35.8");
  await expect(laps.getByTestId("furlong")).toHaveCount(9);
  await dock.getByRole("button", { name: "ตั้งแผนที่ตำแหน่ง 11R Champions Cup เป็น Active" }).click();
  const pos = overlay.locator("[data-layer][data-active] [data-testid=position]");
  await expect(pos.getByTestId("disc")).toHaveCount(16 * 9);
  await expect(pos.getByTestId("position-legend")).toContainText("MIKKI FIGHT");
});

test("lap pages: horses are lit up one by one from the dock, the rest dim", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByTestId("import-file").setInputFiles("docs/example-laps.json");
  await dock.getByRole("button", { name: "แทนที่รายการแข่งทั้งหมด" }).click();
  await dock.getByRole("button", { name: "ตั้งแลปไทม์ 11R Champions Cup เป็น Active" }).click();
  const laps = overlay.locator("[data-layer][data-active] [data-testid=laps]");
  await dock.getByRole("button", { name: "ไฮไลต์เบอร์ 7" }).click();
  await dock.getByRole("button", { name: "ไฮไลต์เบอร์ 11" }).click();
  await expect(laps.locator("[data-no][data-hl]")).toHaveCount(2);
  await expect(laps.locator("[data-no='4']").locator("..")).toHaveCSS("opacity", "0.3");
  // off again
  await dock.getByRole("button", { name: "เอาไฮไลต์เบอร์ 7 ออก" }).click();
  await expect(laps.locator("[data-no][data-hl]")).toHaveAttribute("data-no", "11");
  // same picks on the position page
  await dock.getByRole("button", { name: "ตั้งแผนที่ตำแหน่ง 11R Champions Cup เป็น Active" }).click();
  await expect(overlay.locator("[data-layer][data-active] [data-testid=position-legend] [data-hl]")).toHaveCount(1);
  await dock.getByRole("button", { name: "ล้างไฮไลต์" }).click();
  await expect(overlay.locator("[data-layer][data-active] [data-testid=position-legend] [data-hl]")).toHaveCount(0);
});

test("race tab: แลป and ตำแหน่ง sub-tabs preview the pages, set them Active and take laps typed in", async ({ context }) => {
  const { dock, overlay } = await open(context);
  await dock.getByTestId("import-file").setInputFiles("docs/example-laps.json");
  await dock.getByRole("button", { name: "แทนที่รายการแข่งทั้งหมด" }).click();
  await dock.getByRole("button", { name: "แก้ไข 11R Champions Cup" }).click();
  await dock.getByRole("tab", { name: "แลป" }).click();
  await expect(dock.getByTestId("preview").getByTestId("laps")).toBeVisible();
  // a wrong value is not saved; a full set is
  const box = dock.getByLabel("แลปเบอร์ 15");
  await box.fill("12.7 abc");
  await box.blur();
  await expect(box).toHaveValue("12.7 abc");
  await box.fill("12.0 11.0 12.5 12.5 12.7 12.9 12.7 12.9 13.9");
  await box.blur();
  await dock.getByRole("button", { name: "ตั้งหน้าแลปเป็น Active" }).click();
  await expect(overlay.locator("[data-layer][data-active] [data-testid=laps] [data-no='15'] [data-testid=lap]").first()).toHaveText("12.0");
  await dock.getByRole("tab", { name: "ตำแหน่ง" }).click();
  await expect(dock.getByTestId("preview").getByTestId("position")).toBeVisible();
  await dock.getByRole("button", { name: "ตั้งหน้าตำแหน่งเป็น Active" }).click();
  await expect(dock.getByTestId("active-tag")).toHaveText("Active: 11R ตำแหน่ง");
});
