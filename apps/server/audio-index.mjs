import { mkdir, readdir, writeFile } from "node:fs/promises";
const map = {};
for (const folder of ["sound", "voices"]) {
  const path = "public/assets/" + folder;
  await mkdir(path, { recursive: true });
  for (const name of (await readdir(path)).sort()) {
    if (!/^[a-z0-9_-]+\.(mp3|wav)$/i.test(name)) continue;
    const key = (folder === "voices" ? "voice/" : "") + name.slice(0, -4);
    map[key] = "/assets/" + folder + "/" + name;
  }
}
await writeFile(
  "public/assets/audio.json",
  JSON.stringify(map, null, 2) + "\n",
);
