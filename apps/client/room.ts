import { partner } from "./Camera";
import { route, pressure, pressureLimit } from "../../packages/game";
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
    box(i * 0.92, 1.65, 3.54, 0.915, 3.3, 0.14, dark);
    box(i * 0.92, 3.29, 0.5, 0.91, 0.12, 6, steel);
    for (let j = -2; j <= 3; j++) {
      box(i * 0.92, -0.052, j, 0.91, 0.1, 0.99, "#36494a");
      for (let k = 0; k < 6; k++)
        box(i * 0.92, 0.001, j - 0.4 + k * 0.15, 0.84, 0.004, 0.014, black);
    }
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

  box(-3.07, 0.91, -0.83, 0.77, 1.82, 0.44, "#506260", 0.036);
  box(-3.07, 1.25, -0.6, 0.66, 0.94, 0.06, black, 0.025);
  plate("SPARE CABLE", -3.07, 1.61, -0.555, 0.57, 0.089, "#cca95f", "#181919");
  const lead = put(
    new T.TorusGeometry(0.185, 0.026, 12, 42),
    gold,
    -3.07,
    1.26,
    -0.51,
    0,
    0,
    0,
    true,
  );
  hit("cord", -3.07, 1.26, -0.46, 0.69, 0.87);
  const crew = partner(root, deck);
  scene.background = new T.Color("#899fa7");
  box(0, 0.52, -2.51, 8, 1.04, 0.19, steel);
  box(0, 2.96, -2.51, 8, 0.74, 0.2, dark);
  for (let j = -3; j <= 3; j++) {
    const x = j * 1.12;
    box(x, 1.81, -2.5, 0.09, 1.65, 0.23, black, 0.015);
    for (const y of [1.05, 2.57])
      box(x, y, -2.39, 1.13, 0.083, 0.2, steel, 0.014);
    for (let k = 0; k < 5; k++)
      cyl(x, 1.19 + k * 0.31, -2.379, 0.012, 0.024, steel, "z");
  }
  for (const x of [-3.71, 3.71]) box(x, 1.8, -2.5, 0.63, 1.6, 0.2, steel);
  const shutter = box(0, 1.8, -2.68, 7.9, 1.7, 0.14, dark, 0, 0, true);
  const sea = put(
    new T.PlaneGeometry(150, 140),
    new T.MeshStandardMaterial({ color: "#214552", roughness: 0.28 }),
    0,
    -1,
    -28,
    -Math.PI / 2,
    0,
    0,
    true,
  );
  const ice = new T.Group();
  root.add(ice);
  for (let j = 0; j < 68; j++) {
    const rock = new T.Mesh(
      new T.DodecahedronGeometry(1),
      mat(j % 3 ? "#a8c5cd" : "#819fa9"),
    );
    rock.position.set((j % 2 ? 1 : -1) * (8 + rnd() * 12), 0, -8 - rnd() * 50);
    rock.scale.set(4 + rnd() * 4, 4 + rnd() * 13, 5);
    ice.add(rock);
  }
  const marsh = new T.Group();
  root.add(marsh);
  for (let j = 0; j < 720; j++) {
    const x = (j % 2 ? 1 : -1) * (4 + rnd() * 12),
      z = -4 - rnd() * 38;
    put(
      new T.ConeGeometry(0.048, 0.9 + rnd(), 4),
      "#776c46",
      x,
      -0.54,
      z,
      0,
      0,
      rnd() - 0.5,
    );
  }
  const snowGeo = new T.BufferGeometry();
  snowGeo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 1800 }, (_, i) =>
        i % 3 === 0
          ? rnd() * 28 - 14
          : i % 3 === 1
            ? rnd() * 18 - 4
            : -3 - rnd() * 19,
      ),
      3,
    ),
  );
  const snow = new T.Points(
    snowGeo,
    new T.PointsMaterial({ color: "#e5f8ff", size: 0.033 }),
  );
  root.add(snow);
  const lampLine = [lit("#ffb14c"), lit("#ef391f"), lit("#5ef2a4")];
  for (let j = 0; j < 48; j++) {
    const x = -3.55 + j * 0.15,
      y = 2.87 - 0.22 * Math.abs(Math.cos(x * 1.48));
    ball(x, y, -2.28, 0.026, lampLine[j % 3]);
    box(x, y + 0.035, -2.28, 0.02, 0.062, 0.021, black);
  }
  for (let k = 0; k < 8; k++)
    put(
      new T.ConeGeometry(0.54 - k * 0.056, 0.62, 15),
      "#194632",
      3,
      0.46 + k * 0.22,
      -1.5,
    );
  for (let j = 0; j < 55; j++) {
    const r = 0.51 - j * 0.008;
    ball(
      3 + r * Math.cos(j),
      0.32 + j * 0.03,
      -1.5 + r * Math.sin(j),
      0.032,
      lampLine[j % 3],
    );
  }

  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = side * (4.7 + i * 1.55),
        z = -7 - i * 4;
      oval(marsh, x, 0.12, z, 0.27, 0.65, 0.21, "#403d36");
      oval(marsh, x, 0.88, z, 0.145, 0.2, 0.15, "#52453b");
      for (const sign of [-1, 1]) {
        oval(marsh, x + 0.29 * sign, 0.08, z, 0.07, 0.54, 0.075, "#403d36");
        oval(marsh, x + 0.13 * sign, -0.66, z, 0.108, 0.48, 0.109, "#403d36");
      }
    }
  }
  const sunLight = new T.DirectionalLight(0xcbe7fa, 1.65);
  sunLight.position.set(3, 6, -5);
  root.add(sunLight);
  const guide = canvas(710, 430);
  guide.fillStyle = "#d6bf87";
  guide.fillRect(0, 0, 710, 430);
  guide.strokeStyle = "#918874";
  for (let i = 0; i < 7; i++) {
    guide.beginPath();
    guide.moveTo(0, 62 + i * 60);
    guide.lineTo(710, 62 + i * 60);
    guide.stroke();
  }
  guide.font = 'italic 47px "Segoe Print",cursive';
  guide.fillStyle = "#232e46";
  [
    "Broken compass?  —  J.",
    "Ask B for both numbers.",
    "Moon minus 180°",
    "Add Sun, halve the sum.",
    "Set COURSE, pull LOCK.",
    "(240 − 180 + 80) ÷ 2 = 70°",
  ].forEach((l, i) => guide.fillText(l, 32, 55 + i * 60, 650));
  put(
    new T.PlaneGeometry(0.38, 0.231),
    new T.MeshBasicMaterial({ map: tex(guide) }),
    0.706,
    1.47,
    -0.55,
    0,
    0,
    -0.066,
  );

  hit("note", 0.706, 1.47, -0.53, 0.39, 0.24);
  // Reusable enamel labels and live displays. Only upload the texture when its text changes.
  function display(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    ink = "#ffdc9c",
    paper = "#0b1b1c",
  ) {
    const c = canvas(Math.round((96 * w) / h), 96),
      map = tex(c);
    put(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }), x, y, z);
    let previous = "";
    return (text: string) => {
      if (previous === text) return;
      previous = text;
      c.fillStyle = paper;
      c.fillRect(0, 0, c.canvas.width, 96);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = ink;
      c.font = "bold 65px monospace";
      c.fillText(text, c.canvas.width / 2, 50, c.canvas.width * 0.94);
      map.needsUpdate = true;
    };
  }
  const panels = [-1, 1].map((side) => {
    const x = side * 2.11;
    box(x, 0.64, -0.92, 1.05, 1.28, 0.57, dark, 0.025);
    box(x, 1.415, -0.86, 0.96, 0.295, 0.4, black, 0.018);
    const title = display(x, 1.19, -0.62, 0.9, 0.092);
    const top = display(x, 1.475, -0.65, 0.89, 0.091, "#9ef7c7");
    const bottom = display(x, 1.36, -0.65, 0.89, 0.091, "#ffcd94");
    const buttons = (side < 0 ? ["scan", "report"] : ["drift", "beam"]).map(
      (id, i) => {
        const xx = x - 0.23 + i * 0.46;
        cyl(xx, 0.918, -0.58, 0.059, 0.125, side < 0 ? steel : rust, "z");
        hit(id, xx, 0.978, -0.49, 0.42, 0.27);
        return display(xx, 1.026, -0.62, 0.422, 0.07, "#fff7df");
      },
    );
    const indicators = [0, 1, 2].map((i) => {
      const xx = x + (i - 1) * 0.32;
      if (side > 0) {
        box(xx, 0.65, -0.56, 0.08, 0.12, 0.17, gold, 0.015);
        hit("lane" + i, xx, 0.7, -0.46, 0.29, 0.23);
      }
      const light = lit("#252724");
      cyl(xx, 0.819, -0.61, 0.017, 0.05, light, "z");
      ring(xx, 0.819, -0.582, 0.02, 0.004, steel);
      return { light, label: display(xx, 0.753, -0.62, 0.29, 0.064) };
    });

    // A wired pressure strip, separate from the intercom readout.
    const scale = display(x, 0.511, -0.62, 0.835, 0.062, "#b4cfca");
    const segments = Array.from({ length: 20 }, (_, i) => {
      const lamp = lit("#243030");
      box(
        x + (i - 9.5) * 0.041,
        0.437,
        -0.622,
        0.032,
        0.04,
        0.018,
        lamp,
        0.002,
      );
      return lamp;
    });
    const lanes = ["LEFT", "CENTER", "RIGHT"];
    return (g: Game, t: number, slow: boolean) => {
      const hull = g.leg === 3,
        left = side < 0;
      const pass = route(g),
        p = pressure(g);
      const seconds = Math.max(
        0,
        Math.ceil((pressureLimit - t + g.light) / 1000),
      );
      const finished = g.balance === 3,
        safe = finished || t - g.balanceAt < 2000;
      const load = safe
        ? 0
        : g.light
          ? Math.min(20, Math.floor(5 + (15 * (t - g.light)) / pressureLimit))
          : 5;
      const heat = !g.drift
        ? 20
        : Math.max(0, Math.ceil(20 * (1 - (t - g.drift) / 1200)));
      scale(
        !g.shared
          ? "STANDBY"
          : hull
            ? safe
              ? "SHIP LEVEL"
              : "HULL PRESSURE"
            : heat
              ? "ENGINE HEAT"
              : "ENGINES OFF",
      );
      segments.forEach((lamp, i) =>
        lamp.color.set(
          !g.shared || i >= (hull ? load : heat)
            ? "#213232"
            : i >= 16
              ? "#f05534"
              : i >= 10
                ? "#f4b857"
                : "#80ddba",
        ),
      );
      title(
        !g.shared
          ? left
            ? "A  /  LEFT STATION"
            : "B  /  RIGHT STATION"
          : hull
            ? left
              ? "A  /  PRESSURE"
              : "B  /  PUMPS"
            : left
              ? "A  /  SCANNER"
              : "B  /  STEERING",
      );
      top(
        !g.shared
          ? "STATION LOCKED"
          : hull
            ? safe
              ? "PRESSURE SAFE"
              : left
                ? "HIGH  /  TANK " + (p.tank + 1)
                : g.radio
                  ? "INTERCOM  /  " + (p.call + 1)
                  : "NO CALL"
            : left
              ? g.scan
                ? "CREATURE " + lanes[pass.bird]
                : g.drift && t - g.drift > 1200
                  ? "SCANNER READY"
                  : "ENGINE HEAT"
              : g.beam
                ? "ROCK " + lanes[pass.rock]
                : "ROCK  /  –",
      );
      bottom(
        !g.shared
          ? "DOOR SEALED"
          : hull
            ? finished
              ? "HULL STABLE"
              : g.light
                ? (g.verified ? "VERIFIED" : "LIGHT " + (p.tank + 1)) +
                  "  /  " +
                  seconds +
                  "s"
                : g.fault && !g.radio
                  ? "RETRY CALL"
                  : g.radio
                    ? "LIGHT PENDING"
                    : "SIGNAL UNSTABLE"
            : g.report
              ? left
                ? "LOCATION SENT"
                : "CREATURE " + lanes[pass.bird]
              : left
                ? "NOT SENT"
                : "NO WARNING",
      );
      buttons[0](
        left
          ? hull
            ? "SEND CALL"
            : "SCAN ICE"
          : hull
            ? "MATCH"
            : "CUT ENGINES",
      );
      buttons[1](
        left
          ? hull
            ? "FLASH LIGHT"
            : "SEND LOCATION"
          : hull
            ? "MISMATCH"
            : "FLASH SPOTLIGHT",
      );
      indicators.forEach(({ light, label }, i) => {
        label(hull ? "TANK " + (i + 1) : lanes[i]);
        const litTank = hull && !safe && p.tank === i;
        light.color.set(
          !g.shared
            ? "#252724"
            : hull
              ? safe
                ? "#78fcc6"
                : litTank && left
                  ? "#ff5337"
                  : litTank && g.light
                    ? slow ||
                      t - g.light > 1300 ||
                      Math.floor((t - g.light) / 340) % 2 === 0
                      ? "#fffabe"
                      : "#ba7a2c"
                    : "#252724"
              : ((g.report || (left && g.scan)) && pass.bird === i) ||
                  (!left && g.beam && pass.rock === i)
                ? "#ff5337"
                : "#252724",
        );
      });
    };
  });
  const bird = new T.Group(),
    stone = new T.Group();
  root.add(bird, stone);
  function oval(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: string,
  ) {
    const o = new T.Mesh(new T.SphereGeometry(1, 18, 14), mat(m));
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    parent.add(o);
  }
  oval(bird, 0, 1.2, 0, 0.53, 1.14, 0.46, black);
  oval(bird, 0, 1.19, 0.17, 0.42, 0.95, 0.35, cream);
  oval(bird, 0, 2.22, 0, 0.33, 0.35, 0.32, black);
  oval(bird, 0, 2.18, 0.31, 0.1, 0.078, 0.34, gold);
  for (const s of [-1, 1])
    oval(bird, s * 0.5, 1.28, 0, 0.105, 0.64, 0.17, black);
  oval(stone, 0, 0, 0, 1.35, 0.68, 0.85, dark);
  const flood = new T.PointLight(0xffe4ac, 0, 16);
  root.add(flood);
  for (let j = 0; j < 4; j++) {
    const x = j * 1.12 - 1.67;
    box(x, 0.245, -4.86, 0.039, 1.6, 0.04, steel);
  }
  cyl(0, 1.01, -4.86, 0.032, 5.85, steel, "x");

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
      y - r * 1.63 - (op === "helm" ? 0.003 : 0.019),
      z + 0.006,
      op === "duct" ? 0.16 : 0.203,
      0.029,
      "#192023",
      "#e4dbbb",
    );
    hit(op, x, y - 0.014, z + 0.06, r * 3.75, r * 4.2);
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
  const intake = meter(-0.716, 1.207, "AIRFLOW"),
    gyro = meter(0.716, 1.207, "GYRO");
  const trim = knob(-0.465, 1.21, 0.055, "AIRFLOW DIAL", "trim");
  const duct = knob(-0.715, 1.026, 0.035, B ? "BELL" : "VENT 1–4", "duct");
  const helm = knob(
    0.464,
    1.21,
    0.055,
    B ? "MARK MOON & SUN" : "COURSE",
    "helm",
  );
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
    if (name) plate(name, x + 0.111, 1.076, z + 0.005, 0.131, 0.03);
    hit(op, x + 0.024, 1.039, z + 0.093, 0.17, 0.15);
    return lever;
  }
  const lever = handle(-0.523, B ? "knock" : "transfer", "");
  const powerLabel = display(-0.411, 1.07, z + 0.006, 0.153, 0.034);
  const fanLabel = display(-0.411, 1.026, z + 0.006, 0.153, 0.034);
  const clamp = handle(0.703, "lock", B ? "MARK" : "LOCK");
  const lamps = [lit("#272523"), lit("#272523"), lit("#272523")];
  const plugs: T.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const x = 0.392 + i * 0.086;
    cyl(x, 1.043, z + 0.019, 0.023, 0.034, rim, "z");
    ring(x, 1.043, z + 0.036, 0.018, 0.004, gold);
    cyl(x, 1.092, z + 0.007, 0.009, 0.015, lamps[i], "z");
    plate("#" + (i + 1), x, 0.997, z + 0.004, 0.048, 0.026);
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
  plate("GREEN JACK • MATCH PARTNER’S #", 0.48, 0.966, z + 0.006, 0.259, 0.016);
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
      warm = !B && !g.power;
    panels.forEach((redraw) => redraw(g, t, reduced));
    if (B) {
      powerLabel("RING BELL");
      fanLabel("VENT " + g.trunk);
    } else {
      powerLabel(g.fan ? "EXHAUST" : g.power ? "ROUTE POWER" : "CABIN");
      fanLabel(g.fan ? "FAN ON" : g.power ? "TO FAN" : "POWER");
    }

    crew(g, t);
    lead.visible = !g.cord[deck];
    shutter.visible = B && !g.shared;
    ice.visible = !g.shared;
    sea.position.y = -1 + 0.06 * Math.sin(t * 0.001);
    snow.position.y = reduced ? 0 : (-t * 0.001) % 7;
    lampLine.forEach((m, i) =>
      m.color.set(warm ? ["#ffb14c", "#ef391f", "#5ef2a4"][i] : "#202321"),
    );
    const path = route(g),
      litNow = !!g.shared && t - g.beam < 1700;
    bird.visible = !!g.shared && g.leg < 3;
    stone.visible = bird.visible && litNow;
    marsh.visible = !!g.shared;
    marsh.position.z = g.leg * 3;

    bird.position.set(
      (path.bird - 1) * 3,
      -1,
      -10 + (t - g.crash < 1400 ? 5 : 0),
    );
    stone.position.set((path.rock - 1) * 3, -1, -8);
    flood.position.set(0, 2, -7);
    flood.intensity = litNow ? 130 : 0;
    const pulse = reduced ? 0.4 : 0.5 + 0.5 * Math.sin(t * 0.003);
    main.color.set(warm ? 0xffbb79 : g.balance === 3 ? 0xacdfc4 : 0x91bcda);
    main.intensity = warm ? 3.6 : 2.35;
    alarm.intensity =
      (g.balance === 3 ? 0.15 : g.light ? 2.9 : B || !warm ? 1.6 : 0.33) *
      (1 + pulse);
    redGlow.material.opacity = g.comms ? 0.1 : pulse * 0.85;
    fog.density = g.shared
      ? 0.083
      : B && !g.clear
        ? 0.17 * (1 - g.purge / 100)
        : 0.034;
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
    lever.position.y = (B ? t - g.knock < 600 : g.fan)
      ? 1.005
      : g.power && !B
        ? 1.036
        : 1.068;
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
              ? "#4aff71"
              : "#7ce4bb",
      );
    });
    const remote = g.jack[other(deck)];

    const rows =
      g.leg === 3
        ? [
            "GATE  /  OUTSIDE",
            "AETHER   21%",
            "AZOTH   RISING",
            g.balance === 3 ? "HULL STABLE" : "PRESSURE HIGH",
          ]
        : g.fix
          ? [
              "MAP  /  04",
              "SENTINEL’S GATE",
              pad(g.axis) + "   LOCKED",
              "ICE WALL",
            ]
          : nav
            ? B
              ? [
                  "MARK MOON & SUN",
                  "SCOPE  " + pad(g.azimuth),
                  g.moon ? "MOON " + pad(star(g, false)) : "MOON –",
                  g.sun ? "SUN " + pad(star(g, true)) : "SUN –",
                ]
              : [
                  "COURSE " + pad(g.course),
                  "MOON  " + (g.moon ? "ASK B" : "WAIT"),
                  "SUN   " + (g.sun ? "ASK B" : "WAIT"),
                  "SEE PENCIL NOTE",
                ]
            : g.comms
              ? [
                  "INTERCOM ONLINE",
                  "GPS ERROR",
                  "PAST SOUTH POLE",
                  "COMPASS BROKEN",
                ]
              : g.clear
                ? [
                    "MATCH GREEN JACK",
                    "BROKEN  #" + failed(g, deck),
                    "YOU " +
                      (g.jack[deck] || "–") +
                      " PARTNER " +
                      (remote || "–"),
                    g.cord[deck] ? "CABLE READY" : "CABLE ON LEFT",
                  ]
                : g.fan
                  ? [
                      "CLEAN AIR " + Math.floor(g.purge) + "%",
                      "DIAL " + m + " AIM " + target(g, deck),
                      stable(g, deck) ? "YOU      OK" : "YOU      ADJUST",
                      stable(g, other(deck))
                        ? "PARTNER  OK"
                        : "PARTNER  ADJUST",
                    ]
                  : B
                    ? [
                        "GAS IN ROOM",
                        "VENT " + g.trunk,
                        "BELL × " + g.trunk,
                        "FAN OFF",
                      ]
                    : [
                        "GAS IN ENGINE ROOM",
                        "BELL " +
                          (g.knock
                            ? "• ".repeat(
                                Math.min(
                                  g.trunk,
                                  1 +
                                    Math.max(
                                      0,
                                      Math.floor((t - g.knock) / 490),
                                    ),
                                ),
                              )
                            : "–"),
                        "VENT " + (g.duct || "–"),
                        g.power
                          ? "ROUTE POWER TO FAN"
                          : t - g.trip < 2400
                            ? "CHECK VENT"
                            : "CABIN POWER ON",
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
      snowGeo.dispose();
      snow.material.dispose();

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
