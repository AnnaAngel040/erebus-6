import { worlds } from "../../packages/collision";
import { floorAt } from "../../packages/ship";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import {
  ACESFilmicToneMapping,
  Box3Helper,
  Group,
  PCFShadowMap,
  PMREMGenerator,
  Raycaster,
  Vector2,
  Vector3,
  MathUtils,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Film } from "./Film";
import { build } from "./room";
import { position, now, useWire } from "./net";
type Props = {
  paused: boolean;
  reduced: boolean;
  onUse: (id: string, step?: number) => void;
  hover: (id: string) => void;
};
function Controls(props: Props) {
  const { gl, camera, scene } = useThree(),
    latest = useRef(props);
  latest.current = props;
  const state = useRef<(dt: number) => void>(() => {});
  useLayoutEffect(() => {
    const el = gl.domElement,
      { deck } = useWire.getState(),
      room = build(scene, deck),
      keys = new Set<string>();
    const pmrem = new PMREMGenerator(gl),
      env = new RoomEnvironment(),
      reflections = pmrem.fromScene(env, 0.06);
    scene.environment = reflections.texture;
    scene.environmentIntensity = 0.103;
    env.dispose();
    pmrem.dispose();
    let [x, z, yaw] = useWire.getState().game!.pose[deck],
      pitch = -0.26,
      down = false,
      drag = false,
      beamStart = 0,
      held = "",
      over = "",
      last = 0,
      px = 0,
      py = 0;
    let spawn = 0;
    let sent = "",
      sentAt = 0,
      debug = false,
      debugKey = "";
    const wire = new Group();
    scene.add(wire);
    const world = worlds[deck];
    function clean() {
      for (const o of wire.children) {
        const helper = o as Box3Helper;
        helper.dispose();
      }
      wire.clear();
    }
    const ray = new Raycaster(),
      mouse = new Vector2();
    let rendezvous = 0,
      bearing = yaw,
      tilt = pitch;
    function pick(e?: PointerEvent) {
      const b = el.getBoundingClientRect();
      if (!e) mouse.set(0, 0);
      else
        mouse.set(
          ((e.clientX - b.left) / b.width) * 2 - 1,
          1 - ((e.clientY - b.top) / b.height) * 2,
        );
      ray.setFromCamera(mouse, camera);
      ray.far = 2.58;
      over = ray.intersectObjects(room.hits)[0]?.object.userData.op || "";
      latest.current.hover(over);
      el.style.cursor = over ? "pointer" : "grab";
    }
    function start(e: PointerEvent) {
      if (latest.current.paused) return;
      el.setPointerCapture(e.pointerId);
      pick(e);
      px = e.clientX;
      py = e.clientY;
      if (e.button !== 0) return;
      down = true;
      held = over;
      if (held === "beam") {
        beamStart = now();
        latest.current.onUse(held);
      }
      last = 0;
    }
    function move(e: PointerEvent) {
      if (latest.current.paused) return;
      if (down) {
        if (Math.abs(px - e.clientX) + Math.abs(py - e.clientY) > 3)
          drag = true;
        if (drag && ["duct"].includes(held)) {
          const dx = e.clientX - px + py - e.clientY;
          const unit = held === "duct" ? 33 : held === "helm" ? 3 : 7;
          if (Math.abs(dx) >= unit && now() - last > 72) {
            latest.current.onUse(held, Math.trunc(dx / unit));
            last = now();
            px = e.clientX;
            py = e.clientY;
          }
          return;
        }
        if (drag) {
          over = "";
          latest.current.hover("");
          yaw -= (e.clientX - px) * 0.004;
          pitch = MathUtils.clamp(
            pitch - (e.clientY - py) * 0.004,
            -1.23,
            1.23,
          );
          px = e.clientX;
          py = e.clientY;
        }
      } else pick(e);
    }
    function release() {
      beamStart = 0;
      down = drag = false;
      held = "";
      keys.clear();
    }
    function up(e: PointerEvent) {
      if (drag && !latest.current.paused) pick(e);
      beamStart = 0;
      if (!drag && down && held !== "beam" && !latest.current.paused) {
        pick(e);
        if (over) latest.current.onUse(over);
      }
      down = drag = false;
      held = "";
    }
    function press(e: KeyboardEvent) {
      if (latest.current.paused || e.target instanceof HTMLInputElement) return;
      if (e.code === "F9" && !e.repeat) {
        e.preventDefault();
        debug = !debug;
        debugKey = "";
        wire.visible = debug;
        return;
      }
      keys.add(e.code);
      if (e.repeat) return;

      if (e.code === "KeyE") {
        if (!over) pick();
        if (over === "beam") beamStart = now();
        if (over) latest.current.onUse(over);
      }
    }
    function lift(e: KeyboardEvent) {
      keys.delete(e.code);
      if (e.code === "KeyE") {
        held = "";
        beamStart = 0;
      }
    }
    function scroll(e: WheelEvent) {
      if (
        !latest.current.paused &&
        ["duct"].includes(over) &&
        now() - last > 74
      ) {
        latest.current.onUse(over, e.deltaY > 0 ? -1 : 1);
        last = now();
      }
    }
    function leave() {
      if (!down) {
        over = "";
        latest.current.hover("");
      }
    }
    el.addEventListener("pointerleave", leave);
    el.addEventListener("wheel", scroll);
    function block(e: Event) {
      e.preventDefault();
    }
    el.addEventListener("pointerdown", start);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", release);
    el.addEventListener("contextmenu", block);
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", lift);
    window.addEventListener("blur", release);
    state.current = (dt) => {
      const g = useWire.getState().game;
      if (!g) return;
      const t = now(),
        p = latest.current,
        slow = p.reduced,
        downB = deck === "B" && !!g.wake && !g.awake;
      if (spawn !== g.start + g.wake + g.suit[deck].rescue) {
        spawn = g.start + g.wake + g.suit[deck].rescue;
        [x, z, yaw] = g.pose[deck];
        pitch = !g.wake && !g.suit[deck].rescue ? -0.094 : -0.26;
        bearing = yaw;
        tilt = pitch;
        release();
        sent = "";
        camera.position.set(x, floorAt(x, z) + 1.53, z);
      }
      if (p.paused) release();
      if (beamStart && t - beamStart > 1180) {
        beamStart = 0;
        p.onUse("beam");
      }
      const stateKey = [
        !!g.wake,
        !!g.clear,
        !!g.shared,
        !!g.sealed,
        !!g.hatch.A,
        !!g.hatch.B,
      ].join();
      if (debug && debugKey !== stateKey) {
        clean();
        debugKey = stateKey;
        for (const ob of world.active(g)) {
          const h = new Box3Helper(ob.box, 0xff3126);
          for (const m of Array.isArray(h.material)
            ? h.material
            : [h.material]) {
            m.depthTest = false;
            m.transparent = true;
            m.opacity = ob.active ? 0.96 : 0.42;
          }
          h.renderOrder = 100;
          wire.add(h);
        }
      }
      const crouch = keys.has("KeyC") || keys.has("ControlLeft");
      const running = !crouch && keys.has("ShiftLeft");
      if (g.met && rendezvous !== g.met && t - g.met < 1500) {
        // Turn once at the reunion and release the old movement keys. Keep mouse look responsive.
        rendezvous = g.met;
        release();
        const partner = g.pose[deck === "A" ? "B" : "A"];
        yaw = Math.atan2(x - partner[0], z - partner[1]);
        pitch = -0.08;
      }
      const v =
          Math.min(0.08, dt) *
          (downB || p.paused ? 0 : crouch ? 1.06 : running ? 4.4 : 2.05),
        side = +keys.has("KeyD") - +keys.has("KeyA"),
        forward = +keys.has("KeyW") - +keys.has("KeyS");
      let dx = v * (Math.cos(yaw) * side - Math.sin(yaw) * forward),
        dz = -v * (Math.sin(yaw) * side + Math.cos(yaw) * forward);
      const scale = side && forward ? Math.SQRT1_2 : 1;
      [x, z] = world.move(g, x, z, dx * scale, dz * scale);
      if (!downB && !p.paused && t - sentAt > 120) {
        const pose = [x, z, Math.atan2(Math.sin(yaw), Math.cos(yaw))].map(
          (n) => Math.round(n * 100) / 100,
        );
        const mode = crouch ? 2 : running && (side || forward) ? 1 : 0;
        if (pose.join() + "/" + mode !== sent || t - sentAt > 10000) {
          position(pose, mode);
          sent = pose.join() + "/" + mode;
          sentAt = t;
        }
      }
      const impact = Math.max(
        g.wake,
        g.crash,
        g.leg === 1 ? g.legAt : 0,
        g.balance === 2 ? g.balanceAt : 0,
      );
      const shake = slow
        ? 0
        : Math.max(0, 1 - (t - impact) / 1350) * Math.sin(t * 0.055) * 0.124;
      const look =
        slow || z > 4 || !g.beam
          ? 0
          : Math.max(
              0,
              Math.min(1, (t - g.beam) / 200, (2100 - t + g.beam) / 280),
            );
      camera.position.lerp(
        new Vector3(
          x,
          floorAt(x, z) +
            (downB ? 0.42 : crouch ? 0.93 : 1.53) +
            look * 0.32 +
            (slow
              ? 0
              : 0.009 * Math.sin(t * 0.0017) +
                0.013 *
                  (Math.abs(side) + Math.abs(forward)) *
                  Math.sin(t * 0.01)),
          z,
        ),
        slow ? 1 : 1 - Math.exp(-dt * 13),
      );
      camera.position.x = x;
      camera.position.z = z;
      const damp = slow ? 1 : 1 - Math.exp(-dt * 23);
      bearing +=
        Math.atan2(Math.sin(yaw - bearing), Math.cos(yaw - bearing)) * damp;
      tilt += (pitch - tilt) * damp;
      camera.rotation.set(
        tilt +
          look * 0.36 +
          (g.hatch[deck] && Math.abs(x) > 2
            ? Math.min(1, (Math.abs(x) - 2) / 6) *
              Math.max(0, Math.min(1, (18 - Math.abs(x)) / 5)) *
              0.24
            : 0) -
          0.016 -
          (slow
            ? 0
            : Math.min(1, Math.max(0, 1 - (t - g.wake) / 4000)) * 0.32) +
          shake,
        bearing * (1 - look) + look * Math.atan2(x, z + 10),
        downB ? -0.26 : shake,
        "YXZ",
      );
      if (!p.paused && (side || forward || (drag && !held))) {
        camera.updateMatrixWorld();
        pick();
      }
      room.lamp.position
        .copy(camera.position)
        .add(new Vector3(0.14, -0.1, 0).applyQuaternion(camera.quaternion));
      room.lamp.target.position
        .copy(camera.position)
        .add(new Vector3(0, 0, -5).applyQuaternion(camera.quaternion));
      room.frame(g, t, slow);
      room.cone.position.copy(room.lamp.position);
      room.cone.quaternion.copy(camera.quaternion);
    };
    return () => {
      clean();
      scene.remove(wire);
      room.dispose();
      scene.environment = null;
      reflections.dispose();
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("wheel", scroll);
      el.removeEventListener("pointerdown", start);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", release);
      el.removeEventListener("contextmenu", block);
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", lift);
      window.removeEventListener("blur", release);
    };
  }, [gl, camera, scene]);
  useFrame((_, dt) => state.current(dt));
  return null;
}
export default function Deck(props: Props) {
  return (
    <Canvas
      shadows={{ type: PCFShadowMap }}
      camera={{ fov: 62, near: 0.045, far: 170 }}
      dpr={[0.72, 1.16]}
      gl={{
        antialias: true,
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: 1.21,
      }}
    >
      <Controls {...props} />
      <Film />
    </Canvas>
  );
}
