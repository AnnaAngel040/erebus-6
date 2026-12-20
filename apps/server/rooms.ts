import { bot } from "./solo";
import { randomInt } from "node:crypto";
import {
  initial,
  act,
  advance,
  type Deck,
  type Action,
} from "../../packages/game";
export function code() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[randomInt(chars.length)]).join(
    "",
  );
}
export function room(id: string) {
  return {
    game: initial(id),
    keys: { A: "", B: "" },
    peers: { A: "", B: "" },
    expires: Math.floor(Date.now() / 1000) + 7200,
  };
}
export type Room = ReturnType<typeof room>;
export function apply(r: Room, id: string, a: Action, t: number) {
  const g = r.game;
  const d: Deck = r.peers.A === id ? "A" : "B";
  if (a.op === "host" || a.op === "join" || a.op === "resume") {
    const seat = a.op === "host" ? "A" : a.op === "join" ? "B" : a.deck!;
    if (seat === "B" && g.solo) throw Error("Solo expedition");
    if (!seat || !a.token || a.token === r.keys[seat === "A" ? "B" : "A"])
      throw Error("Invalid crew ID");
    if (a.op === "resume" ? r.keys[seat] !== a.token : !!r.keys[seat])
      throw Error("Seat unavailable. Ask for a new invitation.");
    r.keys[seat] = a.token;
    r.peers[seat] = id;
    g.online[seat] = true;
    g.ready[seat] = true;
    g.lost[seat] = 0;
    g.rev++;
    return seat;
  }
  if (r.peers[d] !== id) throw Error("Session moved. Return to lobby.");
  const before = JSON.stringify(g);
  if (a.op === "leave") {
    r.peers[d] = "";
    g.online[d] = false;
    g.lost[d] = t;
    if (!g.start && d === "B" && a.message === "release") {
      r.keys.B = "";
      g.ready.B = false;
    }
  } else {
    advance(g, t);
    act(g, d, a, t);
    if (g.solo && g.start) bot(g, t);
    advance(g, t);
  }
  if (before !== JSON.stringify(g)) g.rev++;
  return d;
}

export function voicePeer(r: Room, id: string) {
  if (!r.game.comms) return "";
  return id === r.peers.A ? r.peers.B : id === r.peers.B ? r.peers.A : "";
}
