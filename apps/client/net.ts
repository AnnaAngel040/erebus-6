import { create } from "zustand";
import type { Game, Deck, Op, Action } from "../../packages/game";
type Status = {
  game?: Game;
  connection: number;
  feedback?: {
    id: string;
    message: string;
    failed: boolean;
    op: Op;
    value?: number;
    until: number;
  };
  deck: Deck;
  error: string;
  busy: boolean;
  offline: boolean;
};
export const useWire = create<Status>(() => ({
  deck: "A",
  connection: 0,
  error: "",
  busy: false,
  offline: false,
}));
const update = useWire.setState;
// crypto.randomUUID is unavailable for plain HTTP on a local network.
function identifier() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  return [...b]
    .map(
      (n, i) =>
        ([4, 6, 8, 10].includes(i) ? "-" : "") +
        n.toString(16).padStart(2, "0"),
    )
    .join("");
}
let ws: WebSocket | undefined,
  delta = 0,
  retry = 0,
  latest = 0;
export const now = () => Date.now() + delta;
export function position(pose: number[], mode = 0) {
  if (ws?.readyState === 1)
    ws.send(JSON.stringify({ op: "pose", pose, value: mode }));
}
// The reliable queue is for discrete operations only. Movement and audio stay live.
type Packet = Action & { actionId: string };
const pending = new Map<string, Packet>();
const lastSent = new WeakMap<Packet, number>();
for (const a of JSON.parse(
  sessionStorage.getItem("outbox") || "[]",
) as Packet[])
  pending.set(a.actionId, a);
function saveQueue() {
  sessionStorage.setItem("outbox", JSON.stringify([...pending.values()]));
}
function clearRoom() {
  pending.clear();
  sessionStorage.removeItem("crew");
  sessionStorage.removeItem("outbox");
}
function retryPending() {
  const { game: g, deck, offline } = useWire.getState();
  if (offline || !g || ws?.readyState !== 1) return;
  for (const a of pending.values()) {
    if (Date.now() - (lastSent.get(a) ?? 0) < 1500) continue;
    if (
      g.start &&
      !g.intro &&
      (g.suspended || !g.loaded.A || !g.loaded.B) &&
      a.op !== "loaded"
    )
      continue;
    lastSent.set(a, Date.now());
    ws.send(JSON.stringify(a));
  }
}
export function submit(a: Action) {
  if (!ws || ws.readyState !== 1 || useWire.getState().offline) return;
  if (["tick", "leave", "azimuth", "attempt"].includes(a.op)) {
    ws.send(JSON.stringify(a));
    return;
  }
  if (
    [...pending.values()].some(
      (q) => a.op === q.op && a.value === q.value && a.message === q.message,
    )
  )
    return;
  const packet = { ...a, actionId: identifier() };
  pending.set(packet.actionId, packet);
  lastSent.set(packet, Date.now());
  saveQueue();
  ws.send(JSON.stringify(packet));
}
export function send(op: Op, message?: string) {
  submit({ op, message });
}
export function adjust(op: Op, value: number) {
  submit({ op, value });
}
export function transmit(audio: string) {
  if (
    ws?.readyState === 1 &&
    ws.bufferedAmount < 16000 &&
    useWire.getState().game?.comms
  )
    ws.send(JSON.stringify({ op: "voice", audio }));
}
export function connect(op: "host" | "join" | "resume", code?: string) {
  if (op === "resume") {
    // A loaded receipt belongs to the old WebSocket and cannot unlock this seat again.
    for (const [id, a] of pending)
      if (a.op === "loaded" || a.op === "ready") pending.delete(id);
    saveQueue();
  }
  const data =
    op === "resume"
      ? JSON.parse(sessionStorage.getItem("crew") || "{}")
      : { code, token: identifier() };
  update({ busy: true, error: "" });
  const s = new WebSocket(
    (window as Window & { erebusWire?: string }).erebusWire ||
      import.meta.env.VITE_WS_URL ||
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/wire",
  );
  ws = s;
  latest = Date.now();
  const timer = setInterval(() => {
    if (Date.now() - latest > 14000) s.close();
    else if (ws === s && useWire.getState().game) send("tick");
  }, 850);
  const resend = setInterval(retryPending, 500);
  let registered = false;
  s.onopen = () => s.send(JSON.stringify({ ...data, op }));
  s.onmessage = (e) => {
    if (ws !== s) return;
    const { game, deck, now: clock, error, voice, ack } = JSON.parse(e.data);
    if (voice) {
      window.dispatchEvent(new CustomEvent("intercom", { detail: voice }));
      return;
    }
    if (error) {
      ws = undefined;
      s.close();
      clearRoom();
      update({ game: undefined, error, busy: false, offline: false });
      return;
    }
    latest = Date.now();
    retry = 0;
    if (!useWire.getState().game || Math.abs(clock - latest - delta) > 500)
      delta = clock - latest;
    if (ack && pending.has(ack.id)) {
      const a = pending.get(ack.id)!;
      pending.delete(ack.id);
      saveQueue();
      if (ack.message || a.op === "inspect")
        update({
          feedback: { ...ack, op: a.op, value: a.value, until: now() + 2600 },
        });
    }
    if ((useWire.getState().game?.rev ?? -1) > game.rev) return;
    if (!registered) {
      registered = true;
      update({ connection: useWire.getState().connection + 1 });
      sessionStorage.setItem(
        "crew",
        JSON.stringify({ code: game.code, deck, token: data.token }),
      );
    }
    update({ game, deck, busy: false, offline: false });
  };
  s.onclose = () => {
    clearInterval(timer);
    clearInterval(resend);
    if (ws !== s) return;
    if (sessionStorage.getItem("crew")) {
      update({ offline: true });
      setTimeout(
        () => {
          if (ws === s) connect("resume");
        },
        Math.min(5000, 500 * ++retry),
      );
    } else
      update({
        busy: false,
        error: "Connection lost. Check your network.",
      });
  };
}
export function leave() {
  send("leave", "release");
  ws?.close();
  ws = undefined;
  clearRoom();
  history.replaceState(null, "", "/");
  update({ game: undefined, error: "", busy: false, offline: false });
}
if (sessionStorage.getItem("crew")) connect("resume");
