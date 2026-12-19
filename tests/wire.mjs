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
let g;
async function send(d, op, value, extra = {}) {
  const ws = sockets[d];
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
  await sleep(Math.max(0, t - Date.now() + 75));
  await send("A", "tick");
}
try {
  for (const d of ["A", "B"]) {
    sockets[d] = new WebSocket(url);
    await once(sockets[d], "open");
    await send(d, d === "A" ? "host" : "join", undefined, {
      token: randomUUID(),
      code: g?.code,
    });
    await send(d, "ready");
  }
  await send("A", "start");
  assert.ok(g.start);
  for (const d of ["A", "B"]) {
    await go(d);
    await send(d, "check");
    assert.ok(g.checked[d]);
  }
  console.log("Both sample stations reached");
  await until(g.sampleDue + 9800);
  await until(g.wake + 3200);
  await send("B", "knock");
  await send("A", "duct", g.trunk);
  await send("A", "transfer");
  await send("A", "transfer");
  await until(g.fan + 3000);
  for (const d of ["A", "B"]) await send(d, "jack", g.good);
  assert.ok(g.comms);
  console.log("Air and intercom restored");
  await until(g.reveal);
  await go("B");
  for (const sun of [false, true]) await send("B", "mark", star(g, sun));
  assert.ok(g.chart);
  await until(g.chart);
  for (const d of ["A", "B"]) await send(d, "board");
  await go("A");
  await go("B");
  await go("A");
  assert.ok(g.met);
  console.log("Chart and reunion verified");
  await until(g.met + 18000);
  await send("B", "drift");
  await until(g.drift + 1200);
  await send("A", "scan");
  await send("A", "report");
  await send("B", "beam");
  await send("B", "steer", route(g).safe);
  assert.equal(g.leg, 1);
  await go("A");
  await go("B");
  assert.ok(g.sealed);
  for (let i = 0; i < 2; i++) {
    await until(Math.max(g.legAt, g.balanceAt) + 2000);
    await send("A", "radio");
    await send("A", "light");
    const { call, tank } = pressure(g);
    assert.match(g.callText, new RegExp(String(call + 1)));
    await send("B", "compare", Number(call !== tank));
    await send("B", "pump", tank);
    assert.equal(g.balance, i + 1);
  }
  console.log("One crossing and both pressure rounds verified");
  for (const d of ["A", "B"]) {
    await go(d);
    await send(d, "hatch");
    await go(d);
    await send(d, "inspect", d === "A" ? 4 : 5);
  }
  assert.ok(g.split && g.records[4] && g.records[5]);
  await go("A");
  await send("A", "inspect", 8);
  assert.ok(g.records[8]);
  console.log("Both shores and observatory verified");
  for (const d of ["A", "B"]) {
    await go(d);
    await send(d, "verdict", 1);
  }
  assert.ok(g.end);
  assert.equal(reply(g), "fleetReply");
  console.log("Both radio votes accepted. Ending", reply(g));
} finally {
  for (const ws of Object.values(sockets)) ws.close();
}
