import {
  canInspect,
  area,
  found,
  investigate,
  suit,
  updateField,
} from "./field";
import { near } from "./ship";
import { worlds } from "./collision";
import { sign, exitZ, camps } from "./terrain";
import { z } from "zod";
export type Deck = "A" | "B";
export const other = (d: Deck): Deck => (d === "A" ? "B" : "A");
export const request = z.object({
  op: z.enum([
    "attempt",
    "loaded",
    "skipIntro",
    "takeHalf",
    "signal",
    "tune",
    "engage",
    "undo",
    "hint",
    "inspect",
    "lamp",
    "decoy",
    "verdict",
    "card",
    "check",
    "hatch",
    "solo",
    "replay",
    "board",
    "drift",
    "scan",
    "beam",
    "steer",
    "wave",
    "report",
    "radio",
    "light",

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
    "resetLine",
    "festive",
    "heating",
    "confirm",
    "slide",
    "log",
    "azimuth",
    "mark",
    "say",
    "voice",
  ]),
  actionId: z.string().uuid().optional(),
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
      z.number().min(-83).max(83),
      z.number().min(-47).max(33),
      z.number().min(-3.15).max(3.15),
    ])
    .optional(),
});
export type Action = z.infer<typeof request>;
export type Op = Action["op"];
export const USE_RANGE = 3.15,
  REVIEW_MS = 8000,
  PENDING_MS = 60000,
  MODEL_MS = 8000,
  END_MS = 15200;
export const names = { A: "Maren", B: "Ellis" };
export const readyToMove = (g: Game) =>
  g.loaded.A && g.loaded.B && g.online.A && g.online.B && !g.intro;
export const INTRO = 17000;
export const availablePower = (g: Game) =>
  100 - 20 - (g.festive ? 0 : 15) - (g.heating ? 0 : 45);
export const pad = (n: number) => String(Math.round(n)).padStart(3, "0") + "°";
export const wrap = (n: number) => ((n % 360) + 360) % 360;
export const diff = (a: number, b: number) => wrap(a - b + 180) - 180;
export function initial(code: string) {
  const seed = Array.from(code).reduce((a, c) => a * 31 + c.charCodeAt(0), 0);
  return {
    suit: { A: suit(), B: suit() },
    records: Array<number>(9).fill(0),
    loaded: { A: true, B: true },
    replayCount: 0,
    suspended: 0,
    watchAt: 0,
    half: { A: 0, B: 0 },
    signal: { A: 0, B: 0 },
    tuned: { A: 0, B: 0 },
    engaged: { A: 0, B: 0 },
    simulation: 0,
    voteUntil: 0,
    expired: 0,
    setback: 0,
    trailSeen: { A: 0, B: 0 },
    hints: { A: 0, B: 0 },
    split: 0,
    sampleDue: 0,
    solo: false,
    botAt: 0,
    logged: false,
    checked: { A: false, B: false },
    card: { A: false, B: false },
    met: 0,
    sealed: 0,
    hatch: { A: 0, B: 0 },
    outside: { A: 0, B: 0 },
    end: 0,
    replay: { A: false, B: false },
    calls: 0,
    callText: "",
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
    wheels: [0, 0, 0],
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
    pose: { A: [0, 3.36, 0], B: [0, 26.86, 0] },
    trunk: (seed % 4) + 1,
    duct: 0,
    knock: 0,
    reply: 0,
    trip: 0,
    power: 0,
    fan: 0,
    awake: 0,
    clear: 0,
    good: (Math.floor(seed / 5) % 3) + 1,
    festive: 0,
    heating: 0,
    contradiction: 0,
    firstCall: "",
    firstFlash: 0,
    attack: 0,
    slides: { A: 5, B: 5 },
    intro: false,
    comms: 0,
    reveal: 0,
    azimuth: 265,
    axis: 32 + (seed % 97),
    offset: 6 + (seed % 12),
    moon: 0,
    sun: 0,
    miss: 0,
    scopeMiss: 0,
    fix: 0,
    chart: 0,
    chat: [] as { deck: Deck; text: string; heard?: string; time: number }[],
  };
}
export type Game = ReturnType<typeof initial>;
export const failed = (g: Game, d: Deck) =>
  ((g.good + (d === "A" ? 0 : 1)) % 3) + 1;
export const star = (g: Game, sun: boolean) =>
  sun ? g.axis + g.offset : g.axis + 180 - g.offset;
export function advance(g: Game, t: number) {
  if (!g.start || g.intro || !g.loaded.A || !g.loaded.B || g.suspended || g.end)
    return;
  if (g.voteUntil && t >= g.voteUntil && g.online.A && g.online.B) {
    if (g.suit.A.vote && g.suit.B.vote) g.end = t;
    else {
      g.suit.A.vote = g.suit.B.vote = 0;
      g.expired = t;
    }
    g.voteUntil = 0;
  }
  if (g.end) return;
  if (g.simulation && t >= g.simulation + MODEL_MS && !g.records[8])
    g.records[8] = t;
  if (!g.sampleDue && g.checked.A && g.checked.B)
    g.sampleDue = Math.max((g.watchAt || g.start) + INTRO - 9800, t);
  if (!g.wake && g.sampleDue && t >= g.sampleDue + 9800) {
    g.wake = t;
    g.pose = { A: [-1.5, 1, 0], B: [-2, 24.1, 0] };
  }
  if (
    g.shared &&
    !g.met &&
    g.pose.A[1] >= 8 &&
    g.pose.A[1] <= 16 &&
    g.pose.B[1] >= 8 &&
    g.pose.B[1] <= 16 &&
    near(g, "A", g.pose.B[0], g.pose.B[1], 3)
  )
    g.met = t;
  if (g.leg === 1 && !g.sealed && g.pose.B[1] >= 20 && g.pose.A[1] < 12.5)
    g.sealed = t;
  for (const d of ["A", "B"] as const)
    if (g.hatch[d] && !g.outside[d] && g.pose[d][0] * sign(d) > 11.8)
      g.outside[d] = t;
  if (!g.split && g.outside.A && g.outside.B) g.split = t;
  for (const d of ["A", "B"] as const) {
    updateField(g, d, t);
    if (g.outside[d] && !g.trailSeen[d] && area(g, d).q < -29)
      g.trailSeen[d] = t;
  }
  if (g.light && t - g.light >= pressureLimit && g.online.A && g.online.B)
    resetPressure(g, t, "Pressure too high • safety valve opened");
  if (g.fan && !g.clear && t - g.fan >= 4000) g.awake = g.clear = t;
}
export function act(g: Game, d: Deck, a: Action, t: number) {
  const b = d === "B",
    v = a.value,
    op = a.op;
  if (op === "solo" && !b && !g.online.B && !g.start) {
    g.solo = true;
    g.online.B = g.ready.B = true;
  }
  if (op === "ready" && !g.start) g.ready[d] = true;
  if (
    op === "start" &&
    !b &&
    !g.start &&
    g.online.A &&
    g.online.B &&
    g.ready.A &&
    g.ready.B
  ) {
    g.start = t;
    g.slides = { A: 0, B: g.solo ? 5 : 0 };
    g.loaded = { A: false, B: g.solo };
    g.card.B = g.solo;
    g.intro = true;
  }
  if (!g.start) return;
  if (op === "loaded" && !g.intro) {
    g.loaded[d] = true;
    if (readyToMove(g)) {
      g.watchAt ||= t;
      resumeClocks(g, t);
    }
    return;
  }
  if (g.intro) {
    if (op === "skipIntro" && g.replayCount > 0) g.slides[d] = 5;
    if (op === "slide" && v === g.slides[d] + 1 && v <= 5) g.slides[d] = v;
    if (g.slides[d] === 5) g.card[d] = true;
    if (g.slides.A === 5 && g.slides.B === 5) {
      g.intro = false;
      g.start = t;
    }
    return;
  }
  if (op === "replay" && g.end && t >= g.end + END_MS) {
    g.replay[d] = true;
    if (g.replay.A && (g.solo || g.replay.B))
      Object.assign(g, initial(g.code), {
        rev: g.rev,
        online: g.online,
        ready: g.ready,
        solo: g.solo,
        start: t,
        intro: true,
        replayCount: g.replayCount + 1,
        loaded: { A: false, B: g.solo },
        card: { A: false, B: g.solo },
        slides: { A: 0, B: g.solo ? 5 : 0 },
      });
    return;
  }
  if (!g.loaded.A || !g.loaded.B || g.suspended) return;
  const f = g.suit[d];
  if (g.end || (f.rescue && t - f.rescue < 3600)) return;
  if (op === "inspect" && v !== undefined && v < 8) investigate(g, d, v, t);
  if (op === "hint" && g.wake && !g.comms)
    g.hints[d] = Math.min(3, g.hints[d] + 1);
  if (op === "takeHalf" && found(g, d) && canInspect(g, d, d === "A" ? 4 : 5))
    g.half[d] ||= t;
  if (op === "signal" && g.half[d]) g.signal[d] ||= t;
  if (op === "tune" && canInspect(g, d, 8) && v === frequency(g, other(d)))
    g.tuned[d] ||= t;
  if (
    op === "engage" &&
    canInspect(g, d, 8) &&
    g.tuned.A &&
    g.tuned.B &&
    g.online.A &&
    g.online.B
  ) {
    g.engaged[d] ||= t;
    if (g.engaged.A && g.engaged.B) g.simulation ||= t;
  }
  if (op === "undo" && f.vote && t < g.voteUntil) {
    f.vote = 0;
    if (g.solo) g.suit.B.vote = 0;
    g.voteUntil = g.suit[other(d)].vote ? t + PENDING_MS : 0;
  }
  if (op === "lamp" && f.battery > 0) f.torch = !f.torch;
  if (op === "decoy" && g.split && t - g.suit[other(d)].distract >= 38000)
    g.suit[other(d)].distract = t;
  if (
    op === "verdict" &&
    (v === 1 || v === 2) &&
    g.outside[d] &&
    found(g, d) &&
    g.records[8] &&
    !f.vote &&
    g.online.A &&
    g.online.B &&
    near(g, d, camps(d)[2][0] * sign(d), exitZ(d) + camps(d)[2][1], USE_RANGE)
  ) {
    f.vote = v;
    g.voteUntil = t + (g.suit.A.vote && g.suit.B.vote ? REVIEW_MS : PENDING_MS);
  }
  if (op === "log" && near(g, d, 1.14, 11.97, USE_RANGE)) g.logged = true;
  if (op === "card") g.card[d] = true;
  if (
    op === "pose" &&
    a.pose &&
    (!g.wake || (t - g.wake > 3200 && (!b || g.awake))) &&
    worlds[d].acceptPose(g, g.pose[d][0], g.pose[d][1], a.pose[0], a.pose[1])
  ) {
    g.pose[d] = a.pose;
    f.crouch = a.value === 2;
    if (a.value === 1 && g.outside[d]) f.noise = t + 1200;
  }
  if (!g.wake) {
    if (op === "check" && g.card[d] && atPanel(g, d)) g.checked[d] = true;
    return;
  }
  if (t - g.wake < 3200) return;
  if (
    op === "hatch" &&
    g.balance === 2 &&
    near(g, d, sign(d) * 1.5, exitZ(d), USE_RANGE) &&
    !g.hatch[d]
  )
    g.hatch[d] = t;
  if (op === "board" && g.chart && t >= g.chart && !g.shared) {
    g.board[d] = true;
    if (g.board.A && g.board.B) {
      g.shared = t;
    }
  }
  if (g.shared && op === "wave") g.wave[d] = t;
  if (
    g.shared &&
    g.leg === 1 &&
    t >= g.setback &&
    g.sealed &&
    (b
      ? near(g, d, -2.2, 25.55, USE_RANGE) && g.pose.B[1] > 25.9
      : near(g, d, 1.52, -0.64, USE_RANGE)) &&
    g.balance < 2 &&
    t - Math.max(g.balanceAt, g.legAt) >= 2000 &&
    g.online.A &&
    g.online.B
  ) {
    if (!b && op === "radio" && !g.radio) {
      g.radio = t;
      if (pressure(g).changed && !g.contradiction) g.contradiction = t;
      g.callText = "Ellis, open tank " + (pressure(g).call + 1) + ".";
      if (g.contradiction === t) g.firstCall = g.callText;
    }
    if (!b && op === "light" && g.radio && !g.light) g.light = t;
    if (b && op === "pump" && g.light && v !== undefined && v < 3) {
      if (v === pressure(g).tank) {
        g.wheels[v] = t;
        g.balance++;
        g.balanceAt = t;
        resetPressure(g, t, "");
      } else {
        g.setback = t + 5000;
        resetPressure(g, t, "Wrong tank • relief valve open. Repeat the call");
      }
    }
  }
  if (
    g.met &&
    !g.leg &&
    near(g, d, b ? 3.21 : -3.1, -0.64, USE_RANGE) &&
    t - g.met >= 18000
  ) {
    if (!b && op === "report" && !g.report && g.scan) g.report = t;
    if (b && op === "drift" && !g.drift) g.drift = t;
    if (!b && op === "scan" && !g.scan && g.drift && t - g.drift > 1200)
      g.scan = t;
    if (b && op === "beam" && g.drift) {
      if (g.beam && t - g.beam < 2400) {
        g.attack = g.crash = t;
        g.report = g.scan = g.beam = g.drift = 0;
      } else {
        g.beam = t;
        g.firstFlash ||= t;
      }
    }
    if (
      b &&
      op === "steer" &&
      v !== undefined &&
      v < 3 &&
      g.scan &&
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

  if (op === "knock" && !g.fan) {
    if (b && t - g.knock > 2250) g.knock = t;
    if (!b && t - g.reply > 2000) g.reply = t;
  }
  if (
    op === "say" &&
    g.comms &&
    a.message &&
    t - (g.chat.filter((x) => x.deck === d).at(-1)?.time ?? 0) > 450
  ) {
    const mimic = !b && g.leg === 1 && g.balance === 1;
    g.chat = [
      ...g.chat.slice(-4),
      {
        deck: d,
        text: a.message,
        time: t,
        ...(mimic ? { heard: distort(g, a.message) } : {}),
      },
    ];
    if (mimic) g.calls++;
  }
  if (!b && !g.fan && atPanel(g, d)) {
    if (op === "duct" && v && v <= 4) g.duct = v;
    if ((op === "festive" || op === "heating") && !g[op]) {
      g[op] = t;
      if (availablePower(g) >= 70) g.power = t;
    }
    if (op === "transfer") {
      if (g.knock && g.duct === g.trunk && availablePower(g) >= 70) g.fan = t;
      else g.trip = t;
    }
  }
  if (b && op === "resetLine" && g.clear && !g.comms && atPanel(g, d)) {
    g.comms = t;
    g.reveal = t + 2200;
  }
  if (!g.reveal || t < g.reveal || g.fix) return;
  if (!near(g, d, b ? -3.62 : 0, b ? 22.52 : -0.64, USE_RANGE)) return;
  if (b && op === "azimuth" && v !== undefined) g.azimuth = v;
  if (b && op === "mark") {
    if (v !== undefined) g.azimuth = v;
    if (Math.abs(diff(g.azimuth, star(g, false))) <= 2) g.moon ||= t;
    else if (Math.abs(diff(g.azimuth, star(g, true))) <= 2) g.sun ||= t;
    else g.scopeMiss = g.miss = t;
  }
  if (!b && op === "confirm" && g.moon && g.sun) {
    g.fix = t;
    g.chart = Math.max(t + 1050, g.sun + 5800);
  }
}

export function resumeClocks(g: Game, t: number) {
  if (!g.suspended || !readyToMove(g)) return;
  const gap = t - g.suspended;
  const live = (start: number, duration: number) =>
    start && start + duration > g.suspended;
  if (!g.wake && g.sampleDue) g.sampleDue += gap;
  if (live(g.wake, 3200)) g.wake += gap;
  if (g.fan && !g.clear) g.fan += gap;
  if (g.reveal > g.suspended) g.reveal += gap;
  if (g.chart > g.suspended) g.chart += gap;
  if (live(g.met, 18000)) g.met += gap;
  if (live(g.drift, 1200)) g.drift += gap;
  if (g.setback > g.suspended) g.setback += gap;
  for (const d of ["A", "B"] as const) {
    const f = g.suit[d];
    if (f.charge > g.suspended) f.charge += gap;
    if (f.trail > g.suspended) f.trail += gap;
    if (live(f.distract, 38000)) f.distract += gap;
  }
  if (g.voteUntil) g.voteUntil += gap;
  if (g.light) g.light += gap;
  if (g.simulation && !g.records[8]) g.simulation += gap;
  for (const d of ["A", "B"] as const) if (g.outside[d]) g.suit[d].last = t;
  g.suspended = 0;
}
export function frequency(g: Game, d: Deck) {
  return (g.axis + (d === "B" ? 1 + (g.offset % 3) : 0)) % 4;
}
export const channels = ["GULL", "BELL", "WAVE", "STAR"];
export function route(g: Game) {
  const safe = (g.axis + g.leg * (1 + (g.offset % 2))) % 3;
  const bird = (safe + 1 + ((g.trunk + g.leg) % 2)) % 3;
  return { safe, bird, rock: 3 - safe - bird };
}

export const pressureLimit = 90000;
export function pressure(g: Game) {
  const tank = (g.axis + g.balance * (1 + (g.trunk % 2))) % 3;
  const changed = g.balance === 1;
  return {
    tank,
    changed,
    call: changed ? (tank + 1 + (g.axis % 2)) % 3 : tank,
  };
}
function resetPressure(g: Game, t: number, reason: string) {
  g.fault = reason;
  g.faultAt = reason ? t : 0;
  g.radio = g.light = 0;
}

export function atPanel(g: Game, d: Deck) {
  return d === "B"
    ? near(g, d, -2, 22.57, USE_RANGE) && g.pose.B[1] > 22.9
    : near(g, d, -1.5, -0.64, USE_RANGE);
}
export function distort(g: Game, text: string) {
  if ((g.calls + g.offset) % 2) return text;
  const wrong = ((pressure(g).tank + 1) % 3) + 1;
  return /[123]/.test(text)
    ? text.replace(/[123]/g, String(wrong))
    : text.slice(0, 80) + " … Ellis, ignore the light.";
}
