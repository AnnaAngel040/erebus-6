import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  frequency,
  pressure,
  distort,
  act,
  advance,
  type Op,
} from "../packages/game";
import { bot } from "../apps/server/solo";
import { worlds } from "../packages/collision";
import { guide, walk } from "../packages/ship";
import { transmission } from "../apps/server/mimic";

test("Bounded Bedrock response, safety fallback and alternating typed interference", async () => {
  const g = initial("MRT8KX");
  g.leg = 1;
  g.trunk = 2;
  g.balance = 1;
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
  for (const d of ["A", "B"] as const) {
    g.wake = g.shared = g.sealed = g.clear = 0;
    assert.ok(walk(g, d, 0, 13));
    g.wake = 1;
    assert.ok(!walk(g, d, 0, 4) && !walk(g, d, 0, 20));
    g.clear = 2;
    assert.ok(walk(g, d, 0, 4) && walk(g, d, 0, 20));
    assert.ok(!walk(g, d, 0, 13));
    g.shared = 3;
    for (let z = 0.2; z < 22; z += 0.1) assert.ok(walk(g, d, 0, z));
    g.sealed = 4;
    assert.ok(!walk(g, d, 0, 13));
    assert.ok(!walk(g, d, 2, 24));
  }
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
            v = Math.min(step * 0.00205, a.step);
          for (let rem = v; rem > 0.001; rem -= 0.15) {
            const [u, w] = g.pose.A,
              distance = Math.min(0.15, rem);
            const [i, j] = worlds.A.move(
              g,
              u,
              w,
              -Math.sin(a.yaw) * distance,
              -Math.cos(a.yaw) * distance,
            );
            act(g, "A", { op: "pose", pose: [i, j, a.yaw] }, t);
          }
          continue;
        }
        if (!g.fan && g.knock) {
          send("duct", g.trunk);
          send("festive");
          send("heating");
          send("transfer");
        } else if (!g.comms) continue;
        else if (!g.fix) send("confirm");
        else if (!g.shared) send("board");
        else if (!g.leg) {
          send("scan");
          send("report");
        } else if (g.balance < 2) {
          send("radio");
          send("light");
        } else if (!g.hatch.A) send("hatch");
        else if (!g.records[4]) send("inspect", 4);
        else if (!g.half.A) send("takeHalf");
        else if (!g.tuned.A) send("tune", frequency(g, "B"));
        else if (!g.records[8]) send("engage");
        else send("verdict", 1);
      }
      assert.ok(
        g.records[7],
        JSON.stringify([g.pose.B, guide(g, "B"), g.suit.B.cause]),
      );
      assert.ok(
        g.end,
        JSON.stringify([
          g.pose,
          guide(g, "A"),
          guide(g, "B"),
          g.records,
          g.balance,
          g.leg,
          g.suit.A.cause,
        ]),
      );
    },
  );

test("Ellis reacts to a solo discovery without taking control of the gauges", async () => {
  const g = initial("MRT8KX");
  g.solo = true;
  g.comms = 1000;
  g.records[2] = 1200;
  const line = await transmission(
    g,
    { op: "inspect", value: 2 },
    async (prompt) => {
      assert.match(prompt, /living beetle/);
      return "Keep the lid shut. I can hear it from here.";
    },
  );
  assert.match(line, /lid shut/);
  assert.equal(g.balance, 0);
});
test("The opening waits for both and ignores skipped or replayed frames", () => {
  const g = initial("MRT8KX");
  g.ready.A = g.ready.B = g.online.A = g.online.B = true;
  act(g, "A", { op: "start" }, 100);
  act(g, "B", { op: "slide", value: 4 }, 110);
  assert.equal(g.slides.B, 0);
  for (let i = 1; i <= 5; i++) act(g, "A", { op: "slide", value: i }, 200 + i);
  advance(g, 99000);
  assert.equal(g.intro, true);
  assert.equal(g.sampleDue, 0);
  for (let i = 1; i <= 5; i++)
    act(g, "B", { op: "slide", value: i }, 100000 + i);
  assert.equal(g.intro, false);
  assert.equal(g.start, 100005);
  act(g, "A", { op: "slide", value: 1 }, 101000);
  assert.equal(g.start, 100005);
});
