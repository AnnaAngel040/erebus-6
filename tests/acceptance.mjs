// Use the production room reducer with a staged scene. Playwright owns all inputs.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { mkdirSync } from "node:fs";
import { apply, room } from "../apps/server/rooms.ts";
import { other, channels, frequency } from "../packages/game.ts";
import { tunnelAxis, exitZ, sign, camps } from "../packages/terrain.ts";
const url = "http://127.0.0.1:" + (process.argv[2] || 4211);
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const r = room("N2FZTA"),
  g = r.game,
  clients = {},
  pages = {},
  errors = [];
const seats = ["A", "B"];
const both = (fn) => Promise.all(seats.map((d) => fn(pages[d], d)));
const snap = (id, d = "A") =>
  pages[d].screenshot({ path: "test-results/" + id + ".jpg", quality: 86 });
mkdirSync("test-results", { recursive: true });
async function until(ok, reason, limit = 12000) {
  const t = Date.now();
  while (!ok()) {
    if (Date.now() - t > limit)
      throw Error(reason + " " + JSON.stringify(errors));
    await delay(75);
  }
}
let dropped = false,
  ignored = false;
function broadcast(d, ack) {
  for (const [seat, ws] of Object.entries(clients)) {
    const msg = JSON.stringify({
      game: g,
      deck: seat,
      now: Date.now(),
      ack: d === seat ? ack : undefined,
    });
    setTimeout(() => {
      if (clients[seat] === ws) ws.send(msg);
    }, 100);
  }
}
async function setup(d) {
  const p = (pages[d] = await browser.newPage({
    viewport: { width: 1100, height: 710 },
  }));
  p.on("pageerror", (e) => errors.push(e.message));
  await p.routeWebSocket("**/wire", (ws) => {
    let id = d + Math.random();
    clients[d] = ws;
    ws.onMessage(async (raw) => {
      const a = JSON.parse(raw);
      if (a.op === "lamp" && !dropped) {
        dropped = true;
        return;
      }
      await delay(100);
      if (ws !== clients[d]) return;
      apply(r, id, a, Date.now());
      const ack = a.actionId
        ? r.receipts[d].find((x) => x.id === a.actionId)
        : undefined;
      if (a.op === "lamp" && !ignored) {
        ignored = true;
        return;
      }
      broadcast(d, ack);
    });
    ws.onClose(() => {
      if (ws === clients[d]) {
        delete clients[d];
        if (r.peers[d] === id) apply(r, id, { op: "leave" }, Date.now());
        broadcast();
      }
    });
  });
  await p.goto(url + (d === "A" ? "" : "/?room=" + g.code));
  await p
    .getByText(d === "A" ? "Multiplayer expedition" : "Connect to Deck B")
    .click();
  await p.locator(".brief").waitFor();
}
try {
  await setup("A");
  await setup("B");
  const a = pages.A,
    b = pages.B;
  await a.getByText("Begin expedition").click();
  for (const d of seats)
    for (let i = 0; i < 5; i++) {
      await pages[d]
        .locator(".reel.s" + i + " footer button:last-child")
        .click();
      await until(() => g.slides[d] === i + 1, "slide");
      if (d === "A" && i === 4) {
        await a.getByText("Review my clue").click();
        await a.locator(".reel.s2").waitFor();
      }
    }
  await both((p) => p.locator("main.play").waitFor());
  await both((p) =>
    p.locator(".loading").waitFor({ state: "detached", timeout: 65000 }),
  );
  assert.ok(g.card.A && g.card.B);
  await a.keyboard.press("Escape");
  await a.getByText("High contrast").click();
  await a.getByText("Toggle crouch").click();
  await a.getByText("Reduce motion").click();
  await a.locator(".access input[type=range]").first().press("ArrowRight");
  await a.locator(".access input[type=range]").last().press("ArrowRight");
  const saved = await a.evaluate(() => JSON.parse(localStorage.erebusAccess));
  assert.equal(saved.hud, 115);
  assert.equal(saved.captions, 120);
  assert.ok(saved.toggle && saved.contrast);
  assert.equal(await a.evaluate(() => localStorage.reduced), "true");
  await a.getByText("Change controls").click();
  await a.locator(".access button").filter({ hasText: "Lamp" }).click();
  await a.keyboard.press("l");
  await a.keyboard.press("Escape");
  assert.equal(
    await a.evaluate(() =>
      document.documentElement.classList.contains("contrast"),
    ),
    true,
  );
  await a.keyboard.press("c");
  await until(() => g.suit.A.crouch, "toggle crouch");
  await a.keyboard.press("c");
  await until(() => !g.suit.A.crouch, "stand up");
  await a.keyboard.press("l");
  await until(() => ignored && g.suit.A.torch, "lost lamp request");
  await a.waitForFunction(
    () => JSON.parse(sessionStorage.getItem("outbox")).length === 0,
  );
  assert.equal(r.audit.filter((x) => x.op === "lamp").length, 1);
  await snap("accessibility");
  const cdp = await b.context().newCDPSession(b);
  await cdp.send("Page.setWebLifecycleState", { state: "frozen" });
  await a.keyboard.press("l");
  await until(() => !g.suit.A.torch, "peer freeze");
  await delay(1550);
  await cdp.send("Page.setWebLifecycleState", { state: "active" });
  await b.reload();
  await until(() => g.loaded.B === false, "rejoin paused");
  await a.locator(".loading").waitFor();
  await until(
    () => g.loaded.B && g.loaded.A && !g.suspended,
    "rejoined",
    60000,
  );
  await both((p) => p.locator(".loading").waitFor({ state: "detached" }));
  console.log(
    "Remap, scales, contrast, toggle crouch, drop and retry, frozen page and reload passed",
  );
  const t = Date.now() - 100000;
  Object.assign(g, {
    start: t,
    wake: t,
    awake: t,
    clear: t,
    comms: t,
    shared: t,
    met: t,
    leg: 1,
    sealed: t,
    balance: 2,
    hatch: { A: t, B: t },
    outside: { A: t, B: t },
    split: t,
    half: { A: t, B: t },
  });
  g.records[4] = g.records[5] = t;
  for (const d of seats)
    g.pose[d] = [sign(d) * tunnelAxis(-55), exitZ(d) - 53.1, 0];
  g.rev++;
  broadcast();
  await both(async (p, d) => {
    await p
      .getByText(/D-6 OBSERVATORY|D–6 OBSERVATORY/i)
      .first()
      .waitFor({ timeout: 12000 });
    await p.mouse.move(550, 355);
    await p.getByText(/Operate Gaia model/).waitFor({ timeout: 7000 });
    console.log(d, "at model", await p.locator(".controlTip").innerText());
    if (d === "A") await p.keyboard.press("e");
    else await p.mouse.click(550, 355);
    await delay(600);
    assert.ok(
      await p
        .locator(".model")
        .evaluate((el) => el.getBoundingClientRect().width > innerWidth * 0.7),
    );
  });
  await both((p) => p.locator(".model").waitFor({ timeout: 8000 }));
  await both((p) => p.getByText("Signal my symbol").click());
  await until(() => g.signal.A && g.signal.B, "relay pings");
  await snap("relay");
  await both((p, d) =>
    p
      .getByRole("button", {
        name: channels[frequency(g, other(d))],
        exact: true,
      })
      .click(),
  );
  await until(() => g.tuned.A && g.tuned.B, "tuned");
  await a.getByText("Lift the Earth seal").click();
  await until(() => g.engaged.A, "Maren lever");
  assert.ok(!g.simulation);
  await b.getByText("Open the Atlas intake").click();
  await until(() => g.simulation, "Ellis lever");
  await delay(5000);
  await snap("model");
  await both((p) => p.getByText("IX ·").waitFor());
  await both((p) => p.getByText("Step away").click());
  for (const d of seats) {
    const [x, z] = camps(d)[2];
    g.pose[d] = [sign(d) * (x - 2.3), exitZ(d) + z, -sign(d) * 1.57];
  }
  g.start++;
  g.rev++;
  broadcast();
  await delay(1300);
  await both(async (p) => {
    await p.mouse.move(554, 355);
    await p.getByText(/Open ridge radio/).waitFor({ timeout: 7000 });
    await p.keyboard.press("e");
  });
  await both((p) => p.locator(".transmit").waitFor({ timeout: 8000 }));
  await a.getByText("Broadcast Gaia to").click();
  await b.getByText("Suppress signal and").click();
  await both((p) => p.getByText("CONFLICT").waitFor());
  await snap("conflict");
  await b.getByText("Undo vote").click();
  await until(() => !g.suit.B.vote && g.suit.A.vote, "undo");
  await b.getByText("Broadcast Gaia to").click();
  await until(() => g.end, "lock");
  await delay(10200);
  await snap("fleet");
  assert.ok(
    await a
      .locator(".aftermath")
      .evaluate((el) => el.offsetWidth === innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Both model receivers, drain, two live radio panels, conflict, undo and broadcast passed",
  );
} catch (e) {
  console.log("Last actions", r.audit.slice(-5));
  await both((p, d) => snap("ui-failure-" + d, d));
  throw e;
} finally {
  await browser.close();
}
