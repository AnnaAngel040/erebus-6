import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { apply, room } from "../apps/server/rooms";
import { free, type Op } from "../packages/game";
test("Two occupied seats, physical interlocks, timed rescue and resume", () => {
  const r = room("ABC234"),
    g = r.game,
    key = randomUUID();
  let t = 100000;
  const op = (id: string, op: Op) => apply(r, id, { op }, t);
  apply(r, "a", { op: "host", token: randomUUID() }, t);
  op("a", "start");
  assert.equal(g.start, 0);
  apply(r, "b", { op: "join", token: key }, t);
  assert.throws(() => apply(r, "c", { op: "join", token: randomUUID() }, t));
  op("a", "start");
  assert.equal(g.start, 0);
  op("a", "ready");
  op("a", "start");
  assert.equal(g.start, 0);
  op("b", "ready");
  op("a", "start");
  assert.equal(g.start, t);
  t += 12000;
  op("b", "festive");
  op("a", "fan");
  op("b", "turn");
  assert.equal(free(g), 20);
  assert.equal(g.fan + g.turns, 0);
  op("a", "festive");
  op("a", "fan");
  assert.equal(g.fan, 0);
  op("a", "heat");
  op("a", "fan");
  op("a", "horn");
  op("a", "horn");
  assert.equal(g.horns, 1);
  assert.equal(free(g), 10);
  t += 3000;
  op("a", "horn");
  t += 3000;
  op("a", "horn");
  assert.equal(g.awake, 0);
  t += 8000;
  op("b", "tick");
  assert.equal(g.awake, t);
  op("b", "leave");
  assert.throws(() =>
    apply(r, "c", { op: "resume", deck: "B", token: randomUUID() }, t),
  );
  apply(r, "c", { op: "resume", deck: "B", token: key }, t);
  assert.throws(() => op("b", "turn"));
  op("a", "turn");
  assert.equal(g.turns, 0);
  for (let i = 0; i < 12; i++) {
    t += 300;
    op("c", "turn");
  }
  assert.equal(g.comms, t);
  apply(r, "a", { op: "say", message: "Radio check" }, t);
  assert.equal(g.reveal, 0);
  apply(r, "c", { op: "say", message: "Copy" }, t + 50000);
  assert.equal(g.reveal, t + 50000);
});

test("Presence follows the correct deck and the unconscious operator cannot walk", () => {
  const r = room("RVP267"),
    g = r.game;
  const t = 200000;
  apply(r, "a", { op: "host", token: randomUUID() }, t);
  apply(r, "b", { op: "join", token: randomUUID() }, t);
  for (const id of ["a", "b"]) apply(r, id, { op: "ready" }, t);
  apply(r, "a", { op: "start" }, t);
  apply(r, "b", { op: "pose", pose: [1, 0, 0.2] }, t + 200);
  assert.deepEqual(g.pose.B, [0, 1.4, 0]);
  apply(r, "a", { op: "pose", pose: [1, 0, 0.2] }, t + 220);
  assert.deepEqual(g.pose.A, [1, 0, 0.2]);
  apply(r, "b", { op: "knock" }, t + 400);
  apply(r, "a", { op: "knock" }, t + 550);
  assert.equal(g.knock, t + 400);
  assert.equal(g.reply, t + 550);
  apply(r, "a", { op: "say", message: "too early" }, t + 800);
  assert.equal(g.chat.length, 0);
});
