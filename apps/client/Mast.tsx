import { useMemo, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as T from "three";
import { star, type Game } from "../../packages/game";
import { finishes } from "./finish";
function Strait({
  angle,
  g,
  reduced,
}: {
  angle: number;
  g: Game;
  reduced: boolean;
}) {
  const horizon = useMemo(() => {
    const root = new T.Group(),
      p = finishes(root),
      rad = Math.PI / 180;
    const white = star(g, true) * rad,
      lunar = star(g, false) * rad;
    const dome = new T.SphereGeometry(530, 64, 48);
    const sky = new T.Mesh(
      dome,
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: {
          sun: {
            value: new T.Vector3(
              Math.sin(white),
              0.09,
              -Math.cos(white),
            ).normalize(),
          },
        },
        vertexShader:
          "varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 ray;uniform vec3 sun;void main(){vec3 n=normalize(ray);float s=max(dot(sun,n),0.);float f=.5+.5*dot(sun,n);vec3 horizon=mix(vec3(.11,.17,.22),vec3(.62,.73,.72),f);vec3 air=mix(horizon,vec3(.008,.027,.059),smoothstep(0.,.45,n.y));air+=vec3(.92,.91,.76)*pow(s,240.);gl_FragColor=vec4(air,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
      }),
    );
    root.add(sky);
    for (const [az, isMoon] of [
      [lunar, true],
      [white, false],
    ] as const) {
      const mat = new T.ShaderMaterial({
        transparent: true,
        uniforms: { moon: { value: Number(isMoon) } },
        vertexShader:
          "varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `uniform float moon;varying vec2 v;void main(){float d=length(v);float a=1.-smoothstep(.945,1.,d);if(moon>.5)a*=smoothstep(.94,1.02,length(v-vec2(.44,.16)));gl_FragColor=vec4(.99,.985,.88,a);}`,
      });
      const body = new T.Mesh(new T.PlaneGeometry(28, 28), mat);
      body.position.set(Math.sin(az) * 349, 31.51, -Math.cos(az) * 349);
      body.lookAt(0, 0, 0);
      root.add(body);
    }
    const shore = p.ice.clone();
    shore.color.setRGB(0.39, 0.5, 0.62);
    shore.side = T.DoubleSide;
    for (const side of [-1, 1]) {
      const wall = new T.PlaneGeometry(1, 1, 266, 30),
        v = wall.attributes.position;
      for (let i = 0; i < v.count; i++) {
        const z = v.getX(i) * 620,
          h = v.getY(i) + 0.5;
        const x =
          Math.abs(z) * Math.tan(g.offset * rad) +
          side *
            (46 +
              Math.cos(z * 0.053) * 8 +
              3 * Math.cos(z * 0.37) +
              Math.sin(z * 0.52 + h * 4) * 1.4 +
              Math.cos(i * 105.17) * 0.55 +
              7 * h);
        const y =
          -21 + h * (95 + 11 * Math.cos(z * 0.08) + Math.sin(z * 0.43) * 3);
        v.setXYZ(i, x, y, z);
      }
      wall.computeVertexNormals();
      p.project(wall, shore);
      root.add(new T.Mesh(wall, shore));
    }
    root.rotation.y = -(white + lunar - Math.PI) * 0.5;
    // Lights in the optical head use the true bearings, independent of the axis of the fjord.
    for (const child of root.children.slice(0, 3))
      child.applyMatrix4(new T.Matrix4().makeRotationY(-root.rotation.y));
    const water = new T.Mesh(
      new T.PlaneGeometry(780, 780),
      new T.MeshStandardMaterial({
        color: 0x294758,
        normalMap: p.ice.normalMap,
        roughness: 0.31,
        metalness: 0.3,
      }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -10;
    root.add(water);
    const ice = new T.IcosahedronGeometry(1, 1);
    for (let k = 0; k < 130; k++) {
      const floe = new T.Mesh(ice, shore);
      floe.position.set(Math.cos(15 * k) * 41, -10, Math.sin(k * 8) * 254);
      floe.scale.set(2 + (k % 6), 0.42 + (k % 3), 3 + (k % 5));
      root.add(floe);
    }
    return root;
  }, [g.axis, g.offset]);
  useEffect(
    () => () => {
      horizon.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
          for (const value of Object.values(o.material))
            if (value instanceof T.Texture) value.dispose();
        }
      });
    },
    [horizon],
  );
  useFrame(({ camera }, dt) => {
    camera.rotation.set(0.09, (-angle * Math.PI) / 180, 0, "YXZ");
    if (!reduced)
      camera.position.y = 0.11 * Math.sin(performance.now() * 0.0013);
  });
  return (
    <>
      <fogExp2 attach="fog" args={[0x8ca5b2, 0.008]} />
      <directionalLight position={[22, 75, -15]} intensity={2.4} />
      <hemisphereLight intensity={0.045} />
      <primitive object={horizon} />
    </>
  );
}
export default function Mast(props: {
  angle: number;
  g: Game;
  reduced: boolean;
}) {
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <Canvas
        camera={{ fov: 48, far: 600, position: [0, 0, 0] }}
        dpr={[0.68, 1]}
      >
        <Strait {...props} />
      </Canvas>
    </div>
  );
}
