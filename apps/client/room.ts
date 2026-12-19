import { finishes } from "./finish";
import {
  stations,
  ridges,
  width,
  fieldHeight,
  tunnelAxis,
} from "../../packages/field";
import { exitZ, sign, floorAt } from "../../packages/ship";
import { partner } from "./Camera";
import { route, pressure } from "../../packages/game";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  target,
  stable,
  failed,
  pad,
  star,
  other,
  type Game,
  type Deck,
} from "../../packages/game";
type Mat = T.Material | string;
export function build(scene: T.Scene, deck: Deck) {
  const B = deck === "B",
    root = new T.Group();
  scene.add(root);
  const surface = finishes(root),
    { prop } = surface;
  const fixed = new Map<
      string,
      { material: T.Material; geos: T.BufferGeometry[] }
    >(),
    materials = new Map<string, T.Material>();
  let seed = 33;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const canvas = (w: number, h: number) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c.getContext("2d")!;
  };
  function tex(c: CanvasRenderingContext2D) {
    const t = new T.CanvasTexture(c.canvas);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const grit = canvas(512, 512);
  for (let i = 0; i < 50000; i++) {
    grit.fillStyle = "rgba(0,0,0," + rnd() * 0.155 + ")";
    grit.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 4, 1 + rnd() * 2);
  }
  for (let i = 0; i < 150; i++) {
    grit.fillStyle = "#29191225";
    grit.fillRect(rnd() * 512, rnd() * 512, rnd() * 48, 1);
  }
  grit.globalCompositeOperation = "destination-over";
  grit.fillStyle = "white";
  grit.fillRect(0, 0, 512, 512);
  const dirt = tex(grit);
  function mat(m: Mat) {
    if (typeof m !== "string") return m;
    if (surface.colors[m]) return surface.colors[m];
    if (!materials.has(m))
      materials.set(
        m,
        new T.MeshStandardMaterial({
          color: m,
          map: dirt,
          metalness: 0.28,
          roughness: 0.69,
          bumpMap: dirt,
          bumpScale: 0.0011,
        }),
      );
    return materials.get(m)!;
  }
  const lit = (color: string) => new T.MeshBasicMaterial({ color });
  const amber = lit("#ffdf8d"),
    red = lit("#ff3114"),
    green = lit("#70ffc4"),
    white = lit("#e4faff"),
    black = "#151e21",
    steel = "#849295",
    cream = "#c6c1aa",
    gold = "#dc982c",
    rust = "#a22e20",
    dark = "#313e41";
  function put(
    geo: T.BufferGeometry,
    m: Mat,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    moving = false,
  ) {
    const material = mat(m),
      mesh = new T.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    if (moving) root.add(mesh);
    else {
      mesh.updateMatrix();
      geo.applyMatrix4(mesh.matrix);
      surface.project(geo, material);
      const sector =
        Math.abs(x) > 14
          ? "ice"
          : z > 19
            ? "engine"
            : z > 4
              ? "passage"
              : "bridge";
      const name = material.uuid + sector;
      if (!fixed.has(name)) fixed.set(name, { material, geos: [] });
      fixed.get(name)!.geos.push(geo.index ? geo.toNonIndexed() : geo);
    }
    return mesh;
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: Mat,
    r = 0,
    rot = 0,
    move = false,
  ) {
    return put(
      r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
      m,
      x,
      y,
      z,
      0,
      0,
      rot,
      move,
    );
  }
  const cyl = (
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    m: Mat,
    axis = "y",
  ) =>
    put(
      new T.CylinderGeometry(r, r, h, 20),
      m,
      x,
      y,
      z,
      axis === "z" ? Math.PI / 2 : 0,
      0,
      axis === "x" ? Math.PI / 2 : 0,
    );
  const ball = (x: number, y: number, z: number, r: number, m: Mat) =>
    put(new T.SphereGeometry(r, 9, 7), m, x, y, z);
  const ring = (
    x: number,
    y: number,
    z: number,
    r: number,
    d: number,
    m: Mat,
  ) => put(new T.TorusGeometry(r, d, 8, 40), m, x, y, z);
  function plate(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg = "#111b1c",
    fg = "#e7e1cc",
  ) {
    const c = canvas(Math.round((96 * w) / h), 96);
    c.fillStyle = bg;
    c.fillRect(0, 0, c.canvas.width, 96);
    c.fillStyle = fg;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "bold 64px monospace";
    c.fillText(text, c.canvas.width / 2, 48, c.canvas.width * 0.92);
    put(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex(c) }),
      x,
      y,
      z,
    );
  }
  const hits: T.Mesh[] = [];
  function hit(
    op: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
  ) {
    const m = box(
      x,
      y,
      z,
      w,
      h,
      0.02,
      new T.MeshBasicMaterial({ visible: false }),
      0,
      0,
      true,
    );
    m.userData.op = op;
    hits.push(m);
  }
  const crew = partner(root, deck, surface),
    P = Math.PI,
    gray = "#68767c",
    navy = "#26444b",
    paint = "#dfd4b6",
    brass = "#b48345",
    wood = "#704433";
  const changes: ((g: Game, t: number, slow: boolean) => void)[] = [];
  const ink = (
    s: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = 0.095,
    bg = "#132225",
    fg = "#ffedc3",
    yaw = 0,
  ) => {
    const c = canvas(640, Math.max(32, Math.round((640 * h) / w)));
    c.fillStyle = bg;
    c.fillRect(0, 0, 640, c.canvas.height);
    c.font = "bold " + c.canvas.height * 0.72 + "px monospace";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = fg;
    c.fillText(s, 320, c.canvas.height * 0.54, 606);
    put(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex(c) }),
      x,
      y,
      z,
      0,
      yaw,
    );
  };
  function live(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    value: (g: Game, t: number) => string,
    yaw = 0,
  ) {
    const c = canvas(640, Math.round((640 * h) / w)),
      map = tex(c);
    put(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map }),
      x,
      y,
      z,
      0,
      yaw,
    );
    let last = "";
    changes.push((g, t) => {
      const s = value(g, t);
      if (last === s) return;
      last = s;
      const H = c.canvas.height;
      c.fillStyle = "#071817";
      c.fillRect(0, 0, 640, H);
      const lines = s.split("|");
      c.font = "bold " + (H * 0.72) / lines.length + "px monospace";
      c.textAlign = "center";
      c.textBaseline = "middle";
      lines.forEach((l, i) => {
        c.fillStyle = i ? "#90f4bd" : "#ffcb86";
        c.fillText(l, 320, ((i + 0.52) * H) / lines.length, 612);
      });
      for (let i = 0; i < H; i += 5) {
        c.fillStyle = "#06101030";
        c.fillRect(0, i, 640, 1);
      }
      map.needsUpdate = true;
    });
  }
  function spot(
    x: number,
    y: number,
    z: number,
    color: number,
    strength: number,
    r = 6,
  ) {
    const l = new T.PointLight(color, strength, r, 1.6);
    l.position.set(x, y, z);
    root.add(l);
    return l;
  }
  const sky = new T.HemisphereLight(0xb5daff, 0x896956, 0.43);
  root.add(sky);
  const warm = spot(-1, 2.45, 1, 0xffbe72, 7),
    bay = spot(-1, -2.65, 24, 0xffb253, 10),
    alarm = spot(-3, -3.55, 26, 0xff250c, 3),
    hall = spot(0, -0.35, 12, 0xffc06d, 6);
  spot(3, 1.87, 0.44, 0x8ec9fd, 3);
  spot(1, -2.75, 21, 0x85dfed, 4);
  const lamp = new T.SpotLight(0xffefd3, 0, 23, 0.54, 0.72, 1.52);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.0002;
  lamp.shadow.normalBias = 0.019;
  root.add(lamp, lamp.target);
  const rail = (x: number, y: number, z: number, L: number, dir = "z") => {
    for (const a of [0.53, 1]) cyl(x, y + a, z, 0.031, L, gold, dir);
    for (let i = -1; i <= 1; i++)
      cyl(
        x + (dir === "x" ? (i * L) / 2 : 0),
        y + 0.49,
        z + (dir === "z" ? (i * L) / 2 : 0),
        0.035,
        1,
        gold,
      );
  };
  const wheel = (x: number, y: number, z: number, r: number, m: Mat = rust) => {
    ring(x, y, z, r, 0.018, m);
    cyl(x, y, z, 0.04, 0.16, steel, "z");
    for (let i = 0; i < 3; i++)
      box(x, y, z, r * 2, 0.021, 0.023, m, 0, (i * P) / 3);
  };
  function key(
    id: string,
    name: string,
    x: number,
    y: number,
    z: number,
    w = 0.36,
    m: Mat = rust,
  ) {
    ink(name, x, y + 0.1, z + 0.01, w, 0.085);
    cyl(x, y - 0.025, z + 0.05, 0.057, 0.1, gray, "z");
    cyl(x, y - 0.025, z + 0.112, 0.042, 0.032, m, "z");
    hit(id, x, y, z + 0.14, w, 0.26);
  }
  const bulb = [lit("#f33926"), lit("#ffcd62"), lit("#73daab")];
  const glass = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.14,
    color: 0xbbd8ea,
    side: T.DoubleSide,
    depthWrite: false,
  });
  // Upper wheelhouse, bowed glazing and brass mullions.
  box(0, -0.125, 1, 9.8, 0.2, 6.3, dark);
  box(0, 3, 1, 10, 0.14, 7, cream);
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 8; j++)
      box(
        i * 0.8 - 4.4,
        -0.026,
        j * 0.75 - 1.62,
        0.795,
        0.05,
        0.745,
        (i + j) % 2 ? "#394041" : "#31393c",
      );
  for (let i = -5; i <= 5; i++) {
    box(i * 0.95, 2.9, 1, 0.063, 0.13, 6.4, gray);
    put(
      new T.BoxGeometry(0.076, 2.15, 0.09),
      cream,
      i * 0.95,
      1.92,
      -2.24,
      -0.21,
    );
    if (i < 5)
      put(
        new T.PlaneGeometry(0.92, 2.02),
        glass,
        (i + 0.5) * 0.95,
        1.95,
        -2.24,
        -0.21,
      );
    for (let j = 0; j < 1; j++)
      box(
        i * 0.95 + rnd() * 0.7 - 0.35,
        2.83,
        -2.415,
        0.045,
        0.03 + rnd() * 0.24,
        0.02,
        glass,
      );
  }
  box(0, 0.47, -2, 9.6, 0.96, 0.14, paint);
  box(0, 0.97, -2, 9.6, 0.067, 0.25, wood);
  for (const s of [-1, 1]) {
    box(s * 4.8, 0.53, 1, 0.14, 1.06, 6, paint);
    box(s * 4.8, 2, 1, 0.06, 2, 6, glass);
    for (let i = -2; i <= 4; i++) box(s * 4.8, 2, i, 0.14, 2, 0.08, cream);
    box(s * 2.9, 1.5, 4, 3.8, 3, 0.16, paint);
    box(s * 2.9, 0.35, 3.9, 3.8, 0.67, 0.06, navy);
    box(s * 2.85, 2.77, 0.84, 2.7, 0.04, 0.19, white);
  }
  for (let i = 0; i < 60; i++) {
    const x = i * 0.157 - 4.65,
      y = 2.7 - 0.2 * Math.abs(Math.sin(x * 1.36));
    box(x, y, -2.11, 0.16, 0.019, 0.02, black);
    ball(x, y - 0.046, -2.11, 0.04, bulb[i % 3]);
  }
  cyl(-4, 0.33, 3.28, 0.23, 0.66, wood);
  for (let i = 0; i < 5; i++)
    put(
      new T.ConeGeometry(0.67 - i * 0.105, 0.85, 18),
      "#154636",
      -4,
      0.78 + i * 0.31,
      3.27,
    );
  for (let i = 0; i < 43; i++) {
    const a = i * 2.4,
      r = 0.57 - i * 0.011;
    ball(
      -4 + Math.cos(a) * r,
      0.54 + i * 0.038,
      3.28 + Math.sin(a) * r,
      0.052,
      bulb[i % 3],
    );
  }
  ball(-4, 2.44, 3.28, 0.097, amber);

  // Switchboard trim and brass mounting screws.
  for (const [x, w] of [
    [-3.1, 1.52],
    [0, 1.44],
    [1.52, 1.45],
    [3.21, 1.72],
  ]) {
    for (const f of [-1, 1]) {
      box(x + f * (w / 2 - 0.07), 1.232, -0.624, 0.021, 0.577, 0.027, steel);
      for (const y of [1.01, 1.46])
        cyl(x + f * (w / 2 - 0.071), y, -0.601, 0.015, 0.034, brass, "z");
    }
    box(x, 0.079, -0.607, w - 0.06, 0.07, 0.032, gray);
  }
  // Steel stairs, landings, cable runs and emergency lighting.
  for (const base of [4, 16]) {
    const y = base === 4 ? 0 : -2.6;
    for (let j = 0; j < 16; j++) {
      const h = y - j * 0.1625,
        z = base + j * 0.25 + 0.125;
      box(0, h - 0.08, z, 2, 0.16, 0.25, gray);
      box(0, h + 0.005, z + 0.111, 2, 0.013, 0.026, gold);
      for (const s of [-1, 1]) {
        box(1.06 * s, h + 1.25, z, 0.12, 3.65, 0.26, navy);
        if (j % 4 === 0) cyl(s * 0.9, h + 0.5, z, 0.027, 1, gold);
      }
    }
    for (const s of [-1, 1])
      put(
        new T.CylinderGeometry(0.04, 0.04, 4.77),
        gold,
        s * 0.9,
        y - 0.25,
        base + 2,
        -0.994,
      );
    put(new T.BoxGeometry(2, 0.12, 4.82), gray, 0, y + 1.7, base + 2, 0.577);
  }
  box(0, 2.7, 4, 2, 0.6, 0.2, navy);
  ink(
    "MIDSHIP   /   ENGINEERING",
    0,
    2.67,
    3.87,
    1.69,
    0.16,
    navy,
    "#ffdd81",
    P,
  );
  box(0, -2.8, 20, 2, 0.52, 0.2, navy);
  ink("MIDSHIP   /   BRIDGE", 0, -2.83, 20.12, 1.68, 0.15);
  for (const z of [8, 16])
    for (const side of [-1, 1])
      box(side * 1.286, -1.29, z, 0.555, 2.72, 0.11, gray);
  box(0, -2.68, 12, 3.2, 0.16, 8, dark);
  box(0, 0.17, 12, 3.2, 0.13, 8, gray);
  for (let i = 0; i < 16; i++) {
    box(0, -2.59, 8.25 + i * 0.5, 2.96, 0.018, 0.49, surface.deck);
    for (const s of [-1, 1])
      box(s * 0.88, -2.57, 8.25 + i * 0.5, 0.042, 0.01, 0.48, gold);
  }
  for (let i = 0; i < 6; i++)
    cyl(-0.9 + i * 0.32, -0.08, 12, 0.087, 8, [steel, navy, rust][i % 3], "z");
  for (const s of [-1, 1]) {
    const z = s === 1 ? 10 : 15;
    for (const [a, b] of [
      [8, z - 1],
      [z + 1, 16],
    ]) {
      const m = s < 0 ? 9.6 : 14.65;
      for (const [u, v] of [
        [a, Math.min(b, m - 0.85)],
        [Math.max(a, m + 0.85), b],
      ])
        if (v > u) box(1.56 * s, -1.24, (u + v) / 2, 0.12, 2.76, v - u, paint);
    }
    for (let i = 8.3; i < 16; i += 1.46) {
      if (Math.abs(i - z) < 1 || Math.abs(i - (s < 0 ? 9.6 : 14.65)) < 0.94)
        continue;
      box(s * 1.45, -1.28, i, 0.105, 2.68, 0.072, gray);
      box(s * 1.35, -0.47, i, 0.155, 0.31, 0.124, amber, 0.05);
      for (let j = -2; j <= 2; j++)
        box(s * 1.34, -0.47 + j * 0.064, i, 0.2, 0.017, 0.16, black);
    }
    for (const u of s === 1 ? [12.55] : [12.26]) {
      cyl(s * 1.45, -1.07, u, 0.309, 0.105, steel, "x");
      cyl(s * 1.38, -1.07, u, 0.269, 0.05, lit("#688b9e"), "x");
      put(
        new T.TorusGeometry(0.257, 0.022, 6, 30),
        cream,
        s * 1.347,
        -1.07,
        u,
        0,
        P / 2,
      );
    }
  }
  const door = box(0, -1.25, 13, 3, 2.65, 0.17, navy, 0.055, 0, true);
  const stripe = box(0, -1.3, 13, 2.94, 0.155, 0.2, gold, 0, 0, true);
  changes.push((g, t) => {
    door.position.x = stripe.position.x =
      g.shared && !g.sealed ? Math.min(3.22, (t - g.shared) * 0.003) : 0;
  });
  for (const s of [-1, 1]) {
    ink(
      "CONTAINMENT   /   06",
      0,
      -0.36,
      13 + s * 0.13,
      1.85,
      0.16,
      black,
      "#ffaf64",
      s === 1 ? 0 : P,
    );
    const z = s === 1 ? 11.45 : 14.45;
    box(-1.39, -1.5, z, 0.32, 2.04, 0.93, navy, 0.033);
    for (let i = 0; i < 4; i++)
      put(
        new T.TorusGeometry(0.23 + i * 0.019, 0.016, 6, 32),
        black,
        -1.19,
        -1.38,
        z,
        0,
        P / 2,
      );
    ink("SPARE CABLE", -1.2, -0.94, z, 0.85, 0.13, brass, "#101815", P / 2);
    hit(s === 1 ? "cordA" : "cordB", -1.13, -1.31, z, 0.3, 1.28);
    hits.at(-1)!.scale.z = 46;
  }
  // Crew bunk recessed against starboard, paper cards and signed log.
  box(1.27, -2.12, 11.91, 0.53, 0.79, 1.65, wood);
  box(1.24, -1.67, 11.91, 0.57, 0.17, 1.67, "#809689", 0.08);
  box(1.25, -1.49, 12.45, 0.47, 0.17, 0.45, cream, 0.07);
  ink(
    "23:38   WATCH LOG",
    1.19,
    -1.18,
    11.71,
    0.69,
    0.15,
    "#ffe1aa",
    "#3b2722",
    -P / 2,
  );
  ink(
    "NOËL   /   6",
    1.19,
    -0.95,
    12.22,
    0.46,
    0.22,
    "#93291d",
    "#ffd398",
    -P / 2,
  );
  hit("log", 1.14, -1.12, 11.97, 0.18, 0.8);
  hits.at(-1)!.scale.z = 65;
  // Machinery bay
  box(0, -5.32, 24, 9.8, 0.2, 8.2, black);
  box(0, -2.05, 24, 9.8, 0.19, 8.2, gray);
  box(0, -5.231, 24, 9.57, 0.058, 8, surface.grate);
  for (let i = -16; i <= 16; i++)
    box(i * 0.3, -5.23, 24, 0.026, 0.046, 8, steel);
  box(0, -3.62, 28.3, 9.8, 3.2, 0.22, navy);
  for (const s of [-1, 1]) {
    box(s * 4.8, -3.63, 24, 0.18, 3.25, 8, navy);
    box(s * 2.9, -3.65, 20, 3.8, 3.1, 0.18, dark);
    for (let i = 0; i < 9; i++) {
      box(s * 4.62, -3.6, 20 + i, 0.15, 3.1, 0.135, gray);
      cyl(
        s * (0.62 + i * 0.38),
        -2.35,
        24,
        0.078 + i * 0.008,
        8,
        [rust, steel, gray][i % 3],
        "z",
      );
    }
    for (let i = 0; i < 4; i++) {
      const z = 21 + i * 1.83;
      cyl(s * 4.32, -3.65, z, 0.315, 3.22, steel);
      for (let j = 0; j < 8; j++)
        cyl(s * 4.32, -4.97 + j * 0.38, z, 0.335, 0.056, gray);
      ink(
        "VENT " + (i + 1),
        s * 3.962,
        -3.65,
        z,
        0.65,
        0.19,
        black,
        "#ffdd83",
        (-s * P) / 2,
      );
      ball(s * 4.1, -2.68, z, 0.087, red);
    }
  }
  box(2.38, -4.47, 24, 1.77, 1.42, 4.35, "#264541", 0.1);
  for (let i = 0; i < 7; i++) {
    const z = 22.16 + i * 0.59;
    box(2.4, -3.63, z, 1.9, 0.32, 0.52, "#497468", 0.068);
    cyl(2.66, -3, z, 0.16, 1.12, steel);
    cyl(1.43, -4.52, z, 0.205, 0.24, gray, "x");
    cyl(1.28, -4.52, z, 0.146, 0.09, black, "x");
    for (let j = 0; j < 4; j++)
      cyl(1.67 + j * 0.3, -3.41, z, 0.052, 0.09, brass);
  }
  cyl(1.38, -3.91, 24, 0.112, 4.28, rust, "z");
  rail(1.03, -5.2, 24, 4.98);
  rail(2.36, -5.2, 26.45, 2.6, "x");
  rail(2.36, -5.2, 21.55, 2.6, "x");
  ink("DIESEL  02", 2.4, -4.14, 26.22, 1, 0.17);
  // Periscope with access rungs and eyepiece.
  cyl(-3.59, -3.7, 22.16, 0.21, 3.04, steel);
  for (let j = 0; j < 9; j++)
    cyl(-3.58, -5 + j * 0.326, 22.42, 0.023, 0.67, gold, "x");
  for (const s of [-1, 1]) cyl(-3.58 + s * 0.32, -3.65, 22.42, 0.026, 3, gold);
  cyl(-3.6, -3.74, 22.5, 0.13, 0.44, black, "z");
  cyl(-3.6, -3.74, 22.74, 0.083, 0.06, lit("#7dd6e4"), "z");
  ink("MAST SCOPE", -3.6, -3.41, 22.56, 0.73, 0.118);
  hit("scope", -3.6, -3.72, 22.81, 0.69, 0.86);
  // Ballast manifold. Each handwheel is a separate control and lamp.
  box(-2.49, -4, 25.3, 3.62, 2.36, 0.32, dark, 0.05);
  for (let i = 0; i < 3; i++) {
    const x = -3.34 + 1.03 * i,
      light = lit("#342627");
    cyl(x, -4, 25.56, 0.107, 2.37, steel);
    for (const y of [-4.88, -4.38, -3.56, -3.12])
      cyl(x, y, 25.56, 0.15, 0.065, gray);
    wheel(x, -4.06, 25.79, 0.255, "#db291a");
    ink("TANK " + (i + 1), x, -3.64, 25.75, 0.74, 0.143);
    ball(x, -3.39, 25.71, 0.094, light);
    ring(x, -4.06, 25.872, 0.06, 0.011, brass);
    cyl(x, -4.06, 25.875, 0.05, 0.02, light, "z");
    hit("tank" + i, x, -4.06, 25.87, 0.76, 0.72);
    changes.push((g, t, slow) =>
      light.color.set(
        g.balance === 3
          ? "#62ffc6"
          : g.light && pressure(g).tank === i
            ? slow || t - g.light > 1250 || Math.sin(t * 0.009) > 0
              ? "#fffab9"
              : "#a67921"
            : "#322e26",
      ),
    );
  }
  live(-2.3, -3.004, 25.73, 2.68, 0.214, (g, t) =>
    g.balance === 3
      ? "PRESSURE SAFE"
      : g.radio
        ? "CALL   " +
          (pressure(g).call + 1) +
          "   /   " +
          (g.light ? "LAMP ON" : "NO LIGHT")
        : "BALLAST  /  3 TANKS",
  );
  key("match", "MATCH", -1.55, -4.69, 25.71, 0.64, green);
  key("mismatch", "MISMATCH", -2.44, -4.69, 25.71, 0.78);

  // Grate edging, numbered service lines and laced conduits.
  for (let i = 0; i < 3; i++) {
    const x = -3.94 + i * 0.21;
    cyl(x, -3.67, 25.09, 0.043, 2.83, [gold, navy, steel][i]);
  }
  for (const s of [-1, 1])
    for (let j = 0; j < 10; j++) {
      box(0.855 * s, -5.187, 20.35 + j * 0.78, 0.059, 0.014, 0.53, brass);
      box(0.87 * s, -2.566, 8.35 + j * 0.78, 0.064, 0.016, 0.51, brass);
    }
  for (const z of [8.55, 11.89, 15.46]) {
    box(0, -0.224, z, 1.68, 0.052, 0.205, white);
    box(0, -0.21, z, 1.9, 0.115, 0.275, gray);
  }
  // Two separate air systems and patch boards.
  for (const b of [false, true]) {
    const x = b ? -2 : -1.5,
      y = b ? -5.2 : 0,
      z = b ? 22.57 : -0.64,
      d = b ? "B" : "A";
    box(x, y + 0.87, z - 0.23, 1.45, 1.74, 0.46, b ? "#83422c" : navy, 0.035);
    for (const side of [-1, 1])
      for (let i = 0; i < 7; i++)
        cyl(
          x + 0.682 * side,
          y + 0.16 + i * 0.235,
          z + 0.01,
          0.012,
          0.024,
          steel,
          "z",
        );
    ink(
      b ? "B   /   ENGINE AIR" : "A   /   CABIN POWER",
      x,
      y + 1.655,
      z + 0.01,
      1.2,
      0.11,
    );
    live(x - 0.21, y + 1.407, z + 0.013, 0.8, 0.287, (g) =>
      !g.wake
        ? (g.checked[d] ? "SAMPLE LOGGED" : "MIDNIGHT SAMPLE") +
          "|24 DEC   /   60° S"
        : g.clear
          ? "JACK " +
            (g.jack[d] || "–") +
            "    PARTNER " +
            (g.jack[other(d)] || "–") +
            "|" +
            (g.comms ? "INTERCOM LIVE" : "MATCH GREEN JACK")
          : g.fan
            ? "CLEAN AIR " +
              Math.floor(g.purge) +
              "%|DIAL " +
              g.trim[d] +
              "  AIM " +
              target(g, d)
            : b
              ? "HALON  /  VENT " + g.trunk + "|RING BELL"
              : "VENT " +
                (g.duct || "–") +
                "|" +
                (g.power ? "ROUTE POWER TO FAN" : "CABIN POWER ON"),
    );
    key("check", "SAMPLE", x + 0.426, y + 1.43, z, 0.32, green);
    const gaugeX = x + 0.405,
      gy = y + 1.045;
    cyl(gaugeX, gy, z + 0.038, 0.167, 0.068, cream, "z");
    ring(gaugeX, gy, z + 0.073, 0.17, 0.014, steel);
    const band = put(
      new T.RingGeometry(0.105, 0.15, 24, 1, P / 2 - 0.365, 0.73),
      lit("#149659"),
      gaugeX,
      gy,
      z + 0.079,
      0,
      0,
      0,
      true,
    );
    const needle = box(
      gaugeX,
      gy,
      z + 0.09,
      0.013,
      0.152,
      0.013,
      black,
      0,
      0,
      true,
    );
    needle.geometry.translate(0, 0.06, 0);
    changes.push((g) => {
      band.rotation.z = (50 - target(g, d)) * 0.0455;
      needle.rotation.z = (50 - g.trim[d]) * 0.0455;
    });
    wheel(x + 0.005, gy, z + 0.125, 0.126);
    hit("trim", x + 0.01, gy, z + 0.176, 0.37, 0.37);
    ink(
      "AIRFLOW DIAL • HOLD GREEN",
      x + 0.23,
      y + 0.81,
      z + 0.018,
      0.77,
      0.075,
    );
    if (b) {
      put(
        new T.CylinderGeometry(0.062, 0.14, 0.192, 24),
        brass,
        x - 0.413,
        gy + 0.03,
        z + 0.123,
      );
      cyl(x - 0.41, gy - 0.136, z + 0.123, 0.014, 0.23, cream);
      ball(x - 0.41, gy - 0.26, z + 0.123, 0.05, rust);
      hit("knock", x - 0.41, gy, z + 0.19, 0.37, 0.46);
    } else {
      key("duct", "VENT 1–4", x - 0.53, gy, z, 0.255, steel);
      key("transfer", "FAN", x - 0.268, gy, z, 0.222, rust);
    }
    for (let i = 1; i <= 3; i++) {
      const xx = x + (i - 1) * 0.21,
        m = lit("#222529");
      ring(xx, y + 0.618, z + 0.038, 0.058, 0.013, brass);
      ball(xx, y + 0.618, z + 0.05, 0.032, m);
      ink("#" + i, xx, y + 0.49, z + 0.016, 0.117, 0.072);
      hit("jack" + i, xx, y + 0.6, z + 0.089, 0.19, 0.235);
      changes.push((g) =>
        m.color.set(
          !g.clear
            ? "#384142"
            : failed(g, d) === i
              ? "#ff2e18"
              : g.jack[d] === i
                ? "#fffabb"
                : "#65ff86",
        ),
      );
    }
    ink(
      "HAPPY CHRISTMAS",
      x - 0.397,
      y + 0.576,
      z + 0.034,
      0.478,
      0.186,
      "#993626",
      "#fff0bb",
    );
    hit("card", x - 0.399, y + 0.556, z + 0.06, 0.5, 0.36);
    for (let k = 0; k < 3; k++) {
      const wire = new T.CatmullRomCurve3([
        new T.Vector3(x - 0.22 + k * 0.115, y + 0.423, z + 0.072),
        new T.Vector3(x - 0.22 + k * 0.115, y + 0.276, z + 0.184),
        new T.Vector3(x - 0.47 + k * 0.119, y + 0.221, z + 0.21),
        new T.Vector3(x - 0.5 + k * 0.12, y + 0.002, z + 0.118),
      ]);
      put(
        new T.TubeGeometry(wire, 22, 0.018, 8, false),
        [black, "#a68148", black][k],
        0,
        0,
        0,
      );
    }
    for (let i = 0; i < 6; i++)
      box(x, y + 0.09 + i * 0.043, z + 0.013, 1.12, 0.016, 0.02, black);
  }
  // Separate chart bench, pressure repeater, radar and pilothouse wheel.
  for (const [x, w] of [
    [-3.1, 1.52],
    [0, 1.44],
    [1.52, 1.45],
    [3.21, 1.72],
  ]) {
    box(x, 0.52, -1, w, 1.04, 0.74, x === 0 ? wood : dark, 0.045);
    box(x, 0.91, -0.88, w + 0.08, 0.077, 1.04, wood, 0.015);
    box(x, 1.23, -0.81, w - 0.08, 0.6, 0.35, x === 0 ? wood : navy, 0.03);
    for (let i = 0; i < 8; i++)
      box(x, 0.15 + i * 0.048, -0.62, w * 0.7, 0.022, 0.036, black);
  }
  live(-0.28, 1.37, -0.62, 0.706, 0.189, (g) => "COURSE  " + pad(g.course));
  key("helm", "COURSE", -0.42, 1.093, -0.616, 0.34, brass);
  key("lock", "LOCK", -0.068, 1.093, -0.616, 0.26);
  for (const [i, s] of [
    "MOON − 180°",
    "+ SUN, THEN ÷ 2",
    "— JONAS / 03",
  ].entries())
    ink(
      s,
      0.367,
      1.396 - i * 0.113,
      -0.605,
      0.516,
      0.113,
      "#eed38e",
      "#273144",
    );
  hit("note", 0.37, 1.27, -0.58, 0.57, 0.46);
  cyl(0.59, 1.036, -0.413, 0.079, 0.168, cream);
  cyl(0.59, 1.123, -0.413, 0.068, 0.008, "#402118");
  ring(0.675, 1.05, -0.41, 0.049, 0.01, cream);
  const lanes = ["LEFT", "CENTER", "RIGHT"];
  live(1.52, 1.363, -0.61, 1.19, 0.22, (g) =>
    g.balance === 3
      ? "GROUNDED   /   12%"
      : g.leg === 2
        ? "AETHER 21% • AZOTH RISING|HIGH PRESSURE  /  TANK " +
          (pressure(g).tank + 1)
        : "HULL PRESSURE|ALL TANKS SAFE",
  );
  key("radio", "SEND CALL", 1.225, 1.075, -0.615, 0.52);
  key("light", "WIRED LAMP", 1.825, 1.075, -0.615, 0.54, amber);
  cyl(-3.51, 1.26, -0.595, 0.228, 0.043, black, "z");
  for (let i = 1; i <= 3; i++)
    ring(-3.51, 1.26, -0.561, i * 0.064, 0.003, green);
  const sweep = box(-3.51, 1.26, -0.544, 0.004, 0.19, 0.01, green, 0, 0, true);
  sweep.geometry.translate(0, 0.09, 0);
  changes.push((g, t) => (sweep.rotation.z = -t * 0.001));
  live(-2.8, 1.37, -0.612, 0.73, 0.16, (g) =>
    g.scan ? "SENTINEL " + lanes[route(g).bird] : "ICE RADAR",
  );
  key("scan", "SCAN ICE", -3, 1.097, -0.62, 0.33, green);
  key("report", "SEND", -2.62, 1.097, -0.62, 0.3, amber);
  wheel(3.72, 1.185, -0.383, 0.27, wood);
  ring(3.72, 1.185, -0.38, 0.244, 0.012, brass);
  live(2.97, 1.405, -0.61, 0.943, 0.21, (g) =>
    g.leg === 2
      ? "ENGINES OFF"
      : "ROCK  " +
        (g.beam ? lanes[route(g).rock] : "–") +
        "|SENTINEL " +
        (g.report ? lanes[route(g).bird] : "–"),
  );
  key("drift", "CUT ENGINES", 2.73, 1.148, -0.607, 0.453);
  key("beam", "SPOTLIGHT", 3.19, 1.148, -0.607, 0.416, amber);
  lanes.forEach((l, i) => {
    key("lane" + i, "", 2.679 + i * 0.368, 0.729, -0.61, 0.34, brass);
    ink(l, 2.679 + i * 0.368, 0.917, -0.347, 0.34, 0.075);
  });
  // Paired airlocks and hinged access ramps.
  for (const d of ["A", "B"] as const) {
    const s = d === "A" ? 1 : -1,
      z = d === "A" ? 10 : 15;
    const hatch = box(
      s * 1.56,
      -1.29,
      z,
      0.19,
      2.67,
      1.99,
      navy,
      0.064,
      0,
      true,
    );
    const port = put(
      new T.CylinderGeometry(0.275, 0.275, 0.24, 32),
      lit("#98b0b4"),
      s * 1.56,
      -1.1,
      z,
      0,
      0,
      P / 2,
      true,
    );
    const status = lit("#ff230e");
    ball(s * 1.341, -0.46, z + 0.83, 0.062, status);
    ink(
      "MAIN DECK EXIT",
      s * 1.379,
      -0.65,
      z,
      1.41,
      0.16,
      black,
      "#ffe2af",
      (-s * P) / 2,
    );
    live(
      s * 1.34,
      -0.805,
      z,
      1.51,
      0.109,
      (g) =>
        g.balance === 3
          ? "EXTERIOR PRESSURE EQUALIZED — MANUAL EXIT UNLOCKED"
          : "SEALED — SUB-ZERO / TRANSIT ACTIVE",
      (-s * P) / 2,
    );
    hit("hatch" + d, s * 1.35, -1.37, z, 0.2, 2.12);
    hits.at(-1)!.scale.z = 95;
    changes.push((g, t) => {
      status.color.set(g.balance === 3 ? "#49ff98" : "#ff4123");
      hatch.position.z = port.position.z =
        z + (g.hatch[d] ? s * Math.min(2, (t - g.hatch[d]) * 0.004) : 0);
    });
    box(s * 4.76, -2.79, z, 6.54, 0.34, 4.42, steel);
    for (let i = 0; i < 12; i++)
      box(
        s * (1.88 + i * 0.53),
        -2.6,
        z,
        0.519,
        0.036,
        4.32,
        i % 3 ? "#a5bdc5" : "#97adb3",
      );
    for (const f of [-1, 1]) {
      rail(s * 4.78, -2.59, z + f * 2.12, 6.43, "x");
      rail(s * 8, -2.59, z + f * 1.59, 1);
      cyl(s * 6.56, -0.79, z + f * 1.87, 0.082, 3.65, steel);
      box(s * 6.56, 1, z + f * 1.87, 0.35, 0.16, 0.31, white);
      for (let i = 0; i <= 7; i++)
        cyl(s * (8 + i), -2.1 - 0.18 * i, z + f * 0.927, 0.03, 1, gold);
      box(
        s * 11.5,
        -2.246,
        z + f * 0.927,
        7.13,
        0.059,
        0.059,
        gold,
        0,
        -s * 0.178,
      );
    }
    box(s * 11.5, -3.298, z, 7.12, 0.141, 2.05, gray, 0, -s * 0.178);
    for (let j = 0; j < 23; j++)
      box(s * (8 + j * 0.307), -2.59 - j * 0.0553, z, 0.056, 0.04, 1.91, steel);
    cyl(s * 3.35, 1.63, z + 1.7, 0.143, 8.32, steel);
    for (let i = 0; i < 4; i++)
      cyl(
        s * 3.35,
        2.67 + i * 0.68,
        z + 1.7,
        0.054,
        2.6 - i * 0.37,
        steel,
        "x",
      );
    spot(s * 6, -0.4, z, 0xccedff, 8, 8);
  }
  // Soft contact falloff around consoles and fittings. Shared atlas for all decals.
  const fall = canvas(128, 128),
    gradient = fall.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.42, "#ffffff87");
  gradient.addColorStop(1, "#ffffff00");
  fall.fillStyle = gradient;
  fall.fillRect(0, 0, 128, 128);
  const pollen = tex(fall),
    shade = new T.MeshBasicMaterial({
      color: 0x060b0d,
      map: pollen,
      opacity: 0.8,
      depthWrite: false,
      transparent: true,
    });
  function contact(x: number, y: number, z: number, w: number, h: number) {
    put(new T.PlaneGeometry(w, h), shade, x, y, z, -P / 2);
  }
  function glow(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    sz: number,
    c: number,
    opacity = 0.42,
  ) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        color: c,
        map: pollen,
        opacity,
        depthWrite: false,
        transparent: true,
        blending: T.AdditiveBlending,
      }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(sz);
    parent.add(sprite);
    return sprite;
  }
  function record(
    id: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    name: string,
  ) {
    const n = Math.sin(yaw),
      m = Math.cos(yaw);
    put(new T.BoxGeometry(0.418, 0.48, 0.04), wood, x, y, z, 0, yaw);
    put(
      new T.BoxGeometry(0.367, 0.43, 0.014),
      cream,
      x + n * 0.03,
      y,
      z + m * 0.03,
      0,
      yaw,
    );
    ink(
      "03    /    " + name,
      x + n * 0.041,
      y + 0.113,
      z + m * 0.041,
      0.316,
      0.059,
      "#803427",
      "#efe2bd",
      yaw,
    );
    for (let j = 0; j < 6; j++)
      put(
        new T.BoxGeometry(0.22 + rnd() * 0.068, 0.006, 0.003),
        dark,
        x + n * 0.042,
        y + 0.04 - j * 0.03,
        z + m * 0.042,
        0,
        yaw,
      );
    put(
      new T.BoxGeometry(0.143, 0.054, 0.027),
      brass,
      x + n * 0.048,
      y + 0.205,
      z + m * 0.048,
      0,
      yaw,
    );
    hit("file" + id, x + n * 0.088, y, z + m * 0.088, 0.72, 0.78);
    hits.at(-1)!.rotation.y = yaw;
  }
  // Chart archive and wet lab, each with a recessed workbench and a clear central aisle.
  for (const s of [-1, 1]) {
    const lab = s > 0,
      z = lab ? 14.65 : 9.6,
      finish = lab ? surface.iron : wood;

    box(s * 3.64, -2.68, z, 4.22, 0.16, 2.65, lab ? surface.grate : wood);
    box(s * 3.64, 0.08, z, 4.22, 0.17, 2.65, gray);
    box(s * 5.71, -1.26, z, 0.14, 2.73, 2.66, paint);
    box(s * 1.5, -0.185, z, 0.18, 0.6, 1.76, navy);
    ink(
      lab ? "SAMPLE LAB" : "CHART ARCHIVE",
      s * 1.4,
      -0.337,
      z,
      1.22,
      0.13,
      black,
      "#fbe6b9",
      (-s * P) / 2,
    );
    for (const k of [-1, 1]) {
      box(s * 3.63, -1.29, z + k * 1.32, 4.17, 2.71, 0.112, lab ? gray : paint);
      box(
        s * 3.65,
        -1.92,
        z + k * 1.25,
        4.15,
        1.31,
        0.041,
        lab ? surface.green : navy,
      );
      box(s * 1.58, -1.25, z + k * 0.865, 0.183, 2.73, 0.105, steel);
      box(s * 1.56, -1.28, z + k * 1.086, 0.14, 2.76, 0.45, paint);
      for (let i = 0; i < 3; i++)
        cyl(
          s * 3.66,
          -0.12 - i * 0.115,
          z + k * 1.137,
          0.046,
          4.12,
          i === 1 ? rust : steel,
          "x",
        );
    }
    box(s * 5.37, -2.11, z, 0.66, 0.97, 2.42, finish, 0.027);
    box(s * 5.355, -1.62, z, 0.77, 0.055, 2.46, steel, 0.014);
    box(s * 5.55, -1.13, z, 0.28, 0.94, 1.01, navy);
    record(
      lab ? 1 : 0,
      s * 5.39,
      -1.06,
      z,
      (-s * P) / 2,
      lab ? "CORE 12" : "DEPTHS",
    );
    prop("hanging_industrial_lamp", s * 3.94, -0.46, z, 0.46, 0, root, true);
    spot(s * 4, -0.61, z, lab ? 0x8ddaf3 : 0xffb974, 6, 4);
    glow(root, s * 3.94, -0.5, z, 0.89, lab ? 0x8edbff : 0xffb570);
    contact(s * 5.08, -2.59, z, 2.1, 3.3);
    if (lab) {
      prop(
        "industrial_microscope",
        5.24,
        -1.59,
        z + 0.83,
        0.51,
        -P / 2,
        root,
        true,
      );
      prop("industrial_storage_cart", 3.2, -2.6, z - 1, 0.94, P / 2);
      for (let i = 0; i < 4; i++) {
        cyl(5.23, -1.39, z - 0.58 - i * 0.16, 0.052, 0.39, "#829c99");
        cyl(5.23, -1.192, z - 0.58 - i * 0.16, 0.059, 0.032, brass);
        cyl(5.23, -1.4, z - 0.58 - i * 0.16, 0.055, 0.069, cream);
      }
    } else {
      prop("wooden_bookshelf_worn", -3.09, -2.6, z - 1.08, 1.97, 0, root, true);
      prop("desk_lamp_arm_01", -5.27, -1.59, z + 0.83, 0.65, P / 2, root, true);
      prop("office_notepads", -5.19, -1.59, z - 0.65, 0.46, -0.38);
      for (let j = 0; j < 3; j++) {
        box(-3.16, -1.98 + 0.55 * j, z + 1.113, 2.59, 0.042, 0.27, wood);
        for (let i = 0; i < 3; i++)
          cyl(
            -3.14 + (i - 1) * 0.78,
            -1.86 + 0.55 * j,
            z + 1.11,
            0.104,
            0.71,
            i % 2 ? cream : wood,
            "x",
          );
        for (let i = 0; i < 13; i++) {
          const h = 0.271 + rnd() * 0.067;
          box(
            -3.65 + i * 0.088,
            -2.25 + 0.37 * j + h / 2,
            z - 0.914,
            0.081,
            h,
            0.265,
            [wood, navy, cream, rust][(i + j) % 4],
            0.005,
          );
        }
      }
    }
  }
  prop(
    "korean_fire_extinguisher_01",
    1.31,
    -2.58,
    8.58,
    0.69,
    -1.36,
    root,
    true,
  );
  prop("fire_alarm", -0.84, -0.58, 12.93, 0.235, P);
  prop("industrial_caged_sconce", -0.86, -0.8, 8.35, 0.34, 1.57, root, true);
  prop("drawer_cabinet", 3.83, 0, 3.47, 1.17, P);
  prop("metal_office_desk", -2.46, 0, 3.44, 1.64, P);
  record(2, -3.04, 1.25, 3.75, P, "GALLEY");
  record(3, 3.11, -3.96, 28.072, P, "DOORS");
  prop("desk_lamp_arm_01", -2.05, 0.79, 3.45, 0.62, -2.78, root, true);
  prop("office_notepads", -2.61, 0.79, 3.3, 0.37, -0.2);
  prop(
    "korean_fire_extinguisher_01",
    -4.44,
    -5.19,
    26.76,
    0.72,
    P / 2,
    root,
    true,
  );
  prop("portable_generator", 2.41, -5.2, 27.73, 1.14, P);
  prop("old_military_crate", -3.98, -5.2, 20.74, 0.95, 0.33);
  for (const s of [-1, 1]) {
    prop("hanging_industrial_lamp", s * 2.45, 2.315, 0.72, 0.57, 0, root, true);
    prop("industrial_caged_sconce", s * 3, -2.82, 27.94, 0.45, P, root, true);
    glow(root, s * 2.45, 2.328, 0.72, 1.3, s > 0 ? 0xb0ddff : 0xffc27c, 0.29);
    glow(root, s * 3, -2.69, 27.81, 0.8, 0xff6435, 0.42);
    for (let i = 0; i < 9; i++) {
      const z = 20.52 + i * 0.89;
      for (let j = 0; j < 4; j++)
        cyl(
          s * (0.77 + j * 0.38),
          -2.35,
          z,
          0.109 + j * 0.009,
          0.045,
          brass,
          "z",
        );
      box(s * 3.4, -2.49, z, 2.67, 0.139, 0.092, navy);
    }
  }
  for (let i = -4; i <= 4; i++) {
    contact(i, 0.006, -0.47, 2.66, 1.65);
    const x = i * 0.95;
    if (i % 2 === 0) {
      box(x, 2.78, -2.231, 0.234, 0.133, 0.183, black, 0.015);
      box(x + 0.134, 2.25, -2.142, 0.023, 1.06, 0.018, black, 0, 0.255);
      box(x + 0.287, 1.784, -2.033, 0.77, 0.034, 0.022, black, 0, 0.33);
    }
    box(x, 2.77, 2.9, 0.087, 0.088, 2.15, steel);
    for (const s of [-1, 1])
      box(x + s * 0.29, 2.89, 1, 0.026, 0.023, 5.77, steel);
  }
  // Dedicated instruments. The gaskets, knurled mounts and recesses keep faces readable at an angle.
  const clockface = canvas(256, 256);
  clockface.fillStyle = "#dccca5";
  clockface.fillRect(0, 0, 256, 256);
  clockface.translate(128, 128);
  for (let j = 0; j < 60; j++) {
    clockface.rotate(P / 30);
    clockface.fillStyle = j > 42 && j < 52 ? "#8a251d" : "#241f1a";
    clockface.fillRect(-1, -107, j % 5 ? 2 : 5, j % 5 ? 11 : 22);
  }
  clockface.font = "bold 24px monospace";
  clockface.fillText("BAR", -22, 65);
  const dialFace = new T.MeshStandardMaterial({
    map: tex(clockface),
    roughness: 0.43,
  });
  function gauge(x: number, y: number, z: number, r: number, n: number) {
    cyl(x, y, z, r, 0.079, black, "z");
    ring(x, y, z + 0.043, r * 0.9, 0.011, steel);
    put(new T.CircleGeometry(r * 0.846, 40), dialFace, x, y, z + 0.047);
    box(x, y, z + 0.051, 0.007, r * 1.28, 0.006, black, 0, n);
    cyl(x, y, z + 0.06, 0.011, 0.019, rust, "z");
  }
  for (let i = 0; i < 3; i++) {
    const x = 1.163 + i * 0.357;
    box(x, 1.65, -0.873, 0.368, 0.288, 0.369, dark, 0.018);
    gauge(x, 1.656, -0.687, 0.111, i * 0.64 - 0.48);
    gauge(-3.04 + i * 0.412, -3.343, 22.4, 0.133, 0.45 + i * 0.69);
  }
  for (let i = 0; i < 2; i++) {
    box(-3.37, 1.65 + i * 0.112, -0.843, 0.835, 0.111, 0.373, navy, 0.012);
    for (let j = 0; j < 8; j++)
      cyl(
        -3.68 + 0.09 * j,
        1.65 + i * 0.112,
        -0.641,
        0.025,
        0.053,
        j === i ? amber : black,
        "z",
      );
  }
  for (const x of [-3.1, 0, 1.52, 3.21]) {
    box(x, 0.545, -0.612, 1.26, 0.57, 0.048, x === 0 ? wood : navy, 0.016);
    for (const a of [-1, 1]) {
      cyl(x + a * 0.51, 0.52, -0.539, 0.029, 0.12, brass, "z");
      box(x + a * 0.55, 0.36, -0.568, 0.097, 0.028, 0.051, gray);
    }
    if (x !== 3.21)
      for (let i = 0; i < 12; i++) {
        const u = x - 0.442 + 0.08 * i;
        box(u, 0.624, -0.571, 0.056, 0.11, 0.061, black, 0.005);
        box(
          u,
          0.623,
          -0.524,
          0.037,
          0.055,
          0.044,
          i % 4 === 0 ? rust : gray,
          0.007,
          (i % 3) * 0.15,
        );
        ball(u, 0.749, -0.568, 0.013, i % 7 === 0 ? amber : steel);
      }
  }
  for (let i = 0; i < 6; i++) {
    const z = 22.245 + i * 0.59;
    for (let k = 0; k < 2; k++) {
      const x = 1.56 + k * 1.15;
      put(
        new T.TubeGeometry(
          new T.CatmullRomCurve3([
            new T.Vector3(x, -3.5, z),
            new T.Vector3(x, -3.17, z + 0.04),
            new T.Vector3(x + 0.19, -3.13, z + 0.05),
            new T.Vector3(x + 0.24, -3.47, z + 0.08),
          ]),
          14,
          0.041,
          8,
          false,
        ),
        i % 2 ? brass : steel,
        0,
        0,
        0,
      );
    }
  }

  // Seascape anchored to the vessel. Swells use a continuous displaced mesh.
  const oceanGeo = new T.PlaneGeometry(180, 180, 115, 115);
  oceanGeo.rotateX(-P / 2);
  const sea = put(
    oceanGeo,
    new T.MeshStandardMaterial({
      color: "#14354b",
      roughness: 0.38,
      flatShading: false,
      normalMap: surface.texture("blue_metal_plate", true),
      normalScale: new T.Vector2(0.37, 0.37),
    }),
    0,
    -4.67,
    8,
    0,
    0,
    0,
    true,
  );
  surface.project(oceanGeo, surface.ice);
  const seaPos = oceanGeo.attributes.position;
  for (let j = 0; j < seaPos.count; j++)
    if (Math.abs(seaPos.getX(j)) < 5.7 && seaPos.getZ(j) > 10)
      seaPos.setY(j, -3);
  const fill = new T.DirectionalLight(0xffddb0, 1.35);
  fill.position.set(8, 14, -9);
  root.add(fill);
  const skyCanvas = canvas(16, 512),
    grad = skyCanvas.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#010817");
  grad.addColorStop(0.34, "#16304a");
  grad.addColorStop(0.5, "#354d62");
  grad.addColorStop(1, "#101825");
  skyCanvas.fillStyle = grad;
  skyCanvas.fillRect(0, 0, 16, 512);
  const skyMaterial = new T.MeshBasicMaterial({
    map: tex(skyCanvas),
    side: T.BackSide,
    fog: false,
  });
  put(new T.SphereGeometry(139, 32, 16), skyMaterial, 0, 0, 6);
  changes.push((g) =>
    skyMaterial.color.setScalar(g.balance === 3 ? (B ? 0.55 : 4.7) : 1),
  );
  const horizon = new T.Group(),
    gate = new T.Group(),
    marsh = new T.Group();
  root.add(horizon, gate, marsh);
  const shape = (
    parent: T.Object3D,
    geo: T.BufferGeometry,
    m: Mat,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => {
    const mesh = new T.Mesh(geo, mat(m));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  };
  const rock = new T.IcosahedronGeometry(1, 1),
    oval = new T.SphereGeometry(1, 14, 10),
    cone = new T.ConeGeometry(1, 1, 7);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++)
      shape(
        gate,
        rock,
        surface.ice,
        side * (18 + rnd() * 7),
        24,
        -i * 5,
        8,
        58 + rnd() * 14,
        9,
      );
    for (let i = 0; i < 19; i++)
      shape(
        marsh,
        rock,
        "#a0b7c2",
        side * (7 + rnd() * 4),
        -3.9,
        -i * 2,
        3,
        2 + rnd(),
        3,
      );
  }
  function penguin(x: number, z: number) {
    const group = new T.Group();
    marsh.add(group);
    group.position.set(x, 0.42, z);
    const part = (
      m: Mat,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ) => shape(group, oval, m, 0, y, z, w, h, d);
    const hull = new T.LatheGeometry(
      [
        [0, 0],
        [0.36, 0.045],
        [0.47, 0.37],
        [0.49, 0.85],
        [0.475, 1.38],
        [0.375, 1.72],
        [0.237, 2.11],
        [0.29, 2.31],
        [0.25, 2.49],
        [0.1, 2.569],
        [0, 2.58],
      ].map(([a, b]) => new T.Vector2(a, b)),
      36,
    );
    const skin = new T.MeshStandardMaterial({
      color: 0x101920,
      roughness: 0.42,
      normalMap: surface.texture("denim_fabric", true),
    });
    shape(group, hull, skin, 0, 0, 0, 1, 1, 0.89);
    part("#747d73", 1.07, 0.217, 0.344, 0.954, 0.23);
    part("#0c1820", 2.337, 0.056, 0.284, 0.234, 0.264);
    shape(
      group,
      cone,
      "#38291e",
      0,
      2.277,
      0.474,
      0.111,
      0.57,
      0.067,
    ).rotation.x = 1.824;
    for (const s of [-1, 1]) {
      shape(
        group,
        oval,
        black,
        s * 0.495,
        1.08,
        0,
        0.12,
        0.72,
        0.297,
      ).rotation.z = s * 0.157;
      shape(group, oval, amber, s * 0.165, 2.38, 0.273, 0.015, 0.013, 0.013);
      shape(group, oval, black, s * 0.237, 0.06, 0.128, 0.18, 0.09, 0.32);
    }
    return group;
  }
  const bird = penguin(0, -10),
    bird2 = penguin(-7, -14);
  shape(bird, rock, "#adc4ce", 0, -2.15, 0, 2.72, 2.27, 1.95);
  const reef = shape(marsh, rock, gray, 3, -2.81, -9, 1.93, 2, 1.97);
  for (let i = 0; i < 5; i++) {
    const x = (i % 2 ? 1 : -1) * 5.96,
      z = -8 - i * 3;
    shape(marsh, oval, "#716761", x, -0.37, z, 0.157, 0.204, 0.172);
    shape(marsh, cone, "#35434b", x, -0.98, z, 0.348, 1, 0.348);
    for (const side of [-1, 1])
      shape(
        marsh,
        oval,
        "#41383a",
        x + side * 0.23,
        -0.99,
        z,
        0.065,
        0.459,
        0.082,
      );
    for (const s of [-1, 1]) {
      shape(
        marsh,
        oval,
        "#896e63",
        x + s * 0.122,
        -1.68,
        z,
        0.077,
        0.37,
        0.082,
      );
      shape(
        marsh,
        oval,
        "#aa8971",
        x + s * 0.122,
        -2,
        z + 0.077,
        0.08,
        0.05,
        0.166,
      );
    }
  }
  marsh.children.forEach((m) => {
    if (m !== bird && m !== bird2) m.position.y += 2.24;
  });
  const search = spot(0, 1, -9, 0xdaf3ff, 0, 13);

  const sky2 = canvas(1024, 512),
    air = sky2.createLinearGradient(0, 0, 0, 512);
  air.addColorStop(0, B ? "#020611" : "#093753");
  air.addColorStop(0.31, B ? "#102545" : "#4fa5ac");
  air.addColorStop(0.44, B ? "#80a0ac" : "#fff7ce");
  air.addColorStop(0.515, B ? "#345774" : "#d6e3cb");
  air.addColorStop(1, "#081326");
  sky2.fillStyle = air;
  sky2.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 6000; i++) {
    const x = rnd() * 1024,
      y = 140 + rnd() * 96;
    sky2.fillStyle = i % 3 ? "#ffffff08" : "#12314b09";
    sky2.beginPath();
    sky2.ellipse(x, y, 6 + rnd() * 49, rnd() * 4, 0, 0, P * 2);
    sky2.fill();
  }
  for (let i = 1; i < 94; i++) {
    sky2.globalAlpha = 1 - i / 94;
    sky2.drawImage(sky2.canvas, 1023 - i, 0, 1, 512, i - 1, 0, 1, 512);
  }
  sky2.globalAlpha = 1;
  const atlas = tex(sky2),
    night = skyMaterial.map;
  changes.push((g) => {
    skyMaterial.map = g.balance === 3 ? atlas : night;
    skyMaterial.color.setScalar(1);
  });
  const sun = shape(
    horizon,
    oval,
    new T.MeshBasicMaterial({ color: "#fffee4", fog: false }),
    104,
    19,
    0,
    5.4,
    5.4,
    5.4,
  );
  const haze = canvas(128, 128),
    light = haze.createRadialGradient(64, 64, 0, 64, 64, 64);
  light.addColorStop(0, "#fffdbbee");
  light.addColorStop(0.33, "#ffcd7555");
  light.addColorStop(1, "#ffec8a00");
  haze.fillStyle = light;
  haze.fillRect(0, 0, 128, 128);
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map: tex(haze),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  halo.position.copy(sun.position);
  halo.scale.set(38, 38, 1);
  halo.visible = !B;
  horizon.add(halo);
  const wash = spot(-15, 1.6, 15, 0x94edff, 0, 16);
  const spray = spot(17, 3, 10, 0xffdc98, 0, 20);

  const walkers: T.Group[] = [];
  const spume = new T.Group();
  horizon.add(spume);
  for (let i = 0; i < 56; i++) {
    const u = i * 2.41;
    shape(
      spume,
      oval,
      lit("#5c8591"),
      Math.cos(u) * (2.45 + rnd() * 0.4),
      0.31 + rnd() * 0.24,
      Math.sin(u) * 8,
      0.031 + rnd() * 0.054,
      0.043,
      0.15,
    );
  }

  const pines = [0x142f24, 0x1a3d33, 0x243c2b].map(
    (color) => new T.MeshLambertMaterial({ side: T.DoubleSide, color }),
  );
  for (let i = 0; i < 38; i++) {
    const z = i * 2.66 - 40;
    if (!B) {
      shape(
        horizon,
        rock,
        "#4b715d",
        107 + rnd() * 8,
        -5,
        z,
        12,
        6 + rnd() * 9,
        10,
      );
      shape(horizon, rock, "#415c4a", 99, -6, z, 11, 3.2, 9);
      // Irregular wind-swept conifers grow down to the tide line.
      for (let j = 0; j < 4; j++) {
        const x = 95 + rnd() * 11,
          zz = z + rnd() * 3;
        const h = 7 + rnd() * 14;
        const lean = (rnd() - 0.65) * 2.7;
        const start = -3.82;
        const pos: number[] = [];
        const add = (x: number, y: number, z: number) => pos.push(x, y, z);
        for (let k = 0; k < 58; k++) {
          const a = k * 2.4,
            u = 0.21 + 0.78 * (k / 58);
          const length = h * (1 - u) * (0.13 + 0.17 * rnd()) + 0.17;
          const rootX = lean * u,
            dy = h * u;
          for (let v = -2; v <= 2; v++) {
            const angle = a + v * 0.24;
            const delta =
              length * (1.1 - Math.abs(v) * 0.24) * (0.65 + rnd() * 0.43);
            const tipX = rootX + Math.cos(angle) * delta,
              tipZ = Math.sin(angle) * delta;
            const tipY = dy - length * (0.036 + rnd() * 0.43);
            add(rootX, dy + 0.46, 0);
            add(tipX, tipY, tipZ);
            add(
              tipX - Math.sin(angle) * 0.31,
              tipY - 0.45,
              tipZ + Math.cos(angle) * 0.31,
            );
            add(rootX, dy + 0.32, 0);
            add(tipX, tipY, tipZ);
            add(rootX, dy - 0.88, 0);
          }
        }
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        g.computeVertexNormals();
        const tree = shape(horizon, g, pines[j % 3], x, start, zz, 1, 1, 1);
        tree.frustumCulled = true;
        shape(
          horizon,
          cone,
          "#17231e",
          x + lean * 0.46,
          start + h * 0.48,
          zz,
          0.237,
          h,
          0.237,
        ).rotation.z = -lean / h;
      }
    } else {
      const h = 7 + rnd() * 18;

      const peak = new T.CylinderGeometry(0.075 + rnd() * 0.18, 1, 1, 8, 7);
      const vert = peak.attributes.position;
      for (let k = 0; k < vert.count; k++) {
        const u = vert.getY(k) + 0.5;
        const bend = 0.23 * Math.sin(u * 5 + i * 0.8);
        vert.setXYZ(
          k,
          vert.getX(k) + bend,
          vert.getY(k) + 0.05 * Math.sin(k * 15),
          vert.getZ(k) + Math.sin(i) * u * 0.3 + 0.077 * Math.cos(k * 6),
        );
      }
      peak.computeVertexNormals();
      const cliff = shape(
        horizon,
        peak,
        "#0b1620",
        -103 - rnd() * 10,
        h * 0.5 - 5,
        z,
        3 + rnd() * 4,
        h,
        4.5,
      );
      cliff.rotation.x = (rnd() - 0.5) * 0.38;
      shape(horizon, rock, "#121f2b", -98, -3, z, 5, 2 + rnd() * 5, 4.7);
    }
  }
  if (!B)
    for (let i = 0; i < 3; i++) {
      const a = new T.Group();
      walkers.push(a);
      horizon.add(a);
      a.position.set(93 + i, -2.87, 2 + i * 9);
      a.rotation.y = -P / 2;
      a.scale.setScalar(0.88 + i * 0.091);

      shape(
        a,
        new T.CylinderGeometry(1.05, 0.54, 2.54, 6),
        black,
        0,
        4.04,
        0,
        1,
        1,
        1,
      );
      shape(a, cone, black, 0, 5.85, 0.05, 0.53, 1.72, 0.69);
      shape(a, cone, black, 0, 3.12, 0, 1.1, 2.23, 0.92);
      for (const side of [-1, 1]) {
        shape(
          a,
          cone,
          black,
          side * 0.44,
          1.31,
          0,
          0.325,
          3.21,
          0.42,
        ).rotation.z = 0.078 * side;
        shape(a, rock, black, side, 5.09, 0, 0.6, 0.36, 0.56);
        shape(
          a,
          cone,
          black,
          side * 1.23,
          3.66,
          0,
          0.253,
          3.11,
          0.29,
        ).rotation.z = 0.127 * side;
        shape(
          a,
          cone,
          black,
          side * 0.95,
          5.71,
          0,
          0.275,
          1.37,
          0.376,
        ).rotation.z = -0.44 * side;
        shape(
          a,
          new T.CylinderGeometry(0.042, 0.054, 8.29, 6),
          black,
          1.51,
          4.27,
          0.26,
          1,
          1,
          1,
        );
      }
    }
  const leviathan = shape(
    horizon,
    oval,
    "#020812",
    -16,
    -5.75,
    15,
    2.67,
    1.72,
    9,
  );
  for (let i = 0; i < 6; i++)
    shape(
      leviathan,
      cone,
      black,
      0,
      0.86,
      -0.65 + i * 0.205,
      0.096,
      0.58,
      0.059,
    );
  // The field surface uses the same cross-sections and elevations as the movement model.
  const deckGlass = lit("#d6a369"),
    iron = surface.iron,
    s = sign(deck),
    ez = exitZ(deck),
    ground = new T.Group();
  root.add(ground);
  const grid = new T.PlaneGeometry(1, 1, 208, 84);
  const xyz = grid.attributes.position,
    ambient = [];
  for (let i = 0; i < xyz.count; i++) {
    const r = 15 + (xyz.getX(i) + 0.5) * 68;
    const q = -s * xyz.getY(i) * 2 * width(r);
    const edge = Math.abs(q) / width(r);
    const y =
      fieldHeight(r, q) - Math.pow(edge, 40) * 1.04 - (r > 82 ? r - 82 : 0);
    xyz.setXYZ(i, s * r, y, ez + q);
    let a = 0.84 + 0.11 * Math.sin(0.55 * r + 0.28 * q) + rnd() * 0.05;
    for (const [u, v, w] of ridges)
      a *=
        0.34 +
        0.66 *
          Math.min(
            1,
            Math.max(0, (Math.hypot(r - u, q - v) - w * 0.62) / (w * 0.92)),
          );
    for (const [u, v] of stations)
      a *= 0.55 + 0.45 * Math.min(1, Math.hypot(r - u, q - v) / 4);
    ambient.push(a * 0.93, a, a * 1.04);
  }
  grid.computeVertexNormals();
  grid.setAttribute("color", new T.Float32BufferAttribute(ambient, 3));
  const snowmat = surface.ice.clone();
  snowmat.vertexColors = true;
  surface.project(grid, surface.ice);
  const path = new T.Mesh(grid, snowmat);
  path.receiveShadow = true;
  ground.add(path);
  const cliffGeo = new T.IcosahedronGeometry(1, 3),
    verts = cliffGeo.attributes.position;
  for (let i = 0; i < verts.count; i++) {
    const x = verts.getX(i),
      y = verts.getY(i),
      z = verts.getZ(i);
    const a =
      1 +
      0.058 * Math.sin(x * 6 + y * 4 + z * 9) +
      0.039 * Math.cos(x * 24 + z * 12 + y * 6);
    verts.setXYZ(i, x * a + Math.sin(y * 4) * 0.116, y * a, z * a);
  }
  cliffGeo.computeVertexNormals();
  const vn = cliffGeo.attributes.normal;
  for (let i = 0; i < vn.count; i++) {
    const a = new T.Vector3()
      .fromBufferAttribute(verts, i)
      .normalize()
      .lerp(new T.Vector3().fromBufferAttribute(vn, i), 0.17)
      .normalize();
    vn.setXYZ(i, a.x, a.y, a.z);
  }
  const glacier = surface.stone.clone();
  glacier.color.setRGB(0.94, 1.44, 2.5);
  glacier.normalScale.set(0.76, 0.76);
  const chunk = surface.ice.clone();
  chunk.color.setRGB(0.52, 0.75, 1.08);
  const darkCliff = surface.stone.clone();
  darkCliff.color.setRGB(0.098, 0.151, 0.245);
  function crag(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: T.Material,
    angle: number,
  ) {
    const o = shape(parent, cliffGeo, m, x, y, z, w, h, d);
    o.rotation.y = angle;
    o.receiveShadow = true;
    return o;
  }
  for (const [r, q, w] of ridges) {
    const x = r * s,
      y = fieldHeight(r, q),
      z = ez + q;
    crag(
      ground,
      x,
      y + 0.18,
      z,
      w,
      w * 1.07,
      w,
      B ? surface.stone : glacier,
      r,
    );
    crag(ground, x, y + w * 0.87, z, w * 0.8, w * 0.32, w * 0.73, chunk, r);
    prop("boulder_01", x + s * 0.41, y - 0.62, z, w * 2.05, r, ground);
  }
  for (let j = 0; j < 69; j++) {
    const r = 15.4 + rnd() * 67;
    for (const k of [-1, 1]) {
      const q = (width(r) + 0.26 + rnd() * 2) * k;
      if (k < 0 && Math.abs(r - 60) < 5) continue;
      crag(
        ground,
        s * r,
        -4.65,
        ez + q,
        0.44 + rnd() * 1.48,
        0.44 + rnd() * 0.94,
        0.58 + rnd(),
        j % 4 ? chunk : glacier,
        r,
      );
    }
  }
  // The broken wall rises above both routes and masks the edge of the shelf.
  for (const k of [-1, 1])
    for (let j = 0; j < 16; j++) {
      const h = 9 + rnd() * 30 + 22 * Math.abs(Math.cos(j * 0.27)),
        r = 8 + j * 5.8;
      const q = ez + k * (30 + rnd() * 14);
      if (k < 0 && Math.abs(r - 60) < 16) continue;
      crag(
        ground,
        s * r,
        h * 0.47 - 6,
        q,
        7 + rnd() * 5,
        h * 0.71,
        6 + rnd() * 6,
        glacier,
        r,
      );
      crag(
        ground,
        s * r,
        h * 0.38 - 7,
        q - k * 6,
        4.4,
        h * 0.56,
        5,
        j % 3 === 1 ? chunk : glacier,
        r,
      );
    }
  const hunter = penguin(0, 0);
  ground.add(hunter);
  const shimmer = glow(ground, 0, 0, 0, 2.1, 0xda9d5c, 0.2);
  const lightPool = spot(0, 0, 0, 0xffb473, 0, 6.2);
  for (const [index, [r, q]] of stations.entries()) {
    const x = s * r,
      z = ez + q,
      y = fieldHeight(r, q);
    const mast = index === 2,
      handed = (-s * P) / 2;
    if (!mast) {
      box(
        x + s * 0.89,
        y + 1,
        z,
        1.84,
        2.83,
        4.11,
        index === 0 ? surface.copper : surface.green,
        0.044,
      );
      box(x - s * 0.014, y + 1.34, z, 0.091, 1.41, 1.22, wood);
      box(x + s * 0.23, y + 2.48, z, 3.44, 0.16, 4.76, gray);
      box(x + s * 0.23, y + 2.598, z, 3.41, 0.099, 4.67, surface.ice, 0.042);
      for (let k = -9; k <= 9; k++)
        box(x - s * 0.051, y + 1.14, z + k * 0.22, 0.107, 2.46, 0.034, steel);
      for (const k of [-1, 1]) {
        cyl(x - s * 1.35, y + 1.053, z + 2.12 * k, 0.061, 2.84, iron);
        box(x - s * 0.09, y + 1.23, z + k * 1.43, 0.123, 0.65, 0.85, black);
        box(x - s * 0.16, y + 1.23, z + k * 1.43, 0.034, 0.54, 0.74, deckGlass);
        for (let j = -1; j <= 1; j++)
          box(
            x - s * 0.184,
            y + 1.23,
            z + k * 1.43 + j * 0.181,
            0.024,
            0.55,
            0.018,
            steel,
          );
      }
      prop(
        index ? "portable_generator" : "barrel_stove",
        x - s * 0.69,
        fieldHeight(r - 0.69, q + 1.5) - 0.06,
        z + 1.5,
        index ? 1.03 : 0.88,
        handed,
        ground,
      );
      prop(
        "old_military_crate",
        x - s * 0.55,
        fieldHeight(r - 0.55, q - 1.48) - 0.015,
        z - 1.48,
        0.94,
        0.21,
        ground,
      );
      ink(
        index ? "WEATHER  /  02" : "SURVEY  /  03",
        x - s * 0.136,
        y + 1.971,
        z,
        1.26,
        0.205,
        black,
        "#f1d7a0",
        handed,
      );
      record(
        (index ? 6 : 4) + Number(B),
        x - s * 0.156,
        y + 1.224,
        z,
        handed,
        index ? "LOG" : "TAPE",
      );
      cyl(x + s * 1.23, y + 3.1, z - 1.02, 0.119, 1.98, black);
      cyl(x + s * 1.23, y + 4.14, z - 1.02, 0.21, 0.086, gray);
    } else {
      for (const k of [-1, 1]) {
        cyl(x + s * 0.7, y + 7, z + k * 0.63, 0.084, 15, steel);
        for (let i = 0; i < 17; i++) {
          box(
            x + s * 0.71,
            y + i * 0.824,
            z,
            0.087,
            0.062,
            1.54,
            i % 4 === 0 ? rust : steel,
          );
          put(
            new T.BoxGeometry(0.053, 0.056, 1.46),
            gray,
            x + s * 0.71,
            y + i * 0.824 + 0.417,
            z,
            k * 0.578,
          );
        }
      }
      for (let i = 0; i < 5; i++)
        cyl(
          x + s * 0.71,
          y + 9.32 + i * 1.096,
          z,
          0.045,
          6 - i * 0.75,
          steel,
          "z",
        );
      glow(ground, x + s * 0.72, y + 14.56, z, 3, 0xff1d0c, 0.83);
      ball(x + s * 0.72, y + 14.56, z, 0.133, red);
      box(x + s * 0.36, y + 0.82, z, 1.09, 1.97, 1.62, navy, 0.065);
      box(x - s * 0.21, y + 1.19, z, 0.081, 0.848, 1.16, black);
      ink(
        "SHORTWAVE   /   03",
        x - s * 0.261,
        y + 1.532,
        z,
        1.049,
        0.117,
        black,
        "#efdeb1",
        handed,
      );
      live(
        x - s * 0.271,
        y + 1.248,
        z,
        0.94,
        0.238,
        (g) => (g.suit[deck].vote ? "COPY FILED" : "2182  kHz  |OPEN CHANNEL"),
        handed,
      );
      for (let i = 0; i < 7; i++)
        cyl(
          x - s * 0.318,
          y + 0.943,
          z - 0.41 + i * 0.133,
          0.044,
          0.161,
          i % 3 ? steel : brass,
          "x",
        );
      hit("mast", x - s * 0.427, y + 1.21, z, 1.64, 1.63);
      hits.at(-1)!.rotation.y = handed;
    }
    cyl(x, y + 3.29, z, 0.035, 1.46, gray);
    ball(x, y + 4.021, z, 0.124, amber);
    glow(ground, x, y + 4.021, z, 2.4, 0xff9c39, 0.84);
    glow(ground, x - s * 0.98, y + 2.192, z, 1.26, 0xff9933, 0.54);
    box(x - s * 0.77, y + 2.32, z, 0.204, 0.062, 0.67, amber);
  }
  for (const [r, q] of [
    [18, 1],
    [23, -0.78],
    [27, -1.16],
    [37, -2],
    [44, 2.92],
    [57, 1.58],
    [65, -0.7],
    [71, 1.74],
  ]) {
    const y = fieldHeight(r, q);
    cyl(s * r, y + 0.512, ez + q, 0.029, 1.3, rust);
    cyl(s * r, y + 1.048, ez + q, 0.037, 0.082, amber);
    box(s * r, y + 1.06, ez + q + 0.18, 0.027, 0.171, 0.37, rust);
  }
  const driftSnow = new Float32Array(8100);
  for (let j = 0; j < driftSnow.length; j += 3) {
    driftSnow[j] = s * (10 + rnd() * 79);
    driftSnow[j + 1] = rnd() * 19;
    driftSnow[j + 2] = ez + 30 - rnd() * 60;
  }
  const sprayGeo = new T.BufferGeometry();
  sprayGeo.setAttribute("position", new T.BufferAttribute(driftSnow, 3));
  const storm = new T.Points(
    sprayGeo,
    new T.PointsMaterial({
      color: 0xd4e5f1,
      size: 0.042,
      opacity: 0.81,
      transparent: true,
      depthWrite: false,
    }),
  );
  ground.add(storm);
  changes.push((g, t, slow) => {
    const f = g.suit[deck];
    ground.visible = !!g.hatch[deck];
    const [x, z] = g.pose[deck];
    hunter.position.set(
      s * f.hunter,
      fieldHeight(f.hunter, f.offset),
      ez + f.offset,
    );
    hunter.rotation.y = Math.atan2(
      x - hunter.position.x,
      z - hunter.position.z,
    );
    hunter.rotation.z = slow ? 0 : 0.044 * Math.sin(t * 0.006);
    storm.position.y = slow ? -5 : -9 + ((t * 0.00067) % 5);
    storm.position.z = slow ? 0 : 8 * Math.sin(t * 0.00031);
    const [a, b] = stations.reduce(
      (best, v) =>
        Math.hypot(x - s * v[0], z - ez - v[1]) <
        Math.hypot(x - s * best[0], z - ez - best[1])
          ? v
          : best,
      stations[0] as (typeof stations)[number],
    );
    lightPool.position.set(s * (a - 1.36), fieldHeight(a, b) + 2.15, ez + b);
    shimmer.position.copy(lightPool.position);
    lightPool.intensity = ground.visible ? 8 : 0;
  });

  // A hand-laid line disappears under the cliff. Roof and side walls share one continuous shell.
  const tunnel = new T.PlaneGeometry(1, 1, 40, 150);
  const tp = tunnel.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const angle = tp.getX(i) * P * 1.33,
      q = -35.5 + tp.getY(i) * 45;
    const rr = tunnelAxis(q),
      cross = q < -44 ? 4.71 : 3.81;
    const ripple =
      0.13 * Math.sin(q * 1.8 + angle * 4) +
      0.09 * Math.sin(angle * 12 - q * 4);
    const r =
      rr + Math.sin(angle) * (cross + ripple + 0.24 * Math.cos(q * 0.82));
    tp.setXYZ(
      i,
      s * r,
      fieldHeight(rr, q) -
        0.74 +
        Math.cos(angle) * (5.06 + ripple + 0.3 * Math.sin(q)),
      ez + q,
    );
  }
  const caveMat = glacier.clone();
  caveMat.side = T.DoubleSide;
  caveMat.color.setRGB(0.165, 0.355, 0.456);
  tunnel.computeVertexNormals();
  surface.project(tunnel, glacier);
  const shell = new T.Mesh(tunnel, caveMat);
  shell.receiveShadow = true;
  ground.add(shell);
  const bed = new T.PlaneGeometry(1, 1, 32, 156),
    vtx = bed.attributes.position;
  for (let i = 0; i < vtx.count; i++) {
    const q = -35.5 + vtx.getY(i) * 45,
      r = tunnelAxis(q) + vtx.getX(i) * (q < -44 ? 9.48 : 7.8);
    vtx.setXYZ(i, s * r, fieldHeight(r, q) - 0.007, ez + q);
  }
  bed.computeVertexNormals();
  surface.project(bed, surface.ice);
  const floorIce = surface.ice.clone();
  floorIce.color.setRGB(0.143, 0.25, 0.335);
  floorIce.side = T.DoubleSide;
  const caveFloor = new T.Mesh(bed, floorIce);
  caveFloor.receiveShadow = true;
  ground.add(caveFloor);
  for (const k of [-1, 1]) {
    for (let j = 0; j < 8; j++) {
      const q = -18 - j * 5;
      crag(
        ground,
        s * (tunnelAxis(q) + k * 10.8),
        2,
        ez + q,
        6,
        10 + rnd() * 12,
        7,
        glacier,
        0.02,
      );
      crag(
        ground,
        s * (tunnelAxis(q) + k * 5.47),
        -3.11,
        ez + q,
        2.35,
        3 + rnd() * 3,
        3,
        chunk,
        0.03,
      );
    }
  }
  crag(ground, s * 60, 10, ez - 27, 8, 9.21, 12, glacier, 0.06);
  crag(ground, s * 60, -0.5, ez - 61, 11, 9, 5, glacier, 0.06);
  const cord: T.Vector3[] = [];
  for (let j = 0; j < 178; j++) {
    const q = 3 - j * 0.334,
      r =
        (q > -14 ? 60 - 0.423 * (q + 14) : tunnelAxis(q)) +
        0.46 * Math.sin(q * 0.9);
    cord.push(new T.Vector3(s * r, fieldHeight(r, q) + 0.054, ez + q));
    if (j % 24 === 0 && j > 12) {
      const a = q < -16 ? tunnelAxis(q) - 2.15 : r - 0.73;
      cyl(s * a, fieldHeight(a, q) + 0.42, ez + q, 0.028, 1.25, black);
      ball(s * a, fieldHeight(a, q) + 1.01, ez + q, 0.083, red);
      glow(
        ground,
        s * a,
        fieldHeight(a, q) + 1.01,
        ez + q,
        1.13,
        0xff4016,
        0.61,
      );
    }
  }
  put(
    new T.TubeGeometry(new T.CatmullRomCurve3(cord), 285, 0.047, 8, false),
    new T.MeshStandardMaterial({ color: 0x9c2116, emissive: 0x300300 }),
    0,
    0,
    0,
  );
  const hutX = s * tunnelAxis(-55),
    hutZ = ez - 55.3,
    hutY = fieldHeight(Math.abs(hutX), -55);
  box(hutX, hutY + 1.18, hutZ - 0.47, 5.32, 3.42, 0.69, surface.green, 0.08);
  for (let i = -4; i <= 4; i++)
    box(hutX + i * 0.63, hutY + 1.39, hutZ - 0.087, 0.056, 3.7, 0.193, steel);
  box(hutX, hutY + 0.392, hutZ + 0.26, 3.21, 0.86, 0.83, wood, 0.038);
  box(hutX, hutY + 0.82, hutZ + 0.32, 3.37, 0.058, 0.93, steel);
  record(8, hutX, hutY + 1.39, hutZ + 0.09, 0, "ROSTER");
  for (const k of [-1, 1]) {
    const cup = put(
      new T.CylinderGeometry(0.086, 0.068, 0.171, 24),
      cream,
      hutX + k * 0.64,
      hutY + 0.939,
      hutZ + 0.59,
      0,
      0,
      0,
      true,
    );
    const handle = put(
      new T.TorusGeometry(0.049, 0.009, 8, 24),
      cream,
      hutX + k * 0.64 - 0.084,
      hutY + 0.939,
      hutZ + 0.59,
      0,
      0,
      0,
      true,
    );
    changes.push((g) => {
      cup.visible = handle.visible = !g.records[8];
    });
    prop(
      "old_military_crate",
      hutX + 2.3 * k,
      hutY - 0.11,
      hutZ + 1.39,
      1.18,
      k * 0.22,
      ground,
    );
  }
  ink(
    "EREBUS    /    WINTER CREW",
    hutX,
    hutY + 2.18,
    hutZ + 0.09,
    2.46,
    0.18,
    black,
    "#c0bf98",
  );
  prop(
    "hanging_industrial_lamp",
    hutX,
    hutY + 2.56,
    hutZ + 1.26,
    0.71,
    0,
    ground,
    true,
  );
  glow(ground, hutX, hutY + 2.56, hutZ + 1.26, 2.3, 0xff8b43, 0.53);
  const enter = lit("#ecd9a5");
  for (const k of [-1, 1]) {
    const x = s * 60 + k * 2.58;
    cyl(x, -2.17, ez - 13.45, 0.058, 3.22, steel);
    box(x, -0.762, ez - 13.45, 0.19, 0.38, 0.19, red, 0.022);
    glow(ground, x, -0.73, ez - 13.45, 1.51, 0xed321b, 0.81);
  }
  ink(
    "03   /   CREW QUARTERS",
    s * 60,
    -0.67,
    ez - 13.43,
    3.68,
    0.28,
    black,
    "#ead2a6",
  );
  box(s * 60, -0.67, ez - 13.58, 5.28, 0.34, 0.165, steel);
  const pointer = put(
    new T.BoxGeometry(0.187, 0.15, 0.24),
    enter,
    hutX,
    hutY + 2.52,
    hutZ + 1.26,
    0,
    0,
    0,
    true,
  );
  changes.push((g, t, slow) => {
    const [x, z] = g.pose[deck],
      q = z - ez;
    if (Math.abs(x) > 15 && q < -17) {
      const depth = Math.min(1, (-q - 17) / 8);
      sky.intensity *= 1 - depth * 0.93;
      fill.intensity *= 1 - depth * 0.971;
      scene.environmentIntensity = 0.103 - 0.092 * depth;
      fog.color.lerp(new T.Color(0x081722), depth);
      lightPool.position.copy(pointer.position);
      lightPool.intensity = slow ? 5 : 5 + 0.95 * Math.sin(t * 0.014);
      shimmer.position.copy(lightPool.position);
    } else scene.environmentIntensity = 0.103;
  });

  const flakes = new Float32Array(4500);
  for (let i = 0; i < flakes.length; i += 3) {
    flakes[i] = rnd() * 60 - 30;
    flakes[i + 1] = rnd() * 25;
    flakes[i + 2] = rnd() * 49 - 26;
    if (Math.abs(flakes[i]) < 5 && flakes[i + 2] > -2.6)
      flakes[i + 2] = -4 - rnd() * 16;
  }
  const particle = new T.BufferGeometry();
  particle.setAttribute("position", new T.BufferAttribute(flakes, 3));
  const snow = new T.Points(
    particle,
    new T.PointsMaterial({ size: 0.043, color: 0xe4fcff }),
  );
  root.add(snow);
  for (const [id, { material: m, geos }] of fixed) {
    const combined = new T.Mesh(mergeGeometries(geos), m);
    root.add(combined);
    combined.castShadow = combined.receiveShadow =
      m instanceof T.MeshStandardMaterial;
    if (id.endsWith("ice")) ground.add(combined);
    if (id.endsWith("engine"))
      changes.push(
        (g) =>
          (combined.visible =
            g.pose[deck][1] > 7 && Math.abs(g.pose[deck][0]) < 15),
      );
    if (id.endsWith("bridge"))
      changes.push(
        (g) =>
          (combined.visible =
            g.pose[deck][1] < 18 && Math.abs(g.pose[deck][0]) < 38),
      );
    for (const geo of geos) geo.dispose();
  }
  const contactShadow = put(
    new T.PlaneGeometry(1.18, 1.09),
    shade,
    0,
    0,
    0,
    -P / 2,
    0,
    0,
    true,
  );
  changes.push((g) => {
    const [a, b] = g.pose[other(deck)];
    contactShadow.visible = g.online[other(deck)];
    contactShadow.position.set(a, floorAt(a, b) + 0.035, b);
  });
  const fog = new T.FogExp2(0x56748a, 0.03);
  scene.fog = fog;
  function frame(g: Game, t: number, slow: boolean) {
    crew(g, t);
    lamp.intensity = g.suit[deck].torch ? 24 : 0;
    lamp.shadow.autoUpdate = lamp.intensity > 0;

    fill.intensity = g.balance === 3 && !B ? 1.08 : 0.19;
    sky.intensity = g.balance === 3 ? (B ? 0.53 : 0.89) : 0.38;
    const cold = !!g.wake,
      out = g.balance === 3,
      pass = route(g),
      flash = t - g.beam < 2000;
    warm.intensity = g.power ? 1.47 : 10;
    bay.color.set(cold && !g.clear ? 0xff2718 : 0xffb46a);
    alarm.intensity =
      (cold && !g.clear) || (g.sealed && !out)
        ? slow
          ? 6
          : 6 + 2 * Math.sin(t * 0.008)
        : 0.36;
    bulb.forEach((l, i) =>
      l.color.set(g.power ? "#443438" : ["#ff3027", "#ffb63d", "#56eda2"][i]),
    );
    gate.visible = !out && g.pose[deck][1] < 9;
    gate.position.z = cold ? 0 : -28;
    gate.position.y = cold ? 0 : -58;
    marsh.visible = !!g.shared && !out && g.pose[deck][1] < 9;
    horizon.visible = out && !!g.hatch[deck] && Math.abs(g.pose[deck][0]) > 1;
    sun.visible = !B;
    leviathan.visible = B;
    bird.position.x = (pass.bird - 1) * 3.45;
    bird.position.z =
      -10 +
      (g.leg === 1 && g.drift && !flash
        ? Math.min(5, (t - g.drift) * 0.00038)
        : 0);
    bird2.visible = g.leg === 1;
    reef.position.x = (pass.rock - 1) * 3.5;
    reef.visible = flash;
    search.intensity = flash ? 65 : 0;
    snow.position.y = slow ? -7 : -6 - ((t * 0.001) % 6);
    const age = Math.max(0, (t - (g.hatch[deck] || t)) * 0.001);
    fog.density = out
      ? (B ? 0.03 : 0.032) +
        0.011 * Math.sin(Math.min(P, Math.abs(g.pose[deck][0]) * 0.04)) +
        0.036 * Math.exp(-age * 0.58)
      : marsh.visible
        ? 0.053
        : 0.024;
    fog.color.set(out ? (B ? 0x24374a : 0x879ea4) : 0x435b68);
    changes.forEach((f) => f(g, t, slow));
    leviathan.position.z = 15 + Math.sin((age - 4) * 0.48) * 10;
    leviathan.position.x = -12 - Math.sin(age * 0.27) * 1.67;
    leviathan.position.y = -5.06 + Math.sin(age * 0.98) * 0.242;
    spume.visible = B;
    spume.position.copy(leviathan.position);
    wash.intensity = out && B ? 130 : 0;
    spray.intensity = out && !B ? 28 : 0;
    walkers.forEach((a, i) => {
      a.position.z = 2 + i * 9 + Math.sin(age * 0.17) * 3;
      a.rotation.z = Math.sin(age * 2 + i) * 0.038;
    });
    horizon.position.z = B ? 0 : Math.sin(age * 0.08) * 3;
    if (!slow && (g.pose[deck][1] < 4 || g.hatch[deck])) {
      for (let i = 0; i < seaPos.count; i++) {
        const x = seaPos.getX(i),
          z = seaPos.getZ(i);
        if (Math.abs(x) < 5.7 && z > 10) {
          seaPos.setY(i, -3);
          continue;
        }
        seaPos.setY(
          i,
          (B && out ? 0.44 : 0.147) *
            (Math.sin(x * 1.06 + t * 0.0021) +
              0.55 * Math.cos(z * 1.74 - t * 0.003)),
        );
      }
      seaPos.needsUpdate = true;
      oceanGeo.computeVertexNormals();
    }
  }
  return {
    frame,
    hits,
    lamp,
    dispose() {
      surface.dispose();
      scene.remove(root);
      scene.fog = null;
      root.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points) {
          o.geometry.dispose();
          for (const map of Object.values(o.material))
            if (map instanceof T.Texture) map.dispose();
          o.material.dispose();
        }
      });
    },
  };
}
