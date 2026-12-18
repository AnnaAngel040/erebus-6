import { mkdirSync } from "node:fs";
mkdirSync("test-results", { recursive: true });
import { chromium } from "playwright";
const url = process.argv[2] || "http://127.0.0.1:4173";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--enable-unsafe-swiftshader",
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    "--disable-background-timer-throttling",
  ],
});
try {
  let state,
    received = 0;
  const page = async () => {
    const p = await browser.newPage({ viewport: { width: 1024, height: 640 } });
    p.on("pageerror", (e) => console.error("pageerror", e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    p.on("websocket", (s) =>
      s.on("framereceived", (f) => {
        const m = JSON.parse(f.payload);
        if (m.game) state = m.game;
        if (m.voice) received++;
      }),
    );
    p.on("websocket", (s) =>
      s.on("framesent", (f) => {
        const a = JSON.parse(f.payload);
        if (a.op !== "tick") console.log(a.op);
      }),
    );
    return p;
  };
  const a = await page(),
    b = await page();
  const snap = async (p, name) =>
    p.screenshot({ path: "test-results/" + name + ".jpg", quality: 83 });
  await a.goto(url);
  await a.evaluate(
    () =>
      new Promise((r) => {
        const i = new Image();
        i.onload = r;
        i.src = "/ross.png";
      }),
  );
  await snap(a, "lobby");
  await a.getByText("Host expedition").click();
  const code = (await a.locator(".code").innerText({ timeout: 12000 })).slice(
    0,
    6,
  );
  await b.goto(url + "/?room=" + code);
  await b.getByText("Connect to Deck B").click();
  await b.locator(".brief").waitFor();
  await snap(b, "briefing");
  await a.getByText("I'm ready").click();
  await b.getByText("I'm ready").click();
  await a.getByText("Begin expedition").click();

  await b.locator(".cinema").waitFor();
  await snap(b, "opening");
  for (let i = 0; i < 5; i++) {
    await a.locator(".cinema button:enabled").click();
    await b.locator(".cinema button:enabled").click();
    await a.waitForTimeout(950);
  }
  await a.waitForTimeout(4400);
  await snap(a, "wide");
  await snap(b, "bwide");
  await b.keyboard.press("Space");
  await a.mouse.click(502, 323, { button: "right" });
  await b.mouse.click(502, 323, { button: "right" });
  await a.waitForTimeout(1200);
  await snap(a, "focus");
  await snap(b, "bfocus");

  const wait = async (pred, msg, limit = 11500) => {
    let n = 0;
    while (!pred()) {
      await a.waitForTimeout(150);
      if ((n += 150) > limit) throw Error(msg + " " + JSON.stringify(state));
    }
  };
  const point = async (p, x, y) => {
    await p.mouse.click(x, y);
    await p.waitForTimeout(175);
  };
  const drag = async (p, x, y, dx) => {
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + dx, y);
    await p.mouse.up();
    await p.waitForTimeout(300);
  };
  for (let i = 0; i < state.trunk; i++) await point(a, 177, 352);
  await wait(() => state.duct === state.trunk, "trunk");
  await point(a, 246, 354);
  await wait(() => state.awake, "transfer");
  await drag(a, 282, 267, 91);
  await drag(b, 282, 267, 56);
  await snap(a, "cold");
  await snap(b, "awake");
  await wait(() => state.purge >= 50, "flow 1");
  await drag(a, 282, 267, -35);
  await drag(b, 282, 267, 35);
  await wait(() => state.clear, "flow 2");
  await snap(b, "patch");
  for (const p of [a, b]) {
    await p.keyboard.down("a");
    await wait(() => state.pose[p === a ? "A" : "B"][0] < -2.4, "walk");
    await p.keyboard.up("a");
    await p.waitForTimeout(400);
    await p.keyboard.press("e");
    await wait(() => state.cord[p === a ? "A" : "B"], "lead");
    await p.mouse.click(510, 320, { button: "right" });
    await p.waitForTimeout(1150);
    await snap(p, p === a ? "replug" : "replugB");
  }
  for (const p of [a, b]) await point(p, 701 + 41 * (state.good - 1), 369);
  await wait(() => state.comms, "line");
  await a.keyboard.down("t");
  await a.waitForTimeout(2100);
  await a.keyboard.up("t");
  console.log("Mic packets", received);
  if (!received) throw Error("No audio");
  await b.keyboard.down("t");
  const earlier = received;
  await b.waitForTimeout(1700);
  await b.keyboard.up("t");
  if (received === earlier) throw Error("No return audio");
  await b.keyboard.press("Enter");
  await b.locator("#chat").fill("Read me?");
  await b.keyboard.press("Enter");
  await a.getByText(/Read me/).waitFor({ timeout: 2500 });
  await b.reload();
  await b.locator(".stationId").waitFor();
  await wait(() => state.reveal <= Date.now() + 10, "reveal");
  await b.waitForTimeout(1200);
  await b.keyboard.press("r");
  await b.locator(".scope").waitFor({ timeout: 3200 });
  async function sweep(target) {
    let n = target - state.azimuth;
    while (n !== 0) {
      const amount = Math.min(Math.abs(n), 95) * Math.sign(n);
      await drag(b, 510, 345, -amount * 4);
      n -= amount;
    }
    await b.keyboard.press("Space");
    await b.waitForTimeout(500);
  }
  await sweep(state.axis + 180 - state.offset);
  await snap(b, "lunar");
  await sweep(state.axis + state.offset);
  await snap(b, "solar");
  await wait(() => state.sun && state.moon, "sights");
  await snap(a, "plot");
  await b.keyboard.press("Enter");
  await b
    .locator("#chat")
    .fill(
      "Moon " +
        (state.axis + 180 - state.offset) +
        " Sun " +
        (state.axis + state.offset),
    );
  await b.keyboard.press("Enter");
  await a
    .locator(".line")
    .filter({ hasText: "Moon" })
    .waitFor({ timeout: 4300 });
  let course = state.axis;
  while (course > 0) {
    const amount = Math.min(course, 77);
    await drag(a, 747, 270, amount * 3);
    course -= amount;
  }
  await wait(() => state.course === state.axis, "course");
  await point(a, 858, 354);
  await wait(() => state.fix, "lock");
  await b.waitForTimeout(3200);
  for (const p of [a, b]) {
    await p.keyboard.press("m");
    await p.locator(".chart").waitFor({ timeout: 3000 });
  }
  await a.waitForTimeout(1200);
  await snap(a, "map");
  for (const p of [a, b]) await p.locator(".chart button").click();
  await a.waitForTimeout(1600);
  await a.keyboard.press("Space");
  await snap(b, "together");
  await snap(a, "partner");
  console.log("Both operators reached Sentinel’s Gate");
} finally {
  await browser.close();
}
