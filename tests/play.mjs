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
        if (!["tick", "pose", "voice"].includes(a.op)) console.log(a.op);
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
  await a.getByText("Multiplayer expedition").click();
  const code = (await a.locator(".code").innerText({ timeout: 12000 })).slice(
    0,
    6,
  );
  await b.goto(url + "/?room=" + code);
  await b.getByText("Connect to Deck B").click();
  await b.locator(".brief").waitFor();
  await snap(b, "briefing");
  await a.getByText("Begin expedition").click();

  const sleep = (n) => a.waitForTimeout(n);
  const wait = async (p, label, limit = 18000) => {
    const end = Date.now() + limit;
    while (!p()) {
      await sleep(120);
      if (Date.now() > end) {
        await snap(a, "failA");
        await snap(b, "failB");
        throw Error(label + " at " + JSON.stringify(state?.pose));
      }
    }
  };

  // Use actual keyboard movement, with server poses as the feedback signal.
  async function walk(p, axis, target, margin = 0.21) {
    const d = p === a ? "A" : "B",
      read = () => state.pose[d][axis];
    for (let i = 0; i < 10; i++) {
      const diff = target - read(),
        sign = Math.sign(diff);
      if (state.met || Math.abs(diff) <= margin) return;
      const key = axis ? (sign > 0 ? "s" : "w") : sign > 0 ? "d" : "a";
      if (Math.abs(diff) < 1) await p.keyboard.down("c");
      if (Math.abs(diff) > 4) await p.keyboard.down("Shift");
      await p.keyboard.down(key);
      try {
        await wait(
          () => state.met || sign * (target - read()) <= margin,
          "walking " + d + " " + target,
          39000,
        );
      } finally {
        await p.keyboard.up(key);
        await p.keyboard.up("c");
        await p.keyboard.up("Shift");
      }
      await sleep(410);
    }
    throw Error("Missed " + d + " " + target + " at " + state.pose[d]);
  }
  const pair = async (f) => Promise.all([f(a, true), f(b, false)]);
  const tap = async (p, x, y, z, dx = 0) => {
    const [px, pz, yaw] = state.pose[p === a ? "A" : "B"];
    const l = (x - px) * Math.cos(yaw) - (z - pz) * Math.sin(yaw),
      dz = -(z - pz) * Math.cos(yaw) - (x - px) * Math.sin(yaw);
    const sx =
      512 +
      (532 * l) /
        (dz * Math.cos(state.wake ? 0.276 : 0.11) +
          (1.53 - y) * Math.sin(state.wake ? 0.276 : 0.11));
    const sy =
      320 +
      532 * Math.tan(Math.atan2(1.53 - y, dz) - (state.wake ? 0.276 : 0.11));
    await p.mouse.move(Math.round(sx), Math.round(sy));
    await sleep(120);
    console.log(
      p === a ? "A" : "B",
      Math.round(sx),
      Math.round(sy),
      await p.locator(".controlTip").allTextContents(),
    );
    if (dx) {
      await p.mouse.down();
      await p.mouse.move(Math.round(sx) + dx, Math.round(sy));
      await p.mouse.up();
    } else await p.mouse.click(sx, sy);
    await sleep(240);
  };
  for (let k = 0; k < 5; k++) {
    await pair((p) => p.locator(".reel footer button:last-child").waitFor());
    await sleep(640);
    if (k === 2) await pair((p, A) => snap(p, A ? "maren-reel" : "ellis-reel"));
    await pair((p) => p.locator(".reel footer button:last-child").click());
    await wait(
      () => state.slides.A === k + 1 && state.slides.B === k + 1,
      "frames",
    );
  }
  await wait(() => state.loaded.A && state.loaded.B, "load", 90000);
  await sleep(750);
  await snap(a, "bridge");
  await snap(b, "engine");
  await Promise.all([walk(a, 1, 1), walk(b, 1, 24.1)]);
  await Promise.all([walk(a, 0, -1.5), walk(b, 0, -2)]);
  await tap(a, -1.074, 1.43, -0.5);
  await tap(b, -1.574, 1.43, 22.71);
  await wait(() => state.checked.A && state.checked.B, "sample");
  await wait(() => state.wake, "watch", 36000);
  await sleep(5400);
  await snap(b, "floor");
  await b.keyboard.press("Space");
  await sleep(2200);
  for (let i = 0; i < state.trunk; i++) await tap(a, -2.03, 1.045, -0.5);
  await tap(a, -1.452, 0.597, -0.452);
  await tap(a, -1.11, 0.597, -0.452);
  await tap(a, -1.768, 1.045, -0.5);
  await wait(() => state.awake, "fan");
  await sleep(880);
  await tap(b, -1.806, 0.597, 22.758);
  await wait(() => state.comms, "reset");
  await a.keyboard.down("t");
  await sleep(1800);
  await a.keyboard.up("t");
  if (!received) throw Error("No mic");
  await walk(b, 0, -3.52);
  await snap(b, "shaft");
  await b.keyboard.press("r");
  await b.locator(".scope").waitFor({ timeout: 4200 });
  async function sight(target) {
    let n = target - state.azimuth;
    while (n) {
      const turn = Math.sign(n) * Math.min(87, Math.abs(n));
      await b.mouse.move(500, 330);
      await b.mouse.down();
      await b.mouse.move(500 - turn * 4, 330);
      await b.mouse.up();
      await sleep(350);
      n -= turn;
    }
    await b.keyboard.press("Space");
    await sleep(420);
  }
  await sight(state.axis + 180 - state.offset);
  await snap(b, "lunar");
  await sight(state.axis + state.offset);
  await wait(() => state.sun && state.moon, "marks");
  await walk(a, 0, 0);
  await tap(a, -0.28, 1.3, -0.56);
  await wait(() => state.fix, "confirm");
  await pair((p) => p.locator(".chart button").click());
  await wait(() => state.shared, "door");

  await sleep(800);
  await pair((p) => walk(p, 0, 0, 0.34));
  await pair((p, A) => walk(p, 1, A ? 11.96 : 14.06, 0.48));
  await wait(() => state.met, "meet");
  await snap(a, "meeting");
  console.log("Two browsers reached midship. Voice frames received", received);
} finally {
  await browser.close();
}
