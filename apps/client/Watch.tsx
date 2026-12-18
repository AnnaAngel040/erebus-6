import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  route,
  other,
  star,
  diff,
  wrap,
  pad,
  stable,
  failed,
  type Deck,
  type Game,
} from "../../packages/game";
import { send, adjust, now } from "./net";
import { click } from "./audio";
import { Voice } from "./Voice";
export const DeckScene = lazy(() => import("./Deck"));
export function Briefing({ d }: { d: Deck }) {
  return (
    <aside className="brief">
      <div className="kicker">24 DEC　 /　 LAST SHIFT</div>
      <h2>{d === "A" ? "Bridge watch" : "Engineering watch"}</h2>
      <p>
        {d === "A"
          ? "You have the bridge. Log the midnight pressure reading and call down to Engineering."
          : "You’re below the waterline with the air samplers. The bridge is waiting for your last core reading."}
      </p>
      <small>Drag to look　·　WASD move　·　Scroll over dials</small>
      <small>After line repair　 /　 Hold T for voice</small>
    </aside>
  );
}

function Intro({ g, d }: { g: Game; d: Deck }) {
  const b = d === "B";
  const [img, place, line] = [
    [
      "bridge",
      "24 DECEMBER   /   ROSS ICE SHELF",
      "We’re the two crew left on the Erebus. I took the " +
        (b ? "engine room" : "bridge") +
        " watch. We fell asleep waiting for the midnight sample.",
    ],
    [
      "moon",
      "23:53   /   DISTRESS CALL",
      "A section of the ice shelf broke away. The current turned and pulled us into the gap.",
    ],
    [
      "engine",
      "23:54   /   AUTOMATIC CONTAINMENT",
      "The ship sealed the door between us. The phone went dead. Fire suppression gas poured into Engineering.",
    ],
    [
      "cold",
      b ? "DECK B   /   UNCONSCIOUS" : "DECK A   /   ONE CREW MEMBER DOWN",
      b
        ? "You blacked out in the gas. You can hear the bridge bell now, but you can’t stand. Your partner has to start the extractor above you."
        : "You wake on the bridge. Your partner is unconscious in Engineering. Their air is running out. Only the bridge can divert power to the extractor.",
    ],
    [
      b ? "engine" : "bridge",
      b ? "COMING ROUND   /   DECK B" : "RESCUE   /   DECK A",
      b
        ? "Your hand is on the emergency bell. Press Space when you wake. The ring count identifies your vent. Listen for the fan."
        : "The bell tells you which vent is open. Count the rings. Set TRUNK below the left gauge to that number, then pull DIVERT. It will cut the lights and heat.",
    ],
  ][g.page];
  return (
    <div className="cinema">
      <div
        className="shot"
        style={{ backgroundImage: "url(/" + img + ".webp)" }}
      />
      <div className="subtitles">
        <small>{place}</small>
        {line}
        <button
          className="bare"
          style={{ margin: "18px auto", color: "#ffc887" }}
          disabled={g.read[d]}
          onClick={() => adjust("next", g.page)}
        >
          {g.read[d]
            ? "Waiting for partner…"
            : g.page === 4
              ? "Begin rescue →"
              : "Continue →"}
        </button>
      </div>
    </div>
  );
}
function hint(g: Game, b: boolean, t: number, deep: boolean) {
  const d = b ? "B" : "A";
  if (g.fix)
    return t < g.chart
      ? "Gyro locked. Receiving restricted chart…"
      : "D–6 chart decrypted.  ·  M to inspect";
  if (g.reveal && t >= g.reveal) {
    if (b)
      return g.moon && g.sun
        ? "Give the bridge both readings. Hold T to talk."
        : deep
          ? "Open the mast with R. Sweep the horizon, then mark the disc in the crosshair."
          : "Moon astern. A second light ahead.  ·  R for mast optics";
    if (!(g.moon && g.sun))
      return "Magnetic north lost. Ask Engineering for two optical sights.";
    return deep
      ? "Reverse the lunar bearing by 180°, then average it with the sun. Set COURSE and lock."
      : "Ask for both bearings. The gyro needs the midpoint.";
  }
  if (g.comms)
    return "Intercom live. GPS error  /  Latitude exceeds 90° south.";
  if (g.clear) {
    if (!g.cord[d])
      return g.pose[d][0] < -2.1
        ? "Spare leads • E to take a coil. Right-click to return to the desk."
        : "The intercom lead tore loose. Walk left with A to the spare leads cabinet.";
    if (!g.jack[d])
      return deep
        ? "Lead in hand. Patch a green L socket on the right."
        : "Main phone line severed. Two spare pairs test clean.";
    if (g.jack[d] === failed(g, d)) return "Short circuit. Try a green socket.";
    if (!g.jack[other(d)]) return "Waiting for the far end to patch in.";
    return deep
      ? "Match the same L socket on both decks. Yellow marks the far plug."
      : "The far end is on L" +
          g.jack[other(d)] +
          ". Look for a pair that works on both ends.";
  }
  if (g.fan) {
    if (b && !g.awake) return "The fan is turning…";
    if (!stable(g, d))
      return deep
        ? "Drag the " +
            (b ? "inlet" : "exhaust") +
            " knob beside the left dial. Keep the needle in green."
        : (g.purge >= 50 ? "Flush cycle. " : "") +
            (b ? "Inlet pressure" : "Exhaust flow") +
            " outside the green arc.";
    return !stable(g, other(d))
      ? "Holding steady. Waiting for the other gauge."
      : "Air moving through the trunk. Watch for a pressure change.";
  }
  if (b)
    return !g.knock
      ? "Your call bell still works.  ·  Space to signal trunk " + g.trunk
      : "Trunk " + g.trunk + "  /  Space repeats the bell";
  if (!g.knock)
    return "Halon alarm below. Listen for the engineering call bell.";
  if (t - g.trip < 2500) return "No return flow. Check the bell count.";
  return g.duct !== g.trunk
    ? deep
      ? "Use the TRUNK selector below the left gauge. Match the bell count, then pull DIVERT."
      : "Count the bell strikes.  ·  Space requests a repeat."
    : "Diverting hotel power to extraction will cut the heat and lights.";
}
function Chart({ exit, waiting }: { exit: () => void; waiting: boolean }) {
  return (
    <div className="chart">
      <svg
        viewBox="0 0 740 510"
        role="img"
        aria-label="Directorate concentric Ice Wall chart"
      >
        <defs>
          <pattern
            id="grid"
            width="22"
            height="22"
            patternUnits="userSpaceOnUse"
          >
            <path d="M22 0H0V22" fill="none" stroke="#8de5b529" />
          </pattern>
        </defs>
        <rect width="740" height="510" fill="url(#grid)" />
        <g transform="translate(284 250)" stroke="currentColor" fill="none">
          {[55, 93, 132, 156, 168, 209, 232].map((r) => (
            <circle
              key={r}
              r={r}
              opacity={r === 156 ? 1 : 0.5}
              strokeWidth={r === 156 ? 8 : 1}
              strokeDasharray={r === 156 ? "232 13" : "none"}
            />
          ))}
          {Array.from({ length: 36 }, (_, i) => (
            <path
              key={i}
              d="M0 -166 V-231"
              opacity=".48"
              transform={"rotate(" + 10 * i + ")"}
            />
          ))}
          <path
            d="M-12 56L14 18 6 -28 25 -48 12 -85 53 -116 81 -142 124 -206"
            stroke="#ffc16d"
            strokeDasharray="5 3"
            strokeWidth="2"
          />
          <circle cx="81" cy="-142" r="7" fill="#ffc16d" />
          <path d="M81 -142L160 -184H425" stroke="#ffc16d" />
        </g>
        <g
          fill="currentColor"
          fontFamily="monospace"
          fontSize="15"
          letterSpacing="2"
        >
          <text x="210" y="261">
            EARTH
          </text>
          <text x="196" y="374">
            OUTER SHELF
          </text>
          <text x="500" y="48" fill="#ffc16d">
            04 / SENTINEL’S GATE
          </text>
          <text x="475" y="247">
            ATLAS
          </text>
          <text x="475" y="276">
            LOW AETHER
          </text>
          <text x="475" y="396">
            D–6 / 04
          </text>
          <text x="475" y="427">
            VESSEL TRANSIT
          </text>
          <text x="475" y="454">
            UNAUTHORIZED
          </text>
        </g>
      </svg>
      <div>The Directorate mapped this passage before we left port.</div>
      <button className="bare" onClick={exit}>
        {waiting
          ? "Waiting for partner…"
          : "Unseal bulkhead • Join partner on bridge →"}
      </button>
    </div>
  );
}
function Scope({
  g,
  reduced,
  close,
}: {
  g: Game;
  reduced: boolean;
  close: () => void;
}) {
  const [angle, change] = useState(g.azimuth);
  const live = useRef(g.azimuth),
    sent = useRef(g.azimuth),
    last = useRef(0);
  function steer(n: number) {
    live.current = wrap(live.current + n);
    change(live.current);
    if (now() - last.current > 85) {
      adjust("azimuth", live.current);
      sent.current = live.current;
      last.current = now();
    }
  }
  function sight() {
    adjust("mark", live.current);
    click();
  }
  useEffect(() => {
    let held = 0;
    const timer = setInterval(() => {
      if (held) steer(held);
      else if (sent.current !== live.current) steer(0);
    }, 94);
    function key(e: KeyboardEvent) {
      if (
        e.repeat ||
        document.querySelector(".cover") ||
        e.target instanceof HTMLInputElement
      )
        return;
      if (e.code === "Space") {
        e.preventDefault();
        sight();
      }
      if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
        held = (e.code === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 1 : 3);
        steer(held);
      }
    }
    function stop(e: KeyboardEvent) {
      if (e.code.startsWith("Arrow")) held = 0;
    }
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", stop);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", stop);
    };
  }, []);
  const sun =
    Math.abs(diff(angle, star(g, true))) <
    Math.abs(diff(angle, star(g, false)));
  const delta = diff(angle, star(g, sun));
  const x = useRef(0);
  return (
    <div
      className="scope"
      onPointerDown={(e) => {
        x.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (e.buttons) {
          const n = Math.trunc((x.current - e.clientX) / 4);
          if (n) {
            steer(n);
            x.current = e.clientX;
          }
        }
      }}
      onWheel={(e) => steer(e.deltaY > 0 ? 1 : -1)}
    >
      <div
        className="vista"
        style={{
          backgroundImage: "url(/" + (sun ? "gate" : "astern") + ".webp)",
          transform: "translateX(" + -delta * 1.04 + "vmin)",
          opacity: Math.max(0, Math.min(1, (95 - Math.abs(delta)) / 32)),
        }}
      />
      {!reduced && <div className="flurry" />}
      <div className="optic" />
      <div className="crosshair" />
      <div className="tape">
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i}>{pad(wrap(angle + (i - 4) * 5))}</span>
        ))}
      </div>
      <div className="sightinfo">
        {g.moon ? "☾ " + pad(star(g, false)) : "MOON  —"}　　{" "}
        {g.sun ? "☼ " + pad(star(g, true)) : "SUN  —"}
        <br />
        {now() - g.miss < 1800
          ? "No limb in reticle"
          : g.sun && g.moon
            ? "Read both bearings to the bridge  ·  Hold T"
            : "← →  Sweep    ·    Shift  Fine    ·    Space  Mark"}
      </div>
      <button className="bare" onClick={close}>
        R　Lower scope
      </button>
    </div>
  );
}
export function Watch({
  g,
  d,
  t,
  reduced,
  modal,
  menu,
  exit,
}: {
  g: Game;
  d: Deck;
  t: number;
  reduced: boolean;
  modal: boolean;
  menu: () => void;
  exit: () => void;
}) {
  const b = d === "B",
    age = t - g.start,
    intro = !g.wake,
    nav = !!g.reveal && t >= g.reveal;
  const [camera, V] = useState(false),
    [help, H] = useState(0),
    [scope, R] = useState(false),
    [chat, C] = useState(false),
    [hover, O] = useState(""),
    [toast, N] = useState({ msg: "", until: 0 }),
    [map, M] = useState(false);
  useEffect(() => {
    if (g.fix) {
      R(false);
      V(false);
    }
  }, [g.fix]);
  const chart = !!g.chart && t >= g.chart && !g.shared;
  const lanes = ["port", "ahead", "starboard"];
  const passage = route(g);
  const crossing =
    g.leg === 3
      ? "Clear of the marsh. Aether falling."
      : t - g.crash < 2900
        ? "Impact! Cut the engine and reassess."
        : !g.drift
          ? b
            ? "Right-hand helm • Cut the engine with DRIFT."
            : "Left-hand lookout • Exhaust blinds thermal until B cuts power."
          : !b
            ? g.scan
              ? "Sentinel " +
                lanes[passage.bird] +
                " • Tell the helm. Avoid that channel."
              : "At the left station, run SCAN during the drift."
            : !g.beam
              ? "Flash BEAM once to expose the submerged rock."
              : !g.scan
                ? "Rock " + lanes[passage.rock] + ". Wait for the lookout."
                : "Rock " +
                  lanes[passage.rock] +
                  ". Ask A where the Sentinel stands. Steer through the remaining channel.";

  const live = useRef({
    duct: g.duct,
    trim: g.trim[d],
    course: g.course,
    time: 0,
  });
  if (t - live.current.time > 600)
    live.current = { duct: g.duct, trim: g.trim[d], course: g.course, time: 0 };
  function say(msg: string, ms = 2900) {
    N({ msg, until: now() + ms });
  }
  function use(id: string, step?: number) {
    if (intro || modal || chart) return;
    if (id === "cord") {
      send("cord");
      return;
    }
    if (id === "note")
      return say(
        "Moon − 180°. Add the Sun bearing, divide by two. Dial COURSE, then pull LOCK.",
        9000,
      );
    if (g.shared) {
      if (id === "log")
        return say(
          "Survey 03  /  We kept the light on. It ran straight through the ice towards us.",
          6500,
        );
      const [x, z] = g.pose[d];
      if (Math.hypot(x - (b ? 2.11 : -2.11), z + 0.5) > 2.05)
        return say("Walk closer to your station.");
      if (id.startsWith("lane")) adjust("steer", Number(id[4]));
      else if (id === "drift" || id === "scan" || id === "beam") send(id);
      else say(crossing);
      return;
    }
    const l = live.current;
    if (id === "log")
      return say(
        "23:38   /   New containment firmware. Remote install. Signature field blank.",
        5200,
      );
    if (g.fix) {
      M(true);
      return;
    }
    if (id === "screen" || id === "gyro" || id === "helm" || id === "lock") {
      if (!nav) {
        H(now() + 8500);
        return;
      }
      if (b) {
        R(true);
        return;
      }
      if (id === "lock") {
        send("lock");
        click();
        return;
      }
      if (id === "screen" || id === "gyro") {
        H(now() + 8000);
        return;
      }
      l.course = wrap(l.course + (step ?? 1));
      adjust("course", l.course);
    } else if (id === "phone") {
      say(
        g.comms
          ? "Line live. Hold T to transmit."
          : "The phone cable has torn free. The spare pairs run under the deck.",
      );
      return;
    } else if (id === "knock" || (b && id === "duct")) send("knock");
    else if (id === "duct" && !g.fan) {
      l.duct = (l.duct + ((step ?? 1) % 4) + 4) % 4;
      adjust("duct", l.duct);
    } else if (id === "transfer" && !g.fan) {
      send("transfer");
      if (g.duct === g.trunk && g.knock)
        say("Heating offline. Extractor spinning up.", 2000);
    } else if (id === "trim" && g.fan && !g.clear) {
      l.trim =
        step === undefined
          ? (l.trim + 5) % 105
          : Math.min(100, Math.max(0, l.trim + step * 5));
      adjust("trim", l.trim);
    } else if (id.startsWith("jack") && g.clear && !g.comms)
      adjust("jack", Number(id[4]));
    else return H(now() + 5000);
    l.time = now();
    click();
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        modal ||
        intro ||
        e.target instanceof HTMLInputElement ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      if (e.repeat && !["ArrowLeft", "ArrowRight"].includes(e.code)) return;

      if (g.shared && e.code === "Space") send("wave");
      if (e.code === "KeyR" && b && nav && !g.fix) R(!scope);
      if (e.code === "Enter" && g.comms) {
        e.preventDefault();
        C(true);
      }
      if (e.code === "Space" && !g.comms) {
        e.preventDefault();
        send("knock");
      }
      if (
        !b &&
        nav &&
        !g.fix &&
        ["ArrowLeft", "ArrowRight"].includes(e.code) &&
        now() - live.current.time > 68
      )
        use("helm", (e.code === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 10 : 1));
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const labels: Record<string, string> = {
    cord: "Spare leads • Walk up and take a coil",
    note: "Gyro • read the pencil note",
    scan: "Thermal sweep",
    drift: "Cut engines",
    beam: "Flash shutter",
    lane0: "Port",
    lane1: "Ahead",
    lane2: "Starboard",
    screen: nav && b ? "Raise mast optics" : "Read station log",
    log: "Watch log",
    knock: "Ring call bell",
    transfer: "Divert hotel bus to extractor",
    duct: b ? "Ring call bell" : "Trunk selector · drag or scroll",
    trim: (b ? "Inlet" : "Exhaust") + " · drag or scroll",
    meter: "Lean in",
    phone: "Inspect field telephone",
    helm: b ? "Mast optics" : "Course · drag or scroll",
    lock: b ? "Raise optics" : "Engage gyro lock",
    gyro: "Gyro repeater",
  };
  const msg = g.chat.at(-1);
  const [since, reset] = useState(0);
  useEffect(() => {
    reset(now());
  }, [hover]);
  const cap =
    (!g.shared && g.fix) || t - since > 2350
      ? ""
      : hover.startsWith("jack")
        ? "Patch L" + hover[4]
        : labels[hover];
  const pulse = g.knock && t - g.knock < 1900,
    tapped = g.reply && t - g.reply < 1500;
  const hintLine =
    toast.until > t
      ? toast.msg
      : pulse
        ? "[ " +
          Array.from(
            {
              length: Math.max(
                0,
                Math.min(g.trunk, 1 + Math.floor((t - g.knock) / 490)),
              ),
            },
            () => "knock",
          ).join("   ·   ") +
          " ]"
        : tapped
          ? b
            ? "[ Two knocks. Space to repeat your trunk signal. ]"
            : "[ Two knocks to Engineering ]"
          : t - g.miss < 2300
            ? "No fix. Check both bearings and your course."
            : help > t
              ? hint(g, b, t, true)
              : cap || hint(g, b, t, true);
  return (
    <main className="play">
      <div
        className="scene"
        style={{ filter: b && !g.awake ? "blur(2px) brightness(.56)" : "none" }}
      >
        <Suspense fallback={null}>
          <DeckScene
            paused={modal || intro || chart || scope || chat}
            reduced={reduced}
            onUse={use}
            hover={O}
          />
        </Suspense>
      </div>
      <div className="glass" />
      {intro ? (
        <Intro g={g} d={d} />
      ) : (
        <>
          {scope && !g.fix && (
            <Scope g={g} reduced={reduced} close={() => R(false)} />
          )}
          {(!scope || !!g.fix) && (
            <div className="whisper">
              {g.shared
                ? toast.until > t
                  ? toast.msg
                  : !g.leg && t - g.shared < 6500
                    ? "Bulkhead open. You’re together. WASD to walk • Space to wave."
                    : crossing
                : hintLine}
            </div>
          )}
          <div className="stationId">
            {d}　/　
            {g.shared ? (b ? "HELM" : "LOOKOUT") : b ? "ENGINEERING" : "BRIDGE"}
            　 {g.online[other(d)] ? "" : "• Partner disconnected"}
          </div>
          <button className="bare settings" onClick={menu}>
            Esc　Menu
          </button>
          {g.comms > 0 && (
            <>
              <Voice paused={modal || chat} />
              {msg && t - msg.time < 8000 && (
                <div className="line">
                  {msg.deck}　/　{msg.text}
                </div>
              )}
              {chat && (
                <form
                  className="type"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const text = String(
                      new FormData(e.currentTarget).get("line"),
                    ).trim();
                    if (text) send("say", text);
                    C(false);
                  }}
                >
                  <input
                    name="line"
                    id="chat"
                    autoFocus
                    maxLength={120}
                    placeholder="Transmit…   ↵"
                    onBlur={() => C(false)}
                  />
                </form>
              )}
            </>
          )}
          {chart && <Chart exit={() => send("board")} waiting={g.board[d]} />}
        </>
      )}
    </main>
  );
}
