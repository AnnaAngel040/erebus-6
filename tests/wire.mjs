// Exercise both WebSocket seats against the same running local server as the browser.
// Travel is accelerated. Every waypoint uses the live server's collision checks.
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { guide } from "../packages/ship.ts";
import { worlds } from "../packages/collision.ts";
import { pressure, route, star } from "../packages/game.ts";
import { reply } from "../packages/field.ts";

const port = Number(process.argv[2] || 4173);
const sockets = {},
  url = "ws://127.0.0.1:" + port + "/wire";
const solo = process.argv.includes("--solo");
const active = solo ? ["A"] : ["A", "B"];
const gui = process.argv.includes("--browser")
  ? await (await import("./desktops.mjs")).desktops(port, sockets, solo)
  : null;
let g;
async function waitFor(check, label) {
  const stop = Date.now() + 65000;
  while (!check()) {
    if (Date.now() > stop)
      throw Error("waiting for " + label + " at " + JSON.stringify(g.pose));
    await sleep(220);
    await send("A", "tick");
  }
}
async function send(d, op, value, extra = {}) {
  const ws = sockets[d];
  assert.equal(ws.readyState, 1, d + " socket closed before " + op);
  await sleep(36);
  const pending = once(ws, "message", { signal: AbortSignal.timeout(4000) });
  ws.send(JSON.stringify({ op, value, ...extra }));
  const [buf] = await pending;
  const response = JSON.parse(buf);
  assert.ok(response.game, response.error);
  g = response.game;
}
async function move(d, tx, tz) {
  const [x, z] = g.pose[d],
    v = Math.min(0.48, Math.hypot(tx - x, tz - z)),
    yaw = Math.atan2(x - tx, z - tz);
  const [a, b] = worlds[d].move(
    g,
    x,
    z,
    -Math.sin(yaw) * v,
    -Math.cos(yaw) * v,
  );
  await send(d, "pose", undefined, { pose: [a, b, yaw] });
  assert.ok(
    Math.hypot(g.pose[d][0] - x, g.pose[d][1] - z) > 0.00001,
    "blocked " + d + " " + g.pose[d] + " heading for " + [tx, tz],
  );
}
async function hike(...points) {
  for (const [x, z, id] of points) {
    for (let i = 0; Math.hypot(x - g.pose.A[0], z - g.pose.A[1]) > 0.012; i++) {
      assert.ok(i < 100, "walk " + x + "/" + z);
      await move("A", x, z);
    }
    if (id !== undefined) {
      await send("A", "inspect", id);
      assert.ok(g.records[id], "File " + (id + 1));
      console.log("Found", id + 1);
    }
  }
}
async function go(d) {
  for (let i = 0; i < 500; i++) {
    const { step, yaw } = guide(g, d);
    if (step < 0.02) return;
    const [x, z] = g.pose[d];
    await move(d, x - Math.sin(yaw) * step, z - Math.cos(yaw) * step);
  }
  throw Error("navigation timeout");
}
async function until(t) {
  while (t - Date.now() > 3000) {
    await sleep(2500);
    await send("A", "tick");
    if (!solo) await send("B", "tick");
  }
  await sleep(Math.max(0, t - Date.now() + 80));
  await send("A", "tick");
}
try {
  if (gui) g = await gui.begin();
  else {
    for (const d of active) {
      sockets[d] = new WebSocket(url);
      await once(sockets[d], "open");
      await send(d, d === "A" ? "host" : "join", undefined, {
        token: randomUUID(),
        code: g?.code,
      });
      if (solo) await send(d, "solo");
      await send(d, "ready");
    }
    await send("A", "start");
    assert.ok(g.start);
    for (let i = 1; i <= 5; i++)
      for (const d of active) await send(d, "slide", i);
    assert.ok(!g.intro);
  }
  if (solo)
    await hike(
      [0, 2],
      [2.5, 2],
      [2.5, 5.5],
      [2.82, 6.53, 0],
      [2.5, 5.5],
      [2.5, 2],
      [0, 2],
    );
  for (const d of active) {
    await go(d);
    await send(d, "check");
    assert.ok(g.checked[d]);
  }
  console.log("Both sample stations reached");
  await waitFor(() => g.sampleDue, "sample");
  await until(g.sampleDue + 9800);
  await until(g.wake + 3200);
  if (solo) await waitFor(() => g.knock, "knock");
  else await send("B", "knock");
  await send("A", "duct", g.trunk);
  await send("A", "festive");
  await send("A", "heating");
  await send("A", "transfer");
  await until(g.fan + 4000);
  if (solo) await waitFor(() => g.comms, "comms");
  else await send("B", "resetLine");
  assert.ok(g.comms);
  console.log("Air and intercom restored");
  await until(g.reveal);
  if (solo) await waitFor(() => g.sun && g.moon, "sights");
  else {
    await go("B");
    for (const sun of [false, true]) await send("B", "mark", star(g, sun));
  }
  await go("A");
  await send("A", "confirm");
  assert.ok(g.chart);
  await until(g.chart);
  for (const d of active) await send(d, "board");
  await waitFor(() => g.shared, "board");
  if (solo)
    await hike(
      [0, 2],
      [0, 9.6],
      [-4.33, 9.6, 1],
      [0, 9.6],
      [0, 14.65],
      [4.39, 14.65, 2],
      [0, 14.65],
      [0, 26.96],
      [3.24, 26.96, 3],
      [0, 26.96],
      [0, 12.5],
    );
  await go("A");
  if (solo) await waitFor(() => g.met, "meet");
  else await go("B");
  await go("A");
  assert.ok(g.met);
  console.log("Chart and reunion verified");
  await until(g.met + 18000);
  if (solo) await waitFor(() => g.drift, "helm");
  else await send("B", "drift");
  await until(g.drift + 1200);
  await send("A", "scan");
  await send("A", "report");
  if (solo) await waitFor(() => g.leg, "steer");
  else {
    await send("B", "beam");
    await send("B", "steer", route(g).safe);
  }
  assert.equal(g.leg, 1);
  await go("A");
  if (solo) await waitFor(() => g.sealed, "closure");
  else await go("B");
  assert.ok(g.sealed);
  for (let i = 0; i < 2; i++) {
    await until(Math.max(g.legAt, g.balanceAt) + 2000);
    await send("A", "radio");
    await send("A", "light");
    const { call, tank } = pressure(g);
    assert.match(g.callText, new RegExp(String(call + 1)));
    if (solo) await waitFor(() => g.balance > i, "pump");
    else {
      await send("B", "pump", tank);
    }
    assert.equal(g.balance, i + 1);
  }
  console.log("One crossing and both pressure rounds verified");
  for (const d of active) {
    await go(d);
    await send(d, "hatch");
    await go(d);
    await send(d, "inspect", d === "A" ? 4 : 5);
  }
  if (solo) {
    await waitFor(() => g.records[5], "relay");
    await hike(
      [29.85, 6],
      [29.85, 10],
      [46, 10],
      [51, 10],
      [51, 14, 6],
      [51, 10],
    );
    await waitFor(() => g.records[7], "weather post");
  }
  assert.ok(g.split && g.records[4] && g.records[5]);
  await go("A");
  await send("A", "inspect", 8);
  assert.ok(g.records[8]);
  console.log("Both shores and observatory verified");
  for (const d of active) {
    await go(d);
    await send(d, "verdict", 1);
  }
  if (solo) await waitFor(() => g.end, "vote");
  assert.ok(g.end);
  assert.equal(reply(g), solo ? "openReply" : "fleetReply");
  console.log("Both radio votes accepted. Ending", reply(g));
  if (gui) {
    await until(g.end + 5100);
    await gui.finish();
  }
} finally {
  await gui?.close();
  for (const ws of Object.values(sockets)) ws.close();
}
