import { Box3, Vector3 } from "three";
import {
  cableAt,
  floorAt,
  camps,
  rocks,
  ruins,
  flags,
  tunnelAxis,
  width,
  sign,
  exitZ,
} from "./terrain";
import type { Game, Deck } from "./game";

export const bulkheadClosed = (g: Game) =>
  !!g.wake && (!g.shared || !!g.sealed);
export const stairsClosed = (g: Game) => !!g.wake && !g.clear;
type Obstacle = {
  name: string;
  box: Box3;
  active?: (g: Game) => boolean;
  cover: boolean;
};
export const radius = 0.38;
const bin = (x: number, z: number) =>
  Math.floor(x / 4) * 100 + Math.floor(z / 4);
// Grounded movement in a height field. Each solid has a footprint, elevation and effective height.
export class CollisionWorld {
  readonly solids: Obstacle[] = [];
  private cells = new Map<number, Obstacle[]>();
  constructor(readonly deck: Deck) {
    const block = (
      name: string,
      x: number,
      z: number,
      w: number,
      d: number,
      h = 2.7,
      active?: (g: Game) => boolean,
      cover = false,
    ) => {
      const y = floorAt(x, z);
      const o = {
        name,
        box: new Box3(
          new Vector3(x - w / 2, y, z - d / 2),
          new Vector3(x + w / 2, y + h, z + d / 2),
        ),
        active,
        cover,
      };
      this.solids.push(o);
      for (
        let i = Math.floor((x - w / 2 - 0.55) / 4);
        i <= Math.floor((x + w / 2 + 0.55) / 4);
        i++
      )
        for (
          let j = Math.floor((z - d / 2 - 0.55) / 4);
          j <= Math.floor((z + d / 2 + 0.55) / 4);
          j++
        ) {
          const key = i * 100 + j;
          if (!this.cells.has(key)) this.cells.set(key, []);
          this.cells.get(key)!.push(o);
        }
    };
    block("wheelhouse", 0, -2, 9.6, 0.16);
    block("bridge instruments", 0, -0.923, 8.32, 1.19, 1.77);
    block("tree", -4, 3.28, 1.12, 1.12);
    block("desk", -2.46, 3.44, 1.7, 0.82, 1.4);
    block("cabinet", 3.83, 3.47, 1.18, 0.83, 1.45);
    block("bridge aft", -2.9, 4, 3.8, 0.16);
    block("galley jamb", 1.37, 4, 0.74, 0.16);
    block("galley jamb", 3.98, 4, 1.64, 0.16);
    block("galley partition", 1.112, 5.98, 0.114, 3.96);
    block("galley", 4.8, 5.98, 0.14, 4);
    block("galley", 2.96, 7.88, 3.7, 0.14);
    block("bunks", 4.24, 6.5, 0.86, 2.31, 2.25);
    block("table", 1.62, 5.86, 0.9, 1.96, 1.02);
    block("locker", 3.26, 7.51, 0.74, 0.63, 2.13);
    block("range", 1.72, 7.43, 1.14, 0.75, 1.18);
    block("bulkhead", 0, 13, 3, 0.18, 2.65, bulkheadClosed);
    for (const s of [-1, 1]) {
      block("glass", s * 4.8, 1, 0.15, 6);
      for (const z of [6, 18])
        block("stair rail", s * 0.965, z, 0.21, 4.12, 2.4);
      for (const z of [8, 16]) block("landing jamb", 1.28 * s, z, 0.57, 0.12);
      block(
        "stair shutter",
        0,
        s === 1 ? 4 : 20,
        1.94,
        0.13,
        2.55,
        stairsClosed,
      );

      const m = s < 0 ? 9.6 : 14.65,
        ez = s > 0 ? 10 : 15;
      for (const [a, b] of [
        [8, s < 0 ? 8.75 : 9],
        [s < 0 ? 10.45 : 11, s < 0 ? 14 : 13.8],
        [s < 0 ? 16 : 15.5, 16],
      ])
        if (b > a) block("corridor", s * 1.56, (a + b) / 2, 0.19, b - a);
      for (const k of [-1, 1])
        block("annex wall", s * 3.64, m + 1.32 * k, 4.23, 0.15);
      block("annex bench", s * 5.36, m, 0.86, 2.63, 1.91);
      block(
        "airlock",
        s * 1.56,
        ez,
        0.19,
        2,
        2.67,
        (g) => !g.hatch[s === 1 ? "A" : "B"],
      );
      block("deck edge", s * 1.56, ez - 1.57, 0.11, 1.15);
      block("deck edge", s * 1.56, ez + 1.57, 0.11, 1.15);
      for (const k of [-1, 1]) {
        block("deck rail", 4.8 * s, ez + 2.12 * k, 6.5, 0.09, 1);
        block("floodlight", 6.56 * s, ez + 1.87 * k, 0.21, 0.21);
        block("ramp jamb", s * 8, ez + 1.52 * k, 0.08, 1.19, 1);
        block("gangway", 11.5 * s, ez + 0.927 * k, 7, 0.1, 1);
      }
      block("mast", 3.35 * s, ez + 1.7, 0.31, 0.31);
      block("engine room", s * 2.9, 20, 3.8, 0.2);
      block("side wall", 4.8 * s, 24, 0.2, 8.4);
      for (let i = 0; i < 4; i++)
        block("duct", s * 4.32, 21 + 1.83 * i, 0.7, 0.7);
    }
    block("bunk", 1.26, 11.91, 0.6, 1.68, 1.22);
    block("books", -3.09, 8.57, 1.98, 0.56, 2);
    block("charts", -3.16, 10.71, 2.64, 0.31, 1.98);
    block("cart", 3.2, 13.65, 0.63, 1.04, 1.15);
    block("extinguisher", 1.31, 8.58, 0.32, 0.32, 0.88);
    block("stern", 0, 28.3, 9.8, 0.22);
    block("generator", 2.41, 27.73, 1.15, 0.76, 1.1);
    block("crate", -3.98, 20.74, 1.16, 1.06, 0.87);
    block("extinguisher", -4.44, 26.76, 0.4, 0.37, 1);
    block("diesel and guard", 2.33, 24, 2.68, 5.02, 2.2);
    block("scope", -3.59, 22.38, 0.76, 0.85);
    block("air controls", -2, 22.43, 1.53, 0.74, 1.75);
    block("ballast", -2.49, 25.52, 3.66, 0.81, 2.44);
    const d = deck,
      s = sign(d),
      z = exitZ(d);
    const land = (
      id: string,
      r: number,
      q: number,
      w: number,
      b: number,
      h: number,
      c = true,
    ) => block(id, s * r, z + q, w, b, h, undefined, c);
    if (d === "A")
      for (let i = 0; i < 3; i++)
        land(
          "carved marker",
          camps(d)[0][0] + 0.3 + 1.24 * i,
          camps(d)[0][1] - 3.35,
          0.63,
          0.56,
          1.2,
        );
    for (const [r, q, w] of rocks(d)) {
      for (let j = -4; j <= 4; j++)
        land(
          "boulder",
          r,
          q + w * j * 0.244,
          2 * w * Math.sqrt(1.16 - Math.pow(j * 0.23, 2)),
          w * 0.25,
          w * 1.6,
        );
    }
    for (const [r, q, w, b, h] of ruins(d)) land("ruin", r, q, w, b, h);
    for (let j = 24; j < 178; j += 24) {
      const { q, stake } = cableAt(d, j);
      land("cable light", stake, q, 0.09, 0.09, 1.17, false);
    }
    for (const [r, q] of flags(d)) land("marker", r, q, 0.1, 0.1, 1.2, false);
    camps(d).forEach(([r, q], i) => {
      if (i === 2) {
        land("transmitter", r + 0.45, q, 1.56, 1.72, 2);
        return;
      }
      land("shelter", r + 0.84, q, 2.11, 4.15, 2.64);
      land("stove", r - 0.69, q + 1.5, 1.03, 0.96, 1.14);
      land("supply crate", r - 0.55, q - 1.48, 1.04, 1.03, 0.84);
      for (const k of [-1, 1])
        land("canopy", r - 1.35, q + k * 2.12, 0.14, 0.14, 2.61, false);
    });
    for (const k of [-1, 1]) {
      land(
        "observatory crate",
        tunnelAxis(-55) + k * 2.3,
        -53.91,
        1.43,
        1.43,
        1.04,
      );
      land("gate post", 60 + k * 2.58, -13.45, 0.16, 0.16, 2.8, false);
    }
    land("vault", tunnelAxis(-55), -55.55, 6.8, 1.53, 3.5);
    // Piecewise shore and cave boundaries, leaving an uninterrupted 5m mouth at the red cable.
    for (let i = 0; i < 272; i++) {
      const r = 15 + (i + 0.5) / 4;
      for (const k of [-1, 1])
        if (k > 0 || Math.abs(r - 60) > 2.65)
          land("ice lip", r, k * (width(r) - 0.16), 0.255, 0.14, 0.44, false);
    }
    for (let i = 0; i < 160; i++) {
      const q = -15 - i * 0.25;
      for (const k of [-1, 1])
        land(
          "ice wall",
          tunnelAxis(q) + k * (q < -44 ? 3.32 : 2.58),
          q,
          0.25,
          0.27,
          3,
        );
    }
    land("ridge edge", 82.55, 0, 0.13, 6, 0.8, false);
  }
  active(g: Game) {
    return this.solids.filter((o) => !o.active || o.active(g));
  }
  free(g: Game, x: number, z: number, pad = radius) {
    const r = Math.abs(x),
      q = z - exitZ(this.deck);
    // Floor support rejects off-mesh network poses even when they skip the perimeter.
    if (r >= 15) {
      if (!g.hatch[this.deck] || x * sign(this.deck) < 0 || r > 82.6)
        return false;
      if (
        Math.abs(q) > width(r) &&
        !(
          q < -13 &&
          q >= -55 &&
          Math.abs(r - tunnelAxis(q)) < (q < -44 ? 3.32 : 2.58)
        )
      )
        return false;
    } else if (
      z < -2 ||
      z > 28.25 ||
      (r > 4.8 &&
        !(z > 8 && z < 16 && r < 5.76) &&
        !(
          x * sign(this.deck) > 0 &&
          g.hatch[this.deck] &&
          Math.abs(q) < (r < 8 ? 2.16 : 0.99)
        ))
    )
      return false;
    for (const o of this.cells.get(bin(x, z)) ?? []) {
      const { min: a, max: b } = o.box;
      if (
        x > a.x - pad &&
        x < b.x + pad &&
        z > a.z - pad &&
        z < b.z + pad &&
        (!o.active || o.active(g))
      )
        return false;
    }
    return true;
  }
  move(g: Game, x: number, z: number, dx: number, dz: number, pad = radius) {
    const steps = Math.max(
      1,
      Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.09),
    );
    for (let i = 0; i < steps; i++) {
      const a = x + dx / steps,
        b = z + dz / steps;
      if (this.free(g, a, z, pad)) x = a;
      if (this.free(g, x, b, pad)) z = b;
    }
    return [x, z];
  }
  // One network update can include several render frames and a slide around a corner.
  acceptPose(g: Game, x: number, z: number, a: number, b: number) {
    if (this.sweep(g, x, z, a, b)) return true;
    if (Math.hypot(a - x, b - z) > 1.1) return false;
    return (
      (this.sweep(g, x, z, a, z) && this.sweep(g, a, z, a, b)) ||
      (this.sweep(g, x, z, x, b) && this.sweep(g, x, b, a, b))
    );
  }
  sweep(g: Game, x: number, z: number, a: number, b: number) {
    const n = Math.max(1, Math.ceil(Math.hypot(a - x, b - z) / 0.09));
    for (let i = 1; i <= n; i++)
      if (
        !this.free(
          g,
          x + ((a - x) * i) / n,
          z + ((b - z) * i) / n,
          radius - 0.009,
        )
      )
        return false;
    return true;
  }
  cover(x: number, z: number, a: number, b: number, crouched: boolean) {
    const n = Math.ceil(Math.hypot(a - x, b - z) / 0.14);
    for (let i = 1; i < n; i++) {
      const px = x + ((a - x) * i) / n,
        pz = z + ((b - z) * i) / n;
      for (const o of this.cells.get(bin(px, pz)) ?? []) {
        const { min, max } = o.box;
        if (
          o.cover &&
          max.y - min.y > (crouched ? 0.73 : 1.52) &&
          px > min.x &&
          px < max.x &&
          pz > min.z &&
          pz < max.z
        )
          return true;
      }
    }
    return false;
  }
}
export const worlds = {
  A: new CollisionWorld("A"),
  B: new CollisionWorld("B"),
};
