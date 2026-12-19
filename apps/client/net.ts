import { create } from "zustand";
import type { Game, Deck, Op } from "../../packages/game";
type Status = {
  game?: Game;
  deck: Deck;
  error: string;
  busy: boolean;
  offline: boolean;
};
export const useWire = create<Status>(() => ({
  deck: "A",
  error: "",
  busy: false,
  offline: false,
}));
const update = useWire.setState;
let ws: WebSocket | undefined,
  delta = 0,
  retry = 0,
  latest = 0;
export const now = () => Date.now() + delta;
export function position(pose: number[], running = false) {
  if (ws?.readyState === 1)
    ws.send(JSON.stringify({ op: "pose", pose, value: Number(running) }));
}
export function send(op: Op, message?: string) {
  if (ws?.readyState === 1) ws.send(JSON.stringify({ op, message }));
}
export function adjust(op: Op, value: number) {
  if (ws?.readyState === 1) ws.send(JSON.stringify({ op, value }));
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
  const data =
    op === "resume"
      ? JSON.parse(sessionStorage.getItem("crew") || "{}")
      : { code, token: crypto.randomUUID() };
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
  s.onopen = () => s.send(JSON.stringify({ ...data, op }));
  s.onmessage = (e) => {
    if (ws !== s) return;
    const { game, deck, now: clock, error, voice } = JSON.parse(e.data);
    if (voice) {
      window.dispatchEvent(new CustomEvent("intercom", { detail: voice }));
      return;
    }
    if (error) {
      ws = undefined;
      s.close();
      sessionStorage.removeItem("crew");
      update({ game: undefined, error, busy: false, offline: false });
      return;
    }
    latest = Date.now();
    retry = 0;
    if (!useWire.getState().game || Math.abs(clock - latest - delta) > 500)
      delta = clock - latest;
    if ((useWire.getState().game?.rev ?? -1) > game.rev) return;
    sessionStorage.setItem(
      "crew",
      JSON.stringify({ code: game.code, deck, token: data.token }),
    );
    update({ game, deck, busy: false, offline: false });
  };
  s.onclose = () => {
    clearInterval(timer);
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
  sessionStorage.removeItem("crew");
  history.replaceState(null, "", "/");
  update({ game: undefined, error: "", busy: false, offline: false });
}
if (sessionStorage.getItem("crew")) connect("resume");
