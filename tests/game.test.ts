import { guide, walk } from "../packages/ship";
import test from "node:test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { apply, room, voicePeer } from "../apps/server/rooms";
import {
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
      op("a", "duct", g.trunk);
      op("a", "transfer");
      assert.equal(g.power, t);
      assert.equal(g.fan, 0);
      op("a", "transfer");
      assert.equal(g.fan, t);
      op("b", "trim", 40);
      assert.equal(g.trim.B, 0);
      t += 3200;
      op("a", "trim", 65);
      op("b", "trim", 40);
      t += 7200;
      op("b", "tick");
      assert.equal(g.purge, 50);
      t += 7900;
      op("a", "tick");
      assert.equal(g.purge, 50);
      op("a", "trim", 40);
      op("b", "trim", 65);
      t += 7200;
      op("a", "tick");
      assert.equal(g.clear, t);
      assert.equal(voicePeer(r, "b"), "");
      for (const id of ["a", "b"]) {
        go(id);
        op(id, "cord");
        go(id);
      }
      op("a", "jack", failed(g, "B"));
      op("b", "jack", failed(g, "B"));
      assert.equal(g.comms, 0);
      op("a", "jack", g.good);
      op("b", "jack", g.good);
      assert.equal(voicePeer(r, "a"), "b");
      op("b", "leave");
      assert.throws(() =>
        apply(r, "c", { op: "resume", deck: "B", token: randomUUID() }, t),
      );
      apply(r, "c", { op: "resume", deck: "B", token: key }, t);
      assert.equal(voicePeer(r, "b"), "");
      assert.equal(voicePeer(r, "a"), "c");
      t += 6900;
      go("a");
      go("c");
      op("a", "mark", star(g, true));
      assert.equal(g.sun, 0);
      op("c", "mark", star(g, false));
      op("a", "lock");
      assert.equal(g.fix, 0);
      op("c", "mark", star(g, true));
      op("a", "course", g.axis + 1);
      op("a", "lock");
      assert.equal(g.fix, 0);
      op("a", "course", g.axis);
      op("a", "lock");
      assert.equal(g.fix, t);
      t += 3000;
      op("a", "board");
      op("c", "board");
      assert.equal(g.shared, t);
      go("a");
      go("c");
      assert.ok(g.met);
      go("a");
      op("c", "drift");
      op("c", "beam");
      op("c", "beam");
      assert.equal(g.crash, t);
      t += 3000;
      for (let i = 0; i < 2; i++) {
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
      for (let i = 0; i < 3; i++) {
        let { changed, tank, call } = pressure(g);
        assert.equal(tank !== call, changed);
        op("a", "radio");
        op("a", "light");
        op("c", "pump", tank);
        assert.equal(g.balance, i);
        op("c", "compare", Number(!changed));
        assert.equal(g.verified, 0);
        op("a", "radio");
        op("a", "light");
        op("c", "compare", Number(changed));
        op("c", "pump", (tank + 1) % 3);
        assert.equal(g.balance, i);
        op("a", "radio");
        op("a", "light");
        op("c", "compare", Number(changed));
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
        go(id);
        op(id, "verdict", 1);
      }
      assert.ok(g.end);
    },
  );
