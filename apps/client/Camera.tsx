import { useEffect, useRef } from "react";
import * as T from "three";
import { build } from "./room";
import { other } from "../../packages/game";
import { now, useWire } from "./net";

// Reconstruct the other compartment from shared state. No camera or microphone access.
export default function Camera() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const gl = new T.WebGLRenderer({ canvas: ref.current!, antialias: true });
    gl.setSize(512, 288, false);
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(55, 16 / 9, 0.04, 18);
    const deck = other(useWire.getState().deck),
      room = build(scene, deck);
    const rig = new T.Group(),
      body = new T.Group();
    scene.add(rig, new T.HemisphereLight(0xe3f9ff, 0x868988, 1.65));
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
    const view = new T.Vector3();
    function render() {
      const g = useWire.getState().game;
      if (!g) return;
      const t = now(),
        [x, z, rotation] = g.pose[deck],
        b = deck === "B",
        down = b && !g.awake;
      const walking = Math.hypot(rig.position.x - x, rig.position.z - z) > 0.04;
      rig.position.lerp(
        new T.Vector3(x, down ? 0.19 : 0.864, z),
        first ? 1 : 0.49,
      );
      rig.rotation.y +=
        Math.atan2(
          Math.sin(rotation - rig.rotation.y),
          Math.cos(rotation - rig.rotation.y),
        ) * (first ? 1 : 0.55);
      first = false;
      body.rotation.x = down ? -0.78 : -0.055 + 0.023 * Math.sin(t * 0.003);
      const knocking = t - (b ? g.knock : g.reply) < 1300;
      for (const { leg, arm, side } of limbs) {
        const swing = walking ? Math.sin(t * 0.012) * side * 0.5 : 0;
        leg.rotation.x = down ? 1.49 : swing;
        arm.rotation.x =
          knocking && side === 1
            ? 1.65 + 0.42 * Math.sin(t * 0.015)
            : b && t - g.lastTurn < 600
              ? 1.1 + side * 0.51 * Math.sin(g.turns * 0.785)
              : !b && t - Math.max(g.fan, g.lastHorn) < 800
                ? 1.35
                : 0.15 - swing;
      }
      // Ceiling rail camera follows the transmitted crew position.
      camera.position.set(-1.55 - 0.27 * rig.position.x, 2.4, 2.52);
      view.set(rig.position.x, down ? 0.65 : 1.02, rig.position.z - 0.38);
      camera.lookAt(view);
      camera.fov =
        (2 * Math.atan(1.39 / camera.position.distanceTo(view)) * 180) /
        Math.PI;
      camera.updateProjectionMatrix();
      room.frame(g, t, true);
      if (scene.fog instanceof T.FogExp2)
        scene.fog.density = Math.min(0.105, scene.fog.density);
      gl.render(scene, camera);
    }
    render();
    const id = setInterval(render, 110);
    return () => {
      clearInterval(id);
      room.dispose();
      rig.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      gl.dispose();
      gl.forceContextLoss();
    };
  }, []);
  return <canvas ref={ref} aria-label="Partner security camera" />;
}
