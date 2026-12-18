import { mkdirSync } from "node:fs";
mkdirSync("test-results", { recursive: true });
import { chromium } from "playwright";
const url = process.argv[2] || "http://127.0.0.1:4173";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
  ],
});
try {
  const page = async () => {
    const p = await browser.newPage({ viewport: { width: 1024, height: 640 } });
    p.on("pageerror", (e) => console.error("pageerror", e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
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
  await b.waitForTimeout(7000);
  await a.keyboard.press("v");
  await b.keyboard.press("v");
  await a.waitForTimeout(1400);
  await a.locator(".monitor canvas").waitFor();
  await b.locator(".monitor canvas").waitFor();
  await snap(a, "warm");
  await snap(b, "down");
  await b.keyboard.press("Space");
  await a.getByText(/Your partner knocked/).waitFor();
  await a.keyboard.press("Space");
  await b.keyboard.press("h");
  await b.locator(".help").waitFor();
  await b.keyboard.press("Escape");
  await a.waitForTimeout(4800);
  await snap(a, "alert");
  for (const [x, y] of [
    [435, 342],
    [587, 342],
    [435, 445],
  ]) {
    await a.mouse.click(x, y);
    await a.waitForTimeout(600);
  }
  for (let i = 0; i < 3; i++) {
    await a.mouse.click(589, 445);
    await a.waitForTimeout(3400);
  }
  await a.waitForTimeout(4400);
  await snap(a, "cold");
  await snap(b, "awake");
  await b.mouse.move(512, 377);
  await b.mouse.down();
  await b.waitForTimeout(6600);
  await b.mouse.up();
  await a.locator("#chat").fill("Signal check", { timeout: 5000 });
  await a.keyboard.press("Enter");
  await b.getByText("A ▸ Signal check").waitFor({ timeout: 6000 });
  console.log("intercom ok");
  await b.reload();
  await b.getByText("A ▸ Signal check").waitFor();
  await snap(b, "radio");
  await b.getByRole("button", { name: /I’m here/ }).click();
  await a.getByText("GPS ERROR").waitFor();
  await snap(a, "gps");
  await Promise.all(
    [a, b].map((p) => p.getByText("Night watch complete").waitFor()),
  );
  console.log("Both players completed");
} finally {
  await browser.close();
}
