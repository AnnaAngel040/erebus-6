import { Observatory } from "./Observatory";
import { codeFor, keyLabel } from "./Access";
import { readyToMove, names, END_MS } from "../../packages/game";
import { useWire } from "./net";
import { Journal, FieldHUD, files } from "./Journal";
import { canInspect, outcome, vaultReady } from "../../packages/field";
import { zone, near } from "../../packages/ship";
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
import { target } from "./controls";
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
      <small>
        Drag to look · {["KeyW", "KeyA", "KeyS", "KeyD"].map(keyLabel).join("")}{" "}
        move · Scroll over dials
      </small>
      <small>
        {keyLabel("KeyJ")} diary · {keyLabel("Tab")} checklist ·{" "}
        {keyLabel("KeyF")} lamp · {keyLabel("KeyC")} crouch
      </small>
    </aside>
  );
}

function Chart({
  exit,
  waiting,
  g,
  d,
}: {
  exit: () => void;
  waiting: boolean;
  g: Game;
  d: Deck;
}) {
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
            d="M-12 28L14 52 6 72 25 88 12 105 0 129 0 156 -11 220"
            stroke="#ffc16d"
            strokeDasharray="5 3"
            strokeWidth="2"
          />
          <circle cx="0" cy="156" r="7" fill="#ffc16d" />
          <path d="M0 156L110 200H425" stroke="#ffc16d" />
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
          <text x="478" y="475" fill="#ffc16d">
            04 / SENTINEL’S GATE
          </text>
          <text x="208" y="82">
            N / SERPENT’S GATE
          </text>
          <text x="14" y="245">
            W / TIGER’S GATE
          </text>
          <text x="397" y="221">
            E / LEVIATHAN’S GATE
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
      <small>
        Moon {pad(star(g, false))} · Sun {pad(star(g, true))}　/　Maren{" "}
        {g.board.A ? "✓" : "reading"}　Ellis {g.board.B ? "✓" : "reading"}
      </small>
      <button className="bare" disabled={waiting} onClick={exit}>
        {g.shared
          ? "Close chart"
          : waiting
            ? "Waiting for " + names[other(d)]
            : "Sign chart · meet at midship →"}
      </button>
    </div>
  );
}
const Mast = lazy(() => import("./Mast"));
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
      if (codeFor(e) === "Space") {
        e.preventDefault();
        sight();
      }
      if (codeFor(e) === "ArrowLeft" || codeFor(e) === "ArrowRight") {
        held = (codeFor(e) === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 1 : 3);
        steer(held);
      }
    }
    function stop(e: KeyboardEvent) {
      if (codeFor(e).startsWith("Arrow")) held = 0;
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
      <Suspense fallback={null}>
        <Mast angle={angle} g={g} reduced={reduced} />
      </Suspense>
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
            ? "Both saved • Maren must confirm on bridge"
            : direction +
              " / " +
              keyLabel("ArrowLeft") +
              " " +
              keyLabel("ArrowRight") +
              " turn · " +
              keyLabel("ShiftLeft") +
              " fine · " +
              keyLabel("Space") +
              " mark"}
      </div>
      <button className="bare" onClick={close}>
        {keyLabel("KeyR")} Lower scope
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
  const { offline, feedback, connection } = useWire();
  const [stage, progress] = useState("Reading deck plans"),
    [prepared, preparedSet] = useState(false),
    [distance, range] = useState(0);
  const [practice, learn] = useState<string[]>([]);
  function practiced(key: string) {
    if (!practice.includes(key))
      learn((old) => (old.includes(key) ? old : [...old, key]));
  }
  const loading = offline || !prepared || !readyToMove(g) || !!g.suspended;
  useEffect(() => {
    if (!offline && prepared && !g.loaded[d]) send("loaded");
  }, [prepared, offline, connection, g.loaded[d], d]);
  useEffect(() => {
    if (!feedback || feedback.failed || feedback.until < now()) return;
    if (feedback.op === "inspect") open(feedback.value!);
    if (feedback.op === "lamp") practiced("lamp");
  }, [feedback?.id]);
  const [recap, review] = useState(false);
  const [flash, dismiss] = useState(0);
  useEffect(() => {
    function quiet() {
      dismiss(g.beam);
    }
    window.addEventListener("pointerdown", quiet);
    window.addEventListener("keydown", quiet);
    return () => {
      window.removeEventListener("pointerdown", quiet);
      window.removeEventListener("keydown", quiet);
    };
  }, [g.beam]);

  useEffect(() => {
    if (!book && !transmit && !recap) return;
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        review(false);
        open(-2);
        radio(false);
      }
    }
    window.addEventListener("keydown", close, true);
    return () => window.removeEventListener("keydown", close, true);
  }, [book, transmit, recap]);
  useEffect(() => {
    open(-2);
    radio(false);
  }, [g.start, g.wake, g.chart, g.suit[d].rescue]);
  const [credits, setCredits] = useState(false);
  const [scope, R] = useState(false),
    [chat, C] = useState(false),
    [hover, O] = useState(""),
    [toast, N] = useState({ msg: "", at: 0, until: 0 }),
    [reading, read] = useState(false);
  useEffect(() => {
    if (g.fix) {
      R(false);
      read(false);
    }
  }, [g.fix]);
  const chart = recap || (!!g.chart && t >= g.chart && !g.shared);
  const live = useRef({
    duct: g.duct,

    time: 0,
  });
  if (t - live.current.time > 600) live.current = { duct: g.duct, time: 0 };
  function say(msg: string, ms = 2900) {
    N({ msg, at: now(), until: now() + ms });
  }
  function use(id: string, step?: number) {
    if (loading || intro || modal || chart) return;
    const { op, n, reason } = target(
      g,
      d,
      now(),
      id,
      id === hover ? distance : 0,
    );
    if (!id || reason) {
      adjust("attempt", !id ? 2 : reason.startsWith("Move closer") ? 0 : 1);
      return say(reason || "Aim at a control within 3.15 m", 1850);
    }
    practiced("use");
    click();
    if (id === "mast") return radio(true);
    if (id === "note") return read(!reading);
    if (id === "scope") return R(true);
    if (op === "inspect" && n === 8) return open(9);
    if (op === "inspect" || op === "steer" || op === "pump")
      return adjust(op, n);
    if (op === "duct") {
      const l = live.current;
      l.duct = ((l.duct + (step ?? 1) + 39) % 4) + 1;
      l.time = now();
      return adjust(op, l.duct);
    }
    if (op === "knock" && step !== undefined) return;
    send(op);
    if (op === "log")
      say(
        "23:38 / Remote door lock queued. Wet prints by the switch. I’m staying. — Jonas",
        6500,
      );
    if (op === "card")
      say(
        "Maren — They already chose what they’re willing to lose. Check my locker. Don’t let them separate you. — Jonas",
        6500,
      );
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        modal ||
        loading ||
        intro ||
        e.target instanceof HTMLInputElement ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      if (e.repeat && !["ArrowLeft", "ArrowRight"].includes(codeFor(e))) return;

      if (codeFor(e) === "KeyJ" && !scope && !chart) {
        practiced("diary");
        open(book ? -2 : -1);
        radio(false);
        return;
      }
      if (
        (!book || page === 9) &&
        !transmit &&
        codeFor(e) === "Enter" &&
        g.comms
      ) {
        e.preventDefault();
        C(true);
        return;
      }
      if (book || transmit || chart) return;
      if (codeFor(e) === "KeyF") send("lamp");
      if (g.shared && codeFor(e) === "Space")
        send(g.outside[d] ? "decoy" : "wave");
      if (codeFor(e) === "KeyR") {
        if (scope) R(false);
        else if (!near(g, d, -3.62, 22.52, 3.15))
          say("Move closer to the mast scope in Engineering");
        else use("scope");
      }

      if (codeFor(e) === "Space" && g.wake && !g.fan) {
        e.preventDefault();
        send("knock");
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const msg = g.chat.at(-1),
    ended = !!g.end && t >= g.end + END_MS;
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
            Field recordings • Freesound CC0
            <br />
            IBM Plex Mono & Barlow Condensed
          </p>
        )}
        <button disabled={g.replay[d]} onClick={() => send("replay")}>
          {g.replay[d] ? "Waiting for partner…" : "Replay"}
        </button>
        <button onClick={() => setCredits(!credits)}>Credits</button>
        <button onClick={exit}>Leave expedition</button>
      </main>
    );
  const cap = target(g, d, t, hover, distance).tip;
  const notice =
    feedback &&
    feedback.until > t &&
    feedback.message &&
    feedback.until - 2600 >= toast.at
      ? (feedback.failed ? "" : "✓ ") + feedback.message
      : toast.until > t
        ? toast.msg
        : "";
  const tips: Record<string, string> = {
    move: ["KeyW", "KeyA", "KeyS", "KeyD"].map(keyLabel).join("") + " walk",
    look: "Drag to look",
    lamp: keyLabel("KeyF") + " lamp",
    diary: keyLabel("KeyJ") + " diary",
    use: keyLabel("KeyE") + " / click",
  };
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
              loading ||
              book ||
              transmit ||
              g.end > 0 ||
              t - g.suit[d].rescue < 3600 ||
              modal ||
              intro ||
              chart ||
              scope ||
              chat
            }
            reduced={reduced}
            onUse={use}
            hover={(id, dist = 0) => {
              O(id);
              range(Math.round(dist * 10) / 10);
            }}
            stage={progress}
            onReady={() => preparedSet(true)}
            practice={practiced}
          />
        </Suspense>
      </div>
      <div className="glass" />
      {!loading && <Story g={g} d={d} t={t} />}
      {loading && (
        <section className="loading" aria-live="polite">
          <article>
            <small>EREBUS–6　/　{g.code}</small>
            <h2>
              {offline
                ? "Reconnecting…"
                : !prepared
                  ? stage
                  : !g.loaded[d]
                    ? "Confirming deck"
                    : "Waiting for " + names[other(d)]}
            </h2>
            {(["A", "B"] as const).map((seat) => (
              <p key={seat}>
                {names[seat]}　·　{seat === "A" ? "Bridge" : "Engineering"}{" "}
                <b>
                  {!g.online[seat]
                    ? "Offline"
                    : g.loaded[seat] && (d !== seat || prepared)
                      ? "✓ Ready"
                      : "Preparing"}
                </b>
              </p>
            ))}
            <button className="bare" onClick={menu}>
              Settings / leave
            </button>
          </article>
        </section>
      )}
      {!loading && notice && !g.end && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}
      {!loading &&
        !book &&
        !transmit &&
        !chart &&
        !modal &&
        g.beam !== flash &&
        t - g.beam < 2400 && (
          <div className="signalCue">↑ Forward windows · spotlight</div>
        )}
      {intro && <div className="blackout" />}
      {!!g.end && t - g.end > END_MS - 620 && <div className="cutBlack" />}
      {!intro && !(g.end && t >= g.end) && (
        <>
          {scope && !g.fix && (
            <Scope g={g} reduced={reduced} close={() => R(false)} />
          )}

          {!scope && !chart && !book && !transmit && !modal && (
            <>
              {cap && <div className="controlTip">{cap}</div>}

              {reading && (
                <button className="pencil" onClick={() => read(false)}>
                  Jonas • Survey 03　 ×<br />
                  One moon behind us. A different sun ahead.
                  <br />
                  Save both in the mast scope to see the passage.
                </button>
              )}
              <div className="moves">
                {!g.wake && !g.checked[d]
                  ? Object.entries(tips).map(([k, v]) => (
                      <span
                        key={k}
                        className={practice.includes(k) ? "done" : ""}
                      >
                        {v}
                      </span>
                    ))
                  : keyLabel("KeyJ") +
                    " diary · " +
                    keyLabel("KeyF") +
                    " lamp · " +
                    keyLabel("KeyE") +
                    " use"}
                {!!g.shared && (
                  <button className="bare" onClick={() => review(true)}>
                    Chart
                  </button>
                )}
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
              <Voice paused={loading || modal || chat} />
              {b && g.radio > 0 && g.callText && t - g.radio < 5600 && (
                <div className="radioCall">MAREN　/　{g.callText}</div>
              )}
              {g.balance === 1 &&
                g.sealed &&
                !g.radio &&
                t - g.balanceAt < 7400 && (
                  <div className="radioCall">
                    OPEN MIC　/　“Maren, open…”　·　No one has keyed the line.
                  </div>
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
          {chart && (
            <Chart
              g={g}
              d={d}
              exit={() => (recap ? review(false) : send("board"))}
              waiting={!recap && g.board[d]}
            />
          )}
        </>
      )}
      {!loading && !intro && !chart && !(g.end && t >= g.end) && (
        <>
          {!book && !transmit && !scope && (
            <Clipboard g={g} d={d} t={t} modal={modal} />
          )}
          {!!g.outside[d] && !book && (
            <FieldHUD
              g={g}
              d={d}
              t={t}
              transmit={transmit}
              reduced={reduced}
              close={() => radio(false)}
            />
          )}
          {page === 9 ? (
            <Observatory
              g={g}
              d={d}
              t={t}
              close={() => open(-2)}
              read={() => open(8)}
            />
          ) : (
            book && <Journal g={g} d={d} page={page} open={open} />
          )}
        </>
      )}{" "}
    </main>
  );
}
