import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  pressure,
  distort,
  act,
  advance,
  target,
  type Op,
} from "../packages/game";
import { bot } from "../apps/server/solo";
import { guide, walk } from "../packages/ship";
import { transmission } from "../apps/server/mimic";

test("Bounded Bedrock response, safety fallback and alternating typed interference", async () => {
  const g = initial("MRT8KX");
  g.leg = 2;
  g.trunk = 2;
  const call = pressure(g).call + 1;
  g.callText = "Drain tank " + call + ".";
  const op = { op: "radio" } as const;
  const ok = "Ellis, tank " + call + ". Now.";
  assert.equal(await transmission(g, op, async () => ok), ok);
  assert.equal(await transmission(g, op, async () => "tank 9"), g.callText);
  assert.equal(
    await transmission(g, op, async () => new Promise(() => {}), 10),
    g.callText,
  );
  const original = "Tank " + (pressure(g).tank + 1);
  const a = distort(g, original);
  g.calls++;
  assert.notEqual(a, distort(g, original));
  g.chat.push({ deck: "A", text: original, heard: a, time: 4 });
  assert.equal(
    await transmission(g, { op: "say", message: original }, async () => {
      throw Error();
    }),
    a,
  );
});
test("physical doors block transit until released", () => {
  const g = initial("MRT8KX");
  assert.equal(walk(g, "A", 0, 14), false);
  assert.equal(walk(g, "A", 2, 10), false);
  g.shared = 2;
  assert.ok(walk(g, "A", 0, 14));
  g.sealed = 3;
  assert.equal(walk(g, "B", 0, 10), false);
  assert.equal(walk(g, "B", 2, 24), false);
});
for (const step of [200, 300, 850])
  test(
    "Ellis can accompany a solo run through both exits at " + step + " ms",
    () => {
      const g = initial("MRT8KX");
      g.online.A = g.online.B = g.solo = true;
      g.start = 100000;
      g.checked.A = true;
      for (let t = g.start; t < g.start + 460000 && !g.end; t += step) {
        const send = (op: Op, value?: number) => act(g, "A", { op, value }, t);
        advance(g, t);
        bot(g, t);
        advance(g, t);
        if (!g.wake || t - g.wake < 3400) continue;
        const a = guide(g, "A");
        if (a.step > 0.02) {
          const [x, z] = g.pose.A,
            v = Math.min(0.57, a.step);
          const xx = x - Math.sin(a.yaw) * v,
            zz = z - Math.cos(a.yaw) * v;
          const nx = walk(g, "A", xx, z) ? xx : x;
          act(
            g,
            "A",
            { op: "pose", pose: [nx, walk(g, "A", nx, zz) ? zz : z, a.yaw] },
            t,
          );
          continue;
        }
        if (!g.fan && g.knock) {
          send("duct", g.trunk);
          send("transfer");
        } else if (!g.clear) send("trim", target(g, "A"));
        else if (!g.cord.A) send("cord");
        else if (!g.comms) send("jack", g.good);
        else if (!g.fix) {
          send("course", g.axis);
          send("lock");
        } else if (!g.shared) send("board");
        else if (g.leg < 2) {
          send("scan");
          send("report");
        } else if (g.balance < 3) {
          send("radio");
          send("light");
        } else if (!g.hatch.A) send("hatch");
        else if (!g.records[4]) send("inspect", 4);
        else send("verdict", 1);
      }
      assert.ok(g.end, JSON.stringify(g));
    },
  );
