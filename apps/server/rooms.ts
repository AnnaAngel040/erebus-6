import { blocked, result, phase } from "../../packages/interactions";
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
    receipts: { A: [] as Receipt[], B: [] as Receipt[] },
    audit: [] as {
      time: number;
      deck: Deck;
      phase: string;
      op: string;
      reason: string;
    }[],
    keys: { A: "", B: "" },
    peers: { A: "", B: "" },
    expires: Math.floor(Date.now() / 1000) + 7200,
  };
}
export type Receipt = { id: string; message: string; failed: boolean };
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
    if (a.op === "resume" && g.start && !g.intro && !g.end) {
      g.loaded[seat] = false;
      g.suspended ||= t;
    }
    g.lost[seat] = 0;
    g.rev++;
    return seat;
  }
  if (r.peers[d] !== id) throw Error("Session moved. Return to lobby.");
  const history = r.receipts[d];
  if (a.actionId && history.some((x) => x.id === a.actionId)) return d;
  if (a.op === "attempt") {
    r.audit.push({
      time: t,
      deck: d,
      phase: phase(g),
      op: "attempt",
      reason:
        ["Out of range", "Unmet prerequisite", "No target"][a.value ?? 1] ||
        "Blocked",
    });
    if (r.audit.length > 240) r.audit.shift();
    g.rev++;
    return d;
  }
  const before = JSON.stringify(g);
  let failure = "",
    message = "";
  const stage = phase(g);
  if (a.op === "leave") {
    r.peers[d] = "";
    g.online[d] = false;
    g.lost[d] = t;
    if (g.start && !g.intro && !g.end) {
      g.suspended ||= t;
      g.loaded[d] = false;
    }
    if (!g.start && d === "B" && a.message === "release") {
      r.keys.B = "";
      g.ready.B = false;
    }
  } else {
    advance(g, t);
    failure = blocked(g, d, a, t);
    if (!failure) act(g, d, a, t);
    else if (a.op === "transfer" && d === "A" && g.wake && !g.fan) g.trip = t;
    message = failure || result(g, d, a, t);
    if (
      ["Wrong tank", "Impact", "Light held", "Center the"].some((s) =>
        message.startsWith(s),
      )
    )
      failure = message;
    if (g.solo && g.start) bot(g, t);
    advance(g, t);
  }
  if (a.actionId) {
    history.push({ id: a.actionId, message, failed: !!failure });
    if (history.length > 64) history.shift();
  }
  if (!["tick", "pose", "azimuth", "voice"].includes(a.op)) {
    r.audit.push({ time: t, deck: d, phase: stage, op: a.op, reason: failure });
    if (r.audit.length > 240) r.audit.shift();
  }
  if (a.actionId || before !== JSON.stringify(g)) g.rev++;
  return d;
}

export function voicePeer(r: Room, id: string) {
  if (!r.game.comms) return "";
  return id === r.peers.A ? r.peers.B : id === r.peers.B ? r.peers.A : "";
}
