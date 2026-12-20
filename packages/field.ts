import type { Game, Deck } from "./game";
import { sign, exitZ, camps, tunnelAxis } from "./terrain";
import { worlds } from "./collision";
export const suit = () => ({
  heat: 100,
  battery: 100,
  crouch: false,
  damage: 0,
  torch: false,
  last: 0,
  noise: 0,
  attention: 0,
  lit: 0,
  hunter: 41,
  offset: -1.8,
  checkpoint: 0,
  rescue: 0,
  cause: "",
  distract: 0,
  vote: 0,
  charge: 0,
  trail: 0,
});
export function predatorState(f: ReturnType<typeof suit>, now: number) {
  if (now < f.charge) return "CHARGE";
  if (f.attention > 0.05 || now < f.trail) return "ALERT";
  return "STATUE_IDLE";
}
export function area(g: Game, d: Deck) {
  const [x, z] = g.pose[d],
    r = Math.abs(x),
    q = z - exitZ(d);
  const camp = camps(d).findIndex(
    ([a, b]) => Math.hypot(r - a + 1.15, q - b) < 3.1,
  );
  const warm = r < 16 || camp >= 0 || q < -47;
  return { camp, warm, r, q };
}
export const found = (g: Game, d: Deck) => g.records[d === "A" ? 4 : 5];
export const vaultReady = (g: Game) => !!(g.half.A && g.half.B);
export function updateField(g: Game, d: Deck, t: number) {
  if (!g.outside[d] || g.end) return;
  const f = g.suit[d],
    dt = f.last ? Math.min(0.9, (t - f.last) / 1000) : 0;
  if (f.last && dt < 0.075) return;
  f.last = t;
  if (!g.online.A || !g.online.B || t - f.rescue < 3600) return;
  const { camp, warm, r, q } = area(g, d),
    s = sign(d),
    ez = exitZ(d);
  if (camp >= 0 && camp < 2) f.checkpoint = camp + 1;
  const world = worlds[d],
    dx = (f.hunter - r) * s,
    dz = f.offset - q,
    dist = Math.hypot(dx, dz);
  const covered = world.cover(
    s * r,
    ez + q,
    s * f.hunter,
    ez + f.offset,
    f.crouch,
  );
  const facing =
    -(Math.sin(g.pose[d][2]) * dx + Math.cos(g.pose[d][2]) * dz) /
    Math.max(0.01, dist);
  const lured = !!f.distract && t - f.distract < 16000;
  // Gangway floodlights reveal a hunter behind a guard rail. It cannot pursue until the player steps beyond the railing.
  if (r >= 12 && r < 16) {
    f.attention = f.torch ? 0.62 : 0.16;
    f.charge = f.trail = f.lit = 0;
    return;
  }
  const visible = !lured && !warm && !covered && dist < 23;
  const light = visible && f.torch && facing > 0.86;
  f.lit = light ? f.lit + dt : 0;
  const heard = !lured && !warm && t < f.noise && dist < 26;
  if ((f.lit >= 1.08 || heard) && t >= f.charge) {
    f.charge = t + 5600;
    f.trail = t + 14700;
    f.attention = 1;
  }
  if (lured) {
    f.charge = 0;
    f.trail = 0;
    f.attention = 0;
  }
  const charging = !warm && t < f.charge;
  const tracking = t < f.trail && !lured;
  const notices = visible && (light || (tracking && !f.crouch && dist < 12));
  if (!charging)
    f.attention = Math.max(
      0,
      Math.min(1, f.attention + dt * (notices ? 0.69 : -0.38)),
    );
  const hunting = charging || (!warm && tracking && f.attention > 0.05);
  // A Sentinel at rest stays rooted. The cliff predator paces along the cable.
  const moving = hunting || lured || tracking || d === "B";
  const a = lured
    ? 24
    : hunting
      ? r
      : tracking
        ? r < 46
          ? 41
          : 63
        : 51 + 12 * Math.sin(t * 0.00022);
  const b = lured
    ? 2
    : hunting
      ? q
      : tracking
        ? 0
        : 2.8 * Math.sin(t * 0.00031);
  if (moving) {
    const ta =
      f.offset < -15
        ? tunnelAxis(f.offset + (b > f.offset ? 1 : -1))
        : b < -15
          ? 60
          : a;
    const angle = Math.atan2(b - f.offset, ta - f.hunter);
    const travel = Math.min(
      Math.hypot(ta - f.hunter, b - f.offset),
      dt *
        (charging
          ? 5.95
          : hunting
            ? 3.45
            : lured
              ? 4.1
              : tracking
                ? 1.14
                : 0.65),
    );
    for (const turn of [0, 0.78, -0.78, 1.45, -1.45]) {
      const [x, z] = world.move(
        g,
        s * f.hunter,
        ez + f.offset,
        s * Math.cos(angle + turn) * travel,
        Math.sin(angle + turn) * travel,
        0.32,
      );
      if (Math.hypot(x * s - f.hunter, z - ez - f.offset) < travel * 0.23)
        continue;
      f.hunter = s * x;
      f.offset = z - ez;
      break;
    }
  }
  f.battery = Math.max(
    0,
    Math.min(
      100 - f.damage,
      f.battery + dt * (warm ? 3.7 : f.torch ? -1.34 : 0),
    ),
  );
  if (!f.battery) f.torch = false;
  f.heat = Math.min(
    100,
    Math.max(
      0,
      f.heat + dt * (warm ? 6.2 : f.crouch && covered ? -0.54 : -1.06),
    ),
  );
  if (
    !f.heat ||
    (!covered &&
      hunting &&
      f.attention > 0.38 &&
      Math.hypot(f.hunter - r, f.offset - q) < 1.58)
  ) {
    const [u, v] = camps(d)[f.checkpoint - 1] ?? [16, 0];
    const cause = !f.heat
      ? "Hypothermia"
      : d === "A"
        ? "Sentinel strike"
        : "Coastal predator";
    g.pose[d] = [s * (u - 1.65), ez + v, (-s * Math.PI) / 2];
    Object.assign(f, {
      cause,
      rescue: t,
      damage: Math.min(66, f.damage + 22),
      heat: 24,
      noise: 0,
      lit: 0,
      attention: 0.76,
      charge: 0,
      distract: 0,
      trail: t + 40000,
      battery: 12,
      torch: false,
      crouch: false,
    });
  }
}
export function canInspect(g: Game, d: Deck, id: number) {
  if (!Number.isInteger(id) || id < 0 || id >= 9) return false;
  const [x, z] = g.pose[d],
    s = sign(d);
  if (id === 8) {
    if (
      !vaultReady(g) ||
      !g.outside[d] ||
      Math.hypot(x * s - tunnelAxis(-55), z - exitZ(d) + 55.3) > 3.15
    )
      return;
  } else if (id < 4) {
    if (id !== 0 && !g.comms) return false;
    const [a, b] = [
      [3.26, 7.14],
      [-5.36, 9.6],
      [5.36, 14.65],
      [3.1, 27.94],
    ][id];
    if (
      Math.hypot(x - a, z - b) > 3.15 ||
      ((id === 1 || id === 2) && Math.abs(x) < 2)
    )
      return;
  } else {
    const i = id < 6 ? 0 : 1,
      [a, b] = camps(d)[i];
    if (
      !g.outside[d] ||
      id !== 4 + 2 * i + Number(d === "B") ||
      Math.hypot(x * s - a, z - exitZ(d) - b) > 3.15
    )
      return;
  }
  return true;
}
export function investigate(g: Game, d: Deck, id: number, t: number) {
  if (id < 8 && canInspect(g, d, id) && !g.records[id]) g.records[id] = t;
}
export const reply = (g: Game) =>
  g.suit.A.vote !== g.suit.B.vote
    ? "splitReply"
    : g.suit.A.vote === 2
      ? "sealedReply"
      : g.records.every(Boolean)
        ? "openReply"
        : "fleetReply";
export function outcome(g: Game) {
  switch (reply(g)) {
    case "sealedReply":
      return "Both carriers go quiet. The pumps seal Breach 04. Directorate–6 files the loss of Survey 03 as a weather incident.";
    case "splitReply":
      return "One aerial stays live. A single trawler receives the crossing coordinates before the Directorate jams the channel. Its course changes south.";
    case "openReply":
      return "The global fleet receives all nine files and the warning about the siphon. Ships turn to form a cordon at sixty south. Something breaks the surface inside it.";
    default:
      return "Gaia is on every frequency. Three research ships request a pilot through Sentinel’s Gate. The first reply comes from beneath the ice.";
  }
}
