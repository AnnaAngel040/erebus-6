import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  other,
  star,
  diff,
  wrap,
  pad,
  failed,
  type Deck,
  type Game,
} from "../../packages/game";
import { send, adjust, now } from "./net";
import { click } from "./audio";
import { Clipboard } from "./Clipboard";
import { control } from "./controls";
import { Voice } from "./Voice";
export const DeckScene = lazy(() => import("./Deck"));
export function Briefing({ d }: { d: Deck }) {
  return (
    <aside className="brief">
      <div className="kicker">24 DEC　 /　 LAST SHIFT</div>
      <h2>{d === "A" ? "Bridge watch" : "Engineering watch"}</h2>
      <p>
        {d === "A"
          ? "You’re on the bridge. Your partner is working below you. You control the ship’s power and emergency fan."
          : "You’re in Engineering. The emergency bell can reach your partner on the bridge even if the intercom fails."}
      </p>
      <small>Drag to look　·　WASD move　·　Scroll over dials</small>
      <small>Tab checklist　·　Right-click to return to desk</small>
    </aside>
  );
}

function Intro({ g, d }: { g: Game; d: Deck }) {
  const b = d === "B";
  const [img, place, line] = [
    [
      "bridge",
      "24 DECEMBER   /   ROSS ICE SHELF",
      "Just two of us aboard tonight. I took the " +
        (b ? "engine room" : "bridge") +
        " watch. My partner was still on the intercom when the ice cracked.",
    ],
    [
      "moon",
      "23:53   /   DISTRESS CALL",
      "A section of the ice shelf broke away. The current turned and pulled us into the gap.",
    ],
    [
      "engine",
      "23:54   /   CONTAINMENT ALARM",
      "The ship sealed the door between us. The intercom went dead. The fire system flooded Engineering with gas.",
    ],
    [
      "cold",
      b ? "DECK B   /   UNCONSCIOUS" : "DECK A   /   ONE CREW MEMBER DOWN",
      b
        ? "You blacked out in the gas. Your partner on the bridge is the only one who can start the exhaust fan and get you air."
        : "You wake on the bridge. Your partner is unconscious in Engineering. Their air is running out. You have to get the exhaust fan running.",
    ],
    [
      b ? "engine" : "bridge",
      b ? "COMING ROUND   /   DECK B" : "RESCUE   /   DECK A",
      b
        ? "You come round on the floor. You can barely move, but the bell is within reach. It rings once for each number on your vent."
        : "A faint movement below. If your partner reaches the bell, the rings will tell you which vent to open. The fan needs all the power you can spare.",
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
            SHIP ENTRY
          </text>
          <text x="475" y="454">
            FORBIDDEN
          </text>
        </g>
      </svg>
      <div>The Directorate mapped this passage before we left port.</div>
      <button className="bare" onClick={exit}>
        {waiting
          ? "Waiting for partner…"
          : "Open the door • Meet on the bridge →"}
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
  const seekSun = !!g.moon && !g.sun;
  const seekDelta = diff(angle, star(g, seekSun));
  const direction =
    Math.abs(seekDelta) <= 2
      ? (seekSun ? "SUN" : "MOON") + " CENTERED"
      : (seekSun ? "SUN" : "MOON") + (seekDelta > 0 ? " ←" : " →");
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
        {now() - g.scopeMiss < 1800
          ? "TARGET NOT CENTERED"
          : g.sun && g.moon
            ? "Tell A both numbers  ·  Hold T or press Enter"
            : direction + "   /   ← → Turn   ·   Shift Fine   ·   Space Mark"}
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
    intro = !g.wake,
    nav = !!g.reveal && t >= g.reveal;
  const [scope, R] = useState(false),
    [chat, C] = useState(false),
    [hover, O] = useState(""),
    [toast, N] = useState({ msg: "", until: 0 }),
    [reading, read] = useState(false);
  useEffect(() => {
    if (g.fix) {
      R(false);
      read(false);
    }
  }, [g.fix]);
  const chart = !!g.chart && t >= g.chart && !g.shared;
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

    if (id === "log")
      return say(
        g.shared
          ? "Survey 03  /  We left the light on. It ran straight through the ice towards us."
          : "23:38   /   Someone changed the door controls remotely. No name in the log.",
        5500,
      );
    if (g.shared) {
      const [x, z] = g.pose[d];
      if (
        Math.hypot(x - (b ? 2.11 : -2.11), z + 0.5) > 2.05 ||
        g.balance === 3 ||
        now() - Math.max(g.legAt, g.balanceAt) < 2000
      )
        return;
      if (
        !(
          b ? ["drift", "beam", "lane0", "lane1", "lane2"] : ["scan", "report"]
        ).includes(id)
      )
        return;
      if (g.leg === 3) {
        if (id === "scan") send("radio");
        else if (id === "report") send("light");
        else if (id.startsWith("lane")) adjust("pump", Number(id[4]));
        else adjust("compare", Number(id === "beam"));
      } else if (id.startsWith("lane")) adjust("steer", Number(id[4]));
      else if (
        id === "drift" ||
        id === "scan" ||
        id === "beam" ||
        id === "report"
      )
        send(id);
      click();
      return;
    }
    if (id === "cord") {
      if (g.clear && !g.cord[d]) {
        if (g.pose[d][0] < -2.1) send("cord");
        else say("Cable out of reach • left cabinet", 1800);
      }
      return;
    }
    if (g.fix) return;
    const l = live.current;
    if (id === "note" || (nav && !b && (id === "gyro" || id === "screen"))) {
      read(!reading);
      return;
    }
    if (["screen", "gyro", "helm", "lock"].includes(id)) {
      if (!nav) return;
      if (b) {
        R(true);
        return;
      }
      if (id === "lock") {
        send("lock");
        click();
        return;
      }
      l.course = wrap(l.course + (step ?? 1));
      adjust("course", l.course);
    } else if ((id === "knock" || (b && id === "duct")) && !g.fan) {
      if (step === undefined) send("knock");
      return;
    } else if (id === "duct" && !g.power) {
      l.duct = (wrap(l.duct + (step ?? 1) - 1) % 4) + 1;
      adjust("duct", l.duct);
    } else if (id === "transfer" && !g.fan) send("transfer");
    else if (id === "trim" && g.fan && !g.clear) {
      l.trim =
        step === undefined
          ? (l.trim + 5) % 105
          : Math.min(100, Math.max(0, l.trim + step * 5));
      adjust("trim", l.trim);
    } else if (id.startsWith("jack") && g.clear && !g.comms && g.cord[d]) {
      if (Number(id[4]) === failed(g, d)) return say("Damaged jack", 1800);
      adjust("jack", Number(id[4]));
    } else return;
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
      if (e.code === "Space" && !g.fan) {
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
  const msg = g.chat.at(-1);
  const cap = control(g, d, t, hover);
  const notice =
    toast.until > t
      ? toast.msg
      : t - g.trip < 2000 && !g.power
        ? "Vent doesn’t match the bell"
        : !b && t - g.miss < 1900 && !g.fix && g.miss !== g.scopeMiss
          ? "Course rejected • check both numbers"
          : "";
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

          {!scope && !chart && (
            <>
              {cap && <div className="controlTip">{cap}</div>}
              {notice && <div className="notice">{notice}</div>}
              {reading && (
                <button className="pencil" onClick={() => read(false)}>
                  If the compass fails　 ×<br />
                  Subtract 180° from Moon.
                  <br />
                  Add Sun, then divide by 2.
                  <br />
                  (240° − 180° + 80°) ÷ 2 = 70°
                  <br />
                  Set COURSE and pull LOCK.
                </button>
              )}
              <div className="moves">
                {g.shared
                  ? "WASD walk  ·  Right-click faces front  ·  Space wave"
                  : "WASD walk  ·  Drag to look  ·  Right-click for desk"}
              </div>
            </>
          )}
          <div className="stationId">
            {d}　/　
            {g.shared
              ? b
                ? "RIGHT STATION"
                : "LEFT STATION"
              : b
                ? "ENGINEERING"
                : "BRIDGE"}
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
      {!chart && <Clipboard g={g} d={d} t={t} modal={modal} />}{" "}
    </main>
  );
}
