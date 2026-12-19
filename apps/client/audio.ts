import lines from "../../packages/lines.json";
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
  pursuit = 0,
  sonar = 0,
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
  for (const name of Object.keys(lines)) {
    fetch("/speech/" + name + ".wav")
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
  g.gain.linearRampToValueAtTime(level * 0.25, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(p).connect(bus);
  o.start(t);
  o.stop(t + length);
}
export function checkSound() {
  tone(950, 490, 0.075, 0.095, "triangle");
  tone(740, 745, 0.23, 0.07, "sine", master, 0.035);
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
    warm = !!g && !g.wake;
  const set = (n: GainNode, v: number, s = 0.5) =>
    n.gain.setTargetAtTime(v, c, s);
  set(
    wind,
    g?.outside[d] ? 0.064 + 0.022 * Math.sin(c * 0.48) : g?.wake ? 0.014 : 0,
  );
  set(vent, 0);
  set(hum, 0);
  set(fan, g?.fan && !g.clear ? 0.042 : 0);
  set(music, warm ? 0.24 : 0);
  if (!g) {
    alerted = 0;
    lastAge = 0;
    prev = undefined;
    step = 0;
    return;
  }
  if (warm && step < 32 && c > next) {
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
  if (prev) {
    const f = g.suit[d],
      old = prev.suit[d];
    if (f.distract !== old.distract && f.distract) {
      tone(107, 98, 3, 0.135, "sine", master, 0, 0.63);
      tone(160, 146, 3.8, 0.084, "sine", master, 0.16, 0.38);
    }
    if (f.attention > 0.18 && old.attention <= 0.18) {
      tone(228, 66, 2.15, 0.09, "triangle", master, 0.17, -0.5);
      impact(0.27);
    }
    if (f.rescue !== old.rescue && f.rescue) {
      impact(1.48);
      tone(137, 26, 2.18, 0.16);
      if (f.cause !== "Hypothermia") tone(724, 103, 0.64, 0.082, "triangle");
    }
    if (g.outside[d]) {
      const [x, z, yaw] = g.pose[d],
        hx = f.hunter * (b ? -1 : 1) - x,
        hz = (b ? 15 : 10) + f.offset - z;
      const dist = Math.hypot(hx, hz),
        pan = Math.max(
          -1,
          Math.min(
            1,
            (hx * Math.cos(yaw) - hz * Math.sin(yaw)) / Math.max(1, dist),
          ),
        );
      const strength = 0.21 * Math.max(0, 1 - dist / 27);
      if (f.charge > t && f.charge !== old.charge) {
        tone(349, 1376, 0.49, 0.092, "triangle", master, 0, pan);
        tone(1203, 319, 0.68, 0.065, "triangle", master, 0.36, pan);
      }
      if (
        c > pursuit &&
        strength > 0 &&
        (f.trail > t || b || f.distract + 16000 > t) &&
        Math.hypot(f.hunter - old.hunter, f.offset - old.offset) > 0.01
      ) {
        pursuit = c + (f.charge > t ? 0.31 : 0.79);
        tone(112, 32, 0.214, strength, "sine", master, 0, pan);
        tone(298, 81, 0.14, strength * 0.22, "triangle", master, 0.093, pan);
        if (dist < 11) impact(0.152);
      }
      if (b && c > sonar) {
        sonar = c + 19 + Math.random() * 12;
        tone(664, 661, 1.17, 0.036, "sine", master, 0, -0.41);
        tone(655, 632, 1.6, 0.017, "sine", master, 1.04, 0.34);
        tone(89, 32, 5.4, 0.15, "sine", master, 1.66, -0.24);
        tone(122, 61, 4.1, 0.052, "triangle", master, 2.21, 0.19);
      }
    }
    if (f.torch !== old.torch) click();
    if (
      g.outside[d] &&
      Math.hypot(
        prev.pose[d][0] - g.pose[d][0],
        prev.pose[d][1] - g.pose[d][1],
      ) > 0.09 &&
      c > creak
    ) {
      creak = c + (t < f.noise ? 0.31 : 0.57);
      impact(0.105);
    }

    if (prev.wake !== g.wake && g.wake) impact(1.8);
    if (prev.crash !== g.crash) impact(1);
    if (prev.leg !== 1 && g.leg === 1) {
      impact(2);
      tone(126, 45, 2.1, 0.11);
    }
    if (prev.radio !== g.radio && g.radio) {
      tone(410, 270, 0.21, 0.07, "triangle");
      tone(614, 510, 0.16, 0.06, "sine", master, 0.15);
    }
    if (prev.balance !== g.balance && g.balance === 2) {
      tone(196, 196, 2, 0.07);
      tone(294, 294, 2.2, 0.05, "sine", master, 0.22);
    }

    if (!prev.hatch.B && g.hatch.B && b) {
      tone(88, 29, 5, 0.4);
      tone(142, 38, 4, 0.24, "triangle", master, 0.5);
    }
    if (prev.balance !== 2 && g.balance === 2) impact(3);
    if (prev.sealed !== g.sealed && g.sealed) impact(0.8);
    if (g.end && t >= g.end + 4690 && lastAge !== g.end) {
      lastAge = g.end;
      impact(0.38);
      tone(960, 80, 0.21, 0.2, "sawtooth");
    }
    if (prev.sun !== g.sun) {
      tone(47, 53, 5, 0.18);
      tone(97, 105, 5, 0.077);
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
    if (prev.light !== g.light && g.light)
      tone(350, 290, 0.16, 0.07, "triangle");
    if (prev.faultAt !== g.faultAt && g.faultAt) impact(0.6);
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
  const atten = ctx.createGain();
  atten.gain.value = 0.18;
  s.connect(atten).connect(master);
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
let speech: AudioBufferSourceNode | undefined;
export function stopSpeech() {
  speech?.stop();
  speech = undefined;
}
export function speak(id: string, ms: number) {
  stopSpeech();

  const buf = announcements.get(id);
  if (!buf) return;
  const src = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  src.buffer = buf;
  f.type = "bandpass";
  speech = src;
  src.playbackRate.value = Math.max(1, (buf.duration * 1000) / ms);
  f.frequency.value =
    lines[id as keyof typeof lines]?.[0] === "Survey 03" ? 980 : 1650;
  f.Q.value = id === "tape" ? 1.8 : 0.59;
  if (id === "tape") {
    impact(0.45);
    for (let i = 1; i < 5; i++)
      (gain.gain.setTargetAtTime(0.08, ctx.currentTime + i * 0.8, 0.024),
        gain.gain.setTargetAtTime(
          0.56,
          ctx.currentTime + i * 0.8 + 0.085,
          0.036,
        ));
  }
  gain.gain.value = 0.4;
  const delay = ctx.createDelay(),
    reflection = ctx.createGain();
  delay.delayTime.value = 0.072;
  reflection.gain.value = 0.22;
  src.connect(f).connect(gain).connect(master);
  gain.connect(delay).connect(reflection).connect(master);
  src.start();
}
