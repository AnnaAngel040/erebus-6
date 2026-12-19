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
    Object.assign(g, { start: t - 150000, online: { A: true, B: true } });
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
    await page.getByText("Host expedition").click();
    await page.waitForTimeout(3500);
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
    const b = d === "B",
      s = b ? -1 : 1,
      z = b ? 15 : 10;
    Object.assign(g, {
      wake: t - 120000,
      awake: t - 115000,
      fan: t - 115000,
      power: t - 115000,
      clear: t - 104000,
      comms: t - 90000,
      reveal: t - 87000,
      fix: t - 65000,
      shared: t - 60000,
      met: t - 55000,
    });
    g.pose[b ? "A" : "B"] = [0, 13, b ? Math.PI : 0];
    await shot("crew", [0, b ? 15.35 : 10.65, b ? 0 : Math.PI]);
    g.suit[d].torch = true;
    await shot("archive", [-s * 1.73, b ? 14.65 : 9.6, s * 1.57]);
    g.suit[d].torch = false;
    Object.assign(g, {
      leg: 2,
      legAt: t - 27000,
      sealed: t - 23000,
      balance: 3,
      balanceAt: t - 10000,
      hatch: { A: t - 17400, B: t - 17400 },
    });
    await shot("landing", [7.6 * s, z, -s * 1.57]);
    g.outside = { A: t - 9000, B: t - 9000 };
    g.split = t - 9000;
    await shot("shelf", [20 * s, z, -s * 1.32]);
    await shot("camp", [26 * s, z - 4, -s * 1.57]);
    await shot("breach", [s * 60, z - 9, 0]);
    g.suit[d].torch = true;
    await shot("crewlog", [s * 60, z - 51, 0]);
    g.suit[d].torch = false;
    await shot("radio", [72 * s, z, -s * 1.57]);
    g.records[8] = Date.now() - 12000;
    g.rev++;
    send();
    await page.keyboard.press("j");
    await page.getByText("A roster sealed in ice").click({ timeout: 7000 });
    await page.screenshot({
      path: "test-results/diary" + d + ".jpg",
      quality: 90,
    });
    await page.close();
  }
} finally {
  await browser.close();
}
