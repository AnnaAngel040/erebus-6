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
  const fixed = new Map<T.Material, T.BufferGeometry[]>(),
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
      if (!fixed.has(material)) fixed.set(material, []);
      fixed.get(material)!.push(geo.index ? geo.toNonIndexed() : geo);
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
  const glow = canvas(128, 128),
    gradient = glow.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#ffffffff");
  gradient.addColorStop(0.22, "#ffffff55");
  gradient.addColorStop(1, "#ffffff00");
  glow.fillStyle = gradient;
  glow.fillRect(0, 0, 128, 128);
  const haze = tex(glow);
  function flare(x: number, y: number, z: number, size: number, col: string) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: haze,
        color: col,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    root.add(s);
    return s;
  }
  // Welded hull, ribbing, drains and decking
  for (let i = -4; i <= 4; i++) {
    box(i * 0.92, 1.65, -2.54, 0.915, 3.3, 0.14, B ? dark : "#a6a490");
    box(i * 0.92, 1.65, 3.54, 0.915, 3.3, 0.14, dark);
    box(i * 0.92, 3.29, 0.5, 0.91, 0.12, 6, steel);
    for (let j = -2; j <= 3; j++) {
      box(i * 0.92, -0.052, j, 0.91, 0.1, 0.99, "#36494a");
      for (let k = 0; k < 6; k++)
        box(i * 0.92, 0.001, j - 0.4 + k * 0.15, 0.84, 0.004, 0.014, black);
    }
    for (let j = 0; j < 7; j++)
      cyl(i * 0.92 - 0.417, 0.2 + j * 0.48, -2.453, 0.018, 0.04, dark, "z");
  }
  for (const sign of [-1, 1]) {
    box(sign * 4, 1.65, 0.5, 0.16, 3.3, 6, steel);
    box(sign * 3.11, 0.008, 0.5, 0.05, 0.01, 5.99, gold);
    for (let j = -2; j <= 3; j++) {
      box(sign * 3.83, 1.65, j, 0.22, 3.3, 0.11, dark);
      box(sign * 3.6, 3, j, 0.72, 0.19, 0.12, dark, 0, sign * 0.74);
      box(0, 3.17, j, 7.8, 0.14, 0.12, dark);
    }
    for (let i = 0; i < 4; i++) {
      const x = sign * (2.6 + i * 0.29);
      cyl(x, 2.92, 0.5, 0.105, 5.95, i === 2 ? rust : steel, "z");
      for (let j = -2; j <= 3; j++) cyl(x, 2.92, j, 0.12, 0.075, black, "z");
    }
  }

  for (const x of [-3.78, 3.78]) {
    cyl(x, 1.42, -2.31, 0.076, 2.85, steel);
    for (const y of [0.18, 0.76, 2.25]) cyl(x, y, -2.31, 0.093, 0.07, dark);
  }
  for (const x of [-2, 2]) {
    box(x, 3, 0.1, 1.46, 0.14, 0.48, black, 0.05);
    box(x, 2.913, 0.1, 1.3, 0.045, 0.34, B ? white : amber);
  }
  // Sealed aft door, ladder, service lockers
  box(0, 1.34, 3.34, 2.45, 2.68, 0.26, black, 0.12);
  box(0, 1.31, 3.2, 2.24, 2.58, 0.22, steel, 0.1);
  for (let i = 0; i < 6; i++)
    box(0, 0.29 + i * 0.38, 3.07, 2.08, 0.12, 0.1, dark, 0.025);
  ring(0, 1.3, 2.95, 0.35, 0.04, rust);
  for (const x of [-2.78, -2.05, 2.05, 2.78]) {
    box(x, 1.21, 3.04, 0.71, 2.42, 0.74, "#586c67", 0.035);
    for (let j = 0; j < 6; j++)
      box(x, 2.2 - j * 0.07, 2.656, 0.48, 0.027, 0.03, black);
    box(x + 0.25, 1.22, 2.63, 0.04, 0.28, 0.08, steel);
  }

  // Back wall behind the practical console. Swap the lighting plate on transfer.
  const loader = new T.TextureLoader();
  function load(name: string) {
    const m = loader.load("/" + name + ".webp");
    m.colorSpace = T.SRGBColorSpace;
    return m;
  }
  const hot = load(B ? "engine" : "bridge"),
    cold = B ? hot : load("cold");
  const view = new T.MeshBasicMaterial({ map: hot });
  put(new T.PlaneGeometry(7.78, 4.376), view, 0, 1.17, -2.05);
  // Console body, chart table and vibration mounts
  const graphite = "#283234",
    rim = "#151b1c",
    enamel = B ? "#596363" : "#586760";
  box(0, 0.465, -0.815, 2.06, 0.93, 0.69, graphite, 0.028);
  box(0, 0.895, -0.704, 2.38, 0.09, 1.005, "#6e4831", 0.018);
  box(0, 0.95, -0.237, 2.39, 0.04, 0.035, dark, 0.008);
  for (const x of [-1.14, 0, 1.14]) cyl(x, 0.923, -0.286, 0.023, 0.07, steel);
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * 0.645;
    box(x, 0.48, -0.457, 0.626, 0.686, 0.042, dark, 0.015);
    for (let k = 0; k < 8; k++)
      box(x, 0.25 + k * 0.028, -0.429, 0.46, 0.012, 0.022, black);
    box(x, 0.713, -0.416, 0.254, 0.041, 0.065, steel, 0.015);
  }
  const z = -0.436;
  function panel(x: number, w: number, h: number, m: string) {
    box(x, 0.946 + h / 2, z - 0.193, w, h, 0.366, rim, 0.015);
    box(x, 0.946 + h / 2, z - 0.015, w - 0.016, h - 0.015, 0.028, m, 0.009);
    for (const side of [-1, 1])
      for (const y of [0.978, 0.915 + h]) {
        const xx = x + side * (w / 2 - 0.033);
        cyl(xx, y, z, 0.009, 0.006, steel, "z");
        box(xx, y, z + 0.003, 0.013, 0.002, 0.002, black, 0, rnd() * 3);
      }
  }
  panel(0, 0.59, 0.431, "#49504a");
  panel(-0.59, 0.575, 0.406, enamel);
  panel(0.59, 0.575, 0.406, enamel);
  // CRT, bezel, vents and individual mechanical tuning knobs.
  box(-0.026, 1.165, z + 0.01, 0.47, 0.334, 0.06, black, 0.022);
  box(-0.026, 1.165, z + 0.039, 0.437, 0.302, 0.018, "#090d0e", 0.014);
  const screen = canvas(900, 612),
    map = tex(screen);
  put(
    new T.PlaneGeometry(0.419, 0.282),
    new T.MeshBasicMaterial({ map }),
    -0.026,
    1.165,
    z + 0.05,
  );
  hit("screen", -0.026, 1.165, z + 0.062, 0.44, 0.31);
  for (let i = 0; i < 14; i++)
    box(0.244, 1.2 + i * 0.009, z + 0.002, 0.047, 0.004, 0.005, black);
  for (const y of [1.053, 1.134]) {
    cyl(0.244, y, z + 0.018, 0.026, 0.034, black, "z");
    cyl(0.244, y, z + 0.036, 0.022, 0.004, steel, "z");
    box(0.244, y, z + 0.04, 0.029, 0.003, 0.002, black, 0, 0.74);
  }
  plate("KELVIN    •    601 / M", -0.032, 0.976, z + 0.004, 0.209, 0.018);
  // Machined fluted dials with ivory index lines and engraved scales
  function knob(x: number, y: number, r: number, name: string, op: string) {
    cyl(x, y, z + 0.008, r * 1.32, 0.012, black, "z");
    ring(x, y, z + 0.015, r * 1.24, 0.0035, steel);
    for (let i = -12; i <= 12; i++) {
      const a = i * 0.19;
      box(
        x + Math.sin(a) * r * 1.52,
        y + Math.cos(a) * r * 1.52,
        z + 0.004,
        0.002,
        i % 3 ? 0.009 : 0.02,
        0.004,
        cream,
        0,
        -a,
      );
    }
    cyl(x, y, z + 0.047, r, 0.067, black, "z");
    cyl(x, y, z + 0.082, r * 0.91, 0.004, graphite, "z");
    for (let i = 0; i < 28; i++) {
      const a = (i * Math.PI) / 14;
      cyl(
        x + Math.cos(a) * r,
        y + Math.sin(a) * r,
        z + 0.048,
        0.0028,
        0.057,
        dark,
        "z",
      );
    }
    const index = box(x, y, z + 0.087, 0.006, r, 0.003, "#ffe3b0", 0, 0, true);
    index.geometry.translate(0, r * 0.45, 0);
    plate(
      name,
      x,
      y - r * 1.63 - 0.019,
      z + 0.006,
      0.148,
      0.029,
      "#192023",
      "#e4dbbb",
    );
    hit(op, x, y, z + 0.104, r * 3.45, r * 3.8);
    return index;
  }
  function meter(x: number, y: number, label: string) {
    const c = canvas(512, 512);
    const grad = c.createRadialGradient(236, 187, 8, 256, 256, 255);
    grad.addColorStop(0, "#faeac3");
    grad.addColorStop(0.78, "#c8b489");
    grad.addColorStop(1, "#5b503a");
    c.fillStyle = grad;
    c.fillRect(0, 0, 512, 512);
    c.translate(256, 256);
    c.textAlign = "center";
    c.font = "bold 27px monospace";
    for (let k = 0; k <= 50; k++) {
      const angle = (k - 25) * 0.091;
      c.save();
      c.rotate(angle);
      c.fillStyle = k < 4 || k > 46 ? "#b32717" : "#1e2727";
      c.fillRect(-2, -224, 4, k % 5 ? 13 : 32);
      c.restore();
      c.fillStyle = "#331c0d";
      if (k % 5 === 0)
        c.fillText(
          String(k * 2),
          Math.sin(angle) * 169,
          9 - Math.cos(angle) * 169,
        );
    }
    c.fillText(label, 0, 87);
    cyl(x, y, z + 0.018, 0.098, 0.032, rim, "z");
    ring(x, y, z + 0.038, 0.091, 0.006, steel);
    put(
      new T.CircleGeometry(0.085, 60),
      new T.MeshBasicMaterial({ map: tex(c) }),
      x,
      y,
      z + 0.04,
    );
    const pointer = box(
      x,
      y,
      z + 0.049,
      0.0033,
      0.084,
      0.003,
      black,
      0,
      0,
      true,
    );
    pointer.geometry.translate(0, 0.03, 0);
    cyl(x, y, z + 0.049, 0.009, 0.012, dark, "z");
    const band = put(
      new T.RingGeometry(0.067, 0.077, 32, 1, Math.PI / 2 - 0.365, 0.73),
      new T.MeshBasicMaterial({ color: "#128552", side: T.DoubleSide }),
      x,
      y,
      z + 0.042,
      0,
      0,
      0,
      true,
    );
    return { pointer, band };
  }
  const intake = meter(-0.716, 1.207, B ? "DRAFT" : "FLOW"),
    gyro = meter(0.716, 1.207, "GYRO");
  const trim = knob(-0.465, 1.21, 0.055, B ? "INLET" : "EXHAUST", "trim");
  const duct = knob(-0.715, 1.026, 0.035, B ? "CALL" : "TRUNK", "duct");
  const helm = knob(0.464, 1.21, 0.055, B ? "OPTICS" : "COURSE", "helm");
  hit("meter", -0.716, 1.207, z + 0.066, 0.19, 0.19);
  hit("gyro", 0.716, 1.207, z + 0.066, 0.19, 0.19);
  function handle(x: number, op: string, name: string) {
    box(x, 1.034, z + 0.004, 0.042, 0.113, 0.013, black, 0.004);
    for (const side of [-1, 1])
      box(
        x + 0.029 * side,
        1.034,
        z + 0.023,
        0.008,
        0.122,
        0.055,
        steel,
        0.003,
      );
    cyl(x, 1.034, z + 0.047, 0.009, 0.083, steel, "z");
    const lever = box(
      x,
      1.068,
      z + 0.092,
      0.076,
      0.031,
      0.031,
      rust,
      0.007,
      0,
      true,
    );
    plate(name, x + 0.111, 1.076, z + 0.005, 0.116, 0.029);
    hit(op, x, 1.039, z + 0.121, 0.12, 0.15);
    return lever;
  }
  const lever = handle(
    -0.523,
    B ? "knock" : "transfer",
    B ? "SIGNAL" : "DIVERT",
  );
  const clamp = handle(0.703, "lock", B ? "SIGHT" : "LOCK");
  const lamps = [lit("#272523"), lit("#272523"), lit("#272523")];
  const plugs: T.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const x = 0.392 + i * 0.086;
    cyl(x, 1.043, z + 0.019, 0.023, 0.034, rim, "z");
    ring(x, 1.043, z + 0.036, 0.018, 0.004, gold);
    cyl(x, 1.092, z + 0.007, 0.009, 0.015, lamps[i], "z");
    plate("L" + (i + 1), x, 0.997, z + 0.004, 0.048, 0.026);
    hit("jack" + (i + 1), x, 1.043, z + 0.052, 0.081, 0.124);
    const cord = new T.CatmullRomCurve3([
      new T.Vector3(x, 1.043, z + 0.03),
      new T.Vector3(x, 1.043, z + 0.17),
      new T.Vector3(0.65, 0.945, z + 0.31),
      new T.Vector3(0.947, 0.93, z + 0.29),
      new T.Vector3(1.034, 0.76, z + 0.36),
      new T.Vector3(0.978, 0.61, z),
    ]);
    plugs.push(
      put(
        new T.TubeGeometry(cord, 64, 0.008, 9, false),
        "#b78245",
        0,
        0,
        0,
        0,
        0,
        0,
        true,
      ),
    );
  }
  plate(
    "SOUND POWERED   /   SPARE PAIRS",
    0.48,
    0.966,
    z + 0.006,
    0.259,
    0.016,
  );
  for (const x of [-0.906, 0.908]) {
    box(x, 1.151, z - 0.166, 0.028, 0.405, 0.39, "#563627", 0.006);
    for (let j = 0; j < 7; j++)
      cyl(x, 1 + j * 0.049, z + 0.001, 0.005, 0.008, steel, "z");
  }
  // Coiled telephone cord, mug, pencils, dog-eared logs
  const wire: T.Vector3[] = [];
  for (let i = 0; i < 400; i++)
    wire.push(
      new T.Vector3(
        -0.992 + 0.018 * Math.cos(i * 0.447),
        0.98 + i * 0.00071,
        -0.48 + 0.014 * Math.sin(i * 0.447),
      ),
    );
  put(
    new T.TubeGeometry(new T.CatmullRomCurve3(wire), 380, 0.0035, 6, false),
    black,
    0,
    0,
    0,
  );
  box(-1.064, 1.119, -0.52, 0.065, 0.315, 0.061, black, 0.018);
  for (const y of [0.997, 1.248]) {
    cyl(-1.064, y, -0.477, 0.055, 0.081, black, "z");
    cyl(-1.064, y, -0.429, 0.044, 0.013, graphite, "z");
  }
  hit("phone", -1.05, 1.12, -0.39, 0.17, 0.36);
  cyl(1.031, 1.026, -0.51, 0.061, 0.132, "#d1c6a9");
  cyl(1.031, 1.093, -0.51, 0.054, 0.002, "#29160e");
  ring(1.09, 1.031, -0.51, 0.036, 0.008, cream);
  for (let j = 0; j < 8; j++)
    box(
      -0.315,
      0.943 + j * 0.0018,
      -0.322,
      0.36,
      0.001,
      0.19,
      "#c5b69b",
      0,
      0.002 * j,
    );
  for (let i = 0; i < 24; i++)
    box(
      -0.318,
      0.96,
      -0.388 + i * 0.006,
      0.257 + rnd() * 0.069,
      0.001,
      0.0015,
      graphite,
    );
  cyl(-0.362, 0.967, -0.281, 0.005, 0.239, gold, "x");
  hit("log", -0.32, 0.962, -0.25, 0.412, 0.076);
  // edge details and local shadows
  for (const [m, geos] of fixed) {
    const merged = mergeGeometries(geos);
    root.add(new T.Mesh(merged, m));
    for (const g of geos) g.dispose();
  }
  const sky = new T.HemisphereLight(0xb6d4ed, 0x513f34, 0.91);
  root.add(sky);
  function lamp(
    x: number,
    y: number,
    z: number,
    color: number,
    intensity: number,
  ) {
    const l = new T.PointLight(color, intensity, 5);
    l.position.set(x, y, z);
    root.add(l);
    return l;
  }
  const main = lamp(0.63, 2.16, 0.36, 0xffb35a, 3),
    alarm = lamp(-1.52, 1.8, 0.09, 0xff2407, 1);
  lamp(0, 1.34, -0.016, 0x74ebce, 0.125);
  const redGlow = flare(-0.32, 1.34, -0.34, 0.126, "#ff5416");
  scene.fog = new T.FogExp2(0x597480, 0.03);
  const fog = scene.fog;
  let last = "";
  function frame(g: Game, t: number, reduced: boolean) {
    const nav = g.reveal && t >= g.reveal,
      warm = !B && !g.fan;
    view.map = warm ? hot : cold;
    const transfer =
      reduced || !g.fan || B ? 1 : Math.min(1, 0.08 + (t - g.fan) / 1550);
    view.color.setScalar(transfer);
    if (!reduced && t - g.fan < 1600)
      view.color.multiplyScalar(0.94 + 0.06 * Math.sin(t * 0.048));

    const pulse = reduced ? 0.4 : 0.5 + 0.5 * Math.sin(t * 0.003);
    main.color.set(warm ? 0xffbb79 : 0x91bcda);
    main.intensity = warm ? 3.6 : 2.35;
    alarm.intensity = (B || !warm ? 1.6 : 0.33) * (1 + pulse);
    redGlow.material.opacity = g.comms ? 0.1 : pulse * 0.85;
    fog.density = B && !g.clear ? 0.18 * (1 - g.purge / 100) : 0.029;
    const m = g.trim[deck];
    intake.pointer.rotation.z = (50 - m) * 0.0455;
    intake.band.rotation.z = (50 - target(g, deck)) * 0.0455;
    intake.band.visible = !!g.fan && !g.clear;
    gyro.band.visible = false;
    gyro.pointer.rotation.z =
      nav && !g.fix
        ? (t - g.reveal) * (reduced ? 0.0005 : 0.005)
        : -0.01745 * g.course;
    trim.rotation.z = (50 - m) * 0.045;
    duct.rotation.z = B ? 0.42 : (1.5 - g.duct) * 1.12;
    helm.rotation.z = (-(B ? g.azimuth : g.course) * Math.PI) / 180;
    lever.position.y = (B ? t - g.knock < 600 : g.fan) ? 1.005 : 1.068;
    clamp.position.y =
      g.fix || t - Math.max(g.moon, g.sun, g.miss) < 420 ? 1.005 : 1.068;
    plugs.forEach((p, i) => {
      p.visible = g.jack[deck] === i + 1;
      lamps[i].color.set(
        !g.clear
          ? "#322e22"
          : failed(g, deck) === i + 1
            ? "#fa4826"
            : g.jack[other(deck)] === i + 1
              ? "#fff29b"
              : "#7ce4bb",
      );
    });
    const remote = g.jack[other(deck)];
    const rows = g.fix
      ? [
          "D6   /   CHART 04",
          "SENTINEL’S GATE",
          pad(g.axis) + "   LOCKED",
          "ICE WALL    •   04",
        ]
      : nav
        ? B
          ? [
              "OPTICAL REPEATER",
              pad(g.azimuth) + "   REL",
              g.moon ? "MOON  " + pad(star(g, false)) : "ASTERN    —",
              g.sun ? "SUN   " + pad(star(g, true)) : "AHEAD     —",
            ]
          : [
              "GYRO   " + pad(g.course),
              "M   " + (g.moon ? "ASK B" : "WAIT"),
              "S   " + (g.sun ? "ASK B" : "WAIT"),
              "½ (M−180 + S)",
            ]
        : g.comms
          ? [
              "D6  /  RESTRICTED",
              "LAT > 90.00° S",
              "AETHER   78.4%",
              "MAG   •   FAIL",
            ]
          : g.clear
            ? [
                "PAIR TEST   /   SP",
                "BAD  L" + failed(g, deck),
                "HERE   " +
                  (g.jack[deck] || "—") +
                  "   FAR   " +
                  (remote || "—"),
                "MAIN LINE   OPEN",
              ]
            : g.fan
              ? [
                  (g.purge < 50 ? "EXTRACT  " : "FLUSH    ") +
                    Math.floor(g.purge) +
                    "%",
                  (B ? "INLET " : "DRAW  ") + m + " / " + target(g, deck),
                  stable(g, deck) ? "LOCAL   STEADY" : "LOCAL   ADJUST",
                  stable(g, other(deck))
                    ? "FAR     STEADY"
                    : "FAR     UNSTABLE",
                ]
              : B
                ? [
                    "HALON  /  DECK B",
                    "TRUNK    " + g.trunk,
                    "BELL   •   " + g.trunk,
                    "LINE ISOLATED",
                  ]
                : [
                    "HALON  /  DECK B",
                    "BELL   " +
                      (!g.knock
                        ? "—"
                        : t - g.knock < 2300
                          ? "• ".repeat(
                              Math.min(
                                g.trunk,
                                1 +
                                  Math.max(0, Math.floor((t - g.knock) / 490)),
                              ),
                            )
                          : "LATCHED"),
                    "TRUNK   " + (g.duct || "—"),
                    t - g.trip < 2400 ? "NO RETURN" : "HOTEL BUS   ON",
                  ];
    const id = rows.join("|");
    if (id !== last) {
      last = id;
      const grad = screen.createRadialGradient(450, 295, 5, 450, 290, 510);
      grad.addColorStop(0, "#113b36");
      grad.addColorStop(1, "#031111");
      screen.fillStyle = grad;
      screen.fillRect(0, 0, 900, 612);
      screen.font = "bold 78px monospace";
      screen.shadowColor = "#77ffcc";
      screen.shadowBlur = 10;
      rows.forEach((r, i) => {
        screen.fillStyle = i === 0 ? "#ffd091" : "#9cf3c1";
        screen.fillText(r, 52, 119 + 135 * i, 797);
      });
      screen.shadowBlur = 0;
      screen.fillStyle = "#0003";
      for (let i = 0; i < 612; i += 6) screen.fillRect(0, i, 900, 2);
      map.needsUpdate = true;
    }
  }
  return {
    hits,
    frame,
    dispose() {
      scene.remove(root);
      hot.dispose();
      cold.dispose();
      root.traverse((m) => {
        if (m instanceof T.Mesh || m instanceof T.Sprite) {
          m.geometry.dispose();
          m.material.map?.dispose();
          m.material.dispose();
        }
      });
    },
  };
}
