import type { Game, Deck } from "../../packages/game";
import { now } from "./net";
let ctx: AudioContext,
  master: GainNode,
  wind: GainNode,
  vent: GainNode,
  hum: GainNode,
  fan: GainNode,
  music: GainNode;
let prev: Game | undefined,
  step = 0,
  next = 0,
  beat = 0,
  creak = 0,
  alerted = 0;
export function volume(v: number) {
  if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.04);
}
export function unlock() {
  if (ctx) {
    void ctx.resume();
    return;
  }
  ctx = new AudioContext();
  master = ctx.createGain();
  master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  volume(Number(localStorage.volume ?? 0.65));
  music = ctx.createGain();
  music.connect(master);
  function noise(freq: number, q: number) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const c = buf.getChannelData(0);
    for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(f).connect(g).connect(master);
    src.start();
    return g;
  }
  wind = noise(450, 4);
  vent = noise(120, 1);
  fan = noise(1020, 1.7);
  hum = noise(58, 7);
}
function tone(
  from: number,
  to: number,
  length: number,
  level: number,
  type: OscillatorType = "sine",
  bus = master,
  delay = 0,
  pan = 0,
) {
  if (!ctx) return;
  const t = ctx.currentTime + delay,
    o = ctx.createOscillator(),
    g = ctx.createGain(),
    p = ctx.createStereoPanner();
  p.pan.value = pan;
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(p).connect(bus);
  o.start(t);
  o.stop(t + length);
}
export function click() {
  tone(620, 220, 0.09, 0.08, "triangle");
  tone(130, 40, 0.14, 0.15);
}
const carol = [
  4, 4, 4, -1, 4, 4, 4, -1, 4, 7, 0, 2, 4, -1, -1, -1, 5, 5, 5, 5, 5, 4, 4, 4,
  4, 2, 2, 4, 2, -1, 7, -1, 4, 4, 4, -1, 4, 4, 4, -1, 4, 7, 0, 2, 4, -1, -1, -1,
  5, 5, 5, 5, 5, 4, 4, 4, 7, 7, 5, 2, 0, -1, -1, -1,
];
export function sound(g: Game | undefined, d: Deck) {
  if (!ctx) return;
  const t = now(),
    c = ctx.currentTime,
    b = d === "B",
    down = b && !g?.awake;
  const set = (n: GainNode, v: number, s = 0.5) =>
    n.gain.setTargetAtTime(v, c, s);
  set(wind, g?.heat ? 0.08 : 0.33 + 0.1 * Math.sin(c));
  set(vent, g?.heat && !b ? 0.34 : 0.05, 1.5);
  set(hum, 0.65);
  set(fan, g?.fan ? (b ? 0.56 : 0.22) : 0, 1);
  set(music, g?.festive && !b ? 0.85 : 0, 0.1);
  if (!g) {
    prev = undefined;
    step = 0;
    return;
  }
  if (!b && g.festive && c > next) {
    next = c + 0.3;
    const n = carol[step % 64],
      f = 523.25 * 2 ** (n / 12);
    if (n >= 0) {
      tone(f, f * 0.998, 1.05, 0.064, "sine", music, 0, -0.52);
      tone(f * 2.01, f * 2, 0.4, 0.019, "sine", music, 0, -0.52);
      tone(f / 2, f / 2, 0.52, 0.045, "triangle", music, 0.04, -0.5);
    }
    if (step % 2 === 0) {
      const bass = [131, 131, 131, 131, 175, 131, 147, 196][
        Math.floor(step / 4) % 8
      ];
      tone(bass, bass, 0.59, 0.07, "triangle", music);
    }
    step++;
  }
  if (down && c > beat) {
    beat = c + 1.02;
    tone(86, 37, 0.36, 0.36);
    tone(75, 39, 0.31, 0.29, "sine", master, 0.18);
    tone(3070, 3020, 1.6, 0.006);
  }
  if (c > creak) {
    creak = c + 8 + Math.random() * 5;
    tone(79, 43, 5, 0.15);
    tone(213, 160, 4, 0.025, "triangle", master, 0.4, 0.7);
  }
  if (prev) {
    if (
      prev.festive !== g.festive ||
      prev.heat !== g.heat ||
      prev.turns !== g.turns ||
      prev.fan !== g.fan
    )
      click();
    if (prev.festive && !g.festive && !b) tone(523, 110, 0.7, 0.09, "triangle");
    if (prev.knock !== g.knock || prev.reply !== g.reply)
      for (let i = 0; i < 3; i++)
        tone(154, 49, 0.34, 0.29, "triangle", master, i * 0.21, 0.75);
    if (prev.horns !== g.horns)
      for (const f of [245, 309, 366])
        tone(f, f * 0.94, 1.8, b ? 0.12 : 0.06, "sawtooth");
    if (prev.awake !== g.awake || prev.comms !== g.comms) {
      tone(700, 700, 0.35, 0.08);
      tone(950, 950, 0.3, 0.07, "sine", master, 0.16);
    }
    if (t - g.start >= 11000 && t - g.start < 13000 && alerted !== g.start) {
      tone(622, 622, 0.7, 0.085, "square");
      alerted = g.start;
    }
    if (g.comms && t - g.reveal > 9000 && t - g.reveal < 9300)
      tone(94, 19, 5, 0.12, "triangle");
  }
  prev = g;
}
