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

  const sleep = (n) => a.waitForTimeout(n);
  const wait = async (p, label, limit = 18000) => {
    const end = Date.now() + limit;
    while (!p()) {
      await sleep(120);
      if (Date.now() > end) {
        await snap(a, "failA");
        await snap(b, "failB");
        throw Error(label + " " + JSON.stringify(state));
      }
    }
  };
  const go = async (p, goal) => {
    const d = p === a ? "A" : "B";
    if (!state.outside[d]) await p.keyboard.down("Shift");
    await p.locator(".chart, .ledger").waitFor({ state: "hidden" });
    await p.keyboard.down("g");
    const repeat = setInterval(
      () => p.keyboard.down("g").catch(() => {}),
      1300,
    );
    try {
      await wait(() => goal(state.pose[d]), "walk " + d, 92000);
    } finally {
      clearInterval(repeat);
    }
    await sleep(480);
    await p.keyboard.up("g");
    await p.keyboard.up("Shift");
    await sleep(640);
  };
  const tap = async (p, x, y, z, dx = 0) => {
    const [px, pz, yaw] = state.pose[p === a ? "A" : "B"];
    const l = (x - px) * Math.cos(yaw) - (z - pz) * Math.sin(yaw),
      dz = -(z - pz) * Math.cos(yaw) - (x - px) * Math.sin(yaw);
    const sx =
      512 + (532 * l) / (dz * Math.cos(0.276) + (1.53 - y) * Math.sin(0.276));
    const sy = 320 + 532 * Math.tan(Math.atan2(1.53 - y, dz) - 0.276);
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
  await sleep(3200);
  await snap(a, "bridge");
  await snap(b, "engine");
  await pairEarly();
  async function pairEarly() {
    await Promise.all([
      go(a, ([x, z]) => z < 1.1 && x < -1.33),
      go(b, ([x, z]) => z < 24.3 && x < -1.84),
    ]);
  }
  await tap(a, -1.074, 1.43, -0.5);
  await tap(b, -1.574, 1.43, 22.71);
  await wait(() => state.checked.A && state.checked.B, "sample");
  await wait(() => state.wake, "watch", 36000);
  await sleep(4100);
  await snap(b, "floor");
  await b.keyboard.press("Space");
  await sleep(2200);
  for (let i = 0; i < state.trunk; i++) await tap(a, -2.03, 1.045, -0.5);
  await tap(a, -1.768, 1.045, -0.5);
  await tap(a, -1.768, 1.045, -0.5);
  await wait(() => state.awake, "fan");
  await sleep(880);
  const trim = async (u, v) => {
    await tap(a, -1.49, 1.045, -0.464, u);
    await tap(b, -1.99, 1.045, 22.746, v);
  };
  await trim(91, 56);
  await wait(() => state.purge >= 50, "air");
  await trim(-35, 35);
  await wait(() => state.clear, "clear");
  const pair = async (f) => Promise.all([f(a, true), f(b, false)]);
  await pair((p, A) =>
    go(p, ([x, z]) => Math.abs(z - (A ? 11.45 : 14.45)) < 0.19 && x < -0.13),
  );
  await snap(a, "locker");
  await snap(b, "landing");
  await pair((p, A) => tap(p, -1.13, 1.29, A ? 11.45 : 14.45));
  await wait(() => state.cord.A && state.cord.B, "cord");
  const desk = (p, A, x) =>
    go(
      p,
      ([xx, z]) =>
        Math.abs(xx - x) < 0.16 && Math.abs(z - (A ? 0.92 : 24.13)) < 0.19,
    );
  await pair((p, A) => desk(p, A, A ? -1.5 : -2));
  await pair((p, A) =>
    tap(p, (A ? -1.5 : -2) + (state.good - 1) * 0.21, 0.6, A ? -0.551 : 22.659),
  );
  await wait(() => state.comms, "jacks");
  await a.keyboard.down("t");
  await sleep(1800);
  await a.keyboard.up("t");
  if (!received) throw Error("No mic");
  await pair((p, A) => desk(p, A, A ? 0 : -3.62));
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
  await sight(state.axis + state.offset);
  await wait(() => state.sun && state.moon, "marks");
  await tap(a, -0.42, 1.093, -0.476, 3 * state.axis);
  await sleep(300);
  if (state.course !== state.axis)
    await a.keyboard.press(
      state.course < state.axis ? "ArrowRight" : "ArrowLeft",
    );
  await tap(a, -0.068, 1.093, -0.476);
  await wait(() => state.fix, "fix");
  await pair((p) => p.locator(".chart button").click());
  await wait(() => state.shared, "door");
  await sleep(900);
  await pair((p, A) =>
    go(p, ([x, z]) => state.met || (A ? z > 11.5 : z < 14.45)),
  );
  await wait(() => state.met, "meet");
  await snap(a, "meeting");
  await sleep(3650);
  await pair((p, A) => desk(p, true, A ? -3.1 : 3.21));
  await snap(a, "gate");
  await snap(b, "helm");
  for (let i = 0; i < 2; i++) {
    if (i) await sleep(9300);
    await tap(b, 2.73, 1.148, -0.467);
    await sleep(1400);
    await tap(a, -3, 1.097, -0.48);
    await tap(a, -2.62, 1.097, -0.48);
    await tap(b, 3.19, 1.148, -0.467);
    await sleep(520);
    if (!i) await snap(a, "flash");
    await sleep(1690);
    const safe = (state.axis + state.leg * (1 + (state.offset % 2))) % 3;
    await tap(b, 2.679 + safe * 0.368, 0.729, -0.47);
    await wait(() => state.leg === i + 1, "cross");
  }
  await pair((p, A) =>
    A
      ? desk(p, true, 1.52)
      : go(p, ([x, z]) => Math.abs(x + 2.2) < 0.16 && z > 27),
  );
  await wait(() => state.sealed, "ballast");
  await snap(b, "tanks");
  for (let i = 0; i < 3; i++) {
    await sleep(2200);
    await tap(a, 1.225, 1.075, -0.475);
    await tap(a, 1.825, 1.075, -0.475);
    await wait(() => state.light, "lamp");
    const tank = (state.axis + i * (1 + (state.trunk % 2))) % 3;
    await tap(b, (i + state.trunk) % 2 === 0 ? -2.44 : -1.55, 0.51, 25.85);
    await tap(b, -3.34 + tank * 1.03, 1.14, 25.87);
    await wait(() => state.balance === i + 1, "pump");
  }
  await pair((p, A) =>
    go(
      p,
      ([x, z]) => Math.abs(z - (A ? 10 : 15)) < 0.19 && x * (A ? 1 : -1) > 0.42,
    ),
  );
  await snap(a, "airlock");
  await pair((p, A) => tap(p, A ? 1.35 : -1.35, 1.23, A ? 10 : 15));
  await wait(() => state.hatch.A && state.hatch.B, "hatches");
  await sleep(600);
  await pair((p, A) => go(p, ([x]) => Math.abs(x) > 12));
  await snap(a, "thoth");
  await snap(b, "leviathan");
  await pair((p) => go(p, ([x]) => Math.abs(x) > 30.42));
  await pair((p) => p.keyboard.press("e"));
  await wait(() => state.records[4] && state.records[5], "field tapes");
  await snap(a, "letter");
  await snap(b, "recording");
  await pair((p) => p.keyboard.press("j"));
  await pair((p) => p.locator(".ledger").waitFor({ state: "hidden" }));
  await pair((p) => p.keyboard.press("Space"));
  await pair((p) => go(p, ([x]) => Math.abs(x) > 73.44));
  await pair((p) => p.keyboard.press("e"));
  await snap(a, "choice");
  await pair((p) => p.getByText("Broadcast to all ships").click());
  await pair((p) => p.locator(".titleEnd").waitFor({ timeout: 14000 }));
  await snap(a, "end");
  await pair((p) => p.getByText("Replay").click());
  await wait(() => !state.wake, "replay");
  console.log("Replay OK");
} finally {
  await browser.close();
}
