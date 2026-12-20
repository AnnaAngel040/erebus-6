import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { room, apply } from "../apps/server/rooms";
import { checkpoints } from "../apps/server/checkpoints";
import {
  type Deck,
  type Op,
  other,
  frequency,
  pressure,
  route,
  advance,
  REVIEW_MS,
  PENDING_MS,
  END_MS,
} from "../packages/game";
import { reply, area, predatorState } from "../packages/field";
import { exitZ, sign, camps } from "../packages/terrain";

const seats = ["A", "B"] as const;
function expedition() {
  const r = room("P7AR9Z"),
    g = r.game;
  let t = 100000;
  const act = (d: Deck, op: Op, value?: number, actionId = randomUUID()) => {
    apply(r, d, { op, value, actionId }, t);
    return r.receipts[d].find((x) => x.id === actionId)!;
  };
  function wait(ms: number) {
    t += ms;
    advance(g, t);
  }
  for (const d of seats) {
    apply(r, d, { op: d === "A" ? "host" : "join", token: randomUUID() }, t);
    assert.ok(!g.ready[d]);
    act(d, "ready");
  }
  act("A", "start");
  return { r, g, act, wait, now: () => t };
}
for (const first of seats)
  test(
    first +
      " first · card, load and samples survive lost acknowledgements and seat replacement",
    () => {
      const { g, r, act, wait, now } = expedition(),
        second = other(first);
      act(first, "skipIntro");
      assert.equal(g.slides[first], 0);
      for (const d of [first, second]) {
        for (let i = 1; i <= 5; i++) act(d, "slide", i);
        assert.equal(g.card[d], true);
      }
      g.pose.A = [-1.5, 1, 0];
      g.pose.B = [-2, 24, 0];
      act(first, "loaded");
      assert.match(act(first, "check").message, /Waiting/);
      act(second, "loaded");
      const id = randomUUID();
      act(first, "check", undefined, id);
      const rev = g.rev;
      act(first, "check", undefined, id);
      assert.equal(g.rev, rev);
      assert.equal(g.sampleDue, 0);
      apply(r, first, { op: "leave" }, now());
      wait(65000);
      assert.ok(!g.wake && g.checked[first]);
      apply(
        r,
        first,
        { op: "resume", deck: first, token: r.keys[first] },
        now(),
      );
      act(first, "loaded");
      act(first, "check", undefined, id);
      assert.ok(g.checked[first]);
      assert.equal(g.sampleDue, 0);
      act(second, "check");
      const due = g.sampleDue;
      wait(3000);
      assert.match(act(second, "check").message, /already/);
      assert.equal(g.sampleDue, due);
      wait(7000);
      assert.ok(g.wake);
      assert.equal(
        r.audit.filter((x) => x.op === "check" && !x.reason).length,
        2,
      );
    },
  );
function ridge() {
  const e = expedition(),
    { g } = e;
  Object.assign(g, {
    intro: false,
    wake: 1,
    awake: 2,
    comms: 3,
    shared: 4,
    met: 5,
    leg: 1,
    sealed: 7,
    balance: 2,
    loaded: { A: true, B: true },
    outside: { A: 10, B: 10 },
    hatch: { A: 8, B: 8 },
    half: { A: 60, B: 60 },
    split: 60,
  });
  g.records[4] = g.records[5] = g.records[8] = 66;
  for (const d of seats) {
    const [x, z] = camps(d)[2];
    g.pose[d] = [sign(d) * (x - 1.65), exitZ(d) + z, 0];
  }
  return e;
}
for (const first of seats)
  for (const [a, b, all, result] of [
    [1, 1, false, "fleetReply"],
    [1, 1, true, "openReply"],
    [2, 2, false, "sealedReply"],
    [1, 2, false, "splitReply"],
    [2, 1, false, "splitReply"],
  ] as const) {
    test(
      first +
        " first · " +
        a +
        "/" +
        b +
        " " +
        result +
        " · deadline, undo, lock and replay",
      () => {
        const { g, act, wait, now } = ridge(),
          second = other(first);
        if (all) g.records.fill(10);
        const cast = (d: Deck) => act(d, "verdict", d === "A" ? a : b);
        cast(first);
        assert.equal(g.voteUntil - now(), PENDING_MS);
        wait(PENDING_MS);
        assert.ok(!g.end && !g.suit[first].vote && g.expired);
        cast(first);
        cast(second);
        wait(REVIEW_MS - 1);
        assert.equal(g.end, 0);
        act(first, "undo");
        assert.ok(!g.suit[first].vote && g.suit[second].vote);
        assert.equal(g.voteUntil - now(), PENDING_MS);
        cast(first);
        wait(REVIEW_MS);
        assert.ok(g.end);
        assert.equal(reply(g), result);
        assert.match(act(second, "undo").message, /locked/);
        assert.equal(reply(g), result);
        wait(END_MS);
        act(first, "replay");
        act(second, "replay");
        assert.ok(g.intro && !g.card.A && !g.card.B);
        act(first, "skipIntro");
        act(second, "skipIntro");
        assert.ok(!g.intro && g.card.A && g.card.B);
      },
    );
  }
test("fresh store restores votes, cards, discoveries, seats and receipts with the clock paused", () => {
  const directory = mkdtempSync(join(tmpdir(), "erebus-session-"));
  try {
    const { r, g, act, now } = ridge();
    g.checked = { A: true, B: true };
    g.card = { A: true, B: true };
    const id = randomUUID();
    act("A", "verdict", 1, id);
    act("B", "verdict", 2);
    checkpoints(directory).save(r, true, now());
    const restored = checkpoints(directory).rooms.get(g.code)!;
    const s = restored.game;
    assert.deepEqual(s.records, g.records);
    assert.deepEqual(s.ready, g.ready);
    assert.deepEqual(s.card, g.card);
    assert.deepEqual(s.checked, g.checked);
    assert.ok(!s.online.A && !s.loaded.B);
    const t = now() + 120000;
    for (const d of seats) {
      apply(restored, d, { op: "resume", deck: d, token: r.keys[d] }, t);
      apply(restored, d, { op: "loaded" }, t);
    }
    const rev = s.rev;
    apply(restored, "A", { op: "verdict", value: 1, actionId: id }, t);
    assert.equal(s.rev, rev);
    assert.equal(s.voteUntil, t + REVIEW_MS);
    advance(s, t + REVIEW_MS);
    assert.equal(reply(s), "splitReply");
    assert.ok(s.end);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
for (const d of seats)
  test(d + " · safe tell, pursuit, attack and warm shelter recovery", () => {
    const { g, wait, now } = ridge(),
      f = g.suit[d],
      s = sign(d),
      z = exitZ(d);
    g.pose[d] = [s * 14, z, 0];
    f.torch = true;
    wait(350);
    assert.ok(area(g, d).warm);
    assert.equal(predatorState(f, now()), "ALERT");
    wait(1600);
    assert.equal(f.rescue, 0);
    f.torch = false;
    wait(300);
    assert.ok(f.attention < 0.2);
    f.checkpoint = 1;
    g.pose[d] = [s * 40, z, 0];
    f.hunter = 40.7;
    f.offset = 0;
    f.noise = now() + 1000;
    wait(200);
    assert.ok(f.rescue);
    assert.equal(f.damage, 22);
    assert.ok(area(g, d).warm);
    assert.ok(!f.torch);
    wait(3800);
    wait(600);
    assert.ok(f.heat > 24);
  });
test("no cross-role operations or silent solutions", () => {
  const { g, act, wait } = ridge();
  Object.assign(g, {
    leg: 0,
    sealed: 0,
    balance: 0,
    met: 1000,
    outside: { A: 0, B: 0 },
    hatch: { A: 0, B: 0 },
  });
  g.pose.A = [-3.1, 1, 0];
  g.pose.B = [3.21, 1, 0];
  act("B", "drift");
  wait(1300);
  act("B", "beam");
  assert.ok(act("B", "scan").failed && act("B", "steer", route(g).safe).failed);
  act("A", "scan");
  assert.equal(g.report, 0);
  assert.equal(g.leg, 0);
  assert.ok(act("A", "steer", route(g).safe).failed);
  act("A", "report");
  assert.ok(g.report);
  act("B", "steer", route(g).safe);
  assert.equal(g.leg, 1);
  g.pose.B = [-2.2, 26.9, 0];
  g.pose.A = [1.5, 1, 0];
  wait(2500);
  assert.ok(
    act("B", "light").failed && act("B", "pump", pressure(g).tank).failed,
  );
  act("A", "radio");
  act("A", "light");
  assert.ok(act("A", "pump", pressure(g).tank).failed);
  assert.equal(pressure(g).call, pressure(g).tank);
  act("B", "pump", pressure(g).tank);
  assert.notEqual(pressure(g).call, pressure(g).tank);
  assert.notEqual(frequency(g, "A"), frequency(g, "B"));
});
