import { z } from "zod";
export type Deck = "A" | "B";
export const other = (d: Deck): Deck => (d === "A" ? "B" : "A");
export const request = z.object({
  op: z.enum([
    "cord",
    "next",
    "board",
    "drift",
    "scan",
    "beam",
    "steer",
    "wave",
    "report",
    "radio",
    "light",
    "compare",
    "pump",
    "host",
    "join",
    "resume",
    "ready",
    "start",
    "leave",
    "tick",
    "pose",
    "knock",
    "duct",
    "transfer",
    "trim",
    "jack",
    "azimuth",
    "mark",
    "course",
    "lock",
    "say",
    "voice",
  ]),
  code: z
    .string()
    .regex(/^[A-Z2-9]{6}$/)
    .optional(),
  token: z.string().uuid().optional(),
  deck: z.enum(["A", "B"]).optional(),
  message: z.string().trim().min(1).max(120).optional(),
  audio: z
    .string()
    .regex(/^[A-Za-z0-9+/=]{100,4200}$/)
    .optional(),
  value: z.number().int().min(0).max(359).optional(),
  pose: z
    .tuple([
      z.number().min(-3.26).max(3.26),
      z.number().min(-0.43).max(2.22),
      z.number().min(-3.15).max(3.15),
    ])
    .optional(),
});
export type Action = z.infer<typeof request>;
export type Op = Action["op"];
export const INTRO = 25500;
export const pad = (n: number) => String(Math.round(n)).padStart(3, "0") + "°";
export const wrap = (n: number) => ((n % 360) + 360) % 360;
export const diff = (a: number, b: number) => wrap(a - b + 180) - 180;
export function initial(code: string) {
  const seed = Array.from(code).reduce((a, c) => a * 31 + c.charCodeAt(0), 0);
  return {
    cord: { A: false, B: false },
    page: 0,
    read: { A: false, B: false },
    wake: 0,
    board: { A: false, B: false },
    shared: 0,
    leg: 0,
    legAt: 0,
    report: 0,
    balance: 0,
    balanceAt: 0,
    radio: 0,
    light: 0,
    verified: 0,
    fault: "",
    faultAt: 0,
    drift: 0,
    scan: 0,
    beam: 0,
    crash: 0,
    wave: { A: 0, B: 0 },
    code,
    rev: 0,
    online: { A: false, B: false },
    lost: { A: 0, B: 0 },
    ready: { A: false, B: false },
    start: 0,
    pose: { A: [0, 1.4, 0], B: [0, 1.4, 0] },
    trunk: (seed % 4) + 1,
    duct: 0,
    knock: 0,
    reply: 0,
    trip: 0,
    power: 0,
    fan: 0,
    awake: 0,
    trim: { A: 0, B: 0 },
    purge: 0,
    sample: 0,
    clear: 0,
    good: (Math.floor(seed / 5) % 3) + 1,
    jack: { A: 0, B: 0 },
    comms: 0,
    reveal: 0,
    azimuth: 265,
    course: 0,
    axis: 32 + (seed % 97),
    offset: 6 + (seed % 12),
    moon: 0,
    sun: 0,
    miss: 0,
    scopeMiss: 0,
    fix: 0,
    chart: 0,
    chat: [] as { deck: Deck; text: string; time: number }[],
  };
}
export type Game = ReturnType<typeof initial>;
export const target = (g: Game, d: Deck) =>
  d === "A"
    ? g.purge < 50
      ? 65
      : 40
    : (g.purge < 50 ? 40 : 65) + Math.round((g.trim.A - targetA(g)) * 0.45);
const targetA = (g: Game) => (g.purge < 50 ? 65 : 40);
export const stable = (g: Game, d: Deck) =>
  Math.abs(g.trim[d] - target(g, d)) <= 8;
export const failed = (g: Game, d: Deck) =>
  ((g.good + (d === "A" ? 0 : 1)) % 3) + 1;
export const star = (g: Game, sun: boolean) =>
  sun ? g.axis + g.offset : g.axis + 180 - g.offset;
export function advance(g: Game, t: number) {
  if (g.light && t - g.light >= pressureLimit && g.online.A && g.online.B)
    resetPressure(g, t, "Pressure too high • safety valve opened");
  if (!g.fan || g.clear) return;
  if (!g.awake && t - g.fan >= 2600) g.awake = t;
  if (
    !g.awake ||
    !g.online.A ||
    !g.online.B ||
    !stable(g, "A") ||
    !stable(g, "B")
  ) {
    if (g.sample) g.sample = 0;
    return;
  }
  if (!g.sample) {
    g.sample = t;
    return;
  }
  if (t - g.sample < 100) return;
  const limit = g.purge < 50 ? 50 : 100;
  g.purge = Math.min(limit, g.purge + (t - g.sample) / 135);
  g.sample = g.purge === limit ? 0 : t;
  if (g.purge >= 100) g.clear = t;
}
export function act(g: Game, d: Deck, a: Action, t: number) {
  const b = d === "B",
    v = a.value,
    op = a.op;
  if (op === "ready" && !g.start) g.ready[d] = true;
  if (
    op === "start" &&
    !b &&
    !g.start &&
    g.online.A &&
    g.online.B &&
    g.ready.A &&
    g.ready.B
  )
    g.start = t;
  if (!g.start) return;
  if (!g.wake) {
    if (op === "next" && v === g.page) {
      g.read[d] = true;
      if (g.read.A && g.read.B) {
        g.page++;
        g.read = { A: false, B: false };
        if (g.page === 5) g.wake = t;
      }
    }
    return;
  }
  if (op === "board" && g.chart && t >= g.chart && !g.shared) {
    g.board[d] = true;
    if (g.board.A && g.board.B) {
      g.shared = t;
      g.pose = { A: [-1.1, 1.1, 0], B: [1.1, 1.1, 0] };
    }
  }
  if (g.shared && op === "wave") g.wave[d] = t;
  if (
    g.shared &&
    g.leg === 3 &&
    g.balance < 3 &&
    t - Math.max(g.balanceAt, g.legAt) >= 2000 &&
    g.online.A &&
    g.online.B
  ) {
    if (!b && op === "radio" && !g.radio) g.radio = t;
    if (!b && op === "light" && g.radio && !g.light) g.light = t;
    if (
      b &&
      op === "compare" &&
      g.light &&
      !g.verified &&
      (v === 0 || v === 1)
    ) {
      if (v === Number(pressure(g).changed)) g.verified = t;
      else
        resetPressure(
          g,
          t,
          "Wrong comparison • check the light against the call",
        );
    }
    if (b && op === "pump" && g.verified && v !== undefined && v < 3) {
      if (v === pressure(g).tank) {
        g.balance++;
        g.balanceAt = t;
        resetPressure(g, t, "");
      } else resetPressure(g, t, "Wrong tank • safety valve opened");
    }
  }
  if (g.shared && g.leg < 3 && t - g.legAt >= 2000) {
    if (!b && op === "report" && g.scan) g.report = t;
    if (b && op === "drift" && !g.drift) g.drift = t;
    if (!b && op === "scan" && g.drift && t - g.drift > 1200) g.scan = t;
    if (b && op === "beam" && g.drift) {
      if (g.beam && t - g.beam < 2400) {
        g.crash = t;
        g.report = g.scan = g.beam = g.drift = 0;
      } else g.beam = t;
    }
    if (
      b &&
      op === "steer" &&
      v !== undefined &&
      v < 3 &&
      g.report &&
      g.beam &&
      g.online.A
    ) {
      if (v === route(g).safe) {
        g.leg++;
        g.legAt = t;
      } else g.crash = t;
      g.report = g.drift = g.scan = g.beam = 0;
    }
  }
  if (op === "pose" && a.pose && (!b || g.awake)) g.pose[d] = a.pose;
  if (op === "knock" && !g.fan) {
    if (b && t - g.knock > 2250) g.knock = t;
    if (!b && t - g.reply > 2000) g.reply = t;
  }
  if (
    op === "say" &&
    g.comms &&
    a.message &&
    t - (g.chat.filter((x) => x.deck === d).at(-1)?.time ?? 0) > 450
  )
    g.chat = [...g.chat.slice(-4), { deck: d, text: a.message, time: t }];
  if (!b && !g.fan) {
    if (!g.power && op === "duct" && v && v <= 4) g.duct = v;
    if (op === "transfer") {
      if (g.power) g.fan = t;
      else if (g.knock && g.duct === g.trunk) g.power = t;
      else g.trip = t;
    }
  }
  if (
    op === "trim" &&
    g.fan &&
    (!b || g.awake) &&
    !g.clear &&
    v !== undefined &&
    v <= 100
  )
    g.trim[d] = v;
  if (op === "cord" && g.clear && g.pose[d][0] < -2.1) g.cord[d] = true;
  if (op === "jack" && g.cord[d] && g.clear && !g.comms && v && v <= 3) {
    g.jack[d] = v;
    if (g.jack.A === g.good && g.jack.B === g.good) {
      g.comms = t;
      g.reveal = t + 2200;
    }
  }
  if (!g.reveal || t < g.reveal || g.fix) return;
  if (b && op === "azimuth" && v !== undefined) g.azimuth = v;
  if (b && op === "mark") {
    if (v !== undefined) g.azimuth = v;
    if (Math.abs(diff(g.azimuth, star(g, false))) <= 2) g.moon = t;
    else if (Math.abs(diff(g.azimuth, star(g, true))) <= 2) g.sun = t;
    else g.scopeMiss = g.miss = t;
  }
  if (!b && op === "course" && v !== undefined) g.course = v;
  if (!b && op === "lock") {
    if (g.sun && g.moon && g.course === g.axis && g.online.B) {
      g.fix = t;
      g.chart = t + 2500;
    } else g.miss = t;
  }
}

export function route(g: Game) {
  const safe = (g.axis + g.leg * (1 + (g.offset % 2))) % 3;
  const bird = (safe + 1 + ((g.trunk + g.leg) % 2)) % 3;
  return { safe, bird, rock: 3 - safe - bird };
}

export const pressureLimit = 22000;
export function pressure(g: Game) {
  const tank = (g.axis + g.balance * (1 + (g.trunk % 2))) % 3;
  const changed = g.balance !== 1 + (g.offset % 2);
  return {
    tank,
    changed,
    call: changed ? (tank + 1 + (g.axis % 2)) % 3 : tank,
  };
}
function resetPressure(g: Game, t: number, reason: string) {
  g.fault = reason;
  g.faultAt = reason ? t : 0;
  g.radio = g.light = g.verified = 0;
}
