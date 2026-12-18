import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { free, gas, type Game, type Deck, type Op } from "../../packages/game";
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
    const c = canvas(Math.round((180 * w) / h), 180);
    c.fillStyle = bg;
    c.fillRect(0, 0, c.canvas.width, 180);
    c.fillStyle = fg;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "bold 110px monospace";
    c.fillText(text, c.canvas.width / 2, 94, c.canvas.width * 0.92);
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
    op: Op | "file" | "card" | "panel",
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
      0.08,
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
  for (let i = 0; i < 3; i++) {
    cyl(0, 2.49 + i * 0.189, -2.25, 0.076, 7.92, i === 1 ? rust : dark, "x");
    for (let j = -5; j <= 5; j++)
      cyl(j * 0.73, 2.49 + i * 0.189, -2.25, 0.093, 0.065, steel, "x");
  }
  for (const x of [-3.62, -3.38, -1.18, 1.16, 3.64]) {
    cyl(x, 1.42, -2.31, 0.076, 2.85, steel);
    for (const y of [0.18, 0.76, 2.25]) cyl(x, y, -2.31, 0.093, 0.07, dark);
  }
  for (const x of [-2, 0, 2]) {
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
  // Power cabinet
  box(0, 1.39, -2.16, 2.09, 2.7, 0.5, black, 0.075);
  box(0, 1.43, -1.91, 1.97, 2.47, 0.16, B ? "#7e8883" : "#798d83", 0.055);
  for (const x of [-0.9, 0.9])
    for (let j = 0; j < 6; j++)
      cyl(x, 0.36 + 0.434 * j, -1.819, 0.027, 0.04, steel, "z");
  plate(
    B ? "02  /  EQUALIZATION" : "01  /  EMERGENCY BUS",
    0,
    2.5,
    -1.819,
    1.59,
    0.13,
  );
  box(0, 2.1, -1.792, 1.67, 0.55, 0.12, black, 0.048);
  const display = canvas(1024, 300),
    displayMap = tex(display);
  put(
    new T.PlaneGeometry(1.56, 0.46),
    new T.MeshBasicMaterial({ map: displayMap }),
    0,
    2.1,
    -1.727,
  );
  hit("panel", 0, 2.1, -1.66, 1.65, 0.53);
  const toggles: T.Mesh[] = [],
    lamps = [lit("#ffc66b"), lit("#ffc66b"), lit("#38211b"), lit("#38211b")];
  const wheel = new T.Group();
  wheel.position.set(0, 1.17, -1.48);
  root.add(wheel);
  if (!B) {
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? 0.421 : -0.421,
        y = i < 2 ? 1.45 : 0.84;
      box(x, y, -1.79, 0.778, 0.548, 0.12, dark, 0.025);
      plate(
        ["FESTIVE OS", "CABIN HEAT", "PURGE FAN", "KLAXON"][i],
        x,
        y + 0.183,
        -1.724,
        0.675,
        0.108,
        "#d2c9a8",
        "#1b2221",
      );
      cyl(x + 0.255, y - 0.034, -1.696, 0.041, 0.07, lamps[i], "z");
      if (i < 2) {
        box(x, y - 0.056, -1.714, 0.23, 0.31, 0.06, black, 0.022);
        toggles.push(box(x, y, -1.6, 0.15, 0.132, 0.23, gold, 0.024, 0, true));
        for (const s of [-1, 1])
          box(x + s * 0.141, y - 0.056, -1.64, 0.025, 0.33, 0.2, steel, 0.008);
      } else {
        cyl(x, y - 0.056, -1.675, 0.16, 0.13, black, "z");
        cyl(x, y - 0.056, -1.587, 0.123, 0.09, i === 2 ? "#239b7b" : rust, "z");
      }
      hit(
        (["festive", "heat", "fan", "horn"] as const)[i],
        x,
        y,
        -1.437,
        0.78,
        0.55,
      );
    }
  } else {
    cyl(0, 1.17, -1.72, 0.46, 0.18, dark, "z");
    cyl(0, 1.17, -1.6, 0.14, 0.32, steel, "z");
    wheel.add(
      new T.Mesh(new T.TorusGeometry(0.48, 0.049, 12, 48), mat("#db3620")),
    );
    for (let j = 0; j < 3; j++) {
      const s = new T.Mesh(new T.BoxGeometry(0.95, 0.055, 0.056), mat(rust));
      s.rotation.z = (j * Math.PI) / 3;
      wheel.add(s);
    }
    const grip = new T.Mesh(
      new T.CylinderGeometry(0.047, 0.047, 0.21),
      mat(cream),
    );
    grip.rotation.x = 1.57;
    grip.position.set(0.46, 0, 0.087);
    wheel.add(grip);
    hit("turn", 0, 1.17, -1.31, 1.12, 1.1);
  }
  plate(
    B ? "MANUAL  •  CW  ↻" : "D–6   /   100 kW",
    0,
    0.403,
    -1.822,
    1.3,
    0.112,
    "#c0943e",
    "#11191a",
  );
  // Portholes and instrument desk
  for (const x of [-2.22, 2.23]) {
    cyl(x, 1.94, -2.4, 0.642, 0.14, black, "z");
    cyl(x, 1.94, -2.315, 0.54, 0.04, lit(B ? "#1e3744" : "#47677f"), "z");
    ring(x, 1.94, -2.28, 0.556, 0.052, steel);
    for (let j = 0; j < 14; j++)
      cyl(
        x + 0.61 * Math.cos(j * 0.449),
        1.94 + 0.61 * Math.sin(j * 0.449),
        -2.297,
        0.023,
        0.07,
        steel,
        "z",
      );
    box(x, 1.94, -2.24, 0.04, 1.06, 0.04, dark);
    box(x, 1.94, -2.24, 1.06, 0.04, 0.04, dark);
  }
  box(-2.28, 0.83, -1.83, 2.28, 0.126, 1.2, "#8f6243", 0.026);
  for (const x of [-3.26, -1.32]) box(x, 0.41, -1.84, 0.12, 0.82, 1, steel);
  box(-2.01, 1.32, -1.76, 1.25, 0.86, 0.65, cream, 0.075);
  box(-2.09, 1.33, -1.429, 0.976, 0.687, 0.048, black, 0.023);
  const crt = canvas(640, 432),
    crtMap = tex(crt);
  put(
    new T.PlaneGeometry(0.899, 0.61),
    new T.MeshBasicMaterial({ map: crtMap }),
    -2.09,
    1.33,
    -1.401,
  );
  for (let j = 0; j < 3; j++)
    cyl(-1.496, 1.1 + j * 0.21, -1.416, 0.058, 0.08, dark, "z");
  hit("file", -2.04, 1.31, -1.358, 1.22, 0.84);
  cyl(-2.93, 1.029, -1.51, 0.103, 0.27, rust);
  cyl(-2.93, 1.166, -1.51, 0.09, 0.01, black);
  ring(-3.037, 1.04, -1.51, 0.069, 0.018, cream);
  plate("DEC   24", -2.988, 1.313, -1.601, 0.41, 0.33, "#dfd2b1", "#a32126");
  hit("card", -2.988, 1.313, -1.53, 0.46, 0.37);
  const needle = box(
    -2.15,
    2.104,
    -2.091,
    0.023,
    0.48,
    0.017,
    rust,
    0,
    0,
    true,
  );
  cyl(-2.15, 2.104, -2.167, 0.32, 0.128, black, "z");
  cyl(-2.15, 2.104, -2.099, 0.28, 0.008, cream, "z");
  for (let i = 0; i < 24; i++)
    box(
      -2.15 + Math.sin(i * 0.262) * 0.248,
      2.104 + Math.cos(i * 0.262) * 0.248,
      -2.09,
      0.012,
      i % 3 ? 0.025 : 0.056,
      0.01,
      dark,
      0,
      -i * 0.262,
    );
  // Layered boughs and individually suspended lamps
  const bulbs = [amber, red, green],
    halos: T.Sprite[] = [];
  if (!B) {
    cyl(2.052, 0.31, -1.63, 0.25, 0.61, "#64462b");
    for (let k = 0; k < 16; k++) {
      const y = 0.46 + k * 0.111,
        r = 0.735 - k * 0.042;
      for (let j = 0; j < 32; j++) {
        const a = (j + rnd()) * 0.197,
          len = r * (0.76 + 0.36 * rnd());
        const cone = new T.ConeGeometry(0.132, len + 0.11, 6);
        cone.rotateZ(-2.04);
        cone.rotateY(-a);
        put(
          cone,
          k % 2 ? "#214b32" : "#143927",
          2.05 + Math.cos(a) * len * 0.55,
          y,
          -1.63 + Math.sin(a) * len * 0.55,
        );
      }
    }
    for (let j = 0; j < 106; j++) {
      const a = j * 0.284,
        r = 0.812 - 0.0067 * j,
        x = 2.05 + Math.cos(a) * r,
        y = 0.39 + 0.0166 * j,
        z = -1.63 + Math.sin(a) * r;
      ball(
        x,
        y,
        z,
        j % 3 ? 0.032 : 0.064,
        j % 3 ? bulbs[(j % 5) % 3] : j % 2 ? rust : gold,
      );
      if (j % 3 === 1)
        halos.push(flare(x, y, z + 0.035, 0.34, j % 2 ? "#ff9e39" : "#ff330f"));
    }
    for (let j = 0; j < 4; j++)
      box(2.05, 2.36, -1.62, 0.039, 0.39, 0.04, amber, 0, j * 0.785);
    for (let i = 0; i < 3; i++) {
      const x = 1.56 + i * 0.47;
      box(x, 0.17, -1.05, 0.428, 0.34, 0.413, i % 2 ? cream : rust);
      box(x, 0.173, -1.05, 0.06, 0.36, 0.424, gold);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const x = 1.6 + 0.595 * i;
      cyl(x, 0.96, -1.84, 0.266, 1.92, i === 1 ? gold : steel);
      ball(x, 1.91, -1.84, 0.265, steel);
      for (const y of [0.14, 1.57]) cyl(x, y, -1.84, 0.282, 0.105, black);
      cyl(x, 2.21, -1.84, 0.07, 0.18, dark);
      cyl(x, 2.324, -1.84, 0.17, 0.046, rust);
      plate("HALON", x, 1.32, -1.57, 0.37, 0.133);
    }
  }
  for (let i = 0; i < 40; i++) {
    const x = -3.72 + i * 0.19,
      y = 2.89 - 0.29 * Math.abs(Math.sin(x * 1.2));
    ball(x, y, -1.92, 0.028, bulbs[i % 3]);
    if (!B && i % 2) halos.push(flare(x, y, -1.9, 0.32, "#ffad62"));
    box(x, y + 0.071, -1.92, 0.016, 0.12, 0.015, black);
  }
  for (const [material, geos] of fixed) {
    const m = new T.Mesh(mergeGeometries(geos), material);
    root.add(m);
    for (const geo of geos) geo.dispose();
  }
  const sky = new T.HemisphereLight(0xb9deff, 0x555560, 0.85);
  root.add(sky);
  function lamp(
    x: number,
    y: number,
    z: number,
    color: number,
    intensity: number,
  ) {
    const l = new T.PointLight(color, intensity, 7);
    l.position.set(x, y, z);
    root.add(l);
    return l;
  }
  const main = lamp(-0.7, 2.7, 0.21, 0xffc076, 12),
    tree = lamp(1.64, 1.5, -0.57, 0xff8432, 4),
    alarm = lamp(1.4, 2.46, -0.65, 0xff2605, 0);
  lamp(-2.11, 1.5, -0.78, 0x80efff, 1.3);
  const beacon = flare(1.28, 2.57, -1.71, 1.51, "#ff2605");
  scene.fog = new T.FogExp2(0x617688, 0.04);
  const fog = scene.fog;
  let last = "",
    end = "",
    heat = 1;

  const edge = new T.MeshBasicMaterial({
    color: 0xffba54,
    transparent: true,
    depthWrite: false,
  });
  const guide = new T.Group();
  root.add(guide);
  const gw = B ? 1.17 : 0.77,
    gh = B ? 1.17 : 0.55;
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      for (const vertical of [true, false]) {
        const rail = new T.Mesh(
          new T.BoxGeometry(
            vertical ? 0.014 : 0.11,
            vertical ? 0.11 : 0.014,
            0.01,
          ),
          edge,
        );
        rail.position.set(
          i * (gw / 2 - (vertical ? 0 : 0.05)),
          j * (gh / 2 - (vertical ? 0.05 : 0)),
          0,
        );
        guide.add(rail);
      }
    }
  function frame(g: Game, t: number, reduced: boolean) {
    const alert = t - g.start >= 11000,
      age = g.reveal ? t - g.reveal : 0;
    const target = B
      ? g.awake && !g.comms
        ? "turn"
        : ""
      : !alert
        ? ""
        : g.festive
          ? "festive"
          : g.heat
            ? "heat"
            : !g.fan
              ? "fan"
              : g.horns < 3 && t - g.lastHorn >= 3000
                ? "horn"
                : "";
    const control = hits.find((m) => m.userData.op === target);
    guide.visible = !!control;
    if (control) guide.position.copy(control.position);
    edge.opacity = reduced ? 0.94 : 0.8 + 0.2 * Math.sin(t * 0.004);
    heat += ((g.heat && !B ? 1 : 0) - heat) * 0.09;
    sky.intensity = 0.7 + 0.15 * heat;
    main.color.setRGB(0.35 + heat * 0.65, 0.55 + heat * 0.036, 1 - heat * 0.81);
    main.intensity = 5 + heat * 8;
    tree.intensity = !B && g.festive ? 5 + 0.36 * Math.sin(t * 0.005) : 0;
    const pulse = reduced ? 0.6 : 0.54 + 0.46 * Math.sin(t * 0.004);
    alarm.intensity = alert ? (1 - heat * 0.7) * (2 + 7 * pulse) : 0;
    beacon.material.opacity = alarm.intensity * 0.115;
    halos.forEach((s) => (s.visible = g.festive));
    bulbs.forEach((m, i) =>
      m.color.set(g.festive ? ["#ffdb82", "#ff3211", "#78ffb2"][i] : "#312522"),
    );
    fog.density = B ? 0.055 + gas(g, t) * 0.0029 : g.heat ? 0.024 : 0.087;
    toggles.forEach(
      (s, i) =>
        (s.position.y +=
          (1.39 + ((i ? g.heat : g.festive) ? 0.08 : -0.08) - s.position.y) *
          0.19),
    );
    lamps.forEach((l, i) =>
      l.color.set(
        [
          g.festive,
          g.heat,
          g.fan,
          g.fan && t - g.lastHorn >= 3000 && g.horns < 3,
        ][i]
          ? "#90ffbd"
          : "#452a21",
      ),
    );
    wheel.rotation.z += (-g.turns * 0.785 - wheel.rotation.z) * 0.17;
    needle.rotation.z =
      age > 7500
        ? -(age - 7500) * (reduced ? 0.001 : 0.006)
        : 0.44 + 0.02 * Math.sin(t * 0.001);
    const row1 =
      age > 7500
        ? "D–6  /  RESTRICTED"
        : g.comms
          ? "INTERCOM    ONLINE"
          : !alert
            ? "NIGHT WATCH  23:47"
            : g.awake
              ? "BULKHEAD   SEALED"
              : g.fan
                ? "PURGE     " + Math.ceil(gas(g, t)) + "% GAS"
                : "DECK B   •   HALON";
    const row2 =
      age > 12500
        ? "ERR  LAT > 90.00° S"
        : age > 7500
          ? "AETHER   78.4% ↓"
          : g.awake
            ? "VALVE  " + Math.round((g.turns / 12) * 100) + "%"
            : B
              ? "O₂   /   CRITICAL"
              : free(g) + " kW FREE   " + g.horns + "/3";
    if (last !== row1 + row2) {
      last = row1 + row2;
      display.fillStyle = "#071919";
      display.fillRect(0, 0, 1024, 300);
      display.font = "bold 83px monospace";
      display.fillStyle = alert ? "#ff9357" : "#aaffcf";
      display.fillText(row1, 42, 116, 935);
      display.fillStyle = "#95ffd0";
      display.fillText(row2, 42, 246, 940);
      displayMap.needsUpdate = true;
    }
    const line =
      age > 12500
        ? "GPS ERROR"
        : age > 7500
          ? "89° 59′ 59″ S"
          : alert
            ? "D6  LOCKDOWN"
            : B
              ? "ENGINEERING"
              : "HAPPY HOLIDAYS";
    if (end !== line) {
      end = line;
      crt.fillStyle = "#062124";
      crt.fillRect(0, 0, 640, 432);
      crt.fillStyle = "#83f5cb";
      crt.font = "bold 59px monospace";
      crt.fillText(line, 36, 114);
      crt.font = "38px monospace";
      crt.fillText(
        age > 12500
          ? "LATITUDE > 90° S"
          : alert
            ? "CONTAINMENT  /  06"
            : "ROSS ICE SHELF",
        37,
        219,
      );
      crt.fillText("[ CREW ARCHIVE ]", 36, 362);
      crt.fillStyle = "#0003";
      for (let i = 0; i < 432; i += 6) crt.fillRect(0, i, 640, 2);
      crtMap.needsUpdate = true;
    }
  }
  return {
    hits,
    frame,
    dispose() {
      scene.remove(root);
      root.traverse((obj) => {
        if (obj instanceof T.Mesh || obj instanceof T.Sprite) {
          obj.geometry.dispose();
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
    },
  };
}
