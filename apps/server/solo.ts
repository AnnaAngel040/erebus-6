import {
  act,
  route,
  star,
  pressure,
  target,
  type Game,
  type Op,
} from "../../packages/game";
import { guide, walk } from "../../packages/ship";

export function bot(g: Game, t: number) {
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
  if (!g.clear) {
    if (g.awake) doIt("trim", target(g, "B"));
    return;
  }
  if (g.met && t - g.met < 3200) return;
  const a = guide(g, "B");
  const [x, z] = g.pose.B;
  if (a.step > 0.05) {
    const n = Math.min(a.step, dt * 2.8);
    const xx = x - Math.sin(a.yaw) * n,
      zz = z - Math.cos(a.yaw) * n;
    const nx = walk(g, "B", xx, z) ? xx : x;
    g.pose.B = [nx, walk(g, "B", nx, zz) ? zz : z, a.yaw];
    return;
  }
  if (!g.cord.B) doIt("cord");
  else if (!g.comms) doIt("jack", g.good);
  else if (!g.fix) {
    if (t < g.reveal + 4000) return;
    if (!g.moon) doIt("mark", star(g, false));
    else if (!g.sun && t - g.moon > 4500) doIt("mark", star(g, true));
    else if (
      g.sun &&
      t - (g.chat.filter((c) => c.deck === "B").at(-1)?.time || 0) > 11000
    )
      doIt(
        "say",
        undefined,
        "Moon " + star(g, false) + "°. Sun " + star(g, true) + "°.",
      );
  } else if (!g.shared) doIt("board");
  else if (!g.met) return;
  else if (g.leg < 2) {
    if (!g.drift) doIt("drift");
    else if (!g.beam && t - g.drift > 1800) doIt("beam");
    else if (g.report && g.beam && t - g.report > 1300)
      doIt("steer", route(g).safe);
  } else if (g.balance === 3) {
    if (!g.hatch.B) doIt("hatch");
    else if (!g.records[5]) doIt("inspect", 5);
    else if (g.suit.A.vote) doIt("verdict", g.suit.A.vote);
  } else if (g.light && t - g.light > 2000) {
    if (!g.verified) doIt("compare", Number(pressure(g).changed));
    else if (t - g.verified > 1700) doIt("pump", pressure(g).tank);
  }
}
