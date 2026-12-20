import { area } from "../../packages/field";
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
  void prepare();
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
  if (bus === music) {
    melody.add(o);
    o.onended = () => melody.delete(o);
  }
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
    warm = !!g && !g.festive;
  const set = (n: GainNode, v: number, s = 0.5) =>
    n.gain.setTargetAtTime(v, c, s);
  set(
    wind,
    g?.outside[d] ? 0.064 + 0.022 * Math.sin(c * 0.48) : g?.wake ? 0.014 : 0,
  );
  if (gust)
    set(
      gust,
      g?.outside[d]
        ? area(g, d).warm
          ? 0.045
          : 0.19 + 0.037 * Math.sin(0.72 * c)
        : g?.heating
          ? 0.036
          : 0,
    );
  set(vent, b && g?.wake && !g.clear ? 0.105 : 0);
  set(hum, g && !g.heating ? 0.078 : 0);
  set(fan, g?.fan && !g.clear ? 0.042 : 0);
  set(
    music,
    warm ? 0.29 : g && t - g.festive < 605 ? 0.235 : 0,
    warm ? 0.45 : 0.021,
  );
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
  if (prev) {
    const f = g.suit[d],
      old = prev.suit[d];
    if (g.heating !== prev.heating || g.festive !== prev.festive) {
      sample("breaker", 0.36, -0.31, 1.305, 0.77);
      impact(0.33);
      if (g.festive && !prev.festive) {
        for (const voice of melody) {
          voice.detune.setValueAtTime(0, c);
          voice.detune.linearRampToValueAtTime(-1900, c + 0.58);
        }
        tone(523, 102, 0.69, 0.091, "triangle", music);
        tone(391, 77, 0.69, 0.072, "sine", music);
        sample("breaker", 0.22, -0.22, 1.32, 0.43, 0.48);
      }
      if (g.heating && !prev.heating) {
        tone(68, 27, 5.34, 0.15, "sine", master, 0.65, 0.61);
        tone(110, 83, 3.1, 0.063, "triangle", master, 1.62, -0.38);
      }
    }
    if (g.awake && !prev.awake && b) sample("inhale", 0.62);
    if (g.wake && !prev.wake)
      sample(b ? "inhale" : "gasp", 0.52, 0, 0, 1.13, 3.32);
    if (g.wake && !g.clear && c > knocking) {
      knocking = c + 10 + Math.random() * 6;
      for (const dt of [0, 0.287, 0.74])
        tone(119, 54, 0.38, 0.136, "triangle", master, dt, 0.36);
    }
    if (g.leg && c > instability) {
      instability = c + 3.2 + Math.random() * 5.6;
      tone(1760, 353, 0.028, 0.05, "square", master, 0, -0.42);
    }
    if (g.outside[d] && f.heat < 46) {
      if (c > beat) {
        beat = c + 0.61 + f.heat / 180;
        tone(83, 41, 0.198, 0.21);
        tone(75, 38, 0.09, 0.14, "sine", master, 0.164);
      }
      if (c > airAt) {
        airAt = c + 5 + Math.random() * 4;
        sample(b ? "breathing" : "gasp", 0.36, 0, 0, b ? 2.8 : 1);
      }
    }

    if (g.balance === 1 && !prev.balance) {
      sample("radio", 0.09, 0.4, 0, 0.32);
      sample("hello", 0.13, 0.4, 2.77, 0.68, 0.35, true);
    }
    if (g.trailSeen[d] && !prev.trailSeen[d]) {
      sample("snow", 0.28, -0.56, 2.1, 0.34);
      sample("snow", 0.16, 0.54, 2.1, 0.34, 0.78);
      sample("distress", 0.14, -0.09, 2.29, 1.45, 1.6, true);
    }
    if (g.tuned[d] && !prev.tuned[d])
      tone(402, 601, 0.18, 0.07, "sine", master);
    if (g.simulation && !prev.simulation) {
      sample("breaker", 0.24, b ? 0.43 : -0.43, 1.31, 0.59);
      sample("ship", 0.105, 0.07, 0, 4.5, 0.48);
      tone(110, 43, 6.7, 0.11, "sine", master, 1.5);
    }
    if (g.end && !prev.end) sample("radio", 0.11, 0.1, 0, 0.28, 4.65);
    if (f.distract !== old.distract && f.distract) {
      sample("ship", 0.136, 0.56, 0, 4.6);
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
        if (!b && f.charge > t)
          sample(
            "slap",
            strength * 1.9,
            pan,
            Math.random() < 0.5 ? 0.77 : 1.15,
            0.271,
          );
        sample("snow", strength * 3.6, pan, 2.08, 0.302);
        tone(112, 32, 0.214, strength, "sine", master, 0, pan);
        tone(298, 81, 0.14, strength * 0.22, "triangle", master, 0.093, pan);
        if (dist < 11) impact(0.152);
      }
      if (b && c > sonar) {
        sonar = c + 19 + Math.random() * 12;
        tone(664, 661, 1.17, 0.036, "sine", master, 0, -0.41);
        tone(655, 632, 1.6, 0.017, "sine", master, 1.04, 0.34);
        tone(46, 38, 6.4, 0.295, "sine", master, 1.36, -0.36);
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
      sample(
        "snow",
        f.crouch ? 0.32 : 0.78,
        foot % 2 ? 0.11 : -0.11,
        [0.65, 1.05, 1.576, 2.12, 2.74, 3.4][foot++ % 6],
        0.418,
      );
      impact(0.095);
    }

    if (prev.wake !== g.wake && g.wake) impact(1.8);
    if (prev.crash !== g.crash) impact(1);
    if (prev.leg !== 1 && g.leg === 1) {
      impact(2);
      tone(126, 45, 2.1, 0.11);
    }
    if (prev.radio !== g.radio && g.radio) {
      sample("radio", 0.21);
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
        if (!sample("bell", 0.72, 0.52, 0.082, 1.6, i * 0.56))
          tone(734, 728, 1.21, 0.125, "sine", master, i * 0.49, 0.52);
        tone(169, 45, 0.33, 0.073, "triangle", master, i * 0.56, 0.6);
        tone(482, 390, 0.23, 0.025, "sine", master, i * 0.56, 0.6);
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

// Session audio, VHF/PA routing and optional recorded performances.
const buffers = new Map<string, AudioBuffer>();
let lastAge = 0,
  knocking = 0,
  airAt = 0,
  foot = 0,
  instability = 0;
let speech: AudioBufferSourceNode | undefined;
const melody = new Set<OscillatorNode>();
let gust: GainNode | undefined;
async function prepare() {
  try {
    const index: Record<string, string> = await fetch(
      "/assets/audio.json",
    ).then((r) => r.json());
    await Promise.all(
      Object.entries(index).map(async ([key, url]) => {
        try {
          const r = await fetch(url);
          if (!r.ok) return;
          const data = await ctx.decodeAudioData(await r.arrayBuffer());
          buffers.set(key, data);
          if (key === "wind") {
            const src = ctx.createBufferSource();
            src.buffer = data;
            src.loop = true;
            gust = ctx.createGain();
            gust.gain.value = 0;
            src.connect(gust).connect(master);
            src.start();
          }
        } catch {
          /* An unreadable take uses the same subtitle path as an absent one. */
        }
      }),
    );
  } catch {
    /* The synthesized ambience can run entirely offline. */
  }
}
function sample(
  key: string,
  gain: number,
  pan = 0,
  start = 0,
  length = 30,
  delay = 0,
  radio = false,
) {
  const buf = buffers.get(key);
  if (!ctx || !buf || buf.duration <= start) return;
  const src = ctx.createBufferSource(),
    a = ctx.createGain(),
    p = ctx.createStereoPanner(),
    at = ctx.currentTime + delay,
    duration = Math.min(length, buf.duration - start);
  src.buffer = buf;
  p.pan.value = pan;
  if (radio) vhf(src, a, false);
  else src.connect(a);
  const ramp = Math.min(duration * 0.25, 0.07);
  a.gain.setValueAtTime(0, at);
  a.gain.linearRampToValueAtTime(gain, at + 0.009);
  a.gain.setValueAtTime(gain, at + duration - ramp);
  a.gain.linearRampToValueAtTime(0, at + duration);
  a.connect(p).connect(master);
  src.start(at, start, duration);
  return src;
}
function vhf(src: AudioNode, out: AudioNode, pa: boolean) {
  const lo = ctx.createBiquadFilter(),
    hi = ctx.createBiquadFilter(),
    sat = ctx.createWaveShaper();
  lo.type = "highpass";
  lo.frequency.value = 350;
  hi.type = "lowpass";
  hi.frequency.value = 2800;
  sat.curve = Float32Array.from({ length: 512 }, (_, i) =>
    Math.tanh(((2 * i) / 511 - 1) * (pa ? 1.58 : 1.18)),
  );
  src.connect(lo).connect(hi).connect(sat).connect(out);
}
export function stopSpeech() {
  if (speech) {
    speech.onended = null;
    speech.stop();
    speech = undefined;
  }
}
export function projector(knock = false) {
  unlock();
  click();
  sample("breaker", 0.145, 0, 1.33, 0.49);
  if (knock) tone(125, 59, 0.34, 0.33, "triangle", master, 0.24, 0.69);
}
export function speak(id: string, ms: number) {
  if (!ctx) return;
  stopSpeech();
  const actor = lines[id as keyof typeof lines]?.[0] || "",
    pa = actor === "Cabin OS" || actor === "Directorate–6";
  const buf = buffers.get("voice/" + id);
  sample("radio", pa ? 0.078 : 0.125, 0, 0, 0.19);
  if (!buf) {
    tone(pa ? 635 : 395, pa ? 608 : 360, 0.123, 0.039);
    if (id === "tape")
      speech = sample("distress", 0.18, -0.11, 2.29, 1.75, 0, true);
    if (id === "azoth")
      speech = sample("hello", 0.39, 0.27, 2.77, 0.97, 0, true);
    if (id === "bleed") speech = sample("help", 0.54, -0.22, 0, 1.25, 0, true);
    sample("radio", 0.09, 0, 0, 0.17, Math.min(6, ms / 1000) * 0.88);
    return;
  }
  const src = ctx.createBufferSource(),
    out = ctx.createGain();
  speech = src;
  src.buffer = buf;
  out.gain.value = 0.62;
  vhf(src, out, pa);
  out.connect(master);
  src.onended = () => {
    if (src === speech) {
      speech = undefined;
      sample("radio", 0.175, 0, 0, 0.23);
    }
  };
  src.start(ctx.currentTime + 0.094);
}
