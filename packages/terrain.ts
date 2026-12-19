import type { Deck } from "./game";
export const sign = (d: Deck) => (d === "A" ? 1 : -1);
export const exitZ = (d: Deck) => (d === "A" ? 10 : 15);
export const camps = (d: Deck): [number, number][] =>
  d === "A"
    ? [
        [32, -4],
        [53, 4],
        [78, 1],
      ]
    : [
        [37, 6],
        [57, -6],
        [80, 2],
      ];
export const rocks = (d: Deck) =>
  d === "A"
    ? [
        [23, 6, 3],
        [32, 10, 3],
        [43, -9, 4],
        [52, -6, 3.5],
        [66, 11, 3],
        [70, -9, 4],
        [78, 9, 2.6],
      ]
    : [
        [23, -6, 2.8],
        [32, -3, 2.8],
        [39, -10, 4.6],
        [47, 6, 4.1],
        [54, 10, 3],
        [68, -4, 3.3],
        [73, 9, 3.5],
        [80, -6, 2],
      ];
// Wall remnants and relay foundations. Renderer, sight tests and player physics share these footprints.
export const ruins = (d: Deck) =>
  d === "A"
    ? [
        [27, -8, 4, 0.45, 1.52],
        [29, -7, 0.45, 2.3, 1.1],
        [39, 4, 5, 0.55, 1.3],
        [42, 6, 0.6, 4, 2.6],
        [51, 9, 6, 0.45, 1.8],
        [68, 4, 2, 0.6, 1.2],
      ]
    : [
        [28, 8, 3, 0.47, 2],
        [29, 6, 0.45, 4, 1.5],
        [41, 10, 6, 0.42, 2.25],
        [44, 8, 0.45, 4, 1.8],
        [54, -11, 5, 0.55, 2.3],
        [63, 6, 0.6, 4, 1.6],
      ];
export const flags = (d: Deck) =>
  d === "A"
    ? [
        [18, 1],
        [24, -1],
        [28, -2],
        [37, -1],
        [44, 1.8],
        [49, 3],
        [59, 1.58],
        [65, -0.7],
        [72, 1.74],
      ]
    : [
        [18, -1],
        [25, 1],
        [30, 4.5],
        [34, 3.9],
        [42, 2],
        [46, -1],
        [52, -4],
        [59, -2],
        [65, 1],
        [73, 2],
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
export const tunnelAxis = (q: number) => 60 + 2.46 * Math.sin((q + 16) * 0.16);

export function cableAt(d: Deck, j: number) {
  const [post, east] = camps(d)[1],
    q = east - (j * (east + 55)) / 177;
  const r =
    q > -15
      ? post -
        1.27 +
        ((tunnelAxis(-15) - post + 1.27) * (east - q)) / (east + 15) +
        0.23 * Math.sin(q)
      : tunnelAxis(q) + 0.33 * Math.sin(q * 0.9);
  return { r, q, stake: q < -16 ? tunnelAxis(q) - 2.15 : r - 0.73 };
}
export function floorAt(x: number, z: number) {
  if (Math.abs(x) >= 15) return fieldHeight(Math.abs(x), z - (x > 0 ? 10 : 15));
  if (x > 1.08 && z < 7.95) return 0;
  return (
    -2.6 *
      (Math.min(1, Math.max(0, (z - 4) / 4)) +
        Math.min(1, Math.max(0, (z - 16) / 4))) -
    Math.max(0, Math.abs(x) - 8) * 0.18
  );
}
export const zone = (x: number, z: number) =>
  Math.abs(x) >= 15
    ? z < (x > 0 ? -6 : -1)
      ? "D–6 OBSERVATORY"
      : x > 0
        ? "SENTINEL MARSH"
        : "LEVIATHAN REACH"
    : x > 1.08 && z >= 4 && z < 7.95
      ? "GALLEY / QUARTERS"
      : x < -1.65 && z >= 8 && z < 11
        ? "CHART & RADIO ARCHIVE"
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
