import { z } from "zod";
export type Deck = "A" | "B";
export const other = (d: Deck): Deck => (d === "A" ? "B" : "A");
export const request = z.object({
  op: z.enum([
    "host",
    "join",
    "resume",
    "start",
    "ready",
    "pose",
    "tick",
    "leave",
    "festive",
    "heat",
    "fan",
    "horn",
    "knock",
    "turn",
    "say",
  ]),
  code: z
    .string()
    .regex(/^[A-Z2-9]{6}$/)
    .optional(),
  token: z.string().uuid().optional(),
  deck: z.enum(["A", "B"]).optional(),
  message: z.string().trim().min(1).max(120).optional(),
  pose: z
    .tuple([
      z.number().min(-3.26).max(3.26),
      z.number().min(-0.43).max(2.22),
      z.number().min(-3.15).max(3.15),
    ])
    .optional(),
  rev: z.number().int().optional(),
});
export type Action = z.infer<typeof request>;
export type Op = Action["op"];
export function initial(code: string) {
  return {
    code,
    rev: 0,
    online: { A: false, B: false },
    lost: { A: 0, B: 0 },
    start: 0,
    ready: { A: false, B: false },
    pose: { A: [0, 1.4, 0], B: [0, 1.4, 0] },
    checked: { A: false, B: false },
    reveal: 0,
    reply: 0,
    festive: true,
    heat: true,
    fan: 0,
    horns: 0,
    lastHorn: 0,
    knock: 0,
    awake: 0,
    turns: 0,
    lastTurn: 0,
    comms: 0,
    chat: [] as { deck: Deck; text: string; time: number }[],
  };
}
export type Game = ReturnType<typeof initial>;
export const free = (g: Game) =>
  80 - Number(g.festive) * 15 - Number(g.heat) * 45 - Number(!!g.fan) * 70;
export const gas = (g: Game, t: number) =>
  g.fan ? Math.max(0, 100 - (t - g.fan) / 135) : 100;

export function act(g: Game, d: Deck, a: Action, t: number) {
  if (a.op === "ready" && !g.start) g.ready[d] = true;
  if (
    g.ready.A &&
    g.ready.B &&
    a.op === "start" &&
    !g.start &&
    g.online.A &&
    g.online.B &&
    d === "A"
  )
    g.start = t;
  if (!g.start || (g.reveal && t - g.reveal >= 25000)) return;
  if (a.op === "pose" && a.pose && (d === "A" || g.awake)) g.pose[d] = a.pose;
  if (a.op === "knock" && d === "A" && !g.comms && t - g.reply >= 2000)
    g.reply = t;
  if (
    a.op === "say" &&
    g.comms &&
    a.message &&
    t - (g.chat.filter((x) => x.deck === d).at(-1)?.time || 0) > 800
  ) {
    g.checked[d] = true;
    if (g.checked.A && g.checked.B && !g.reveal) g.reveal = t;
    g.chat = [...g.chat.slice(-5), { deck: d, text: a.message, time: t }];
  }
  if (d === "A" && t - g.start >= 11000) {
    if (a.op === "festive") g.festive = false;
    if (a.op === "heat") g.heat = false;
    if (a.op === "fan" && !g.fan && free(g) >= 80) g.fan = t;
    if (a.op === "horn" && g.fan && g.horns < 3 && t - g.lastHorn >= 3000) {
      g.horns++;
      g.lastHorn = t;
    }
  }
  if (d === "B") {
    if (a.op === "knock" && !g.comms && t - g.knock >= 2000) g.knock = t;
    if (
      a.op === "turn" &&
      g.awake &&
      g.fan &&
      g.turns < 12 &&
      t - g.lastTurn >= 240
    ) {
      g.lastTurn = t;
      if (++g.turns === 12) g.comms = t;
    }
  }
}
// Only the authority supplies time.
export function advance(g: Game, t: number) {
  if (!g.start) return;

  if (!g.awake && g.horns === 3 && gas(g, t) === 0) g.awake = t;
}
