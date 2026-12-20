import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
export function finishes(root: T.Group) {
  const queue: Promise<void>[] = [];
  let missing = "";
  const textures = new Map<string, T.Texture>(),
    loader = new T.TextureLoader();
  function texture(id: string, normal: boolean | "rough" = false) {
    const key =
      id + (normal === "rough" ? "_Rough" : normal ? "_nor_gl" : "_Diffuse");
    if (!textures.has(key)) {
      let done!: () => void;
      queue.push(
        new Promise<void>((resolve) => {
          done = resolve;
        }),
      );
      const map = loader.load(
        "/surfaces/" + key + ".jpg",
        done,
        undefined,
        () => {
          missing = key;
          done();
        },
      );
      if (!normal) map.colorSpace = T.SRGBColorSpace;
      map.wrapS = map.wrapT = T.RepeatWrapping;
      map.anisotropy = 4;
      textures.set(key, map);
    }
    return textures.get(key)!;
  }
  function paint(
    id: string,
    tint: number,
    scale: number,
    rough: number,
    metal: number,
    depth = 0.6,
    gain = 1,
  ) {
    const m = new T.MeshStandardMaterial({
      color: new T.Color(tint).multiplyScalar(gain),
      map: texture(id),
      normalMap: texture(id, true),
      normalScale: new T.Vector2(depth, depth),
      roughnessMap: texture(id, "rough"),
      roughness: rough * 1.35,
      metalness: metal,
    });
    m.userData.scale = scale;
    return m;
  }
  const mud = paint("brown_mud", 0xa5b5ab, 3.1, 0.42, 0.05, 0.87, 1.45);
  const iron = paint("metal_plate_02", 0xc4e0fa, 2, 0.47, 0.47, 0.62, 2.6),
    deck = paint("blue_metal_plate", 0xdbebff, 2.8, 0.53, 0.28, 0.73, 1.45),
    paintwork = paint("metal_plate_02", 0xfffaef, 1.6, 0.69, 0.16, 0.28, 4),
    copper = paint(
      "rusty_painted_metal",
      0xffceb6,
      1.2,
      0.48,
      0.25,
      0.48,
      1.65,
    ),
    planks = paint("dark_wood", 0xffedc9, 1.5, 0.46, 0.06, 0.6, 1.28),
    green = paint("green_metal_rust", 0xbedbe7, 1.4, 0.53, 0.34, 0.57, 2.1),
    ice = paint("snow_02", 0xcfe5fa, 3.8, 0.86, 0.03, 0.84, 1.24),
    stone = paint("rock_face_03", 0x7e9fbf, 4.5, 0.8, 0.05, 1.2),
    grate = paint("metal_grate_rusty", 0x84a6c7, 1.9, 0.58, 0.44, 1.1);
  const colors: Record<string, T.MeshStandardMaterial> = {
    "#849295": iron,
    "#68767c": iron,
    "#26444b": deck,
    "#704433": planks,
    "#dfd4b6": paintwork,
    "#c6c1aa": paintwork,
    "#83422c": copper,
    "#a22e20": copper,
    "#264541": green,
    "#497468": green,
    "#394041": deck,
    "#31393c": deck,
    "#313e41": green,
  };
  // Project in metres, retaining scale across adjoining plates and beams.
  function project(geo: T.BufferGeometry, m: T.Material) {
    const scale = m.userData.scale;
    if (!scale) return;
    const { position: p, normal: n, uv } = geo.attributes;
    for (let i = 0; i < p.count; i++) {
      const x = Math.abs(n.getX(i)),
        y = Math.abs(n.getY(i)),
        z = Math.abs(n.getZ(i));
      uv.setXY(
        i,
        (x > y && x > z ? p.getZ(i) : p.getX(i)) / scale,
        (y > x && y > z ? p.getZ(i) : p.getY(i)) / scale,
      );
    }
  }
  const models = new Map<string, Promise<T.Group>>(),
    gltf = new GLTFLoader();
  let disposed = false;
  function prop(
    id: string,
    x: number,
    y: number,
    z: number,
    size: number,
    angle = 0,
    parent: T.Group = root,
    byHeight = false,
  ) {
    if (!models.has(id))
      models.set(
        id,
        gltf.loadAsync("/props/" + id + ".glb").then((o) => o.scene),
      );
    queue.push(
      models
        .get(id)!
        .then((source) => {
          if (disposed) return;
          const model = source.clone(true),
            b = new T.Box3().setFromObject(model),
            v = b.getSize(new T.Vector3()),
            center = b.getCenter(new T.Vector3());
          const scale = size / (byHeight ? v.y : Math.max(v.x, v.z));
          model.position.sub(new T.Vector3(center.x, b.min.y, center.z));
          const holder = new T.Group();
          holder.add(model);
          holder.scale.setScalar(scale);
          holder.rotation.y = angle;
          holder.position.set(x, y, z);
          parent.add(holder);
          model.traverse((o) => {
            if (o instanceof T.Mesh) {
              o.castShadow = id !== "boulder_01";
              o.receiveShadow = true;
            }
          });
        })
        .catch(() => {
          missing = id;
        }),
    );
  }
  function dispose() {
    disposed = true;
    textures.forEach((m) => m.dispose());
    models.clear();
  }
  return {
    ice,
    stone,
    iron,
    mud,
    grate,
    deck,
    green,
    copper,
    paintwork,
    planks,
    colors,
    texture,
    project,
    prop,
    async ready() {
      await Promise.all(queue);
      if (missing) throw Error("Missing ship asset • " + missing);
    },
    dispose,
  };
}
