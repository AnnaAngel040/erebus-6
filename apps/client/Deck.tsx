import { codeFor, toggleCrouch } from "./Access";
import { USE_RANGE } from "../../packages/game";
import { BoxHelper, Mesh, Texture } from "three";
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
  hover: (id: string, distance?: number) => void;
  stage: (label: string) => void;
  onReady: () => void;
  practice: (key: string) => void;
};
function Controls(props: Props) {
  const { gl, camera, scene } = useThree(),
    latest = useRef(props);
  latest.current = props;
  const state = useRef<(dt: number) => void>(() => {});
  useLayoutEffect(() => {
    let closed = false,
      cleanup: (() => void) | undefined;
    async function mount() {
      const el = gl.domElement,
        { deck } = useWire.getState(),
        room = await build(scene, deck, (s) => {
          if (!closed) latest.current.stage(s);
        }),
        keys = new Set<string>();
      if (closed) {
        room.dispose();
        return;
      }
      performance.mark("deck-built");
      const maps = new Set<Texture>();
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          for (const tex of Object.values(m))
            if (
              tex instanceof Texture &&
              tex.image &&
              !tex.isRenderTargetTexture
            )
              maps.add(tex);
        }
      });
      latest.current.stage("Loading deck surfaces");
      scene.visible = false;
      let batch = performance.now();
      for (const tex of maps) {
        gl.initTexture(tex);
        if (performance.now() - batch > 12) {
          await new Promise((r) => setTimeout(r, 0));
          if (closed) {
            room.dispose();
            return;
          }
          batch = performance.now();
        }
      }
      performance.mark("deck-textures");
      let frames = 0,
        latched = false,
        retarget = false;
      const outline = new BoxHelper(new Group(), 0xa8ffeb);
      outline.visible = false;
      outline.material.transparent = true;
      outline.material.depthTest = false;
      outline.renderOrder = 80;
      scene.add(outline);
      const pmrem = new PMREMGenerator(gl),
        env = new RoomEnvironment(),
        reflections = pmrem.fromScene(env, 0.06);
      scene.environment = reflections.texture;
      scene.environmentIntensity = 0.103;
      env.dispose();
      pmrem.dispose();
      performance.mark("deck-lighting");
      latest.current.stage("Warming the lights");
      scene.visible = true;
      // Render representative material families in small batches through the actual
      // film pipeline. Keep lights in place so shader variants match the playable view.
      const hidden: Mesh[] = [];
      const kinds = new Map<string, number>();
      function reveal() {
        for (const mesh of hidden) mesh.visible = true;
        hidden.length = 0;
      }
      let batchCount = 0;
      let fullSceneAt = 0;
      let stableSince = 0;
      let announced = false;
      function warm() {
        const targets: Mesh[] = [];
        scene.traverseVisible((o) => {
          if (o instanceof Mesh) targets.push(o);
        });
        for (const mesh of targets) {
          const m = Array.isArray(mesh.material)
            ? mesh.material[0]
            : mesh.material;
          if (!m) continue;
          const key = [
            m.type,
            "map" in m && !!m.map,
            "normalMap" in m && !!m.normalMap,
            "roughnessMap" in m && !!m.roughnessMap,
            "emissiveMap" in m && !!m.emissiveMap,
            !!m.transparent,
            m.side,
            !!m.vertexColors,
            !!mesh.geometry.attributes.color,
          ].join("/");
          if (!kinds.has(key)) kinds.set(key, kinds.size);
          if (Math.floor(kinds.get(key)! / 2) >= frames) {
            mesh.visible = false;
            hidden.push(mesh);
          }
        }
        batchCount = Math.ceil(kinds.size / 2);
        performance.mark("deck-pass-" + frames);
      }
      latest.current.stage("Rendering your deck");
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
      let bearing = yaw,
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
        ray.far = 5.8;
        let hit = ray.intersectObjects(room.hits, false)[0]?.object;
        if (!hit) {
          let best = 17;
          for (const m of room.hits) {
            const q = m.getWorldPosition(new Vector3());
            if (camera.position.distanceTo(q) > ray.far) continue;
            q.project(camera);
            if (q.z > 1 || q.z < 0) continue;
            const gap = Math.hypot(
              ((mouse.x - q.x) * b.width) / 2,
              ((mouse.y - q.y) * b.height) / 2,
            );
            if (gap < best) {
              hit = m;
              best = gap;
            }
          }
        }
        outline.visible = !!hit;
        over = hit?.userData.op || "";
        const q = hit?.getWorldPosition(new Vector3());
        const distance = q ? Math.hypot(x - q.x, z - q.z) : 0;
        if (hit) {
          outline.setFromObject(hit);
          outline.material.color.setHex(
            distance <= USE_RANGE ? 0xa8ffeb : 0xffc16d,
          );
        }
        latest.current.hover(over, distance);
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
            latest.current.practice("look");
            outline.visible = false;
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
          if (held || over) latest.current.onUse(held || over);
        }
        down = drag = false;
        held = "";
      }
      function press(e: KeyboardEvent) {
        if (latest.current.paused || e.target instanceof HTMLInputElement)
          return;
        if (codeFor(e) === "F9" && !e.repeat) {
          e.preventDefault();
          debug = !debug;
          debugKey = "";
          wire.visible = debug;
          return;
        }
        if (codeFor(e) === "KeyC" && toggleCrouch()) {
          if (!e.repeat) latched = !latched;
          return;
        }
        keys.add(codeFor(e));
        if (e.repeat) return;

        if (codeFor(e) === "KeyE") {
          if (!over) {
            camera.updateMatrixWorld();
            pick();
          }
          if (over === "beam") beamStart = now();
          latest.current.onUse(over);
        }
      }
      function lift(e: KeyboardEvent) {
        keys.delete(codeFor(e));
        if (codeFor(e) === "KeyE") {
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
          outline.visible = false;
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
        if (
          spawn !==
          g.start + g.wake + g.suit[deck].rescue + useWire.getState().connection
        ) {
          spawn =
            g.start +
            g.wake +
            g.suit[deck].rescue +
            useWire.getState().connection;
          [x, z, yaw] = g.pose[deck];
          retarget = !!g.wake;
          over = "";
          p.hover("");
          outline.visible = false;
          latched = g.suit[deck].crouch;
          pitch = !g.wake && !g.suit[deck].rescue ? -0.094 : -0.26;
          bearing = yaw;
          tilt = pitch;
          release();
          sent = "";
          camera.position.set(x, floorAt(x, z) + 1.53, z);
        }
        if (p.paused) {
          retarget = !!g.wake;
          release();
          outline.visible = false;
          if (over) {
            over = "";
            p.hover("");
          }
        }
        reveal();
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
        const crouch =
          (toggleCrouch() && latched) ||
          keys.has("KeyC") ||
          keys.has("ControlLeft");
        const running = !crouch && keys.has("ShiftLeft");
        const v =
            Math.min(0.08, dt) *
            (downB || p.paused ? 0 : crouch ? 1.06 : running ? 4.4 : 2.05),
          side = +keys.has("KeyD") - +keys.has("KeyA"),
          forward = +keys.has("KeyW") - +keys.has("KeyS");
        let dx = v * (Math.cos(yaw) * side - Math.sin(yaw) * forward),
          dz = -v * (Math.sin(yaw) * side + Math.cos(yaw) * forward);
        if (v && (side || forward)) p.practice("move");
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
        camera.position.lerp(
          new Vector3(
            x,
            floorAt(x, z) +
              (downB ? 0.42 : crouch ? 0.93 : 1.53) +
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
          bearing,
          downB ? -0.26 : shake,
          "YXZ",
        );
        if (!p.paused && (side || forward || (drag && !held) || retarget)) {
          camera.updateMatrixWorld();
          pick();
          retarget = false;
        }
        room.lamp.position
          .copy(camera.position)
          .add(new Vector3(0.14, -0.1, 0).applyQuaternion(camera.quaternion));
        room.lamp.target.position
          .copy(camera.position)
          .add(new Vector3(0, 0, -5).applyQuaternion(camera.quaternion));
        room.frame(g, t, slow);
        ++frames;
        if (frames === 1 || frames <= batchCount) warm();
        // Prime the line shader behind the loading card. The first interaction
        // should not need to compile a new material.
        if (!announced && frames === batchCount + 1) {
          outline.setFromObject(room.hits[0]);
          outline.frustumCulled = false;
          outline.visible = true;
        }
        if (frames === batchCount + 2) {
          outline.frustumCulled = true;
          outline.visible = false;
        }
        if (!announced && frames > batchCount) {
          const frameTime = performance.now();
          if (!fullSceneAt) {
            fullSceneAt = stableSince = frameTime;
            p.stage("Checking the first view");
          }
          // The first fully lit scene may still stall while the driver links shaders.
          // Give it a short settling window, bounded even on a low-frame-rate GPU.
          if (dt > 0.1) stableSince = frameTime;
          if (
            frames >= batchCount + 3 &&
            (frameTime - stableSince > 140 || frameTime - fullSceneAt > 1200)
          ) {
            announced = true;
            performance.mark("deck-ready");
            p.onReady();
          }
        }
        room.cone.position.copy(room.lamp.position);
        room.cone.quaternion.copy(camera.quaternion);
      };
      return () => {
        clean();
        scene.remove(wire, outline);
        outline.dispose();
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
    }
    void mount()
      .then((fn) => {
        if (closed) fn?.();
        else cleanup = fn;
      })
      .catch((error) => {
        console.error(error);
        if (!closed) latest.current.stage("Deck unavailable • reload to retry");
      });
    return () => {
      closed = true;
      cleanup?.();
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
      <Film reduced={props.reduced} />
    </Canvas>
  );
}
