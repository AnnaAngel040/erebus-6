import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { Raycaster, Vector2, MathUtils } from "three";
import { build } from "./room";
import { position, now, useWire } from "./net";
type Props = {
  paused: boolean;
  reduced: boolean;
  onUse: (id: string) => void;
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
    let yaw = 0,
      pitch = 0,
      x = 0,
      z = 1.4,
      down = false,
      drag = false,
      held = "",
      over = "",
      last = 0,
      px = 0,
      py = 0;
    let sent = "",
      sentAt = 0,
      wasDown = false;
    const ray = new Raycaster(),
      mouse = new Vector2();
    function pick(e: PointerEvent) {
      const b = el.getBoundingClientRect();
      mouse.set(
        ((e.clientX - b.left) / b.width) * 2 - 1,
        1 - ((e.clientY - b.top) / b.height) * 2,
      );
      ray.setFromCamera(mouse, camera);
      over = ray.intersectObjects(room.hits)[0]?.object.userData.op || "";
      latest.current.hover(over);
      el.style.cursor = over ? "pointer" : "grab";
    }
    function focus() {
      x = 0;
      z = 0.61;
      yaw = pitch = 0;
    }
    function start(e: PointerEvent) {
      if (latest.current.paused) return;
      el.setPointerCapture(e.pointerId);
      pick(e);
      px = e.clientX;
      py = e.clientY;
      if (e.button === 2) {
        focus();
        return;
      }
      if (over === "turn") {
        held = over;
        last = 0;
      } else down = true;
    }
    function move(e: PointerEvent) {
      if (down) {
        if (Math.abs(px - e.clientX) + Math.abs(py - e.clientY) > 3)
          drag = true;
        if (drag) {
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
      down = drag = false;
      held = "";
      keys.clear();
    }
    function up(e: PointerEvent) {
      if (!drag && down && !latest.current.paused) {
        pick(e);
        if (over === "panel") focus();
        else if (over) latest.current.onUse(over);
      }
      down = drag = false;
      held = "";
    }
    function press(e: KeyboardEvent) {
      if (latest.current.paused || e.target instanceof HTMLInputElement) return;
      keys.add(e.code);
      if (e.repeat) return;
      if (e.code === "KeyF") focus();
      if (e.code === "KeyE") {
        if (over === "panel") focus();
        else if (over === "turn") held = over;
        else if (over) latest.current.onUse(over);
      }
    }
    function lift(e: KeyboardEvent) {
      keys.delete(e.code);
      if (e.code === "KeyE") held = "";
    }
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
        downB = deck === "B" && !g.awake;
      if (wasDown && !downB) {
        focus();
        release();
      }
      wasDown = downB;
      if (p.paused) release();
      if (held && t - last > 360) {
        last = t;
        p.onUse(held);
      }
      const v = Math.min(0.08, dt) * (downB ? 0 : 1.9),
        side = +keys.has("KeyD") - +keys.has("KeyA"),
        forward = +keys.has("KeyW") - +keys.has("KeyS");
      x = MathUtils.clamp(
        x + v * (Math.cos(yaw) * side - Math.sin(yaw) * forward),
        -3.25,
        3.25,
      );
      z = MathUtils.clamp(
        z - v * (Math.sin(yaw) * side + Math.cos(yaw) * forward),
        -0.42,
        2.21,
      );
      if (!downB && !p.paused && t - sentAt > 330) {
        const pose = [x, z, Math.atan2(Math.sin(yaw), Math.cos(yaw))].map(
          (n) => Math.round(n * 100) / 100,
        );
        if (pose.join() !== sent || t - sentAt > 10000) {
          position(pose);
          sent = pose.join();
          sentAt = t;
        }
      }
      const shake = slow
        ? 0
        : Math.max(0, 1 - (t - g.lastHorn) / 790) * Math.sin(t * 0.055) * 0.066;
      camera.position.set(
        x,
        1.53 +
          (slow
            ? 0
            : 0.009 * Math.sin(t * 0.0017) +
              0.013 *
                (Math.abs(side) + Math.abs(forward)) *
                Math.sin(t * 0.01)),
        z,
      );
      camera.rotation.set(
        pitch -
          0.016 -
          (slow ? 0 : Math.max(0, 1 - (t - g.start) / 5100) * 0.47) +
          shake,
        yaw,
        downB ? -0.12 : shake,
        "YXZ",
      );
      room.frame(g, t, slow);
    };
    return () => {
      room.dispose();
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
      camera={{ fov: 62, near: 0.045, far: 30 }}
      dpr={[0.85, 1.45]}
      gl={{ antialias: true }}
    >
      <Controls {...props} />
    </Canvas>
  );
}
