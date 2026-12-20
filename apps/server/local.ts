import { checkpoints } from "./checkpoints";
import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { extname } from "node:path";
import { randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { request } from "../../packages/game";
import { apply, code, room, voicePeer, type Room } from "./rooms";

const files = new Map<string, Buffer>();
for (const path of readdirSync("dist", { recursive: true, encoding: "utf8" })) {
  if (/\.(html|json|js|css|glb|jpg|png|webp|wav|woff2|mp3|svg)$/.test(path))
    files.set("/" + path.replaceAll("\\", "/"), readFileSync("dist/" + path));
}
const mime: Record<string, string> = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".wav": "audio/wav",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".mp3": "audio/mpeg",
  ".svg": "image/svg+xml",
};
const server = createServer((req, res) => {
  let path = req.url!.split("?")[0];
  if (path === "/") path = "/index.html";
  const data = files.get(path);
  if (!data) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": mime[extname(path)],
    "Cache-Control":
      path.startsWith("/assets/") &&
      path !== "/assets/audio.json" &&
      !path.startsWith("/assets/voices/")
        ? "public,max-age=86400"
        : "no-cache",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  res.end(data);
});
const { rooms, save, expire } = checkpoints(
    process.env.EREBUS_STATE || "build/sessions-" + (process.env.PORT || 4173),
  ),
  clients = new Map<string, WebSocket>();
const wss = new WebSocketServer({
  server,
  path: "/wire",
  maxPayload: 6000,
  verifyClient: ({
    origin,
    req,
  }: {
    origin: string;
    req: import("node:http").IncomingMessage;
  }) =>
    !origin ||
    origin === "https://" + req.headers.host ||
    origin === "http://" + req.headers.host,
});
wss.on("connection", (ws) => {
  const id = randomUUID();
  clients.set(id, ws);
  let r: Room | undefined,
    count = 0,
    last = Date.now();
  function handle(raw: unknown) {
    try {
      const t = Date.now();
      if (t - last > 1000) {
        count = 0;
        last = t;
      }
      if (++count > 38) return ws.terminate();
      const a = request.parse(raw);
      if (!r) {
        if (a.op === "host" && rooms.size < 500) {
          let k = code();
          while (rooms.has(k)) k = code();
          r = room(k);
        } else if (a.op === "join" || a.op === "resume")
          r = rooms.get(a.code || "");
        if (!r) throw Error("Room not found. Check the six characters.");
      } else if (["host", "join", "resume"].includes(a.op)) return;
      if (a.op === "voice") {
        const peer = voicePeer(r, id);
        if (peer && a.audio)
          clients.get(peer)?.send(JSON.stringify({ voice: a.audio }));
        return;
      }
      const rev = r.game.rev;
      const stateKey = () =>
        [
          r!.game.wake,
          r!.game.shared,
          r!.game.met,
          r!.game.split,
          r!.game.records[8],
          r!.game.end,
          r!.game.expired,
          r!.game.suit.A.rescue,
          r!.game.suit.B.rescue,
        ].join("/");
      const prior = stateKey();
      const deck = apply(r, id, a, t);
      rooms.set(r.game.code, r);
      if (r.game.rev !== rev)
        save(
          r,
          prior !== stateKey() ||
            !["tick", "pose", "azimuth", "attempt"].includes(a.op),
          t,
        );
      const ack = a.actionId
        ? r.receipts[deck].find((x) => x.id === a.actionId)
        : undefined;
      for (const d of ["A", "B"] as const) {
        if (d === deck || r.game.rev !== rev)
          clients
            .get(r.peers[d])
            ?.send(
              JSON.stringify({
                game: r.game,
                deck: d,
                now: t,
                ack: d === deck ? ack : undefined,
              }),
            );
      }
      if (a.op === "leave") r = undefined;
    } catch (e) {
      if (r && !Object.values(r.peers).includes(id)) r = undefined;
      if (ws.readyState === 1)
        ws.send(
          JSON.stringify({
            error:
              e instanceof Error && e.name === "Error"
                ? e.message
                : "Invalid request",
          }),
        );
    }
  }
  ws.on("message", (b) => {
    try {
      handle(JSON.parse(b.toString()));
    } catch {
      ws.close();
    }
  });
  ws.on("close", () => {
    if (r) handle({ op: "leave" });
    clients.delete(id);
  });
  ws.on("error", () => ws.terminate());
  let alive = true;
  ws.on("pong", () => (alive = true));
  const timer = setInterval(() => {
    if (!alive) ws.terminate();
    else {
      alive = false;
      ws.ping();
    }
  }, 15000);
  ws.on("close", () => clearInterval(timer));
});
setInterval(() => {
  for (const [key, r] of rooms)
    if (
      r.expires * 1000 < Date.now() &&
      !r.game.online.A &&
      (!r.game.online.B || r.game.solo)
    )
      expire(key);
}, 60000);
server.listen(Number(process.env.PORT || 4173), "127.0.0.1", () => {
  const address = server.address();
  if (address && typeof address === "object") {
    console.log("Erebus online at http://127.0.0.1:" + address.port);
    process.send?.(address.port);
  }
});
