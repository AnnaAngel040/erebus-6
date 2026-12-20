import { guide, walk } from "../packages/ship";
import test from "node:test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { apply, room, voicePeer } from "../apps/server/rooms";
import {
  frequency,
  pressure,
  pressureLimit,
  route,
  star,
  failed,
  type Op,
} from "../packages/game";
for (const code of ["AB7G4X", "82N8WE", "D9AK5L"])
  test(
    "Two players complete rescue, navigation, crossing and pressure checks " +
      code,
    () => {
      const r = room(code),
        g = r.game,
        key = randomUUID();
      let t = 100000;
      const op = (id: string, op: Op, value?: number) =>
        apply(r, id, { op, value }, t);
      apply(r, "a", { op: "host", token: randomUUID() }, t);
      op("a", "ready");
      op("a", "start");
      assert.equal(g.start, 0);
      apply(r, "b", { op: "join", token: key }, t);
      assert.throws(() =>
        apply(r, "c", { op: "join", token: randomUUID() }, t),
      );
      op("b", "ready");
      op("a", "start");
      assert.ok(g.intro);
      op("a", "slide", 5);
      assert.equal(g.slides.A, 0);
      for (let i = 1; i <= 5; i++) {
        op("a", "slide", i);
        op("b", "slide", i);
      }
      assert.ok(!g.intro);
      assert.ok(g.card.A && g.card.B);
      op("a", "loaded");
      op("b", "loaded");
      op("b", "knock");
      assert.equal(g.knock, 0);

      t += 60000;
      op("a", "tick");
      assert.equal(g.wake, 0);
      g.pose.A = [-1.5, 1, 0];
      g.pose.B = [-2, 24.1, 0];
      op("a", "check");
      op("b", "check");
      t += 30000;
      op("a", "tick");
      t += 3500;
      function go(id: string) {
        const d = id === "a" ? "A" : "B";
        for (let i = 0; i < 800; i++) {
          const a = guide(g, d);
          if (a.step < 0.01) return;
          const [x, z] = g.pose[d],
            v = Math.min(0.15, a.step);
          const xx = x - Math.sin(a.yaw) * v,
            zz = z - Math.cos(a.yaw) * v;
          const nx = walk(g, d, xx, z) ? xx : x;
          apply(
            r,
            id,
            { op: "pose", pose: [nx, walk(g, d, nx, zz) ? zz : z, a.yaw] },
            t,
          );
        }
        throw Error(
          "stuck " + id + " " + g.pose[d] + " " + JSON.stringify(guide(g, d)),
        );
      }
      op("b", "knock");
      op("a", "transfer");
      assert.equal(g.fan, 0);
      op("a", "festive");
      op("a", "duct", g.trunk);
      op("a", "transfer");
      assert.equal(g.fan, 0);
      op("a", "heating");
      assert.equal(g.power, t);
      assert.equal(g.fan, 0);
      op("a", "transfer");
      assert.equal(g.fan, t);
      t += 3900;
      op("a", "tick");
      assert.equal(g.clear, 0);
      t += 150;
      op("a", "tick");
      assert.equal(g.clear, t);
      assert.equal(voicePeer(r, "b"), "");
      op("a", "resetLine");
      assert.ok(!g.comms);
      op("b", "resetLine");
      assert.equal(voicePeer(r, "a"), "b");
      op("b", "leave");
      assert.throws(() =>
        apply(r, "c", { op: "resume", deck: "B", token: randomUUID() }, t),
      );
      apply(r, "c", { op: "resume", deck: "B", token: key }, t);
      assert.equal(voicePeer(r, "b"), "");
      assert.equal(voicePeer(r, "a"), "c");
      op("c", "loaded");
      t += 6900;
      go("a");
      go("c");
      op("a", "mark", star(g, true));
      assert.equal(g.sun, 0);
      op("c", "mark", star(g, false));
      assert.equal(g.fix, 0);
      op("c", "mark", star(g, true));
      assert.ok(!g.fix);
      op("a", "confirm");
      assert.equal(g.fix, t);
      t += 6100;
      op("a", "board");
      op("c", "board");
      assert.equal(g.shared, t);
      go("a");
      go("c");
      assert.ok(g.met);
      t += 18050;
      go("a");
      op("c", "drift");
      op("c", "beam");
      op("c", "beam");
      assert.equal(g.crash, t);
      t += 3000;
      for (let i = 0; i < 1; i++) {
        op("c", "drift");
        t += 1400;
        op("a", "scan");
        op("c", "beam");
        op("a", "report");
        op("c", "steer", route(g).safe);
        assert.equal(g.leg, i + 1);
        t += 10000;
      }
      go("a");
      go("c");
      assert.ok(g.sealed);
      op("c", "radio");
      op("a", "light");
      assert.equal(g.light + g.radio, 0);
      op("a", "radio");
      op("a", "light");
      t += pressureLimit;
      op("c", "tick");
      assert.equal(g.light, 0);
      for (let i = 0; i < 2; i++) {
        const { changed, tank, call } = pressure(g);
        op("c", "pump", tank);
        assert.equal(g.balance, i);
        assert.equal(tank !== call, changed);
        op("a", "radio");
        op("a", "light");
        op("c", "pump", (tank + 1) % 3);
        assert.equal(g.balance, i);
        assert.equal(g.setback, t + 5000);
        op("a", "radio");
        assert.equal(g.radio, 0);
        t += 5001;
        op("a", "radio");
        op("a", "light");

        op("c", "pump", tank);
        assert.equal(g.balance, i + 1);
        t += 2400;
      }
      for (const id of ["a", "c"]) {
        go(id);
        op(id, "hatch");
        go(id);
        assert.equal(g.end, 0);
        op(id, "inspect", id === "a" ? 4 : 5);
        op(id, "takeHalf");
      }
      go("a");
      op("a", "inspect", 8);
      assert.equal(g.records[8], 0);
      go("c");
      op("a", "tune", frequency(g, "B"));
      op("c", "tune", frequency(g, "A"));
      op("a", "engage");
      assert.equal(g.simulation, 0);
      op("c", "engage");
      t += 8100;
      op("a", "tick");
      assert.ok(g.records[8]);
      for (const id of ["a", "c"]) {
        go(id);
        op(id, "verdict", 1);
      }
      assert.equal(g.end, 0);
      t += 8001;
      op("c", "tick");
      assert.ok(g.end);
    },
  );
