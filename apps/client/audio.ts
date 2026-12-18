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
  for (const name of ["watch", "warn", "seal", "fault", "breach"]) {
    fetch("/" + name + ".wav")
      .then((r) => r.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((sound) => announcements.set(name, sound))
      .catch(() => {});
  }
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
    age = t - (g?.start || 0),
    down = b && !!g && !g.awake && age > 15500,
    warm = !!g && !g.fan && (!b || age < 13600);
  const set = (n: GainNode, v: number, s = 0.5) =>
    n.gain.setTargetAtTime(v, c, s);
  set(wind, warm ? 0.08 : 0.33 + 0.1 * Math.sin(c));
  set(vent, warm && !b ? 0.34 : 0.05, 1.5);
  set(hum, 0.65);
  set(
    fan,
    g?.fan ? (g.clear ? 0.07 : (b ? 0.23 : 0.16) + g.trim.A * 0.002) : 0,
    1,
  );
  set(music, (warm && age < 13500) || (warm && age > 25000) ? 0.85 : 0, 0.1);
  if (!g) {
    alerted = 0;
    lastAge = 0;
    prev = undefined;
    step = 0;
    return;
  }
  if (warm && c > next) {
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
    const previousAge = lastAge;
    lastAge = age;
    for (const [at, line] of [
      [1300, "watch"],
      [10200, "warn"],
      [15500, "seal"],
    ] as const) {
      if (previousAge < at && age >= at && age - at < 600) pa(line);
    }
    if (prev.comms !== g.comms) pa("fault");
    if (prev.fix !== g.fix) pa("breach");
    if (prev.purge < 50 && g.purge >= 50) {
      impact(2);
      tone(49, 108, 2.4, 0.19);
    }
    if (prev.sun !== g.sun) {
      tone(47, 53, 5, 0.18);
      tone(97, 105, 5, 0.077);
    }

    for (const [time, freq] of [
      [9450, 101],
      [13200, 68],
      [15700, 170],
      [18200, 75],
      [25900, 340],
    ]) {
      if (age >= time && alerted < time) {
        alerted = time;
        if (age - time < 450) {
          tone(freq, 25, 3.2, 0.29, "triangle");
          tone(freq * 1.13, 35, 3.7, 0.19, "sine", master, 0.16);
          impact(time === 9450 ? 3.6 : 1.2);
        }
      }
    }
    if (prev.fan !== g.fan) {
      tone(524, 61, 1, 0.08, "triangle");
      impact(0.5);
      tone(52, 182, 3.8, 0.16);
    }
    if (prev.knock !== g.knock || prev.reply !== g.reply) {
      for (let i = 0; i < (prev.knock !== g.knock ? g.trunk : 2); i++) {
        tone(169, 45, 0.33, 0.32, "triangle", master, i * 0.49, 0.6);
        tone(482, 390, 0.23, 0.11, "sine", master, i * 0.49, 0.6);
      }
    }
    if (
      prev.clear !== g.clear ||
      prev.comms !== g.comms ||
      prev.sun !== g.sun ||
      prev.moon !== g.moon
    ) {
      tone(701, 701, 0.25, 0.05);
      tone(955, 955, 0.32, 0.06, "sine", master, 0.18);
    }
    if (prev.miss !== g.miss || prev.trip !== g.trip)
      tone(125, 110, 0.45, 0.08, "sawtooth");
    if (prev.fix !== g.fix) {
      tone(215, 65, 5, 0.17);
      impact(3);
    }
    if (g.reveal && t >= g.reveal && alerted < 30000) {
      alerted = 30000;
      tone(91, 24, 7, 0.27);
      tone(220, 180, 4, 0.05);
    }
  }
  prev = g;
}
function impact(duration: number) {
  const buffer = ctx.createBuffer(
    1,
    Math.floor(duration * ctx.sampleRate),
    ctx.sampleRate,
  );
  const a = buffer.getChannelData(0);
  let n = 0;
  for (let i = 0; i < a.length; i++) {
    n = 0.967 * n + 0.033 * (Math.random() * 2 - 1);
    a[i] = n * Math.pow(1 - i / a.length, 1.3) * 3;
  }
  const s = ctx.createBufferSource();
  s.buffer = buffer;
  s.connect(master);
  s.start();
}
let queued = 0;
export function broadcast(encoded: string) {
  if (!ctx || ctx.state !== "running") return;
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  if (bytes.length !== 2400) return;
  const samples = new Int16Array(bytes.buffer),
    audio = ctx.createBuffer(1, samples.length, 12000);
  const raw = audio.getChannelData(0);
  for (let i = 0; i < samples.length; i++) raw[i] = samples[i] / 32768;
  const src = ctx.createBufferSource(),
    f = ctx.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = 180;
  src.buffer = audio;
  src.connect(f).connect(master);
  if (queued < ctx.currentTime || queued > ctx.currentTime + 0.42)
    queued = ctx.currentTime + 0.055;
  src.start(queued);
  queued += audio.duration;
}

const announcements = new Map<string, AudioBuffer>();
let lastAge = 0;
function pa(id: string) {
  const buf = announcements.get(id);
  if (!buf) return;
  const src = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  src.buffer = buf;
  f.type = "bandpass";
  f.frequency.value = id === "warn" ? 1230 : 1550;
  f.Q.value = 0.68;
  gain.gain.value = 1.65;
  const delay = ctx.createDelay(),
    reflection = ctx.createGain();
  delay.delayTime.value = 0.072;
  reflection.gain.value = 0.22;
  src.connect(f).connect(gain).connect(master);
  gain.connect(delay).connect(reflection).connect(master);
  src.start();
}
