import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, act, advance, request } from "../packages/game";
import { area, outcome, tunnelAxis } from "../packages/field";
import { sign, exitZ, walk, guide } from "../packages/ship";
function shore() {
  const g = initial("MRT8KX");
  Object.assign(g, {
    wake: 100,
    start: 5,
    met: 8,
    clear: 10,
    awake: 6,
    shared: 21,
    leg: 2,
    sealed: 30,
    balance: 3,
    split: 50,
  });
  for (const d of ["A", "B"] as const) {
    g.hatch[d] = 50;
    g.outside[d] = 60;
    g.online[d] = true;
    g.pose[d] = [sign(d) * 23, exitZ(d), 0];
  }
  return g;
}
test("Field progress waits for evidence, a local receiver and a decision from both seats", () => {
  const g = shore();
  let t = 100000;
  advance(g, t);
  act(g, "A", { op: "inspect", value: 5 }, ++t);
  assert.equal(g.records[5], 0);
  act(g, "A", { op: "verdict", value: 1 }, ++t);
  assert.equal(g.suit.A.vote, 0);
  for (const d of ["A", "B"] as const) {
    g.pose[d] = [sign(d) * 30.5, exitZ(d) - 4, 0];
    assert.ok(area(g, d).warm);
    act(g, d, { op: "inspect", value: d === "A" ? 4 : 5 }, ++t);
    g.pose[d] = [sign(d) * 73.5, exitZ(d), 0];
    assert.ok(!g.end);
    act(g, d, { op: "verdict", value: d === "A" ? 1 : 2 }, ++t);
  }
  assert.ok(g.end);
  assert.match(outcome(g), /One copy/);
  g.suit.A.vote = 2;
  assert.match(outcome(g), /silent/);
  g.suit.A.vote = g.suit.B.vote = 1;
  g.records.fill(10);
  assert.match(outcome(g), /nine/);
});
test("Chill pauses on disconnect, shelter restores heat, exposure returns to the last shelter", () => {
  const g = shore(),
    f = g.suit.A;
  let t = 100000;
  const tick = () => advance(g, (t += 1000));
  f.heat = 33;
  g.online.B = false;
  tick();
  tick();
  assert.equal(f.heat, 33);
  g.online.B = true;
  g.pose.A = [30.3, 6, 0];
  tick();
  assert.equal(f.heat, 42);
  g.pose.A = [21, 10, 0];
  f.heat = 0.4;
  tick();
  assert.equal(f.rescue, t);
  assert.equal(f.cause, "Exposure");
  assert.equal(area(g, "A").camp, 0);
});
test("A torch and running draw a Sentinel. The other player can lure it off", () => {
  const g = shore(),
    f = g.suit.A;
  let t = 100000;
  advance(g, t);
  act(g, "A", { op: "lamp" }, t);
  advance(g, (t += 900));
  assert.ok(f.attention > 0);
  act(g, "B", { op: "decoy" }, t);
  advance(g, (t += 1000));
  assert.equal(f.attention, 0);
  assert.equal(g.suit.B.distract, 0);
  act(g, "A", { op: "lamp" }, t);
  t += 17000;
  act(g, "A", { op: "pose", pose: [23, 10, 0], value: 1 }, t);
  advance(g, (t += 650));
  assert.ok(f.attention > 0);
  f.hunter = 23;
  f.offset = 0;
  f.attention = 0.96;
  advance(g, (t += 200));
  assert.equal(f.rescue, t);
  assert.equal(f.cause, "A Sentinel found you");
});
for (const d of ["A", "B"] as const)
  test(
    d + " can traverse the cable tunnel, inspect the roster and return",
    () => {
      const g = shore();
      let t = 100000;
      for (let q = -12; q > -54; q -= 0.25) {
        const x = sign(d) * tunnelAxis(q),
          z = exitZ(d) + q;
        assert.ok(walk(g, d, x, z));
        act(g, d, request.parse({ op: "pose", pose: [x, z, 0] }), ++t);
        assert.equal(g.pose[d][1], z);
      }
      act(g, d, { op: "inspect", value: 8 }, ++t);
      assert.ok(g.records[8]);
      for (let i = 0; i < 260; i++) {
        const a = guide(g, d),
          [x, z] = g.pose[d];
        if (z > exitZ(d) - 12) break;
        act(
          g,
          d,
          {
            op: "pose",
            pose: [
              x - Math.sin(a.yaw) * 0.26,
              z - Math.cos(a.yaw) * 0.26,
              a.yaw,
            ],
          },
          ++t,
        );
      }
      assert.ok(g.pose[d][1] > exitZ(d) - 12);
    },
  );
