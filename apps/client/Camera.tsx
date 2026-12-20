import { floorAt } from "../../packages/ship";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { other, type Game, type Deck } from "../../packages/game";
import type { finishes } from "./finish";
type Parent = T.Object3D;
type Row = [number, number, number, number?];
export function partner(
  scene: T.Group,
  d: Deck,
  surface: ReturnType<typeof finishes>,
) {
  const deck = other(d),
    rig = new T.Group(),
    body = new T.Group(),
    head = new T.Group();
  scene.add(rig);
  rig.add(body);
  body.add(head);
  head.position.set(0, 0.75, -0.035);
  const material = (color: number, roughness = 0.75, metalness = 0.03) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const cloth = (color: number) => {
    const m = material(color, 0.88);
    m.normalMap = surface.texture("denim_fabric", true);
    m.normalScale.set(0.52, 0.52);
    m.map = surface.texture("denim_fabric");
    m.roughnessMap = surface.texture("denim_fabric", "rough");
    m.color.multiply(new T.Color(6.8, 2.8, 2.12));
    return m;
  };
  const parka = cloth(deck === "B" ? 0xb14c27 : 0xba893d),
    shell = cloth(0x202a33),
    rubber = material(0x101618, 0.63),
    strap = cloth(0x373a36),
    silver = material(0xa6b2ae, 0.34, 0.67),
    tape = material(0xbfc3ab, 0.48, 0.24),
    lens = material(0x244457, 0.12, 0.62),
    light = material(0xe6f7ff);
  light.emissive.set(0xcbe7fd);
  function mesh(
    parent: Parent,
    geo: T.BufferGeometry,
    m: T.Material,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  // Each horizontal section stores width, depth and centre. Stitch folds into the silhouette.
  function seam(parent: Parent, m: T.Material, rows: Row[], fold = 0.006) {
    const pos = [],
      indices = [],
      uv = [],
      n = 36;
    for (let i = 0; i < rows.length; i++) {
      const [y, w, h, z = 0] = rows[i];
      for (let j = 0; j <= n; j++) {
        const a = (j / n) * Math.PI * 2,
          k = i * (n + 1) + j;
        const wrinkle =
          fold *
          (Math.cos(7 * a + i * 0.72) + 0.63 * Math.sin(13 * a - i * 0.63));
        pos.push(
          (w + wrinkle) * Math.sin(a),
          y + fold * 0.84 * Math.cos(3 * a + i),
          (h + wrinkle) * Math.cos(a) + z,
        );
        uv.push(j / n, y * 1.6);
        if (i && j) indices.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return mesh(parent, g, m);
  }
  function piece(
    p: Parent,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    b: number,
    r = 0.009,
  ) {
    return mesh(p, new RoundedBoxGeometry(w, h, b, 2, r), m, x, y, z);
  }
  function tube(p: Parent, m: T.Material, r: number, points: number[][]) {
    const line = new T.CatmullRomCurve3(
      points.map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    return mesh(p, new T.TubeGeometry(line, 24, r, 8, false), m);
  }
  seam(body, parka, [
    [-0.061, 0.185, 0.137],
    [-0.05, 0.227, 0.155],
    [0.012, 0.236, 0.164],
    [0.124, 0.216, 0.143],
    [0.19, 0.2, 0.145],
    [0.21, 0.211, 0.151],
    [0.237, 0.2, 0.14],
    [0.29, 0.219, 0.158],
    [0.38, 0.217, 0.156],
    [0.425, 0.225, 0.17],
    [0.53, 0.238, 0.164],
    [0.57, 0.24, 0.149],
    [0.618, 0.18, 0.14],
    [0.65, 0.125, 0.125],
    [0.66, 0, 0],
  ]);
  seam(body, shell, [
    [0.494, 0.236, 0.168],
    [0.554, 0.242, 0.162],
    [0.59, 0.226, 0.157],
    [0.644, 0.148, 0.128],
  ]);
  seam(
    body,
    strap,
    [
      [0.153, 0.221, 0.155],
      [0.201, 0.224, 0.157],
    ],
    0.002,
  );
  seam(
    body,
    tape,
    [
      [0.068, 0.235, 0.165],
      [0.095, 0.232, 0.161],
    ],
    0.002,
  );
  piece(body, rubber, 0, 0.179, -0.163, 0.082, 0.053, 0.019);
  piece(body, silver, 0, 0.18, -0.179, 0.055, 0.027, 0.008);
  piece(body, shell, 0, 0.34, 0.182, 0.337, 0.543, 0.153, 0.047);
  piece(body, strap, 0, 0.399, 0.262, 0.31, 0.249, 0.085, 0.027);
  for (const a of [-1, 1]) {
    piece(
      body,
      parka,
      a * 0.133,
      0.045,
      -0.141,
      0.147,
      0.132,
      0.046,
      0.022,
    ).rotation.y = -a * 0.28;
    piece(
      body,
      shell,
      a * 0.128,
      0.101,
      -0.158,
      0.144,
      0.038,
      0.023,
    ).rotation.y = -a * 0.28;
    piece(
      body,
      strap,
      a * 0.138,
      0.377,
      -0.138,
      0.044,
      0.472,
      0.037,
    ).rotation.z = -a * 0.11;
    piece(body, silver, a * 0.14, 0.455, -0.164, 0.049, 0.023, 0.009);
    piece(body, strap, a * 0.112, 0.344, 0.295, 0.035, 0.392, 0.018);
    piece(body, silver, a * 0.112, 0.328, 0.306, 0.041, 0.019, 0.015);
  }
  piece(body, strap, 0, 0.357, -0.166, 0.024, 0.62, 0.014);
  for (let j = 0; j < 22; j++)
    piece(body, silver, 0, 0.241 + j * 0.015, -0.175, 0.008, 0.005, 0.003);
  piece(body, rubber, 0.113, 0.375, -0.18, 0.077, 0.126, 0.04);
  piece(body, rubber, 0.135, 0.487, -0.183, 0.009, 0.129, 0.012);
  for (let j = 0; j < 6; j++)
    piece(body, strap, 0.112, 0.35 + j * 0.009, -0.203, 0.055, 0.004, 0.005);
  tube(body, rubber, 0.009, [
    [0.15, 0.335, -0.19],
    [0.212, 0.235, -0.092],
    [0.241, 0.44, -0.017],
    [0.21, 0.591, -0.1],
    [0.148, 0.57, -0.128],
  ]);
  const led = material(0x0c2118);
  piece(body, led, 0.099, 0.424, -0.203, 0.023, 0.008, 0.006);
  const trim = new T.BufferGeometry(),
    tufts: number[] = [];
  for (let i = 0; i < 340; i++) {
    const a = i * 2.39996,
      r = 0.148 + 0.013 * Math.sin(21 * i),
      x = r * Math.cos(a),
      y = 0.063 + r * Math.sin(a),
      z = -0.159 - 0.018 * Math.sin(7 * i);
    tufts.push(
      x,
      y,
      z,
      x + 0.014,
      y + 0.008,
      z,
      x * 1.164,
      y * 1.13 - 0.019,
      z - 0.021 - 0.013 * Math.cos(i),
    );
  }
  trim.setAttribute("position", new T.Float32BufferAttribute(tufts, 3));
  trim.computeVertexNormals();
  const fur = material(0x685444);
  fur.side = T.DoubleSide;
  mesh(head, trim, fur);
  const name = document.createElement("canvas");
  name.width = 256;
  name.height = 92;
  const brush = name.getContext("2d")!;
  brush.fillStyle = "#151b1a";
  brush.fillRect(0, 0, 256, 92);
  brush.font = "bold 50px monospace";
  brush.fillStyle = "#dfd4b1";
  brush.fillText(deck === "B" ? "ELLIS" : "MAREN", 44, 63);
  const label = material(0xffffff);
  label.map = new T.CanvasTexture(name);
  mesh(
    body,
    new T.PlaneGeometry(0.123, 0.043),
    label,
    -0.083,
    0.44,
    -0.184,
  ).rotation.y = Math.PI;
  seam(
    head,
    parka,
    [
      [-0.18, 0.144, 0.15],
      [-0.122, 0.186, 0.183],
      [-0.06, 0.167, 0.159],
      [0.02, 0.161, 0.165],
      [0.142, 0.157, 0.153],
      [0.204, 0.121, 0.116],
      [0.235, 0.074, 0.074],
      [0.246, 0, 0],
    ],
    0.004,
  );
  seam(
    head,
    shell,
    [
      [-0.179, 0.139, 0.127, -0.068],
      [-0.115, 0.167, 0.164, -0.064],
      [-0.051, 0.154, 0.161, -0.052],
      [0.01, 0.122, 0.15, -0.039],
    ],
    0.004,
  );
  piece(head, rubber, 0, 0.063, -0.134, 0.245, 0.235, 0.125, 0.061);
  piece(head, strap, 0, 0.092, -0.173, 0.265, 0.109, 0.105, 0.044);
  piece(head, lens, 0, 0.094, -0.19, 0.244, 0.086, 0.091, 0.039);
  piece(head, rubber, 0, 0.024, -0.2, 0.106, 0.09, 0.086, 0.033);
  piece(head, shell, 0, 0.177, -0.131, 0.176, 0.04, 0.056);
  piece(head, silver, 0, 0.181, -0.161, 0.086, 0.047, 0.048);
  piece(head, light, 0, 0.181, -0.189, 0.063, 0.022, 0.01);
  for (const a of [-1, 1]) {
    tube(head, strap, 0.015, [
      [a * 0.024, -0.063, -0.221],
      [a * 0.133, -0.016, -0.176],
      [a * 0.14, 0.094, -0.153],
      [a * 0.107, 0.169, -0.13],
      [a * 0.028, 0.204, -0.114],
    ]);
    const filter = mesh(
      head,
      new T.CylinderGeometry(0.038, 0.041, 0.046, 20),
      rubber,
      a * 0.078,
      0.006,
      -0.207,
    );
    filter.rotation.x = 1.56;
    filter.rotation.z = -a * 0.48;
    for (let i = 0; i < 5; i++)
      piece(
        head,
        strap,
        a * 0.079,
        0.024 - i * 0.008,
        -0.231,
        0.043,
        0.003,
        0.008,
      );
  }
  // Hood binding and drawcords, a rolled waterproof, harness buckles and a clipped oxygen bottle.
  for (const side of [-1, 1]) {
    tube(head, parka, 0.019, [
      [0, 0.213, -0.129],
      [side * 0.12, 0.161, -0.142],
      [side * 0.154, 0.045, -0.15],
      [side * 0.126, -0.078, -0.172],
      [side * 0.04, -0.123, -0.17],
    ]);
    tube(body, rubber, 0.004, [
      [side * 0.088, 0.655, -0.197],
      [side * 0.093, 0.534, -0.184],
      [side * 0.073, 0.486, -0.185],
    ]);
    piece(body, silver, side * 0.073, 0.484, -0.185, 0.014, 0.028, 0.012);
    tube(body, strap, 0.026, [
      [side * 0.131, 0.478, 0.252],
      [side * 0.171, 0.601, 0.098],
      [side * 0.19, 0.596, -0.087],
      [side * 0.142, 0.498, -0.153],
    ]);
    piece(body, tape, side * 0.12, 0.404, 0.317, 0.044, 0.02, 0.008);
  }
  const roll = mesh(
    body,
    new T.CylinderGeometry(0.071, 0.071, 0.426, 26),
    shell,
    0,
    0.578,
    0.208,
  );
  roll.rotation.z = Math.PI / 2;
  for (let i = -1; i <= 1; i++)
    mesh(
      body,
      new T.TorusGeometry(0.072, 0.008, 7, 28),
      strap,
      i * 0.141,
      0.578,
      0.208,
    ).rotation.y = Math.PI / 2;
  mesh(
    body,
    new T.CapsuleGeometry(0.05, 0.27, 8, 12),
    silver,
    -0.196,
    0.307,
    0.185,
  );
  for (const y of [0.18, 0.43])
    mesh(
      body,
      new T.TorusGeometry(0.051, 0.01, 7, 20),
      strap,
      -0.196,
      y,
      0.185,
    ).rotation.x = Math.PI / 2;
  const limbs = [-1, 1].map((a) => {
    const arm = new T.Group(),
      hand = new T.Group(),
      leg = new T.Group(),
      shin = new T.Group();
    body.add(arm);
    rig.add(leg);
    arm.add(hand);
    leg.add(shin);
    arm.position.set(a * 0.24, 0.545, 0);
    arm.rotation.z = a * 0.085;
    hand.position.y = -0.299;
    leg.position.x = a * 0.104;
    shin.position.y = -0.407;
    seam(arm, parka, [
      [-0.34, 0.062, 0.081],
      [-0.291, 0.082, 0.093],
      [-0.271, 0.075, 0.082],
      [-0.246, 0.091, 0.087],
      [-0.17, 0.085, 0.087],
      [-0.112, 0.095, 0.104],
      [0.016, 0.096, 0.106],
      [0.053, 0.074, 0.083],
      [0.07, 0, 0],
    ]);
    seam(arm, shell, [
      [-0.063, 0.099, 0.109],
      [-0.004, 0.102, 0.114],
      [0.046, 0.086, 0.096],
      [0.077, 0.012, 0.013],
    ]);
    seam(
      arm,
      tape,
      [
        [-0.14, 0.096, 0.103],
        [-0.109, 0.097, 0.11],
      ],
      0.002,
    );
    seam(hand, parka, [
      [-0.234, 0.061, 0.066],
      [-0.205, 0.072, 0.081],
      [-0.15, 0.075, 0.089],
      [-0.101, 0.071, 0.08],
      [-0.084, 0.081, 0.09],
      [0.018, 0.079, 0.087],
    ]);
    seam(
      hand,
      shell,
      [
        [-0.319, 0.052, 0.068],
        [-0.238, 0.069, 0.074],
        [-0.202, 0.074, 0.082],
      ],
      0.003,
    );
    piece(hand, rubber, 0, -0.344, 0, 0.095, 0.127, 0.122, 0.043);
    piece(hand, shell, -a * 0.046, -0.338, -0.048, 0.039, 0.084, 0.046, 0.018);
    seam(leg, shell, [
      [-0.452, 0.084, 0.088],
      [-0.374, 0.09, 0.108],
      [-0.342, 0.088, 0.098],
      [-0.287, 0.098, 0.108],
      [-0.196, 0.102, 0.117],
      [-0.077, 0.112, 0.131],
      [0.05, 0.097, 0.132],
    ]);
    piece(leg, strap, a * 0.1, -0.213, 0.015, 0.037, 0.144, 0.131, 0.018);
    seam(shin, shell, [
      [-0.353, 0.067, 0.083],
      [-0.283, 0.082, 0.097],
      [-0.24, 0.075, 0.091],
      [-0.214, 0.084, 0.096],
      [-0.163, 0.095, 0.098],
      [-0.094, 0.089, 0.09],
      [-0.078, 0.091, 0.102],
      [0.049, 0.088, 0.101],
    ]);
    piece(shin, rubber, 0, -0.021, -0.087, 0.134, 0.161, 0.054, 0.025);
    seam(
      shin,
      tape,
      [
        [-0.224, 0.087, 0.099],
        [-0.196, 0.089, 0.102],
      ],
      0.002,
    );
    piece(shin, rubber, 0, -0.338, 0, 0.167, 0.18, 0.184, 0.032);
    piece(shin, rubber, 0, -0.389, -0.063, 0.175, 0.116, 0.298, 0.039);
    piece(shin, strap, 0, -0.438, -0.055, 0.178, 0.032, 0.297, 0.014);
    for (let i = 0; i < 5; i++)
      piece(shin, strap, 0, -0.357 + i * 0.016, -0.099, 0.109, 0.007, 0.009);
    return { a, leg, shin, arm, hand };
  });
  let last = 0,
    phase = 0,
    speed = 0;
  return (g: Game, t: number) => {
    rig.visible = g.online[deck];
    if (!rig.visible) return;
    const [x, z, rotation] = g.pose[deck],
      dt = Math.min(0.12, (t - last) / 1000),
      blend = last ? 1 - Math.exp(-dt * 12) : 1;
    const dist = Math.hypot(rig.position.x - x, rig.position.z - z);
    speed += ((dist > 0.056 ? 1 : 0) - speed) * Math.min(1, dt * 9);
    phase += Math.min(0.8, dist * blend * 5.2);
    last = t;
    rig.position.lerp(
      new T.Vector3(
        x,
        floorAt(x, z) + (g.suit[deck].crouch ? 0.591 : 0.864),
        z,
      ),
      blend,
    );
    rig.rotation.y +=
      Math.atan2(
        Math.sin(rotation - rig.rotation.y),
        Math.cos(rotation - rig.rotation.y),
      ) * blend;
    body.position.y =
      0.006 * Math.sin(t * 0.0026) + 0.022 * speed * Math.abs(Math.cos(phase));
    body.rotation.x = (g.suit[deck].crouch ? -0.41 : -0.06) - speed * 0.065;
    head.rotation.y = Math.sin(t * 0.0011) * 0.112;
    led.emissive.set(g.comms ? 0x19ff85 : 0xf53516);
    led.emissiveIntensity = t % 1860 < 265 ? 2.4 : 0.17;
    light.emissiveIntensity = g.suit[deck].torch ? 4 : 0.16;
    for (const { a, leg, shin, arm, hand } of limbs) {
      const swing = Math.sin(phase) * a * speed * 0.44;
      leg.rotation.x = swing + (g.suit[deck].crouch ? 0.89 : 0.04);
      shin.rotation.x =
        (g.suit[deck].crouch ? -1.71 : -0.09) -
        Math.max(0, a * Math.cos(phase)) * speed * 0.6;
      arm.rotation.x =
        t - g.wave[deck] < 1600 && a === 1
          ? 2 + 0.23 * Math.sin(t * 0.012)
          : -0.075 - swing * 0.87;
      hand.rotation.x = 0.32 + 0.14 * speed;
    }
  };
}
