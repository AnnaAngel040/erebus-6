// Playwright owns the lobby, opening film and game rendering. After the film
// the route driver takes over input, sending normal actions over those sockets.
import { chromium } from "playwright";
import { WebSocket } from "ws";
import { once } from "node:events";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
export async function desktops(port, sockets, solo) {
  const errors = [],
    pages = {},
    path = "test-results/" + (solo ? "solo" : "pair");
  mkdirSync(path, { recursive: true });
  const browser = await chromium.launch({
    channel: "chrome",
    args: [
      "--enable-unsafe-swiftshader",
      "--disable-background-timer-throttling",
    ],
  });
  let last,
    automated = false;
  async function launch(d) {
    const p = (pages[d] = await browser.newPage({
      viewport: { width: 920, height: 576 },
    }));
    await p.addInitScript(() => {
      window.recordings = new Set();
      window.playedSounds = 0;
      const decode = AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData = async function (...args) {
        const b = await decode.apply(this, args);
        window.recordings.add(b.duration);
        return b;
      };
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (window.recordings.has(this.buffer?.duration)) window.playedSounds++;
        return start.apply(this, args);
      };
    });
    p.on("response", (r) => {
      if (r.status() >= 400) console.error("Missing", r.url());
    });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.routeWebSocket("**/wire", async (client) => {
      const ws = (sockets[d] = new WebSocket(client.url()));
      ws.on("message", (buf) => {
        const msg = JSON.parse(buf);
        if (msg.game) last = msg.game;
        client.send(String(buf));
      });
      client.onMessage(async (data) => {
        if (automated) return;
        if (ws.readyState === 0) await once(ws, "open");
        ws.send(data);
      });
      client.onClose(() => ws.close());
    });
    await p.goto(
      "http://127.0.0.1:" + port + (d === "A" ? "" : "/?room=" + last.code),
    );
    await p
      .getByText(d === "A" ? "Multiplayer expedition" : "Connect to Deck B")
      .click();
    await p.locator(".brief").waitFor();
  }
  async function snap(note) {
    await Promise.all(
      Object.entries(pages).map(([id, p]) =>
        p.screenshot({
          path: path + "/" + id + "-" + note + ".jpg",
          quality: 80,
          timeout: 15000,
        }),
      ),
    );
  }
  async function begin() {
    await launch("A");
    if (solo) await pages.A.getByText("Start single-player mode").click();
    else await launch("B");
    const both = (fn) => Promise.all(Object.values(pages).map(fn));
    await pages.A.getByText("Begin expedition").click();
    for (let i = 0; i < 5; i++) {
      await both((p) =>
        p.waitForFunction(
          (i) =>
            document.querySelector(".reel.s" + i)?.offsetWidth === innerWidth,
          i,
        ),
      );
      if (i === 2 || i === 4) await snap("reel-" + i);
      await both((p) => p.locator(".reel footer button:last-child").click());
      await pages.A.waitForTimeout(300);
    }
    await both((p) => p.locator("main.play").waitFor());
    await both((p) =>
      p.locator(".loading").waitFor({ state: "detached", timeout: 90000 }),
    );
    assert.ok(last.loaded.A && last.loaded.B && last.card.A && last.card.B);
    await snap("watch");
    automated = true;
    await pages.A.waitForTimeout(800);
    assert.ok(!last.intro && last.start);
    console.log("Opening through watch", last.code);
    return last;
  }
  async function finish() {
    for (const p of Object.values(pages))
      assert.equal(
        await p.locator("main.titleEnd h1").innerText(),
        "BEYOND THE ICE WALL",
      );
    await snap("title");
    for (const p of Object.values(pages)) {
      const mix = await p.evaluate(() => [
        window.recordings.size,
        window.playedSounds,
      ]);
      console.log("Decoded, played", mix);
      assert.ok(mix[0] >= 13 && mix[1] > 0, "Recordings not heard");
    }
    assert.deepEqual(errors, []);
    console.log("Title seen on all clients, no console or page errors");
  }
  return { begin, finish, snap, close: () => browser.close() };
}
