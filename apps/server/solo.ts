import {
  act,
  frequency,
  readyToMove,
  route,
  star,
  pressure,
  type Game,
  type Op,
} from "../../packages/game";
import { worlds } from "../../packages/collision";
import { guide } from "../../packages/ship";

export function bot(g: Game, t: number) {
  if (!readyToMove(g) || g.end) return;
  if (g.split && g.suit.A.attention > 0.35) act(g, "B", { op: "decoy" }, t);
  if (t - g.botAt < 190 || !g.online.A) return;
  const dt = Math.min(0.9, (t - g.botAt) / 1000);
  g.botAt = t;
  const doIt = (op: Op, value?: number, message?: string) =>
    act(g, "B", { op, value, message }, t);
  if (!g.wake) {
    g.checked.B = g.card.B = true;
    return;
  }
  if (!g.knock) {
    if (t - g.wake > 5400) doIt("knock");
    return;
  }
  if (g.reply > g.knock) doIt("knock");
  if (!g.clear) return;
  if (g.met && t - g.met < 3200) return;
  if (g.half.B && !g.signal.B) doIt("signal");
  const a = guide(g, "B");
  const [x, z] = g.pose.B;
  if (a.step > 0.05) {
    const n = Math.min(a.step, dt * 2.8);
    const xx = x - Math.sin(a.yaw) * n,
      zz = z - Math.cos(a.yaw) * n;
    const [nx, nz] = worlds.B.move(g, x, z, xx - x, zz - z);
    g.pose.B = [nx, nz, a.yaw];
    return;
  }
  if (!g.comms) doIt("resetLine");
  else if (!g.fix) {
    if (t < g.reveal + 4000) return;
    if (!g.moon) doIt("mark", star(g, false));
    else if (!g.sun && t - g.moon > 4500) doIt("mark", star(g, true));
  } else if (!g.shared) doIt("board");
  else if (!g.met) return;
  else if (!g.leg) {
    if (!g.drift) doIt("drift");
    else if (!g.beam && t - g.drift > 1800) doIt("beam");
    else if (g.report && g.beam && t - g.report > 1300)
      doIt("steer", route(g).safe);
  } else if (g.balance === 2) {
    if (!g.hatch.B) doIt("hatch");
    else if (!g.records[5]) doIt("inspect", 5);
    else if (!g.half.B) doIt("takeHalf");
    else if (!g.records[7]) doIt("inspect", 7);
    else if (!g.tuned.B) doIt("tune", frequency(g, "A"));
    else if (!g.records[8]) doIt("engage");
    else if (g.suit.A.vote && !g.suit.B.vote) doIt("verdict", g.suit.A.vote);
  } else if (g.light && t - g.light > 2000) {
    if (t - g.light > 3700) doIt("pump", pressure(g).tank);
  }
}
