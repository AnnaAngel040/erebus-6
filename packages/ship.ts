import { fieldHeight, onIce, found, tunnelAxis } from "./field";
import type { Deck, Game } from "./game";
export const sign = (d: Deck) => (d === "A" ? 1 : -1);
export const exitZ = (d: Deck) => (d === "A" ? 10 : 15);
export const floorAt = (x: number, z: number) =>
  Math.abs(x) >= 15
    ? fieldHeight(Math.abs(x), z - (x > 0 ? 10 : 15))
    : -2.6 *
        (Math.min(1, Math.max(0, (z - 4) / 4)) +
          Math.min(1, Math.max(0, (z - 16) / 4))) -
      Math.max(0, Math.abs(x) - 8) * 0.18;
export const zone = (x: number, z: number) =>
  Math.abs(x) >= 15
    ? z < (x > 0 ? -6 : -1)
      ? "BREACH 04 • TIDE TUNNEL"
      : "THE ICE WALL"
    : x < -1.65 && z >= 8 && z < 11
      ? "CHART ARCHIVE"
      : x > 1.65 && z > 13 && z <= 16
        ? "SAMPLE LAB"
        : Math.abs(x) > 1.65 && z >= 8 && z <= 16
          ? Math.abs(x) > 8
            ? "GANGWAY"
            : "WEATHER DECK"
          : z < 4
            ? "BRIDGE"
            : z < 8
              ? "UPPER STAIRS"
              : z <= 16
                ? "MIDSHIP"
                : z < 20
                  ? "LOWER STAIRS"
                  : "ENGINEERING";
export function walk(g: Game, d: Deck, x: number, z: number) {
  const r = Math.abs(x);
  if (r >= 15) return !!g.hatch[d] && x * sign(d) > 0 && onIce(r, z - exitZ(d));
  if (z < 0.03 || z > 27.8) return false;
  if (!g.clear && g.wake && z >= 4 && z < 20.55) return false;
  if (z < 4) return r < 4.35 && !(x < -3.45 && z > 2.65);
  if (z < 8 || (z > 16 && z < 20)) return r < 0.84 && (!g.wake || !!g.clear);
  if (z <= 16) {
    if ((!g.shared || g.sealed) && (d === "A" ? z > 12.6 : z < 13.4))
      return false;
    if (r <= 1.16) return true;
    if ((x < 0 && z < 11) || (x > 0 && z > 13)) {
      const q = Math.abs(z - (x < 0 ? 9.6 : 14.65));
      return r < 4.99 && (r < 1.89 ? q < 0.7 : q < 1.02);
    }
    const dz = Math.abs(z - exitZ(d));
    if (x * sign(d) < 0 || !g.hatch[d]) return false;
    return r < 2 ? dz < 0.74 : r < 8 ? dz < 1.86 : dz < 0.79;
  }
  if (r > 4.35 || (!g.clear && z < 20.55 && g.wake)) return false;
  if (x > 1.05 && x < 3.75 && z > 21.3 && z < 26.6) return false;
  if (x < -0.67 && ((z > 21.8 && z < 22.95) || (z > 24.85 && z < 25.97)))
    return false;
  return true;
}
export const near = (g: Game, d: Deck, x: number, z: number, r = 2.3) =>
  Math.hypot(g.pose[d][0] - x, g.pose[d][1] - z) < r;
export function waypoint(g: Game, d: Deck): [number, number, string] {
  const b = d === "B",
    [x, z] = g.pose[d],
    s = sign(d),
    ez = exitZ(d);
  if (
    Math.abs(x) > 1.16 &&
    z >= 8 &&
    z <= 16 &&
    ((x < 0 && z < 11) || (x > 0 && z > 13))
  ) {
    const q = x < 0 ? 9.6 : 14.65;
    if (Math.abs(z - q) > 0.55) return [x, q, "Doorway"];
    return [0, q, "Midship"];
  }
  if (g.hatch[d] && x * s >= 2) {
    if (z - ez < -12 && Math.abs(x * s - 60) < 5) {
      const q = z - ez,
        u = g.records[8] ? Math.min(-10, q + 3) : Math.max(-55.25, q - 3);
      return [
        s * tunnelAxis(u),
        ez + u,
        g.records[8] ? "Back to the shelf" : "Follow the cable",
      ];
    }
    if (x * s < 15.35) return [s * 15.6, ez, "Cross the gangway"];
    if (!found(g, d)) return [s * 32, ez - 4, "Survey shelter"];
    if (x * s < 34 && Math.abs(z - ez + 4) < 2.25)
      return [s * 30, ez - 0.6, "Around shelter"];
    if (x * s < 56 && z - ez > 1.68)
      return [s * Math.min(x * s, 50), ez + 1, "Below weather station"];
    return [s * 75, ez, "Radio mast"];
  }
  let goal: [number, number, string] = b
    ? [-2, 22.57, "Engine controls"]
    : [-1.5, -0.64, "Power cabinet"];
  if (g.balance === 3)
    goal = g.hatch[d]
      ? [s * 14, ez, b ? "Stern gangway" : "Bow gangway"]
      : [s * 1.52, ez, "Main deck exit"];
  else if (g.leg === 2)
    goal = b ? [-2.2, 25.55, "Ballast valves"] : [1.52, -0.64, "Hull pressure"];
  else if (g.shared)
    goal = !g.met
      ? [0, b ? 12.5 : 13.5, "Meet in midship"]
      : b
        ? [3.21, -0.64, "Helm"]
        : [-3.1, -0.64, "Radar"];
  else if (g.comms)
    goal = b ? [-3.62, 22.52, "Mast scope"] : [0, -0.64, "Chart table"];
  else if (g.clear && !g.cord[d])
    goal = [-1.35, b ? 14.45 : 11.45, "Cable locker"];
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
  if (
    (name === "Cable locker" || name === "Main deck exit") &&
    Math.abs(z - tz) > 0.17
  )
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
          : name === "Cable locker"
            ? 1.19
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
