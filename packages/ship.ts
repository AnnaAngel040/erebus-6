import type { Deck, Game } from "./game";
import { worlds } from "./collision";
import { sign, exitZ, camps, tunnelAxis } from "./terrain";
import { found } from "./field";
export { sign, exitZ, floorAt, zone } from "./terrain";
export const walk = (g: Game, d: Deck, x: number, z: number) =>
  worlds[d].free(g, x, z);
export const near = (g: Game, d: Deck, x: number, z: number, r = 2.3) =>
  Math.hypot(g.pose[d][0] - x, g.pose[d][1] - z) < r;
export function waypoint(g: Game, d: Deck): [number, number, string] {
  const b = d === "B",
    [x, z] = g.pose[d],
    s = sign(d),
    ez = exitZ(d);
  if (
    Math.abs(x) > 1.16 &&
    Math.abs(x) < 5.7 &&
    z >= 8 &&
    z <= 16 &&
    ((x < 0 && z < 11) || (x > 0 && z > 13))
  ) {
    const q = x < 0 ? 9.6 : 14.65;
    if (Math.abs(z - q) > 0.55) return [x, q, "Doorway"];
    return [0, q, "Midship"];
  }
  // Navigation for scripted Ellis and the automated traversal tests only.
  if (g.hatch[d] && x * s >= 2) {
    const r = x * s,
      q = z - ez,
      [[a, bq], , [mx, mz]] = camps(d);
    if (r < 15.35) return [s * 15.6, ez, "Cross the gangway"];
    if (!found(g, d) || !g.half[d]) {
      if (b && r < 26.7) return [-27, ez + 2, "Skirt the cliffs"];
      return [s * a, ez + bq, "Survey shelter"];
    }
    if (r < a + 2.5 && Math.abs(q - bq) < 2.6)
      return [s * (a - 2.05), ez, "Around shelter"];
    if (b && g.solo) {
      const [h, j] = camps(d)[1];
      if (r < 44.5) return [-45, ez + 0.7, "Relay guide"];
      if (!g.records[7]) return [-h, ez + j, "Survey shelter"];
      if (q < -1.55 && q > -9 && r < 59)
        return [-(h - 2.16), ez, "Past the relay"];
    }
    if (r < 59.4 && q >= -1.6) return [s * 60, ez, "Trail"];
    if (!g.records[8] && q >= -13) return [s * 60, ez - 14.1, "Tunnel"];
    if (q < -12 && !g.records[8]) {
      const u = Math.max(-55.25, q - 2.9);
      return [s * tunnelAxis(u), ez + u, "Follow the cable"];
    }
    if (q < -1.6 && r < 64 && g.records[8]) {
      const u = Math.min(0, q + 2.9);
      return [s * (u < -14 ? tunnelAxis(u) : 60), ez + u, "Back to the shelf"];
    }
    return [s * mx, ez + mz, "Radio mast"];
  }
  let goal: [number, number, string] = b
    ? [-2, 22.57, "Engine controls"]
    : [-1.5, -0.64, "Power cabinet"];
  if (g.balance === 2)
    goal = g.hatch[d]
      ? [s * 14, ez, b ? "Stern gangway" : "Bow gangway"]
      : [s * 1.52, ez, "Main deck exit"];
  else if (g.leg === 1)
    goal = b ? [-2.2, 25.55, "Ballast valves"] : [1.52, -0.64, "Hull pressure"];
  else if (g.shared)
    goal = !g.met
      ? [0, b ? 12.5 : 13.5, "Meet in midship"]
      : b
        ? [3.21, -0.64, "Helm"]
        : [-3.1, -0.64, "Radar"];
  else if (g.comms)
    goal = b ? [-3.62, 22.52, "Mast scope"] : [0, -0.64, "Chart table"];
  else if (!g.wake && !g.checked[d])
    goal = b ? [-2, 22.57, "Sample check"] : [-1.5, -0.64, "Sample check"];
  const [tx, tz, name] = goal;
  if (Math.abs(x) > 1.95 && g.hatch[d] && z >= 8 && z <= 16) return goal;
  if (z < 4 && tz > 4 && Math.abs(x) > 0.58) return [0, 3.35, "Rear stairs"];
  if (z >= 20 && tz < 20 && Math.abs(x) > 0.56) return [0, z, "Center aisle"];
  if (tz > 25 && z < 26.72 && z >= 20) return [0, 27.18, "Past the engine"];
  if (z <= 20.35 && tz > 20) return [0, 20.6, "Engineering stairs"];
  if (z < 8 && tz > 8) return [0, 8.3, "Down to midship"];
  if (z > 16 && tz < 16) return [0, 15.7, "Up to midship"];
  if (z >= 3.94 && tz < 4) return [0, 3.2, "Bridge stairs"];
  if (tz > 20 && tz < 25 && (z < 23.86 || z > 24.36) && x > -0.78)
    return [0, 24.1, "Engine aisle"];
  if (tz > 20 && tz < 25 && x > -0.78) return [-2, 24.1, name];
  if (tz === -0.64 && Math.abs(x - tx) > 0.15) return [tx, 1.06, "Line up"];
  if (tz > 20 && (tz > 25 || x < -0.78) && Math.abs(x - tx) > 0.15)
    return [tx, tz > 25 ? 27.25 : 24.22, "Line up"];
  if (name === "Main deck exit" && Math.abs(z - tz) > 0.17)
    return [0, tz, "Landing"];
  if (g.hatch[d] && Math.abs(z - ez) > 0.55) return [0, ez, "Exit landing"];
  return [tx, tz, name];
}

export function guide(g: Game, d: Deck) {
  const [x, z] = g.pose[d],
    [a, b, name] = waypoint(g, d);
  const distance = Math.hypot(x - a, z - b);
  const stop =
    name === "Follow the cable" && b < exitZ(d) - 55
      ? 1.56
      : name === "Survey shelter" || name === "Radio mast"
        ? 1.45
        : name === "Landing" || name === "Line up"
          ? 0.06
          : name === "Main deck exit"
            ? 1.04
            : b === -0.64 || b === 22.57 || b === 22.52 || b === 25.55
              ? 1.56
              : 0.18;
  return {
    name,
    distance,
    yaw: Math.atan2(x - a, z - b),
    step: Math.max(0, distance - stop),
  };
}
