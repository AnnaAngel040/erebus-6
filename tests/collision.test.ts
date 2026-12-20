import { test } from "node:test";
import assert from "node:assert/strict";
import { worlds } from "../packages/collision";
import { initial, advance, act } from "../packages/game";
import { area, reply } from "../packages/field";
import { sign, camps, exitZ, tunnelAxis } from "../packages/terrain";

for (const d of ["A", "B"] as const) {
  test(
    d + " can reach each ship room before the breach and again after the chart",
    () => {
      const g = initial("ABC345"),
        w = worlds[d];
      for (const phase of [0, 1]) {
        g.wake = g.clear = g.shared = phase;
        const path = [
          [0, 2],
          [2.5, 2],
          [2.5, 5.5],
          [2.82, 6.53],
          [2.5, 5.5],
          [2.5, 2],
          [0, 2],
          [0, 9.6],
          [-4.33, 9.6],
          [0, 9.6],
          [0, 14.65],
          [4.39, 14.65],
          [0, 14.65],
          [0, 24.09],
          [-3.48, 24.09],
          [0, 24.09],
          [0, 26.96],
          [3.24, 26.96],
          [0, 26.96],
          [-2.3, 26.96],
        ];
        for (let i = 1; i < path.length; i++) {
          const [x, z] = path[i - 1],
            [a, b] = path[i];
          assert.ok(w.sweep(g, x, z, a, b), JSON.stringify([x, z, a, b]));
          assert.ok(w.sweep(g, a, b, x, z));
        }
        g.start = 100;
        g.comms = phase;
        for (const [id, [x, z]] of [
          [2.82, 6.53],
          [-4.33, 9.6],
          [4.39, 14.65],
          [3.24, 26.96],
        ].entries()) {
          g.pose[d] = [x, z, 0];
          act(g, d, { op: "inspect", value: id }, 5000);
          assert.equal(!!g.records[id], !!phase || id === 0);
        }
      }
    },
  );
  test(
    d + " shutter, bulkhead, airlock, diagonal slide and solid crossing checks",
    () => {
      const g = initial("ABC345"),
        w = worlds[d],
        s = sign(d),
        z = exitZ(d);
      g.wake = 200;
      for (const a of [4, 13, 20]) assert.ok(!w.sweep(g, 0, a - 1, 0, a + 1));
      g.clear = 400;
      assert.ok(w.sweep(g, 0, 3, 0, 12));
      assert.ok(w.sweep(g, 0, 14, 0, 21));
      assert.ok(!w.sweep(g, 0, 12, 0, 14));
      assert.ok(!w.sweep(g, 0, z, s * 3, z));
      g.shared = 500;
      assert.ok(w.sweep(g, 0, 3, 0, 21));
      g.sealed = 700;
      assert.ok(!w.sweep(g, 0, 12, 0, 14));
      g.hatch[d] = 950;
      assert.ok(w.sweep(g, 0, z, s * 18, z));
      assert.ok(!w.sweep(g, 0, 24, 4, 24));
      const [x, a] = w.move(g, 0, 23, 2, 1.74);
      assert.ok(x < 0.8 && a > 24.7);
      assert.ok(!w.free(g, s * 21, z + 13));
      assert.ok(!w.free(g, s * tunnelAxis(-30) + s * 3, z - 30));
      assert.ok(!w.free(g, s * 23, z + (d === "A" ? 6 : -6)));
      assert.ok(w.cover(23 * s, z, 23 * s, z + (d === "A" ? 10 : -10), false));
    },
  );
  test(d + " can approach both files and the radio after the grounding", () => {
    const g = initial("ABC345"),
      s = sign(d),
      ez = exitZ(d);
    g.start = g.wake = g.hatch[d] = g.outside[d] = 1;
    for (const [i, [r, q]] of camps(d).entries()) {
      g.pose[d] = [s * (r - 1.7), ez + q, 0];
      assert.ok(worlds[d].free(g, g.pose[d][0], g.pose[d][1]));
      assert.equal(area(g, d).camp, i);
      if (i < 2) {
        const id = 4 + 2 * i + Number(d === "B");
        act(g, d, { op: "inspect", value: id }, 10000);
        assert.ok(g.records[id]);
      }
    }
  });
}
test("Guarded observatory and all four reply recordings", () => {
  const g = initial("ABC345");
  g.start = g.wake = g.hatch.A = g.outside.A = 1;
  g.pose.A = [tunnelAxis(-55), -43.6, 0];
  g.records[4] = 1;
  act(g, "A", { op: "inspect", value: 8 }, 5000);
  assert.ok(!g.records[8]);
  g.records[5] = 1;
  act(g, "A", { op: "inspect", value: 8 }, 5000);
  assert.ok(!g.records[8]);
  g.records[8] = 7000;
  g.suit.A.vote = g.suit.B.vote = 1;
  assert.equal(reply(g), "fleetReply");
  g.records.fill(1);
  assert.equal(reply(g), "openReply");
  g.suit.B.vote = 2;
  assert.equal(reply(g), "splitReply");
  g.suit.A.vote = 2;
  assert.equal(reply(g), "sealedReply");
});
test("Only sustained illumination from the front triggers a stationary Sentinel", () => {
  const g = initial("ABC345");
  g.online.A = g.online.B = true;
  g.start = g.wake = g.clear = g.awake = g.hatch.A = g.outside.A = 1;
  g.pose.A = [35, 8.2, Math.PI / 2];
  const f = g.suit.A;
  f.torch = true;
  for (let t = 10000; t < 12000; t += 200) advance(g, t);
  assert.equal(f.hunter, 41);
  assert.ok(!f.charge);
  g.pose.A[2] = -Math.PI / 2;
  advance(g, 12000);
  advance(g, 12400);
  assert.ok(!f.charge);
  advance(g, 13000);
  assert.ok(f.charge > 13000);
  assert.ok(f.hunter < 41);
});
