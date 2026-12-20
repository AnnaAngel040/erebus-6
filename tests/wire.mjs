// Exercise both WebSocket seats against the same running local server as the browser.
// Travel is accelerated. Every waypoint uses the live server's collision checks.
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { guide } from "../packages/ship.ts";
import { worlds } from "../packages/collision.ts";
import {
  pressure,
  route,
  star,
  frequency,
  other,
  END_MS,
} from "../packages/game.ts";
import { reply } from "../packages/field.ts";

const port = Number(process.argv[2] || 4173);
const sockets = {},
  url = "ws://127.0.0.1:" + port + "/wire";
const solo = process.argv.includes("--solo");
const active = solo ? ["A"] : ["A", "B"];
const reverse = process.argv.includes("--reverse"),
  seats = reverse ? [...active].reverse() : active;
const faults = process.argv.includes("--faults"),
  tokens = { A: randomUUID(), B: randomUUID() };
const mode = process.argv.includes("--seal")
  ? "seal"
  : process.argv.includes("--split")
    ? "split"
    : "broadcast";
let dropped = 0,
  requested = 0,
  recovered = 0;
if (faults && (solo || process.argv.includes("--browser")))
  throw Error("Use two socket clients for the fault run");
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
  const reliable =
    faults && !["host", "join", "resume", "tick", "pose"].includes(op);
  const actionId = reliable ? randomUUID() : undefined;
  const packet = JSON.stringify({ op, value, actionId, ...extra });
  const exchange = async () => {
    await sleep(faults ? 100 : 36);
    const pending = once(ws, "message", { signal: AbortSignal.timeout(5000) });
    ws.send(packet);
    const [buf] = await pending;
    if (faults) await sleep(100);
    const response = JSON.parse(buf);
    assert.ok(response.game, response.error);
    if (reliable) assert.equal(response.ack.id, actionId);
    return response.game;
  };
  if (reliable && ++requested % 7 === 0) {
    await sleep(250);
    dropped++;
  } // first packet withheld
  if (reliable && requested % 4 === 0) {
    const lost = await exchange(); // ignore a delivered receipt, then resend
    dropped++;
    g = await exchange();
    assert.equal(g.rev, lost.rev, "duplicate " + op);
  } else g = await exchange();
}
async function reconnect(stage) {
  if (!faults) return;
  const snapshot = () =>
    JSON.stringify([
      g.checked,
      g.card,
      g.records,
      g.board,
      g.half,
      g.tuned,
      g.engaged,
      g.balance,
      g.suit.A.vote,
      g.suit.B.vote,
      g.pose,
    ]);
  const prior = snapshot();
  for (const d of seats) {
    const ws = sockets[d],
      closing = once(ws, "close");
    ws.terminate();
    await closing;
    await send(other(d), "tick");
    assert.equal(g.online[d], false, stage);
    sockets[d] = new WebSocket(url);
    await once(sockets[d], "open");
    await send(d, "resume", undefined, {
      token: tokens[d],
      deck: d,
      code: g.code,
    });
    if (g.start && !g.intro && !g.end) {
      assert.ok(!g.loaded[d]);
      await send(d, "loaded");
    }
    assert.equal(snapshot(), prior, stage + " / " + d);
    recovered++;
  }
  console.log("Recovered", stage, recovered);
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
        token: tokens[d],
        code: g?.code,
      });
      if (solo) await send(d, "solo");
      await send(d, "ready");
    }
    await send("A", "start");
    assert.ok(g.start);
    await reconnect("film");
    for (let i = 1; i <= 5; i++)
      for (const d of active) await send(d, "slide", i);
    assert.ok(!g.intro);
    for (const d of seats) await send(d, "loaded");
    await reconnect("watch");
    assert.ok(g.loaded.A && g.loaded.B && g.card.A && g.card.B);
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
  for (const d of seats) {
    await go(d);
    await send(d, "check");
    if (d === seats[0]) await reconnect("first sample");
    assert.ok(g.checked[d]);
  }
  console.log("Both sample stations reached");
  await waitFor(() => g.sampleDue, "sample");
  await until(g.sampleDue + 9800);
  await until(g.wake + 3200);
  await reconnect("gas");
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
  await reconnect("scope");
  if (solo) await waitFor(() => g.sun && g.moon, "sights");
  else {
    await go("B");
    for (const sun of [false, true]) await send("B", "mark", star(g, sun));
  }
  await go("A");
  await send("A", "confirm");
  assert.ok(g.chart);
  await until(g.chart);
  for (const d of seats) {
    await send(d, "board");
    if (d === seats[0]) await reconnect("chart");
  }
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
  await reconnect("gate");
  await until(g.met + 18000);
  if (solo) await waitFor(() => g.drift, "helm");
  else await send("B", "drift");
  await until(g.drift + 1200);
  await send("A", "scan");
  await send("A", "report");
  await reconnect("bearing");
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
    await reconnect("valves " + i);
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
    await send(d, "takeHalf");
    await send(d, "signal");
    assert.ok(g.half[d]);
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
  await reconnect("shore keys");
  for (const d of active) {
    await go(d);
    await send(d, "tune", frequency(g, other(d)));
  }
  await waitFor(() => g.tuned.A && g.tuned.B, "both relay halves");
  await reconnect("observatory");
  for (const d of seats) await send(d, "engage");
  await reconnect("model");
  await waitFor(() => g.records[8], "model drain");
  assert.ok(g.records[8]);
  console.log("Both shores and observatory verified");
  for (const d of seats) {
    await go(d);
    await send(
      d,
      "verdict",
      mode === "seal" || (mode === "split" && d === "B") ? 2 : 1,
    );
    await reconnect("vote " + d);
  }
  if (faults)
    console.log(
      "Dropped packets and acknowledgements",
      dropped,
      "role rejoin checks",
      recovered,
    );
  await waitFor(() => g.end, "vote");
  assert.ok(g.end);
  assert.equal(
    reply(g),
    mode === "split"
      ? "splitReply"
      : mode === "seal"
        ? "sealedReply"
        : solo
          ? "openReply"
          : "fleetReply",
  );
  console.log("Both radio votes accepted. Ending", reply(g));
  if (gui) {
    await until(g.end + END_MS + 450);
    await gui.finish();
  }
} finally {
  await gui?.close();
  for (const ws of Object.values(sockets)) ws.close();
}
