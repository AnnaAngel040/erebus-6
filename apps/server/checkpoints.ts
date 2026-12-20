import {
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import type { Room } from "./rooms";
// Only room files in this private directory are eligible for restoration.
// Connected peer IDs belong to the old WebSocket server and are never reused.
export function checkpoints(path: string) {
  mkdirSync(path, { recursive: true, mode: 0o700 });
  const pathFor = (id: string) => {
    if (!/^[A-Z2-9]{6}$/.test(id)) throw Error("Bad room");
    return join(path, id + ".json");
  };
  const last = new Map<string, number>();
  const save = (room: Room, urgent: boolean, t = Date.now()) => {
    const id = room.game.code;
    if (!urgent && t - (last.get(id) ?? 0) < 1500) return;
    const file = pathFor(id);
    writeFileSync(file + ".part", JSON.stringify({ saved: t, room }), {
      mode: 0o600,
    });
    renameSync(file + ".part", file);
    last.set(id, t);
  };
  const rooms = new Map<string, Room>();
  function expire(id: string) {
    rooms.delete(id);
    last.delete(id);
    try {
      unlinkSync(pathFor(id));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
  }
  for (const f of readdirSync(path)) {
    if (!/^[A-Z2-9]{6}\.json$/.test(f)) continue;
    try {
      const { room: r, saved }: { room: Room; saved: number } = JSON.parse(
        readFileSync(join(path, f), "utf8"),
      );
      const g = r.game;
      if (g.code + ".json" !== f || !r.receipts) continue;
      if (r.expires * 1000 < Date.now()) {
        expire(g.code);
        continue;
      }
      r.peers = { A: "", B: "" };
      g.online = { A: false, B: g.solo };
      if (g.start && !g.intro && !g.end) {
        g.suspended ||= saved;
        g.loaded = { A: false, B: g.solo };
      }
      rooms.set(g.code, r);
    } catch {
      console.warn("Skipped unreadable checkpoint", f);
    }
  }
  return { rooms, save, expire };
}
