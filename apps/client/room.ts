import { predatorState } from "../../packages/field";
import { finishes } from "./finish";
import {
  cableAt,
  camps,
  rocks,
  ruins,
  flags,
  width,
  fieldHeight,
  tunnelAxis,
} from "../../packages/terrain";
import { bulkheadClosed, stairsClosed } from "../../packages/collision";
import { gaiaChart } from "./gaia";
import { exitZ, sign, floorAt } from "../../packages/ship";
import { partner } from "./Camera";
import { availablePower, route, pressure } from "../../packages/game";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  failed,
  pad,
  star,
  other,
  type Game,
  type Deck,
} from "../../packages/game";
type Mat = T.Material | string;
export async function build(
  scene: T.Scene,
  deck: Deck,
  stage: (label: string) => void,
) {
  const yieldScene = async (label: string) => {
    stage(label);
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  await yieldScene("Fitting the wheelhouse");
  const B = deck === "B",
    root = new T.Group();
  root.visible = false;
  scene.add(root);
  const stations = camps(deck),
    ridges = rocks(deck);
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
          roughnessMap: dirt,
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
  const sky = new T.HemisphereLight(0xb5daff, 0x896956, 0.045);
  root.add(sky);
  const warm = spot(-1, 2.45, 1, 0xffbe72, 7),
    bay = spot(-1, -2.65, 24, 0xffb253, 10),
    alarm = spot(-3, -3.55, 26, 0xff250c, 3),
    hall = spot(0, -0.35, 12, 0xffc06d, 6);
  spot(3, 1.87, 0.44, 0x8ec9fd, 3);
  spot(1, -2.75, 21, 0x85dfed, 4);
  const coneGeo = new T.ConeGeometry(1.37, 3.37, 32, 1, true);
  coneGeo.rotateX(Math.PI / 2);
  coneGeo.translate(0, 0, -1.685);
  const beamFade = canvas(2, 128);
  const fade = beamFade.createLinearGradient(0, 0, 0, 128);
  fade.addColorStop(0, "#ffffff00");
  fade.addColorStop(0.46, "#ffffffcc");
  fade.addColorStop(1, "#ffffff00");
  beamFade.fillStyle = fade;
  beamFade.fillRect(0, 0, 2, 128);
  const dustCone = new T.Mesh(
    coneGeo,
    new T.MeshBasicMaterial({
      map: tex(beamFade),
      color: 0xffefd3,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  root.add(dustCone);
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
    for (const [x, w] of s < 0
      ? [[-2.9, 3.8]]
      : [
          [1.37, 0.74],
          [3.98, 1.64],
        ]) {
      box(x, 1.5, 4, w, 3, 0.16, paint);
      box(x, 0.35, 3.9, w, 0.67, 0.06, navy);
    }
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
  ball(-4, 2.44, 3.28, 0.097, bulb[1]);
  // A tamper seal and an incongruous miniature tree on the intake trunk.
  box(-1.97, -3.286, 22.51, 0.66, 0.39, 0.33, navy, 0.038);
  box(-1.97, -3.286, 22.688, 0.58, 0.32, 0.03, steel, 0.012);
  for (const k of [-1, 1])
    for (const h of [-1, 1])
      cyl(
        -1.97 + k * 0.256,
        -3.286 + 0.124 * h,
        22.71,
        0.017,
        0.027,
        black,
        "z",
      );
  ink("D–6   /  SEALED", -1.97, -3.24, 22.709, 0.419, 0.065, black, "#fcda9d");
  ink(
    "DO NOT DISCONNECT",
    -1.97,
    -3.35,
    22.71,
    0.476,
    0.061,
    "#822912",
    "#faf4d9",
  );
  box(-1.627, -3.29, 22.6, 0.06, 0.216, 0.215, rust, 0.008);
  cyl(-1.417, -3.28, 22.47, 0.023, 0.54, gray);
  for (let i = 0; i < 3; i++)
    put(
      new T.ConeGeometry(0.153 - i * 0.024, 0.31, 14),
      surface.green,
      -1.417,
      -3.31 + i * 0.112,
      22.47,
    );
  for (let i = 0; i < 11; i++)
    ball(
      -1.417 + Math.cos(i * 2.4) * 0.104,
      -3.37 + 0.027 * i,
      22.47 + Math.sin(i * 2.4) * 0.105,
      0.013,
      bulb[i % 3],
    );
  box(-1.417, -3.48, 22.47, 0.19, 0.058, 0.136, brass, 0.012);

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
  box(0, -0.276, 13, 3, 0.38, 0.241, steel);
  const door = box(0, -1.25, 13, 3, 2.65, 0.17, navy, 0.055, 0, true);
  const stripe = box(0, -1.3, 13, 2.94, 0.155, 0.2, gold, 0, 0, true);
  changes.push((g, t) => {
    door.position.x = stripe.position.x = bulkheadClosed(g) ? 0 : 3.22;
    door.visible = stripe.visible = bulkheadClosed(g);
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
  }
  // Crew bunk and watch log.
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
  box(1.245, -1.14, 11.981, 0.096, 0.783, 1.09, wood);
  hit("log", 1.14, -1.12, 11.97, 0.18, 0.8);
  hits.at(-1)!.scale.z = 65;
  await yieldScene("Wiring the engine room");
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
    ring(x, -4.06, 25.79, 0.255, 0.022, "#c02919");
    cyl(x, -4.06, 25.79, 0.041, 0.16, steel, "z");
    const spokes = Array.from({ length: 3 }, () =>
      box(x, -4.06, 25.79, 0.496, 0.033, 0.026, "#c02919", 0.009, 0, true),
    );
    changes.push((g, t, slow) => {
      const turn = g.wheels[i]
        ? T.MathUtils.smoothstep(t - g.wheels[i], 0, slow ? 1 : 1240)
        : 0;
      spokes.forEach((v, j) => {
        v.rotation.z = (j * P) / 3 + turn * P * 1.84;
      });
    });
    ink("TANK " + (i + 1), x, -3.64, 25.75, 0.74, 0.143);
    ball(x, -3.39, 25.71, 0.094, light);
    ring(x, -4.06, 25.872, 0.06, 0.011, brass);
    cyl(x, -4.06, 25.875, 0.05, 0.02, light, "z");
    hit("tank" + i, x, -4.06, 25.87, 0.76, 0.72);
    changes.push((g, t, slow) =>
      light.color.set(
        g.balance === 2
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
    g.balance === 2
      ? "PRESSURE SAFE"
      : g.radio
        ? "CALL   " +
          (pressure(g).call + 1) +
          "   /   " +
          (g.light ? "LAMP ON" : "NO LIGHT")
        : "BALLAST  /  3 TANKS",
  );
  ink(
    "RADIO FAULT?   TRUST THE LAMP",
    -2.31,
    -4.69,
    25.735,
    1.93,
    0.14,
    black,
    "#f8cd73",
  );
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
          ? g.comms
            ? "INTERCOM LIVE"
            : b
              ? "AIR CLEAR|PULL RESET"
              : "AIR CLEAR|ELLIS RESET"
          : g.fan
            ? "EXTRACTING GAS"
            : b
              ? "GAS  /  VENT " + g.trunk + "|RING BELL"
              : "VENT " +
                (g.duct || "–") +
                "|" +
                (availablePower(g) + " FREE / 70 kW FAN"),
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
      band.rotation.z = 0;
      needle.rotation.z = g.clear ? 0 : g.fan ? 0.74 : 1.87;
    });
    wheel(x + 0.005, gy, z + 0.125, 0.126);

    ink("AUTO EXTRACT • AIR", x + 0.23, y + 0.81, z + 0.018, 0.77, 0.075);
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
      key("transfer", "START FAN", x - 0.268, gy, z, 0.222, rust);
    }

    for (const [id, idx, label] of (b
      ? [["resetLine", 0, "RESET INTERCOM"]]
      : [
          ["festive", 0, "FESTIVE 15 kW"],
          ["heating", 1, "HEAT 45 kW"],
        ]) as [string, number, string][]) {
      const xx = x + (b ? 0.194 : 0.048 + idx * 0.343),
        h = y + 0.597;
      box(xx, h, z + 0.049, b ? 0.49 : 0.28, 0.233, 0.066, steel, 0.016);
      box(xx, h, z + 0.092, b ? 0.22 : 0.121, 0.198, 0.04, black);
      const lever = box(
        xx,
        h,
        z + 0.142,
        b ? 0.256 : 0.154,
        0.064,
        0.102,
        b ? gold : rust,
        0.011,
        0,
        true,
      );
      const led = lit("#60462b");
      ball(xx + (b ? 0.191 : 0.11), h + 0.064, z + 0.087, 0.018, led);
      ink(
        label,
        xx,
        h - 0.16,
        z + 0.084,
        b ? 0.536 : 0.31,
        0.072,
        black,
        "#ffe2ab",
      );
      hit(id, xx, h, z + 0.188, b ? 0.51 : 0.3, 0.298);
      changes.push((g, t) => {
        const at = b ? g.comms : idx ? g.heating : g.festive;
        const k = at ? Math.min(1, (t - at) / 330) : 0;
        lever.position.y = h + 0.067 - 0.134 * k;
        lever.rotation.x = (k - 0.5) * 1.12;
        led.color.set(at ? "#6affca" : b && !g.clear ? "#453432" : "#ff8b43");
      });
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
  live(-0.28, 1.37, -0.62, 0.706, 0.189, (g) =>
    g.fix
      ? "FIX SAVED"
      : g.comms
        ? "MOON " + (g.moon ? "●" : "○") + "  SUN " + (g.sun ? "●" : "○")
        : "CHART  /  60 S",
  );
  ink("CONFIRM SIGHTS", -0.28, 1.156, -0.615, 0.68, 0.095);
  for (const [i, title] of [
    "SEE SKY LOG",
    "AFTER RADIO",
    "— JONAS / 03",
  ].entries())
    ink(
      title,
      0.367,
      1.396 - i * 0.113,
      -0.605,
      0.516,
      0.113,
      "#eed38e",
      "#273144",
    );
  hit("confirm", -0.28, 1.297, -0.56, 0.7, 0.422);
  hit("note", 0.37, 1.27, -0.58, 0.57, 0.46);
  cyl(0.59, 1.036, -0.413, 0.079, 0.168, cream);
  cyl(0.59, 1.123, -0.413, 0.068, 0.008, "#402118");
  ring(0.675, 1.05, -0.41, 0.049, 0.01, cream);
  const lanes = ["LEFT", "CENTER", "RIGHT"];
  live(1.52, 1.363, -0.61, 1.19, 0.22, (g) =>
    g.balance === 2
      ? "GROUNDED   /   12%"
      : g.leg === 1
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
    !B && g.scan ? "BIRD " + lanes[route(g).bird] : "ICE RADAR",
  );
  key("scan", "SCAN ICE", -3, 1.097, -0.62, 0.33, green);
  key("report", "PING", -2.62, 1.097, -0.62, 0.3, amber);
  wheel(3.72, 1.185, -0.383, 0.27, wood);
  ring(3.72, 1.185, -0.38, 0.244, 0.012, brass);
  live(2.97, 1.405, -0.61, 0.943, 0.21, (g) =>
    g.leg === 1
      ? "ENGINES OFF"
      : B
        ? "ROCK " +
          (g.beam ? lanes[route(g).rock] : "–") +
          (g.report ? "|MAREN • REPORT RX" : "|HELM")
        : "HELM / ELLIS",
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
    box(s * 1.54, -0.174, z, 0.313, 0.474, 2, steel);
    const status = lit("#ff230e");
    ball(s * 1.341, -0.46, z + 0.83, 0.062, status);
    ink(
      "MAIN DECK EXIT",
      s * 1.379,
      -0.148,
      z,
      1.41,
      0.16,
      black,
      "#ffe2af",
      (-s * P) / 2,
    );
    live(
      s * 1.372,
      -0.311,
      z,
      1.51,
      0.109,
      (g) =>
        g.balance === 2
          ? "EXTERIOR PRESSURE EQUALIZED — MANUAL EXIT UNLOCKED"
          : "SEALED — SUB-ZERO / TRANSIT ACTIVE",
      (-s * P) / 2,
    );
    hit("hatch" + d, s * 1.35, -1.37, z, 0.2, 2.12);
    hits.at(-1)!.scale.z = 95;
    const hatchHit = hits.at(-1)!;
    changes.push((g, t) => {
      status.color.set(g.balance === 2 ? "#49ff98" : "#ff4123");
      hatch.visible = port.visible = !g.hatch[d];
      hatchHit.position.y = g.hatch[d] ? -40 : -1.37;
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
    if (id === 7) {
      // A pair of open spools behind the smoked lid of a portable recorder.
      box(x, y, z, 0.142, 0.492, 0.689, navy, 0.017);
      for (const side of [-1, 1]) {
        const u = z + 0.15 * side;
        cyl(x + n * 0.081, y + 0.047, u, 0.139, 0.032, black, "x");
        cyl(x + n * 0.1, y + 0.047, u, 0.115, 0.014, steel, "x");
        cyl(x + n * 0.113, y + 0.047, u, 0.022, 0.021, brass, "x");
        for (let j = 0; j < 3; j++)
          cyl(
            x + n * 0.11,
            y + 0.047 + 0.069 * Math.sin((j * P * 2) / 3),
            u + 0.069 * Math.cos((j * P * 2) / 3),
            0.033,
            0.013,
            dark,
            "x",
          );
      }
      ink(
        "PLAY   /   ATLAS  08",
        x + n * 0.084,
        y - 0.153,
        z,
        0.478,
        0.077,
        black,
        "#ffdd8c",
        yaw,
      );
      hit("file7", x + n * 0.145, y, z, 0.72, 0.78);
      hits.at(-1)!.rotation.y = yaw;
      return;
    }
    if (id === 6 || id === 5) {
      const paper = canvas(560, 430);
      paper.fillStyle = "#c8baa1";
      paper.fillRect(0, 0, 560, 430);
      paper.strokeStyle = "#6d6657";
      paper.fillStyle = "#4b3630";
      paper.lineWidth = 3;
      for (let i = 0; i <= 7; i++) paper.strokeRect(18, 21 + i * 48, 525, 48);
      paper.font = "bold 27px monospace";
      paper.fillText(
        id === 6 ? "MONTANE    /    LIGHT TEST" : "COAST PILOT    /    DANGER",
        31,
        55,
      );
      if (id === 6) {
        for (const k of [-1, 1]) {
          paper.beginPath();
          paper.arc(276 + 145 * k, 132, 28, 0, P * 2);
          paper.fillStyle = "#aa642b";
          paper.fill();
          paper.lineWidth = 7;
          paper.beginPath();
          paper.moveTo(276, 299);
          paper.lineTo(276 + 167 * k, 368);
          paper.stroke();
        }
        paper.fillStyle = "#1b2621";
        paper.fillRect(270, 151, 13, 148);
      } else {
        const gates = [
          "S   SENTINEL    /    LIGHT",
          "W   TIGER       /    HEAT",
          "E   LEVIATHAN   /    DEPTH",
          "N   SERPENT     /    ROCK",
        ];
        gates.forEach((line, i) => paper.fillText(line, 31, 151 + i * 48));
        paper.fillStyle = "#892c23";
        paper.fillText("RELAY    /    HALF B", 31, 392);
      }
      put(
        new T.BoxGeometry(0.721, 0.58, 0.069),
        id === 5 ? rust : wood,
        x,
        y,
        z,
        0,
        yaw,
      );
      put(
        new T.PlaneGeometry(0.644, 0.504),
        new T.MeshStandardMaterial({ map: tex(paper), roughness: 0.82 }),
        x + n * 0.04,
        y,
        z,
        0,
        yaw,
      );
      hit("file" + id, x + n * 0.087, y, z, 0.8, 0.81);
      hits.at(-1)!.rotation.y = yaw;
      return;
    }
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
    if (id > 0 && id < 4) {
      const cover = put(
        new T.BoxGeometry(0.735, 0.816, 0.054),
        surface.green,
        x + n * 0.113,
        y,
        z + m * 0.113,
        0,
        yaw,
        0,
        true,
      );
      const status = lit("#ec3a1d");
      const light = put(
        new T.SphereGeometry(0.021, 10, 7),
        status,
        x + n * 0.15,
        y + 0.33,
        z + m * 0.15,
        0,
        0,
        0,
        true,
      );
      changes.push((g, t) => {
        const u = g.comms ? Math.max(0, 1 - (t - g.comms) / 640) : 1;
        cover.scale.y = u;
        cover.position.y = y + 0.408 * (1 - u);
        cover.visible = u > 0;
        status.color.set(g.comms ? "#6affbd" : "#d43d22");
      });
    }
  }
  await yieldScene("Opening the chart archive");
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
      lab ? 2 : 1,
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
      // The sample open on the cart is the one described in the lab copy.
      box(5.146, -1.566, z, 0.367, 0.042, 0.748, steel, 0.012);
      box(5.143, -1.53, z, 0.328, 0.046, 0.694, surface.mud, 0.009);
      for (let j = -1; j <= 1; j++) {
        put(
          new T.SphereGeometry(1, 18, 8).scale(0.042, 0.006, 0.124),
          "#596632",
          5.155 + j * 0.034,
          -1.496 + j * 0.004,
          z - 0.092,
          0,
          0.415 * j,
        );
      }
      cyl(5.138, -1.476, z + 0.143, 0.026, 0.061, "#382b18", "z");
      for (const k of [-1, 1])
        for (const v of [-1, 0, 1])
          box(
            5.138 + k * 0.033,
            -1.49,
            z + 0.143 + v * 0.021,
            0.039,
            0.005,
            0.005,
            black,
          );
      ink(
        "12   /   THOTH     •     ATLAS",
        4.943,
        -1.72,
        z,
        0.686,
        0.092,
        cream,
        black,
        -P / 2,
      );
      for (let j = 0; j < 2; j++) {
        box(
          4.975,
          -2.154,
          z - 0.704 + 1.409 * j,
          0.047,
          0.644,
          1.209,
          gray,
          0.018,
        );
        cyl(4.929, -1.939, z - 0.704 + 1.409 * j, 0.02, 0.349, steel, "z");
      }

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

  record(3, 3.11, -3.96, 28.072, P, "SEALED");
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

  // Galley, two-tier berths and Jonas's locker, through the bridge aft door.
  box(2.955, -0.09, 5.98, 3.72, 0.18, 3.96, wood);
  box(2.955, 2.94, 5.98, 3.83, 0.16, 3.95, cream);
  box(1.112, 1.46, 5.98, 0.114, 2.92, 3.96, paint);
  box(4.8, 1.46, 5.98, 0.14, 2.92, 4, paint);
  box(2.96, 1.46, 7.88, 3.7, 2.92, 0.14, paint);
  box(2.45, 2.62, 4, 1.43, 0.76, 0.16, navy);
  ink("MESS   /   BERTHS", 2.45, 2.52, 3.9, 1.27, 0.149, black, "#ffeda4", P);
  ink("BRIDGE", 2.45, 2.51, 4.1, 0.98, 0.14);
  for (const x of [1.74, 3.16]) box(x, 1.18, 4, 0.084, 2.39, 0.22, steel);
  for (let k = 0; k < 5; k++)
    box(2.94, 2.803, 4.29 + 0.82 * k, 3.59, 0.104, 0.071, gray);
  box(1.62, 0.803, 5.86, 0.9, 0.095, 1.96, wood, 0.032);
  for (const z of [5.16, 6.56]) {
    cyl(1.62, 0.409, z, 0.066, 0.808, steel);
    cyl(1.62, 0.033, z, 0.184, 0.065, gray);
  }
  for (let i = 0; i < 4; i++) {
    const z = 5.18 + i * 0.445;
    if (i < 2) {
      cyl(1.66, 0.86, z, 0.19, 0.018, cream);
      put(
        new T.TorusGeometry(0.173, 0.016, 9, 36),
        cream,
        1.66,
        0.879,
        z,
        P / 2,
      );
      for (let k = 0; k < 7; k++)
        put(
          new T.SphereGeometry(0.04, 10, 8).scale(1, 0.87, 0.84),
          k < 4 ? "#bc8550" : "#668045",
          1.66 + 0.106 * Math.cos(k * 0.91),
          0.895,
          z + 0.098 * Math.sin(k * 0.91),
        );
      put(
        new T.SphereGeometry(0.08, 14, 8).scale(1.13, 0.52, 0.68),
        wood,
        1.647,
        0.906,
        z,
      );
      for (const side of [-1, 1]) {
        box(1.69, 0.862, z + 0.205 * side, 0.218, 0.011, 0.015, steel, 0.005);
        for (const offset of [-1, 0, 1])
          box(
            1.56,
            0.863,
            z + 0.205 * side + 0.008 * offset,
            0.051,
            0.01,
            0.004,
            steel,
          );
      }
      continue;
    }
    box(1.66, 0.943, z, 0.59, 0.176, 0.37, steel, 0.051);
    box(1.66, 1.028, z, 0.621, 0.036, 0.393, cream, 0.016);
    box(1.66, 1.048, z, 0.074, 0.006, 0.395, rust);
    ink(
      "D–6 / POST 04",
      1.961,
      0.947,
      z,
      0.311,
      0.079,
      "#6d160b",
      "#fdd19a",
      P / 2,
    );
  }
  box(1.72, 0.49, 7.43, 1.14, 0.98, 0.75, surface.green, 0.018);
  box(1.72, 1, 7.43, 1.17, 0.06, 0.78, steel);
  for (const x of [1.44, 1.98]) {
    cyl(x, 1.052, 7.42, 0.2, 0.036, black);
    cyl(x, 1.18, 7.42, 0.165, 0.23, steel);
    cyl(x, 1.31, 7.42, 0.181, 0.033, gray);
  }
  for (const y of [0.41, 1.49]) {
    box(4.24, y, 6.5, 0.86, 0.127, 2.31, navy, 0.018);
    box(4.24, y + 0.131, 6.5, 0.83, 0.17, 2.28, "#9a927d", 0.069);
    box(4.24, y + 0.25, 7.21, 0.69, 0.127, 0.43, cream, 0.055);
    box(4.24, y + 0.229, 6.064, 0.856, 0.087, 1.42, "#45473d", 0.037);
    cyl(3.82, y + 0.31, 5.93, 0.023, 1.12, steel, "z");
  }
  for (const z of [5.36, 7.62]) cyl(3.84, 1.19, z, 0.031, 2.39, steel);
  box(3.26, 1.06, 7.51, 0.74, 2.12, 0.63, navy, 0.03);
  for (let j = 0; j < 7; j++)
    box(3.26, 1.8 + 0.027 * j, 7.182, 0.52, 0.012, 0.042, black);
  ink("JONAS   /   03", 3.26, 1.668, 7.167, 0.55, 0.077, black, "#efd9a9", P);
  record(0, 3.26, 1.274, 7.145, P, "GALLEY");
  prop("hanging_industrial_lamp", 2.58, 2.242, 5.73, 0.55, 0, root, true);
  const mess = spot(2.56, 2.17, 5.71, 0xffb664, 5.9, 4.2);
  glow(root, 2.56, 2.185, 5.71, 0.98, 0xffb664, 0.42);
  // Adjacent to the chart cabinet, a spool deck and a transmission log.
  box(-5.23, -1.398, 9.04, 0.38, 0.35, 0.56, navy, 0.015);
  for (const z of [8.9, 9.16]) {
    cyl(-5.022, -1.347, z, 0.107, 0.034, steel, "x");
    cyl(-4.991, -1.347, z, 0.069, 0.038, black, "x");
  }
  ink(
    "SHORTWAVE   2182",
    -5,
    -1.507,
    9.04,
    0.54,
    0.067,
    black,
    "#ffc56a",
    P / 2,
  );
  // Windows have a clear sight line at eye level with granular ice at the seals.
  // Graffiti-free service runs over the walkway, held clear of the stair heads.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const cable = Array.from(
        { length: 17 },
        (_, i) =>
          new T.Vector3(
            side * (1.038 + j * 0.071),
            -0.137 - 0.12 * Math.sin((i * P) / 4) ** 2,
            8 + i * 0.5,
          ),
      );
      put(
        new T.TubeGeometry(new T.CatmullRomCurve3(cable), 48, 0.028, 7, false),
        j === 1 ? rust : black,
        0,
        0,
        0,
      );
    }
    for (const z of [9, 11, 13, 15])
      box(side * 1.114, -0.184, z, 0.307, 0.05, 0.079, steel);
    for (let j = 0; j < 12; j++) {
      const link = new T.TorusGeometry(0.043, 0.009, 5, 10);
      link.scale(0.63, 1, 1);
      put(
        link,
        gold,
        side * 1.283,
        -0.179 - j * 0.068,
        13.44,
        0,
        j % 2 ? 1.57 : 0,
      );
    }
    for (const x of [1.17, 1.38])
      for (let j = 0; j < 8; j++)
        cyl(side * x, -0.354 - j * 0.268, 13.153, 0.024, 0.041, steel, "z");
    for (let j = 0; j < 6; j++) {
      const streak = new T.PlaneGeometry(0.34 + j * 0.082, 0.34);
      const slick = new T.MeshStandardMaterial({
        color: 0x293438,
        normalMap: surface.deck.normalMap,
        roughness: 0.16,
        metalness: 0.38,
        map: dirt,
        transparent: true,
        alphaMap: pollen,
        opacity: 0.82,
        depthWrite: false,
      });
      put(
        streak,
        slick,
        side * (0.39 + 0.18 * Math.sin(j)),
        -2.577,
        8.84 + 1.24 * j,
        -P / 2,
      );
    }
  }
  const lockWheel = new T.Group();
  root.add(lockWheel);
  for (const side of [-1, 1]) {
    const rim = new T.Mesh(
      new T.TorusGeometry(0.262, 0.022, 8, 32),
      surface.copper,
    );
    rim.position.set(0, -1.245, 13 + side * 0.196);
    lockWheel.add(rim);
    for (let i = 0; i < 3; i++) {
      const bar = new T.Mesh(
        new T.BoxGeometry(0.52, 0.028, 0.028),
        surface.iron,
      );
      bar.position.copy(rim.position);
      bar.rotation.z = (i * P) / 3;
      lockWheel.add(bar);
    }
  }
  const dust = new T.BufferGeometry();
  const motes = Float32Array.from({ length: 1200 }, (_, i) =>
    i % 3 === 0
      ? (rnd() - 0.5) * 8
      : i % 3 === 1
        ? rnd() * 2.58
        : rnd() * 5.3 - 1.8,
  );
  dust.setAttribute("position", new T.BufferAttribute(motes, 3));
  const moteCloud = new T.Points(
    dust,
    new T.PointsMaterial({
      color: 0xffedbc,
      size: 0.011,
      map: pollen,
      transparent: true,
      depthWrite: false,
      opacity: 0.32,
    }),
  );
  root.add(moteCloud);
  changes.push((g, t, slow) => {
    lockWheel.visible = bulkheadClosed(g);
    moteCloud.position.y = slow ? 0 : 0.19 * Math.sin(t * 0.00072);
    moteCloud.position.x = slow ? 0 : 0.28 * Math.cos(t * 0.00038);
    moteCloud.visible = g.pose[deck][1] < 7 && Math.abs(g.pose[deck][0]) < 6;
  });
  const frostCanvas = canvas(256, 512);
  for (let n = 0; n < 21000; n++) {
    const x = rnd() * 256,
      y = rnd() * 512,
      h = Math.min(x, 256 - x, y * 0.65, (512 - y) * 0.65);
    if (h > rnd() * 25) continue;
    frostCanvas.fillStyle = "rgba(192,216,222," + rnd() * 0.31 + ")";
    frostCanvas.fillRect(x, y, 0.4 + rnd() * 2, 1 + rnd() * 6);
  }
  for (let j = 0; j < 40; j++) {
    const x = 256 * rnd(),
      y = rnd() * 512;
    frostCanvas.fillStyle = "#bbcfd81f";
    frostCanvas.fillRect(x, y, 0.64, 4 + rnd() * 31);
  }
  const frostPane = new T.MeshBasicMaterial({
    map: tex(frostCanvas),
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  for (let k = -5; k < 5; k++)
    put(
      new T.PlaneGeometry(0.92, 2.03),
      frostPane,
      (k + 0.5) * 0.95,
      1.951,
      -2.222,
      -0.21,
    );
  // Self-illuminated route strips on both stairs and landings. Fire shutters retract on clearance.
  const guideLight = lit("#bba479");
  for (const base of [4, 16]) {
    const y = base === 4 ? 0 : -5.2,
      z = base === 4 ? 4 : 20;
    const shutter = box(
      0,
      y + 1.22,
      z,
      1.93,
      2.44,
      0.125,
      navy,
      0.028,
      0,
      true,
    );
    const latch = box(0, y + 1.42, z, 1.91, 0.116, 0.143, red, 0, 0, true);
    changes.push((g) => {
      latch.visible = shutter.visible = stairsClosed(g);
    });
    for (let j = 0; j < 16; j++)
      for (const k of [-1, 1])
        box(
          k * 0.792,
          (base === 4 ? 0 : -2.6) - j * 0.1625 + 0.014,
          base + 0.125 + j * 0.25,
          0.044,
          0.012,
          0.195,
          guideLight,
        );
  }
  for (let j = 0; j < 16; j++)
    for (const k of [-1, 1])
      box(k * 0.771, -2.566, 8.25 + j * 0.5, 0.035, 0.01, 0.346, guideLight);
  for (const k of [-1, 1]) {
    for (const z of [8.6, 11.23, 14.76, 15.61])
      box(k * 0.756, -2.533, z, 0.22, 0.02, 0.056, guideLight);
    ink(
      k === 1 ? "↑  BRIDGE" : "↑  ENGINE ROOM",
      0,
      -0.364,
      k === 1 ? 8.12 : 15.88,
      1.46,
      0.132,
      black,
      "#aef4c9",
      k === 1 ? 0 : P,
    );
    box(0, -0.374, k === 1 ? 8.05 : 15.95, 1.94, 0.255, 0.105, navy);
  }
  ink("MAST SCOPE  ←", -0.21, -3.123, 20.128, 1.38, 0.152);
  ink("TANKS  →", -0.21, -3.321, 20.128, 1.19, 0.133);
  const crt = spot(-1.38, 1.43, -0.29, 0x7effd7, 1, 1.85);
  const backup = spot(-2.02, -3.73, 23.03, 0x82e6c9, 0.69, 1.69);
  const beacon = new T.SpotLight(0xff3017, 0, 8, 0.58, 0.83, 1.46);
  beacon.position.set(-0.45, -2.79, 23.91);
  beacon.castShadow = true;
  beacon.shadow.mapSize.set(512, 512);
  beacon.shadow.bias = -0.0005;
  beacon.shadow.radius = 3;
  lamp.shadow.radius = 2.65;
  root.add(beacon, beacon.target);
  const dome = lit("#692e22");
  cyl(-0.45, -2.561, 23.91, 0.129, 0.24, dome);
  cyl(-0.45, -2.416, 23.91, 0.163, 0.056, steel);
  const redGlow = glow(root, -0.45, -2.701, 23.91, 1.59, 0xff4718);
  const rim = spot(0, -0.42, 13.86, 0x9be0ee, 4.3, 4);
  const crtHalo = glow(root, -1.79, 1.43, -0.56, 0.79, 0x5fe4c5, 0.095);
  for (const z of [9.8, 12.68, 14.14])
    glow(root, 1.27, -0.48, z, 0.49, 0xff9654, 0.19);
  changes.push((g, t, slow) => {
    const k = slow
      ? 1
      : 0.968 +
        0.019 * Math.sin(t * 0.013) +
        0.013 * Math.sin(t * 0.046) -
        0.18 * Math.pow(Math.max(0, Math.sin(t * 0.00164)), 68);
    const emergency = (!!g.wake && !g.clear) || (!!g.sealed && g.balance < 2);
    const a = slow ? 0 : t * 0.0032;
    beacon.target.position.set(
      -0.45 + Math.cos(a) * 4,
      -3.91,
      23.91 + Math.sin(a) * 4,
    );
    beacon.shadow.autoUpdate = emergency;
    hall.color.set(g.wake ? 0xadffe0 : 0xffb169);
    crt.color.set(g.wake ? 0x61ffba : 0xffa23d);
    warm.color.set(g.heating ? 0xa1ddce : 0xffa962);
    beacon.intensity = emergency ? 39 : 0;
    redGlow.visible = emergency;
    dome.color.set(emergency ? "#ff4321" : "#531d15");
    guideLight.color.set(
      !g.wake ? "#937247" : stairsClosed(g) ? "#f34428" : "#81d6b0",
    );
    mess.intensity = (g.heating ? 0.35 : 6.9) * k;
    warm.intensity = (g.heating ? 2.16 : 9.65) * k;
    bay.intensity = (emergency ? 3.34 : 8.7) * k;
    hall.intensity = (g.wake ? 4 : 5.8) * k;
    hall.position.set(-1.18, -0.47, 11.36);
    crt.intensity = 0.68 * k;
    backup.intensity = 0.65 * k;
    crtHalo.material.opacity = 0.09 * k;
    rim.intensity = g.sealed ? 1.61 : 4.4;
  });

  await yieldScene("Sounding the shelf");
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
    skyMaterial.color.setScalar(g.balance === 2 ? (B ? 0.55 : 4.7) : 1),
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
  // The shore hunters and the partly seen silhouettes beyond the channel.
  const hide = new T.MeshStandardMaterial({
      color: 0x121b22,
      roughness: 0.44,
      normalMap: surface.texture("denim_fabric", true),
    }),
    horn = hide.clone(),
    bone = hide.clone();
  horn.color.set(0x2f2725);
  horn.roughness = 0.54;
  horn.map = surface.texture("rock_face_03");
  horn.normalMap = surface.texture("rock_face_03", true);
  horn.normalScale.set(1.25, 1.25);
  horn.roughnessMap = surface.texture("rock_face_03", "rough");
  hide.map = surface.texture("denim_fabric");
  hide.roughnessMap = surface.texture("denim_fabric", "rough");
  bone.color.set(0xb1aa91);
  function penguin(x: number, z: number) {
    const group = new T.Group(),
      head = new T.Group(),
      wings: T.Group[] = [],
      flippers: T.Group[] = [];
    marsh.add(group);
    group.position.set(x, 0.42, z);
    group.add(head);
    head.position.set(0, 2.05, 0.045);
    const body = new T.LatheGeometry(
      [
        [0, 0.1],
        [0.18, 0.12],
        [0.33, 0.22],
        [0.4, 0.63],
        [0.421, 1.05],
        [0.38, 1.42],
        [0.32, 1.64],
        [0.21, 1.88],
        [0.156, 2.17],
        [0, 2.23],
      ].map(([x, y]) => new T.Vector2(x, y)),
      32,
    );
    shape(group, body, hide, 0, 0, 0, 1, 1, 0.89);
    shape(group, oval, bone, 0, 1.04, 0.193, 0.303, 0.786, 0.207).rotation.x =
      -0.086;
    shape(head, oval, hide, 0, 0.183, 0.041, 0.209, 0.257, 0.232).rotation.x =
      0.23;
    shape(head, oval, hide, 0, 0.063, 0, 0.186, 0.259, 0.162);
    for (const k of [-1, 1]) {
      shape(
        head,
        cone,
        horn,
        0,
        0.167 + k * 0.037,
        0.558,
        0.084,
        0.82,
        0.042,
      ).rotation.x = 1.805 - k * 0.045;
      shape(head, oval, black, k * 0.147, 0.252, 0.19, 0.051, 0.051, 0.05);
      shape(head, oval, amber, k * 0.166, 0.25, 0.224, 0.021, 0.016, 0.021);
      shape(
        head,
        oval,
        bone,
        k * 0.184,
        0.141,
        0.126,
        0.012,
        0.106,
        0.024,
      ).rotation.x = 0.89;
      const wing = new T.Group(),
        foot = new T.Group();
      wing.position.set(k * 0.347, 1.62, 0);
      group.add(wing, foot);
      wings.push(wing);
      flippers.push(foot);
      shape(
        wing,
        oval,
        hide,
        k * 0.062,
        -0.553,
        -0.014,
        0.088,
        0.752,
        0.214,
      ).rotation.set(0.24, 0, k * 0.171);
      shape(foot, oval, horn, k * 0.166, 0.07, 0.12, 0.147, 0.063, 0.278);
      for (let j = -1; j <= 1; j++)
        shape(
          foot,
          cone,
          horn,
          k * 0.166 + j * 0.07,
          0.07,
          0.367,
          0.033,
          0.222,
          0.032,
        ).rotation.x = 1.719;
      for (let j = 0; j < 9; j++)
        shape(
          wing,
          cone,
          hide,
          k * (0.088 + j * 0.009),
          -0.741 - 0.052 * j,
          -0.124 - 0.017 * j,
          0.04,
          0.427,
          0.092,
        ).rotation.x = 3.56;
    }
    changes.push((g, t, slow) => {
      const f = g.suit[deck],
        state =
          group === hunter
            ? predatorState(f, t)
            : group === bird && t - g.attack < 1900
              ? "CHARGE"
              : t - g.beam < 2000
                ? "ALERT"
                : "STATUE_IDLE",
        charge = state === "CHARGE",
        alert = state === "ALERT",
        moving =
          charge ||
          (group === hunter && (t < f.trail || t - f.distract < 16000)),
        step = slow || !moving ? 0 : Math.sin(t * (charge ? 0.018 : 0.007));
      head.rotation.z =
        slow || charge
          ? 0
          : alert
            ? 0.42
            : 0.25 * Math.pow(Math.max(0, Math.sin(t * 0.00082 + x)), 100);
      head.rotation.x = charge ? -0.29 + 0.07 * step : 0.04;
      for (let i = 0; i < 2; i++) {
        const side = i * 2 - 1;
        wings[i].rotation.z =
          side * (charge ? 0.91 : alert ? 0.48 : 0.045) + step * 0.09;
        wings[i].rotation.x = -0.37 * step * side;
        flippers[i].position.z = step * 0.24 * side;
        flippers[i].position.y = Math.max(0, side * step) * 0.17;
      }
    });
    return group;
  }
  function quadruped(armoured: boolean) {
    const group = new T.Group();
    shape(group, oval, hide, 0, 0.78, 0, 0.354, 0.418, 0.936);
    shape(group, oval, hide, 0, 0.897, 0.39, 0.412, 0.473, 0.555);
    if (armoured) {
      for (let i = 0; i < 80; i++) {
        const k = i % 2 ? 1 : -1;
        const tuft = shape(
          group,
          cone,
          hide,
          k * (0.32 + 0.05 * Math.sin(i)),
          0.614 + 0.052 * Math.cos(i * 3.1),
          0.743 - (1.37 * i) / 80,
          0.043,
          0.52 + 0.19 * Math.sin(i),
          0.11,
        );
        tuft.rotation.x = P + 0.34;
      }
    }
    shape(group, oval, horn, 0, 0.72, 0.962, 0.254, 0.26, 0.427).rotation.x =
      0.31;
    shape(group, rock, horn, 0, 0.579, 1.244, 0.21, 0.127, 0.32).rotation.x =
      0.19;
    shape(group, rock, hide, 0, 0.451, 1.21, 0.16, 0.093, 0.29).rotation.x =
      0.27;
    for (const k of [-1, 1]) {
      shape(
        group,
        rock,
        horn,
        k * 0.207,
        0.728,
        1.04,
        0.13,
        0.173,
        0.304,
      ).rotation.x = 0.49;
      shape(group, rock, black, k * 0.17, 0.769, 1.217, 0.082, 0.069, 0.132);
      for (let j = 0; j < 6; j++) {
        const scale = 1 - j * 0.108;
        const barb = shape(
          group,
          cone,
          horn,
          k * (0.44 - 0.021 * j),
          1.16 - 0.06 * j,
          0.56 - j * 0.212,
          0.114 * scale,
          0.54 * scale,
          0.116,
        );
        barb.rotation.set(-0.85 + j * 0.033, 0, -k * (0.65 + 0.093 * j));
        const fang = shape(
          group,
          cone,
          bone,
          k * (0.128 + 0.014 * j),
          0.471 + j * 0.013,
          1.476 - 0.055 * j,
          0.017,
          0.114 + j * 0.009,
          0.017,
        );
        fang.rotation.x = P - 0.28;
        shape(
          group,
          rock,
          horn,
          k * 0.35,
          0.9 - j * 0.012,
          0.62 - 0.2 * j,
          0.146,
          0.24,
          0.283,
        ).rotation.x = -0.53;
      }
      for (let j = 0; j < 3; j++)
        shape(
          group,
          cone,
          horn,
          k * (0.092 + 0.084 * j),
          1.32,
          0.55 - j * 0.2,
          0.087,
          0.462 - j * 0.087,
          0.134,
        ).rotation.x = -0.86;
    }
    for (let j = 0; j < 9; j++) {
      const a = j / 9,
        y = 1.177 - 0.14 * a - 0.211 * a * a;
      shape(
        group,
        rock,
        armoured ? hide : horn,
        0,
        y,
        0.643 - 0.173 * j,
        0.46 - 0.122 * a,
        0.23,
        0.305,
      ).rotation.x = -0.48;
      shape(
        group,
        cone,
        horn,
        0,
        y + 0.162,
        0.554 - 0.173 * j,
        0.086,
        0.316,
        0.117,
      ).rotation.x = -0.62;
    }
    for (const k of [-1, 1]) {
      shape(group, oval, amber, k * 0.169, 0.77, 1.33, 0.019, 0.011, 0.033);
      shape(
        group,
        cone,
        bone,
        k * 0.142,
        0.524,
        1.359,
        0.046,
        0.217,
        0.049,
      ).rotation.x = 3;
      for (const h of [-1, 1]) {
        const leg = new T.Group();
        leg.position.set(k * 0.32, 0.84, h * 0.57);
        group.add(leg);
        shape(leg, oval, hide, 0, -0.18, 0, 0.154, 0.446, 0.201).rotation.x =
          h * 0.31;
        shape(
          leg,
          oval,
          horn,
          k * 0.038,
          -0.577,
          -h * 0.051,
          0.087,
          0.293,
          0.094,
        ).rotation.x = -h * 0.29;
        shape(leg, oval, hide, k * 0.047, -0.776, 0.085, 0.138, 0.079, 0.19);
        changes.push((g, t, slow) => {
          const charge = !armoured && t < g.suit[deck].charge;
          const a = slow
            ? 0
            : Math.sin(
                t * (armoured ? 0.0012 : charge ? 0.015 : 0.0045) +
                  k * h * 1.57,
              );
          leg.rotation.x = a * (armoured ? 0.11 : charge ? 0.61 : 0.23);
          leg.position.y = 0.84 + 0.053 * Math.max(0, a);
        });
      }
    }
    return group;
  }
  const observers: T.Group[] = [];
  const bird = penguin(0, -10),
    bird2 = penguin(-7, -14);
  shape(bird, rock, "#adc4ce", 0, -2.15, 0, 2.72, 2.27, 1.95);
  const reef = shape(marsh, rock, gray, 3, -2.81, -9, 1.93, 2, 1.97);
  for (let i = 0; i < 5; i++) {
    const x = (i % 2 ? 1 : -1) * 5.96,
      z = -8 - i * 3;
    shape(marsh, rock, surface.stone, x, -3.36, z, 2.01, 1.47, 1.92);

    // The figures at the fog line never animate, even when the searchlight catches them.
    const figure = new T.Group();
    marsh.add(figure);
    observers.push(figure);
    figure.position.set(x, -2.05, z);
    figure.rotation.y = -Math.atan2(x, -z);
    const wrap = new T.LatheGeometry(
      [
        [0.316, 0.566],
        [0.264, 0.91],
        [0.174, 1.169],
        [0.24, 1.333],
        [0.276, 1.427],
        [0.192, 1.492],
        [0.077, 1.522],
      ].map(([u, v]) => new T.Vector2(u, v)),
      24,
    );
    const fold = wrap.attributes.position;
    for (let j = 0; j < fold.count; j++) {
      const x = fold.getX(j),
        y = fold.getY(j),
        z = fold.getZ(j),
        a = Math.atan2(z, x),
        k = 1 + 0.092 * Math.cos(9 * a + y);
      fold.setXYZ(
        j,
        x * k,
        y + 0.063 * Math.sin(4 * a) * Math.max(0, 1 - y),
        z * k,
      );
    }
    wrap.computeVertexNormals();
    shape(figure, wrap, hide, 0, 0, 0, 1, 1, 0.746);
    shape(figure, oval, horn, 0, 1.636, 0, 0.135, 0.191, 0.152);
    shape(figure, oval, hide, 0, 1.628, -0.053, 0.154, 0.24, 0.142);
    for (const k of [-1, 1]) {
      shape(
        figure,
        oval,
        hide,
        k * 0.239,
        1.154,
        0,
        0.073,
        0.337,
        0.096,
      ).rotation.z = k * 0.041;
      shape(figure, oval, horn, k * 0.259, 0.815, 0.026, 0.049, 0.123, 0.063);
      shape(figure, oval, "#8c7163", k * 0.102, 0.443, 0, 0.073, 0.417, 0.083);
      shape(
        figure,
        oval,
        "#997560",
        k * 0.102,
        0.061,
        0.048,
        0.077,
        0.052,
        0.164,
      );
      for (let toe = 0; toe < 4; toe++)
        shape(
          figure,
          oval,
          "#997560",
          k * (0.059 + toe * 0.029),
          0.052,
          0.172,
          0.021,
          0.026,
          0.058 - 0.007 * toe,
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
    skyMaterial.map = g.balance === 2 ? atlas : night;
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
      const a = quadruped(true);
      walkers.push(a);
      horizon.add(a);
      a.position.set(93 + i, -2.87, 2 + i * 9);
      a.rotation.y = -1.19;
      a.scale.setScalar(3.17 + i * 0.23);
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
  await yieldScene("Surveying both shores");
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
    prop("boulder_01", x, y - 0.62, z, w * 1.94, 0, ground);
  }
  for (let j = 0; j < 69; j++) {
    const r = 15.4 + rnd() * 67;
    for (const k of [-1, 1]) {
      const q = (width(r) + 1.91 + rnd() * 2) * k;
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
        B ? darkCliff : glacier,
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
  // Survey wreckage and short blind walls for hiding from the patrol.
  for (const [r, q, w, b, h] of ruins(deck)) {
    const x = s * r,
      z = ez + q,
      y = fieldHeight(r, q);
    box(
      x,
      y + h / 2 - 0.23,
      z,
      w,
      h + 0.46,
      b,
      B ? iron : surface.planks,
      0.028,
    );
    const across = w > b,
      span = Math.max(w, b);
    for (let j = -1; j <= 1; j++) {
      const u = j * (span * 0.5 - 0.11),
        a = x + (across ? u : 0),
        c = z + (across ? 0 : u),
        v = h + 0.18 + rnd() * 0.54;
      box(a, y + v * 0.5 - 0.13, c, 0.138, v + 0.26, 0.132, steel);
      box(a, y + v, c, 0.169, 0.087, 0.169, surface.ice);
    }
    box(x, y + h, z, w + 0.061, 0.13, b + 0.07, chunk, 0.04);
    if (across) {
      ink(
        B
          ? "D–6    /    LINE   " + r
          : r === 27
            ? "ARGENTINA   •   1887"
            : r === 39
              ? "KAISERLICHE  STATION"
              : "PUERTO   /   ESPAÑA",
        x,
        y + h * 0.6,
        z + (q > 0 ? -1 : 1) * (b / 2 + 0.02),
        2.29,
        0.28,
        black,
        "#d8caaa",
        q > 0 ? P : 0,
      );
      if (B) {
        cyl(x, y + 2.663, z, 0.048, 5.61, steel);
        for (let j = 0; j < 3; j++)
          box(x, y + 5.36 - 0.46 * j, z, 1.014, 0.095, 0.083, black);
        glow(ground, x, y + 5.673, z, 0.95, 0xff3313, 0.43);
      }
    }
  }
  if (!B) {
    // Thin water over rutted peat. Place the reed roots on the same height field as the player.
    const blades: number[] = [],
      pools = [
        [23, -4, 3.5, 2],
        [30, 5, 4.4, 2.8],
        [41, -3, 4, 1.7],
        [47, 9, 3.3, 2.1],
        [55, 10, 4, 2.4],
        [63, -8, 4.1, 2],
        [71, 5, 3.5, 2.1],
      ];
    const water = new T.MeshStandardMaterial({
      color: 0x253e43,
      roughness: 0.19,
      metalness: 0.43,
      normalMap: surface.mud.normalMap,
      normalScale: new T.Vector2(0.13, 0.13),
      side: T.DoubleSide,
    });
    for (const [a, b, u, v] of pools) {
      for (let j = 0; j < 2; j++) {
        const patch = new T.RingGeometry(0.002, 1, 58, 19),
          p = patch.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            z = p.getY(i),
            theta = Math.atan2(z, x),
            scale =
              (1 + 0.083 * Math.sin(7 * theta) + 0.14 * Math.sin(3 * theta)) *
              (j ? 0.71 : 1);
          const r = a + u * x * scale,
            q = b + v * z * scale;
          p.setXYZ(i, r, fieldHeight(r, q) + 0.046 + j * 0.026, ez + q);
        }
        patch.computeVertexNormals();
        patch.computeBoundingSphere();
        const peat = surface.mud.clone();
        peat.side = T.DoubleSide;
        ground.add(new T.Mesh(patch, j ? water : peat));
      }
      for (let j = 0; j < 72; j++) {
        const t = rnd() * 6.283,
          r = a + u * Math.cos(t) * (0.86 + rnd() * 0.34),
          q = b + v * Math.sin(t);
        for (let k = 0; k < 8; k++) {
          const x = r + rnd() * 0.21,
            z = ez + q + rnd() * 0.26,
            y = fieldHeight(x, z - ez) + 0.018;
          blades.push(
            x - 0.013,
            y,
            z,
            x + 0.014,
            y,
            z,
            x - 0.16 + rnd() * 0.24,
            y + 0.19 + rnd() * 0.52,
            z + rnd() * 0.22,
          );
        }
      }
    }
    const grass = new T.BufferGeometry();
    grass.setAttribute("position", new T.Float32BufferAttribute(blades, 3));
    grass.computeVertexNormals();
    ground.add(
      new T.Mesh(
        grass,
        new T.MeshStandardMaterial({ color: 0x584831, side: T.DoubleSide }),
      ),
    );
  } else {
    for (let i = 0; i < 24; i++) {
      const r = 22 + rnd() * 63,
        k = i % 2 ? 1 : -1;
      if (k < 0 && Math.abs(r - 60) < 10) continue;
      const h = 7 + rnd() * 17,
        q = k * (width(r) + 6 + rnd() * 6);
      const peak = shape(
        ground,
        new T.ConeGeometry(1, 1, 7, 8),
        darkCliff,
        -r,
        h * 0.39 - 5,
        ez + q,
        2 + rnd() * 2,
        h,
        2 + rnd() * 1.7,
      );
      peak.rotation.z = 0.24 * Math.sin(i * 2);
      peak.rotation.x = -k * 0.152;
    }
  }
  const banks = Array.from({ length: 32 }, (_, i) => {
    const cloud = new T.Sprite(
      new T.SpriteMaterial({
        map: pollen,
        color: B ? 0x86a3b9 : 0xcad4cb,
        opacity: 0.108,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    cloud.scale.set(26 + rnd() * 22, 2.6 + rnd() * 5, 1);
    cloud.position.set(
      s * (19 + i * 2),
      -3 + rnd() * 1.8,
      ez + Math.sin(i * 1.78) * 16,
    );
    ground.add(cloud);
    return cloud;
  });
  changes.push((g, t, slow) => {
    banks.forEach((bank, i) => {
      if (!slow)
        bank.position.z =
          ez + Math.sin(i * 1.78) * 16 + 4 * Math.sin(t * 0.00032 + i);
      bank.visible = g.pose[deck][1] > ez - 18;
    });
  });
  const hunter = B ? quadruped(false) : penguin(0, 0);
  ground.add(hunter);
  if (!B) {
    for (const [i, source] of observers.entries()) {
      const silhouette = source.clone(),
        r = 24 + i * 10.7,
        q = i % 2 ? -6.4 : 7.2;
      silhouette.position.set(r, fieldHeight(r, q), ez + q);
      silhouette.rotation.y = q > 0 ? P : 0;
      const material = new Map<T.Material, T.Material>();
      silhouette.traverse((node) => {
        if (node instanceof T.Mesh) {
          const src = node.material;
          if (!material.has(src)) {
            const m = src.clone();
            m.transparent = true;
            material.set(src, m);
          }
          node.material = material.get(src);
        }
      });
      ground.add(silhouette);
      let gone = false;
      changes.push((g) => {
        if (!g.outside.A) gone = false;
        const [x, z] = g.pose.A,
          dist = Math.hypot(x - r, z - ez - q);
        if (dist < 5.6) gone = true;
        silhouette.visible = !gone && dist < 31;
        if (silhouette.visible)
          for (const m of material.values())
            m.opacity =
              0.81 *
              T.MathUtils.smoothstep(dist, 5.6, 10.5) *
              (1 - T.MathUtils.smoothstep(dist, 21, 31));
      });
    }
  }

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
        "barrel_stove",
        x - s * 0.69,
        fieldHeight(r - 0.69, q + 1.5) - 0.06,
        z + 1.5,
        index ? 1.03 : 0.88,
        handed,
        ground,
      );
      const stockY = fieldHeight(r - 0.55, q - 1.48);
      box(
        x - s * 0.55,
        stockY + 0.238,
        z - 1.48,
        0.811,
        0.545,
        0.959,
        surface.planks,
        0.022,
      );
      box(
        x - s * 0.55,
        stockY + 0.54,
        z - 1.48,
        0.847,
        0.071,
        1.013,
        surface.planks,
        0.017,
      );
      for (const k of [-1, 1]) {
        box(
          x - s * 0.55,
          stockY + 0.26,
          z - 1.48 + 0.33 * k,
          0.863,
          0.55,
          0.048,
          iron,
          0.005,
        );
        box(
          x - s * 0.55,
          stockY + 0.58,
          z - 1.48 + 0.33 * k,
          0.863,
          0.015,
          0.048,
          iron,
        );
        for (const h of [-1, 1])
          cyl(
            x - s * 0.991,
            stockY + 0.28 + 0.185 * h,
            z - 1.48 + 0.33 * k,
            0.013,
            0.026,
            steel,
            "x",
          );
      }
      ink(
        "P O S T   /   0 4",
        x - s * 0.967,
        stockY + 0.295,
        z - 1.48,
        0.451,
        0.105,
        black,
        "#d9cfae",
        handed,
      );
      if (index || B)
        prop(
          "old_military_crate",
          x - s * 0.55,
          stockY + 0.59,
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
      glow(
        ground,
        x - s * 1.135,
        fieldHeight(r - 0.69, q + 1.5) + 0.45,
        z + 1.5,
        1.7,
        0xff741c,
        0.63,
      );
      record(
        (index ? 6 : 4) + Number(B),
        x - s * 0.156,
        y + 1.224,
        z,
        handed,
        index ? "LOG" : "CAMP  /  A",
      );

      if (!B && index === 0) {
        // Abandoned boots on the crate, bare tracks walking away from the fire.
        for (let i = 0; i < 4; i++) {
          const xx = x - 0.6,
            zz = z - 1.785 + 0.199 * i,
            base = fieldHeight(r - 0.55, q - 1.48) + 0.574;
          box(xx, base + 0.093, zz, 0.34, 0.157, 0.156, wood, 0.069);
          box(xx, base + 0.024, zz, 0.367, 0.052, 0.17, black, 0.022);
          cyl(xx + 0.078, base + 0.235, zz, 0.091, 0.271, wood);
          cyl(xx + 0.078, base + 0.373, zz, 0.075, 0.014, black);
          for (let j = 0; j < 3; j++)
            cyl(xx + 0.078, base + 0.148 + j * 0.05, zz, 0.093, 0.011, dark);
        }
        for (let i = 0; i < 13; i++) {
          const a = r - 1.4 - i * 0.44,
            b = q + 0.928 + Math.sin(i * 0.49) * 0.5 + 0.09 * (i % 2 ? 1 : -1);
          const mark = (u: number, v: number, w: number, d: number) =>
            put(
              new T.SphereGeometry(1, 9, 6).scale(w, 0.011, d),
              "#665e54",
              a + u,
              fieldHeight(a + u, b + v) + 0.017,
              ez + b + v,
            );
          mark(0, 0, 0.094, 0.04);
          mark(0.089, 0, 0.049, 0.034);
          for (let toe = 0; toe < 5; toe++)
            mark(
              -0.117 + 0.004 * toe,
              (toe - 2) * 0.019,
              0.016 - 0.0014 * toe,
              0.009,
            );
        }
        for (let i = 0; i < 3; i++) {
          const a = r + 0.3 + 1.24 * i,
            b = q - 3.35,
            base = fieldHeight(a, b);
          put(
            new T.IcosahedronGeometry(1, 1).scale(0.315, 0.783, 0.28),
            surface.stone,
            a,
            base + 0.41,
            ez + b,
          );
          for (let k = 0; k <= i; k++)
            box(
              a - 0.068 + 0.065 * k,
              base + 0.736,
              ez + b + 0.24,
              0.023,
              0.268,
              0.025,
              "#d3bc9a",
              0.006,
              0.14,
            );
        }
      }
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
    if (mast) {
      const beacon = lit("#f6090a");
      beacon.fog = false;
      const flare = glow(
        ground,
        x - s * 0.26,
        y + 4.12,
        z,
        3.9,
        0xff0011,
        0.79,
      );
      for (const h of [3.78, 4.1, 4.42]) cyl(x, y + h, z, 0.21, 0.235, beacon);
      for (const k of [-1, 1])
        box(x - s * 0.34, y + 1.62, z + k * 0.79, 0.104, 2.32, 0.094, beacon);
      ink(
        "RIDGE   /   RADIO",
        x - s * 0.391,
        y + 2.33,
        z,
        1.57,
        0.236,
        "#930916",
        "#fff9e1",
        handed,
      );
      changes.push((g, t, slow) => {
        flare.material.opacity = slow
          ? 0.64
          : 0.57 + 0.29 * Math.sin(t * 0.0041);
      });
      continue;
    }
    ball(x, y + 4.021, z, 0.124, amber);
    glow(ground, x, y + 4.021, z, 2.4, 0xff9c39, 0.84);
    glow(ground, x - s * 0.98, y + 2.192, z, 1.26, 0xff9933, 0.54);
    box(x - s * 0.77, y + 2.32, z, 0.204, 0.062, 0.67, amber);
  }
  for (const [r, q] of flags(deck)) {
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
    const drill = !!g.outside[deck] && Math.abs(x) < 16;
    hunter.position.set(
      s * (drill ? 20 : f.hunter),
      drill ? fieldHeight(20, -1.8) : fieldHeight(f.hunter, f.offset),
      ez + (drill ? -1.8 : f.offset),
    );
    const charge = predatorState(f, t) === "CHARGE",
      moving = charge || t < f.trail || B || t - f.distract < 16000;
    if (moving || drill)
      hunter.rotation.y = Math.atan2(
        x - hunter.position.x,
        z - hunter.position.z,
      );
    hunter.rotation.z =
      slow || !moving
        ? 0
        : (charge ? 0.111 : 0.038) * Math.sin(t * (charge ? 0.025 : 0.007));
    hunter.rotation.x = charge ? (B ? 0.08 : 0.249) : 0;
    if (charge && !slow)
      hunter.position.y += 0.124 * Math.abs(Math.sin(t * 0.018));
    storm.position.x = slow ? 0 : 6 * Math.sin(t * 0.00055);
    storm.position.y = slow ? -5 : -4 - ((t * 0.0011) % 5);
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
    lightPool.intensity = ground.visible
      ? slow
        ? 8
        : 8 + Math.sin(t * 0.019) * 0.49 + 0.34 * Math.cos(t * 0.033)
      : 0;
  });

  await yieldScene("Laying the observatory cable");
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
  // The prints cross the cable and stop inside the ice.
  for (let i = 0; i < 11; i++) {
    const q = -31.7 - 0.14 * i + (i % 2 ? 0.11 : 0),
      a = tunnelAxis(q) - 2.3 + i * 0.462;
    const y = fieldHeight(a, q);
    put(
      new T.SphereGeometry(1, 12, 7).scale(0.126, 0.012, 0.053),
      surface.mud,
      s * a,
      y + 0.015,
      ez + q,
    );
    for (let toe = 0; toe < 5; toe++)
      ball(
        s * (a + 0.143 - toe * 0.007),
        y + 0.014,
        ez + q - 0.052 + 0.024 * toe,
        0.017,
        surface.mud,
      );
  }
  const markerX = s * tunnelAxis(-32),
    markerY = fieldHeight(Math.abs(markerX), -32);
  ink(
    "03   /   INNER DOOR",
    markerX,
    markerY + 2.67,
    ez - 32,
    1.98,
    0.19,
    "#261918",
    "#ffb573",
  );
  for (const k of [-1, 1])
    cyl(markerX + k * 0.86, markerY + 3.48, ez - 32, 0.036, 1.49, iron);
  const caveLamp = spot(0, 0, 0, 0xff2915, 0, 7.5);
  const markers: T.Sprite[] = [];
  for (let q = -17; q >= -49; q -= 6) {
    const a = tunnelAxis(q),
      x = s * a,
      y = fieldHeight(a, q) + 3.24,
      z = ez + q;
    cyl(x, y + 0.61, z, 0.047, 1.34, steel);
    cyl(x, y, z, 0.206, 0.157, black);
    cyl(x, y - 0.174, z, 0.131, 0.21, red);
    markers.push(glow(ground, x, y - 0.235, z, 1.83, 0xff260b, 0.67));
  }
  changes.push((g, t, slow) => {
    const [x, z] = g.pose[deck],
      q = z - ez;
    caveLamp.visible = !!g.outside[deck] && q < -10;
    if (!caveLamp.visible) return;
    const pulse = slow ? 1 : 0.75 + 0.25 * Math.sin(t * 0.0037);
    for (const light of markers)
      (light.material as T.SpriteMaterial).opacity = 0.77 * pulse;
    const nearest = markers.reduce((a, b) =>
      Math.hypot(x - a.position.x, z - a.position.z) <
      Math.hypot(x - b.position.x, z - b.position.z)
        ? a
        : b,
    );
    caveLamp.position.copy(nearest.position);
    caveLamp.position.y -= 0.22;
    caveLamp.intensity = 9 * pulse;
  });
  const cord: T.Vector3[] = [];
  for (let j = 0; j < 178; j++) {
    const { r, q, stake } = cableAt(deck, j);
    cord.push(new T.Vector3(s * r, fieldHeight(r, q) + 0.054, ez + q));
    if (j % 24 === 0 && j > 12) {
      const a = stake;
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
    new T.TubeGeometry(new T.CatmullRomCurve3(cord), 400, 0.061, 8, false),
    new T.MeshStandardMaterial({ color: 0x9c2116, emissive: 0x841108 }),
    0,
    0,
    0,
    0,
    0,
    0,
    true,
  );
  const hutX = s * tunnelAxis(-55),
    hutZ = ez - 55.3,
    hutY = fieldHeight(Math.abs(hutX), -55);
  box(hutX, hutY + 1.18, hutZ - 0.47, 5.32, 3.42, 0.69, surface.green, 0.08);
  for (let i = -4; i <= 4; i++)
    box(hutX + i * 0.63, hutY + 1.39, hutZ - 0.087, 0.056, 3.7, 0.193, steel);
  box(hutX, hutY + 0.392, hutZ + 0.26, 3.21, 0.86, 0.83, wood, 0.038);
  box(hutX, hutY + 0.82, hutZ + 0.32, 3.37, 0.058, 0.93, steel);
  const chartMap = new T.CanvasTexture(gaiaChart());
  chartMap.colorSpace = T.SRGBColorSpace;
  chartMap.anisotropy = 4;
  box(hutX, hutY + 2.127, hutZ + 0.049, 4.54, 2.63, 0.097, steel);
  put(
    new T.PlaneGeometry(4.35, 2.47),
    new T.MeshBasicMaterial({ map: chartMap }),
    hutX,
    hutY + 2.14,
    hutZ + 0.114,
  );
  for (const k of [-1, 1]) {
    prop(
      "old_military_crate",
      hutX + k * 2.3,
      fieldHeight(Math.abs(hutX + k * 2.3), -53.91),
      hutZ + 1.39,
      1.4,
      0,
      ground,
    );
    box(hutX + k * 2.322, hutY + 2, hutZ + 0.126, 0.074, 2.64, 0.09, deckGlass);
    const x = hutX + k * 0.209;
    cyl(x, hutY + 1.084, hutZ + 0.45, 0.176, 0.111, black, "z");
    cyl(x, hutY + 1.084, hutZ + 0.514, 0.139, 0.02, steel, "z");
    cyl(x, hutY + 1.084, hutZ + 0.539, 0.038, 0.033, black, "z");
    for (let j = 0; j < 3; j++)
      cyl(
        x + 0.086 * Math.cos(j * 2.094),
        hutY + 1.084 + 0.086 * Math.sin(j * 2.094),
        hutZ + 0.531,
        0.039,
        0.031,
        black,
        "z",
      );
    glow(ground, hutX + k * 2.32, hutY + 2.4, hutZ + 0.17, 2, 0xffb474, 0.18);
  }
  box(hutX, hutY + 1.064, hutZ + 0.336, 1.05, 0.425, 0.127, surface.green);
  ink(
    "JONAS  /  ORIGINAL",
    hutX + 0.956,
    hutY + 0.704,
    hutZ + 0.701,
    0.789,
    0.114,
    black,
    "#eac088",
    0,
  );
  hit("file8", hutX, hutY + 1.64, hutZ + 0.49, 4.39, 2.61);
  const enter = lit("#ecd9a5");
  for (const k of [-1, 1]) {
    const x = s * 60 + k * 2.58;
    cyl(x, -2.17, ez - 13.45, 0.058, 3.22, steel);
    box(x, -0.762, ez - 13.45, 0.19, 0.38, 0.19, red, 0.022);
    glow(ground, x, -0.73, ez - 13.45, 1.51, 0xed321b, 0.81);
  }
  ink(
    "D–6     /     OBSERVATORY",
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
    if (Math.abs(x) > 15 && q < -11) {
      const depth = T.MathUtils.smoothstep(-q, 11, 20);
      sky.intensity *= 1 - depth * 0.93;
      fill.intensity *= 1 - depth * 0.971;
      scene.environmentIntensity = 0.092 - 0.086 * depth;
      fog.color.lerp(new T.Color(0x081722), depth);
      lightPool.position.copy(pointer.position);
      lightPool.intensity = slow ? 5 : 5 + 0.95 * Math.sin(t * 0.014);
      shimmer.position.copy(lightPool.position);
    } else
      scene.environmentIntensity =
        Math.abs(x) > 2 && g.hatch[deck] ? 0.092 : 0.035;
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
  await yieldScene("Securing the decks");
  let batchAt = performance.now();
  for (const [id, { material: m, geos }] of fixed) {
    if (performance.now() - batchAt > 30) {
      await yieldScene("Securing the decks");
      batchAt = performance.now();
    }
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
  const mist = Array.from({ length: 14 }, (_, i) => {
    const layer = glow(
      root,
      -3.76 + (i % 6) * 0.79,
      -4.79,
      23.4 + Math.floor(i / 6) * 1.29,
      2.2,
      0xe6dfd7,
      0.163,
    );
    layer.material.blending = T.NormalBlending;
    layer.scale.set(3.25, 0.91, 1);
    return layer;
  });
  const fog = new T.FogExp2(0x56748a, 0.03);
  scene.fog = fog;
  function frame(g: Game, t: number, slow: boolean) {
    crew(g, t);
    const suit = g.suit[deck];
    const flicker =
      slow || !suit.damage
        ? 1
        : 0.94 +
          0.06 * Math.sin(0.064 * t) -
          0.78 * Math.pow(Math.max(0, Math.cos(t * 0.009)), 48);
    lamp.intensity = suit.torch ? (46 - suit.damage * 0.29) * flicker : 0;
    dustCone.visible = lamp.intensity > 0;
    dustCone.material.opacity = 0.013 * flicker;
    lamp.shadow.autoUpdate = lamp.intensity > 0;

    const exposed = !!g.hatch[deck] && Math.abs(g.pose[deck][0]) > 1.7;
    fill.intensity = exposed ? (B ? 0.59 : 0.966) : 0;
    sky.intensity = 0.045;
    sky.color.set(exposed ? 0xc1e3ff : 0x899cb2);
    fill.color.set(B ? 0x9fc8f6 : 0xdce9ec);
    const halon =
      g.wake && !g.clear
        ? g.fan
          ? Math.max(0, 1 - (t - g.fan) / 4000)
          : 1
        : 0;
    frostPane.opacity = g.heating
      ? 0.56 + 0.44 * Math.min(1, (t - g.heating) / 9800)
      : 0.56;
    mist.forEach((l, i) => {
      l.visible = !!halon && g.pose[deck][1] > 18;
      l.material.opacity = 0.187 * halon;
      if (l.visible && !slow) {
        l.position.x =
          -3.76 + (i % 6) * 0.79 + 0.49 * Math.sin(t * 0.00084 + i);
        l.position.y = -4.73 + 0.23 * Math.cos(t * 0.00109 + i);
        l.material.rotation = 0.18 * Math.sin(t * 0.00044 + 2 * i);
      }
    });
    const cold = !!g.wake,
      out = g.balance === 2,
      pass = route(g),
      flash = t - g.beam < 2000;

    bay.color.set(cold && !g.clear ? 0xff2718 : 0xffb46a);
    alarm.intensity =
      (cold && !g.clear) || (g.sealed && !out)
        ? slow
          ? 6
          : 6 + 2 * Math.sin(t * 0.008)
        : 0.36;
    bulb.forEach((l, i) =>
      l.color.set(
        g.festive && t - g.festive > i * 165
          ? "#443438"
          : ["#ff3027", "#ffb63d", "#56eda2"][i],
      ),
    );
    gate.visible = !out && g.pose[deck][1] < 9;
    const rupture = g.sampleDue
      ? T.MathUtils.smoothstep(t - g.sampleDue, 0, 4500)
      : 0;
    gate.position.z = -28 * (1 - rupture);
    gate.position.y = -58 * (1 - rupture);
    gate.scale.x = 0.62 + 0.38 * rupture;
    marsh.visible = !!g.shared && !out && g.pose[deck][1] < 9;
    horizon.visible = out && !!g.hatch[deck] && Math.abs(g.pose[deck][0]) > 1;
    sun.visible = !B;
    leviathan.visible = B;
    bird.visible = !B || (!!g.attack && t - g.attack < 2000);
    bird.position.x = B ? 0 : (pass.bird - 1) * 3.45;
    const strike = Math.max(0, Math.min(1, (t - g.attack) / 1550));
    const rush =
      g.attack && t - g.attack < 3100
        ? Math.min(strike, (3100 - t + g.attack) / 850)
        : 0;
    bird.position.z = -10 + 6.9 * rush;
    bird.rotation.y = !B && flash ? 0.54 * (pass.bird - 1) : 0;
    bird.rotation.x = 0.29 * rush;
    bird.position.y = 0.42 + 0.22 * rush * Math.abs(Math.sin(t * 0.014));
    bird2.visible = !B && !!g.met && !g.leg;
    reef.position.x = (pass.rock - 1) * 3.5;
    reef.visible = flash && B;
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
    if (B && halon) {
      fog.density += halon * 0.176;
    }
    fog.color.set(
      out ? (B ? 0x24374a : 0x647e89) : B && halon ? 0x655053 : 0x435b68,
    );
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
  await yieldScene("Checking textures and equipment");
  try {
    await surface.ready();
  } catch (error) {
    scene.remove(root);
    surface.dispose();
    throw error;
  }
  root.visible = true;
  stage("Warming the lights");
  return {
    frame,
    hits,
    cone: dustCone,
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
