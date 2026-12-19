import { Journal, FieldHUD, files } from "./Journal";
import { outcome } from "../../packages/field";
import { guide, zone, near } from "../../packages/ship";
import { Story } from "./Story";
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
      <h2>
        {d === "A" ? "Maren • Bridge watch" : "Ellis • Engineering watch"}
      </h2>
      <p>
        {d === "A"
          ? "You’re on the bridge. Your partner is working below you. You control the ship’s power and emergency fan."
          : "You’re in Engineering. The emergency bell can reach your partner on the bridge even if the intercom fails."}
      </p>
      <small>Drag to look　·　WASD move　·　Scroll over dials</small>
      <small>J field diary　·　Tab checklist　·　Hold G for directions</small>
    </aside>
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
      <div>
        They surveyed both sides of the Wall eleven years ago. Why send us to
        take the same samples?
      </div>
      <button className="bare" onClick={exit}>
        {waiting
          ? "Waiting for partner…"
          : "Unseal the door • Meet in midship →"}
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
    intro = !!g.wake && t - g.wake < 3200,
    nav = !!g.reveal && t >= g.reveal;
  const [page, open] = useState(-2),
    [transmit, radio] = useState(false);
  const book = page !== -2;
  useEffect(() => {
    if (!book && !transmit) return;
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        open(-2);
        radio(false);
      }
    }
    window.addEventListener("keydown", close, true);
    return () => window.removeEventListener("keydown", close, true);
  }, [book, transmit]);
  useEffect(() => {
    open(-2);
    radio(false);
  }, [g.start, g.wake, g.chart, g.suit[d].rescue]);
  const [credits, setCredits] = useState(false);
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

    if (id.startsWith("file")) {
      const i = Number(id.slice(4));
      adjust("inspect", i);
      open(i);
      click();
      return;
    }
    if (id === "mast") {
      radio(true);
      return;
    }
    if (id === "log")
      return say(
        "23:38  /  Directorate-6 pushed a remote door lock. Breach 04. — Jonas",
        6400,
      );
    if (id === "card") {
      send("card");
      return say(
        "Maren & Ellis — Double pay for Christmas. If they ask, you never saw Survey 03. — Jonas",
        6500,
      );
    }
    if (id === "check") {
      send("check");
      return;
    }
    if (id.startsWith("cord")) {
      send("cord");
      return;
    }
    if (id.startsWith("hatch")) {
      send("hatch");
      return;
    }
    if (g.shared) {
      if (id.startsWith("tank")) adjust("pump", Number(id.at(-1)));
      else if (id === "match" || id === "mismatch")
        adjust("compare", Number(id === "mismatch"));
      else if (id.startsWith("lane")) adjust("steer", Number(id.at(-1)));
      else if (
        id === "radio" ||
        id === "light" ||
        id === "report" ||
        id === "drift" ||
        id === "beam" ||
        id === "scan"
      )
        send(id);
      click();
      return;
    }
    if (!g.wake || g.fix) return;
    if (id === "scope" && nav && b) {
      R(true);
      return;
    }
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

      if (e.code === "KeyJ" && !scope && !chart) {
        open(book ? -2 : -1);
        radio(false);
        return;
      }
      if (book || transmit) return;
      if (e.code === "KeyF") send("lamp");
      if (g.shared && e.code === "Space") send(g.outside[d] ? "decoy" : "wave");
      if (e.code === "KeyR" && b && nav && !g.fix && near(g, d, -3.62, 22.52))
        R(!scope);
      if (e.code === "Enter" && g.comms) {
        e.preventDefault();
        C(true);
      }
      if (e.code === "Space" && g.wake && !g.fan) {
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
  const msg = g.chat.at(-1),
    way = guide(g, d),
    ended = !!g.end && t >= g.end + 5000;
  if (ended)
    return (
      <main className="titleEnd">
        <small>R/V EREBUS–6　 /　 OUTSIDE BREACH 04</small>
        <h1>BEYOND THE ICE WALL</h1>
        <p>{outcome(g)}</p>
        {credits && (
          <p>
            Maren & Ellis　/　Christmas Eve Watch
            <br />
            R/V Erebus–6 • Directorate–6
            <br />
            Built with Three.js, React and Web Audio
            <br />
            CC0 materials & props • Poly Haven
            <br />
            Synthetic voices • IBM Plex Mono & Barlow Condensed
          </p>
        )}
        <button disabled={g.replay[d]} onClick={() => send("replay")}>
          {g.replay[d] ? "Waiting for partner…" : "Replay"}
        </button>
        <button onClick={() => setCredits(!credits)}>Credits</button>
        <button onClick={exit}>Leave expedition</button>
      </main>
    );
  const cap = hover.startsWith("file")
    ? "[E] Examine • " + files[Number(hover.slice(4))][1]
    : hover === "mast"
      ? "[E] Open the shortwave radio"
      : control(g, d, t, hover);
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
        style={{
          filter:
            b && !!g.wake && !g.awake ? "blur(2px) brightness(.56)" : "none",
        }}
      >
        <Suspense fallback={null}>
          <DeckScene
            paused={
              book ||
              transmit ||
              g.end > 0 ||
              t - g.suit[d].rescue < 2400 ||
              modal ||
              intro ||
              chart ||
              scope ||
              chat
            }
            reduced={reduced}
            onUse={use}
            hover={O}
          />
        </Suspense>
      </div>
      <div className="glass" />
      <Story g={g} d={d} t={t} />
      {intro && <div className="blackout" />}
      {!intro && !(g.end && t >= g.end) && (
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
                  Jonas • Survey 03　 ×<br />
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
                J diary · F lamp · WASD · Drag · Hold G → {way.name}{" "}
                {way.distance.toFixed(1)}m
              </div>
            </>
          )}
          <div className="stationId">
            {b ? "ELLIS" : "MAREN"}　/　{zone(g.pose[d][0], g.pose[d][1])}
            {g.online[other(d)] ? "" : " • Partner disconnected"}
          </div>
          <button className="bare settings" onClick={menu}>
            Esc　Menu
          </button>
          {g.comms > 0 && (
            <>
              <Voice paused={modal || chat} />
              {b && g.radio > 0 && g.callText && (
                <div className="radioCall">MAREN　/　{g.callText}</div>
              )}
              {msg && t - msg.time < 8000 && (
                <div className="line">
                  {msg.deck}　/　{b ? (msg.heard ?? msg.text) : msg.text}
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
      {!intro && !chart && !(g.end && t >= g.end) && (
        <>
          {!book && !transmit && <Clipboard g={g} d={d} t={t} modal={modal} />}
          {!!g.outside[d] && (
            <FieldHUD
              g={g}
              d={d}
              t={t}
              transmit={transmit}
              close={() => radio(false)}
            />
          )}
          {book && <Journal g={g} d={d} page={page} open={open} />}
        </>
      )}{" "}
    </main>
  );
}
