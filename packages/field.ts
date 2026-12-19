import type { Game, Deck } from "./game";
import { sign, exitZ } from "./ship";
export const stations = [
  [32, -4],
  [53, 4],
  [75, 0],
] as const;
// Distances are measured out from each side of the ship.
export const ridges = [
  [23, 6, 3],
  [32, 9, 4],
  [43, -9, 4],
  [52, -6, 3.5],
  [62, 11, 4],
  [70, -9, 4],
  [78, 9, 3],
];
export const fieldHeight = (r: number, q: number) =>
  -3.86 +
  Math.min(1, Math.max(0, (r - 15) / 5)) *
    (0.34 * Math.sin(0.21 * r + 0.09 * q) +
      0.18 * Math.cos(q * 0.48) +
      0.11 * Math.sin(r * 0.84 + q * 0.32) +
      0.05 * Math.cos(1.7 * r - q * 0.93) +
      0.28);
export const width = (r: number) =>
  Math.min(16, 1.45 + (r - 15) * 1.22, 1.8 + 1.16 * (83 - r)) +
  0.45 * Math.sin((r - 15) * 0.48);
// The tide tunnel leaves the main trail opposite the weather post.
export const tunnelAxis = (q: number) => 60 + 2.46 * Math.sin((q + 16) * 0.16);
export function onIce(r: number, q: number) {
  if (
    q < -13 &&
    q > -55 &&
    Math.abs(r - tunnelAxis(q)) < (q < -44 ? 3.17 : 2.3)
  )
    return true;
  return (
    r <= 82 &&
    Math.abs(q) < width(r) - 0.48 &&
    !ridges.some(([a, b, w]) => Math.hypot(r - a, q - b) < w * 0.91) &&
    !stations.some(
      ([a, b], i) =>
        Math.abs(q - b) < (i === 2 ? 0.85 : 2.1) &&
        r > a - 0.35 &&
        r < a + (i === 2 ? 1.6 : 2),
    )
  );
}
export const suit = () => ({
  heat: 100,
  torch: false,
  last: 0,
  noise: 0,
  attention: 0,
  hunter: 44,
  offset: 11,
  checkpoint: 0,
  rescue: 0,
  cause: "",
  distract: 0,
  vote: 0,
});
export const area = (g: Game, d: Deck) => {
  const [x, z] = g.pose[d],
    r = Math.abs(x),
    q = z - exitZ(d);
  const camp = stations.findIndex(
    ([a, b]) => Math.hypot(r - a + 1.15, q - b) < 3.25,
  );
  const warm = r < 16 || camp !== -1 || q < -47;
  return { camp, warm, r, q };
};
export const found = (g: Game, d: Deck) => g.records[d === "A" ? 4 : 5];
export function updateField(g: Game, d: Deck, t: number) {
  if (!g.outside[d] || g.end) return;
  const f = g.suit[d],
    dt = f.last ? Math.min(1, (t - f.last) / 1000) : 0;
  if (dt < 0.08 && f.last) return;
  f.last = t;
  if (!g.online.A || !g.online.B) return;
  const { camp, warm, r, q } = area(g, d);
  if (camp >= 0 && camp < 2) f.checkpoint = camp + 1;
  const lured = t - f.distract < 16000;
  const dist = Math.hypot(f.hunter - r, f.offset - q);
  const covered = ridges.some(([a, b, w]) => {
    const k = Math.min(
      1,
      Math.max(
        0,
        ((a - r) * (f.hunter - r) + (b - q) * (f.offset - q)) /
          Math.max(0.01, dist * dist),
      ),
    );
    return (
      Math.hypot(r + k * (f.hunter - r) - a, q + k * (f.offset - q) - b) <
      w * 0.86
    );
  });

  const noticed =
    !lured &&
    !warm &&
    !covered &&
    r > 20 &&
    (f.torch || t < f.noise || dist < 4.3);
  f.attention = Math.min(
    1,
    Math.max(0, f.attention + dt * (noticed ? 0.21 : -0.23)),
  );
  const hunting = !lured && !warm && f.attention > 0.08;
  const target =
    f.offset < -16
      ? tunnelAxis(f.offset)
      : hunting
        ? q < -15
          ? 60
          : r
        : lured
          ? 36
          : 46 + 13 * Math.sin(t * 0.034e-3);
  const sideways = hunting ? q : lured ? -13 : 8 * Math.cos(t * 0.061e-3);
  const move = dt * (hunting ? 1.05 + f.attention * 2.3 : 1.15);
  const step = Math.min(
    1,
    move / Math.max(0.01, Math.hypot(target - f.hunter, sideways - f.offset)),
  );
  const tx = f.hunter + (target - f.hunter) * step,
    tq = f.offset + (sideways - f.offset) * step;
  if (onIce(tx, tq)) {
    f.hunter = tx;
    f.offset = tq;
  } else if (onIce(tx, f.offset)) f.hunter = tx;
  else if (onIce(f.hunter, tq)) f.offset = tq;
  else f.hunter += Math.sign(46 - f.hunter) * Math.min(move, 0.12);
  f.heat = Math.min(100, Math.max(0, f.heat + dt * (warm ? 9 : -1.05)));
  if (f.heat <= 0 || (hunting && dist < 1.7 && f.attention > 0.62)) {
    f.cause = f.heat <= 0 ? "Exposure" : "A Sentinel found you";
    const [a, b] = stations[f.checkpoint - 1] ?? [16, 0];
    g.pose[d] = [sign(d) * (a - 1.5), exitZ(d) + b, (-sign(d) * Math.PI) / 2];
    Object.assign(f, {
      rescue: t,
      heat: 75,
      noise: 0,
      attention: 0,
      torch: false,
      hunter: 46,
      offset: -10,
    });
  }
}
export function investigate(g: Game, d: Deck, id: number, t: number) {
  const [x, z] = g.pose[d],
    s = sign(d);
  if (id === 8) {
    if (
      !g.outside[d] ||
      Math.hypot(x * s - tunnelAxis(-55), z - exitZ(d) + 55.3) > 2.56
    )
      return;
  } else if (id < 4) {
    const [a, b] = [
      [-5.36, 9.6],
      [5.36, 14.65],
      [-3.25, 3.7],
      [3.1, 27.94],
    ][id];
    if (Math.hypot(x - a, z - b) > 2.42 || (id < 2 && Math.abs(x) < 2)) return;
  } else {
    const i = id < 6 ? 0 : 1,
      [a, b] = stations[i];
    if (
      !g.outside[d] ||
      id !== 4 + 2 * i + Number(d === "B") ||
      Math.hypot(x * s - a, z - exitZ(d) - b) > 2.5
    )
      return;
  }
  if (!g.records[id]) g.records[id] = t;
}
export function outcome(g: Game) {
  if (g.suit.A.vote === 2 && g.suit.B.vote === 2)
    return "The receiver goes silent. At dawn two more contractors sign the Christmas watch sheet. Your signatures are still wet.";
  if (g.suit.A.vote !== g.suit.B.vote)
    return "One copy escapes. The other comes back in your own voice, dated a year before the voyage. Both give the same warning. Stay away from the Wall.";
  if (g.records.every(Boolean))
    return "All nine exhibits reach the mainland. In the uncut recording, Jonas reads your names from a relief roster. He signed it eleven years ago.";
  return "Twelve fishing boats acknowledge receipt. Then a thirteenth. Survey 03 asks if you can see the lights on the far side of the mountains.";
}
