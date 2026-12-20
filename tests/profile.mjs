// Cold-load the same watch on each build, using the local server's static files.
import { chromium } from "playwright";
import { initial } from "../packages/game.ts";
import { mkdirSync } from "node:fs";
const base = "http://127.0.0.1:" + (process.argv[2] || 4173);
const tag = process.argv[3] || "watch";
mkdirSync("test-results", { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1024, height: 640 } });
  p.on("pageerror", (e) => console.error(e.message));
  await p.addInitScript(() => {
    const times = [],
      tasks = [];
    new PerformanceObserver((batch) =>
      tasks.push(...batch.getEntries().map((x) => [x.startTime, x.duration])),
    ).observe({ type: "longtask", buffered: true });
    function frame(t) {
      times.push(t);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    window.survey = { times, tasks };
  });
  const g = initial("QRT345");
  g.start = Date.now() - 60000;
  g.card = { A: true, B: true };
  g.online = { A: true, B: true };
  g.ready = { A: true, B: true };
  await p.routeWebSocket("**/wire", (ws) =>
    ws.onMessage((data) => {
      const a = JSON.parse(data);
      if (a.op === "loaded" || a.op === "prepared")
        g.loaded = { A: true, B: true };
      ws.send(JSON.stringify({ game: g, deck: "A", now: Date.now() }));
    }),
  );
  await p.goto(base);
  await p.evaluate(() => {
    window.survey.begin = performance.now();
  });
  await p
    .getByText(/Multiplayer expedition|Host expedition/)
    .first()
    .click();
  await p.locator(".scene canvas").first().waitFor();
  await p.waitForTimeout(8500);
  await p.screenshot({ path: "test-results/" + tag + ".jpg", quality: 86 });
  console.log(
    await p.evaluate(() => {
      window.survey.ready = performance
        .getEntriesByName("deck-ready")
        .at(-1)?.startTime;
      const { begin, times, tasks } = window.survey,
        requests = performance
          .getEntriesByType("resource")
          .filter((r) => /\.(glb|jpg)/.test(r.name)),
        start = window.survey.ready ?? begin;
      const spans = times
        .flatMap((t, i) =>
          i && times[i - 1] > start ? [t - times[i - 1]] : [],
        )
        .sort((a, b) => a - b);
      return {
        stages: performance
          .getEntriesByType("mark")
          .filter((m) => m.name.startsWith("deck-"))
          .map((m) => [m.name, Math.round(m.startTime - begin)]),
        stalls: tasks
          .filter(([t]) => t >= begin)
          .map(([t, duration]) => [Math.round(t - begin), duration]),
        loadMs: Math.round((window.survey.ready ?? begin) - begin),
        assets: requests.length,
        lastAssetMs: Math.round(
          Math.max(...requests.map((r) => r.responseEnd)) - begin,
        ),
        frames: spans.length,
        medianMs: Math.round(spans[spans.length >> 1]),
        p95Ms: Math.round(spans[Math.floor(spans.length * 0.95)]),
        longestTask: Math.max(
          ...tasks.filter(([t]) => t > begin).map(([, ms]) => ms),
        ),
        longestTaskAfterLoad: Math.max(
          0,
          ...tasks.filter(([t]) => t > start).map(([, ms]) => ms),
        ),
      };
    }),
  );
} finally {
  await browser.close();
}
