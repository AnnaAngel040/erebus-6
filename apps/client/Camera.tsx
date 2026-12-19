import { floorAt } from "../../packages/ship";
import * as T from "three";
import { other, type Game, type Deck } from "../../packages/game";
export function partner(scene: T.Group, d: Deck) {
  const deck = other(d);
  const rig = new T.Group(),
    body = new T.Group();
  scene.add(rig);
  rig.add(body);
  const parka = deck === "B" ? 0xf06b22 : 0xf39a25,
    rubber = 0x222733,
    tape = 0xf7e8ac;
  function part(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    round = false,
  ) {
    const m = new T.Mesh(
      round ? new T.SphereGeometry(0.5, 16, 12) : new T.BoxGeometry(1, 1, 1),
      new T.MeshStandardMaterial({ color }),
    );
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  part(body, 0, 0.34, 0, 0.62, 0.82, 0.46, parka, true);
  part(body, 0, 0.26, 0, 0.48, 0.36, 0.36, parka);
  part(body, 0, 0.21, 0, 0.5, 0.065, 0.395, tape);
  part(body, 0, 0.056, 0, 0.51, 0.084, 0.393, rubber);
  part(body, 0, 0.49, 0.209, 0.33, 0.16, 0.033, rubber);
  part(body, 0, 0.49, 0.23, 0.25, 0.038, 0.012, tape);
  part(body, 0, 0.68, 0.08, 0.55, 0.31, 0.46, parka, true);
  part(body, 0, 0.83, -0.048, 0.365, 0.395, 0.38, rubber, true);
  part(body, 0, 0.89, -0.048, 0.385, 0.32, 0.4, parka, true);
  part(body, 0, 0.8, -0.183, 0.32, 0.17, 0.19, 0x12181c, true);
  part(body, 0, 0.92, -0.25, 0.139, 0.07, 0.054, tape);

  part(body, 0, 0.34, -0.23, 0.031, 0.57, 0.032, rubber);
  part(body, -0.127, 0.454, -0.22, 0.15, 0.09, 0.036, 0x34454d);
  part(body, 0.115, 0.46, -0.221, 0.089, 0.162, 0.05, 0x17212a);
  part(body, 0.118, 0.578, -0.236, 0.014, 0.096, 0.015, rubber);
  for (const side of [-1, 1]) {
    part(body, side * 0.155, 0.182, -0.188, 0.159, 0.156, 0.054, 0xb34c21);
    part(body, side * 0.155, 0.234, -0.218, 0.159, 0.026, 0.056, rubber);
    part(body, side * 0.139, 0.826, -0.19, 0.037, 0.09, 0.056, 0x425669);
  }
  part(body, 0, 0.826, -0.275, 0.184, 0.019, 0.014, 0x475f66);
  const limbs = [-1, 1].map((side) => {
    const arm = new T.Group(),
      leg = new T.Group();
    body.add(arm);
    rig.add(leg);
    arm.position.set(side * 0.303, 0.56, 0);
    leg.position.x = side * 0.139;
    part(arm, 0, -0.23, 0, 0.228, 0.63, 0.234, parka, true);
    part(arm, 0, -0.35, 0, 0.201, 0.058, 0.212, tape);
    part(arm, 0, -0.55, -0.05, 0.164, 0.27, 0.2, rubber, true);
    part(leg, 0, -0.366, 0, 0.234, 0.82, 0.29, rubber, true);
    part(leg, 0, -0.64, 0, 0.184, 0.053, 0.23, tape);
    part(leg, 0, -0.782, -0.05, 0.217, 0.17, 0.39, 0x141818);
    return { leg, arm, side };
  });
  let first = true;

  return (g: Game, t: number) => {
    rig.visible = g.online[deck];
    if (!rig.visible) return;
    const [x, z, rotation] = g.pose[deck],
      down = false,
      b = deck === "B";
    const walking = Math.hypot(rig.position.x - x, rig.position.z - z) > 0.04;
    rig.position.lerp(
      new T.Vector3(x, floorAt(x, z) + (down ? 0.19 : 0.864), z),
      first ? 1 : 0.49,
    );
    rig.rotation.y +=
      Math.atan2(
        Math.sin(rotation - rig.rotation.y),
        Math.cos(rotation - rig.rotation.y),
      ) * (first ? 1 : 0.55);
    first = false;
    body.rotation.x = down ? -0.78 : -0.055 + 0.023 * Math.sin(t * 0.003);
    const knocking = t - g.wave[deck] < 1600;
    for (const { leg, arm, side } of limbs) {
      const swing = walking ? Math.sin(t * 0.012) * side * 0.5 : 0;
      leg.rotation.x = down ? 1.49 : swing;
      arm.rotation.x =
        knocking && side === 1
          ? 2.55 + 0.42 * Math.sin(t * 0.015)
          : b && t - g.clear < 600
            ? 1.1 + side * 0.51 * Math.sin(g.purge * 0.785)
            : !b && t - Math.max(g.fan, g.comms) < 800
              ? 1.35
              : 0.15 - swing;
    }
  };
}
