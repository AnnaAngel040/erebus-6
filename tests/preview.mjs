import { chromium } from "playwright";
import { initial } from "../packages/game.ts";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const d of process.argv.slice(2).length
    ? process.argv.slice(2)
    : ["A", "B"]) {
    const page = await browser.newPage({
      viewport: { width: 1060, height: 680 },
    });
    page.on("pageerror", (e) => console.log("error", e.message.slice(0, 300)));
    page.on("console", (m) => {
      if (["warning", "error"].includes(m.type()))
        console.log(m.text().slice(0, 240));
    });
    const g = initial("ABC398"),
      t = Date.now();
    Object.assign(g, {
      start: t - 150000,
      card: { A: true, B: true },
      loaded: { A: true, B: true },
      online: { A: true, B: true },
    });
    let send;
    await page.routeWebSocket("**/wire", (ws) => {
      send = () =>
        ws.send(JSON.stringify({ deck: d, game: g, now: Date.now() }));
      ws.onMessage(send);
    });
    await page.route("http://127.0.0.1:4193/**", (r) => {
      const path = new URL(r.request().url()).pathname;
      r.fulfill({ path: "dist" + (path === "/" ? "/index.html" : path) });
    });
    await page.goto("http://127.0.0.1:4193");
    await page.getByText("Multiplayer expedition").click();
    await page.locator("main.play").waitFor();
    await page
      .locator(".loading")
      .waitFor({ state: "detached", timeout: 60000 });
    const shot = async (name, pose, wait = 1070) => {
      if (pose) g.pose[d] = pose;
      g.start += 1;
      g.rev++;
      send();
      await page.waitForTimeout(wait);
      await page.screenshot({
        path: "test-results/" + name + d + ".jpg",
        quality: 90,
      });
      console.log(name + d);
    };
    await shot("watch");
    if (d === "A") {
      await shot("galley", [2.54, 4.22, Math.PI]);
      await page.keyboard.press("F9");
      await shot("debug", [0, 3.2, Math.PI]);
      await page.keyboard.press("F9");
    }
    const b = d === "B",
      s = b ? -1 : 1,
      z = b ? 15 : 10;
    Object.assign(g, {
      wake: t - 120000,
      awake: t - 115000,
      fan: t - 115000,
      sampleDue: t - 130000,
      heating: t - 115000,
      festive: t - 115000,
      power: t - 115000,
      clear: t - 104000,
      comms: t - 90000,
      reveal: t - 87000,
      fix: t - 65000,
      shared: t - 60000,
      met: t - 55000,
    });
    g.pose[b ? "A" : "B"] = [0, 13, b ? Math.PI : 0];
    if (!b) {
      await shot("sentinel", [-0.65, 1.7, 0]);
      g.beam = Date.now() + 300;
      await shot("flash", [3, 1.25, 0], 870);
      g.beam = 0;
    }
    await shot("crew", [0, b ? 15.35 : 10.65, b ? 0 : Math.PI]);
    g.suit[d].torch = true;
    await shot("archive", [-s * 1.73, b ? 14.65 : 9.6, s * 1.57]);
    g.suit[d].torch = false;
    Object.assign(g, {
      leg: 1,
      legAt: t - 27000,
      sealed: t - 23000,
      balance: 2,
      balanceAt: t - 10000,
      hatch: { A: t - 17400, B: t - 17400 },
    });
    await shot("exit", [0, z, -s * 1.57]);
    await shot("landing", [7.6 * s, z, -s * 1.57]);
    g.outside = { A: t - 9000, B: t - 9000 };
    g.split = t - 9000;
    await shot("shelf", [20 * s, z, -s * 1.32]);
    await shot("camp", [(b ? 31 : 26) * s, z + (b ? 6 : -4), -s * 1.57]);
    g.suit[d].torch = true;
    await shot("predator", [36 * s, z - 1.8, -s * 1.57]);
    g.suit[d].torch = false;
    await shot("breach", [s * 60, z - 9, 0]);
    g.suit[d].torch = true;
    await shot("tunnel", [s * 60, z - 16, 0]);
    await shot("observatory", [s * 60, z - 51, 0]);
    g.suit[d].torch = false;
    await shot("radio", [(b ? 75 : 73) * s, z + (b ? 2 : 1), -s * 1.57]);
    g.records[8] = Date.now() - 12000;
    g.rev++;
    send();
    await page.keyboard.press("j");
    await page
      .getByText("Gaia • the uncut transmission")
      .click({ timeout: 7000 });
    await page.screenshot({
      path: "test-results/diary" + d + ".jpg",
      quality: 90,
    });
    await page.keyboard.press("j");
    g.suit.A.vote = g.suit.B.vote = 1;
    g.end = Date.now() - 16500;
    await shot("final", null);
    await page.close();
  }
} finally {
  await browser.close();
}
