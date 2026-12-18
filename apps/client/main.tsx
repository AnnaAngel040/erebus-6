import React, { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./style.css";
import { Briefing, Watch, orders } from "./Watch";
import { connect, useWire, now, leave, send } from "./net";
import { unlock, sound, click, volume } from "./audio";
import { free, gas, other, type Op } from "../../packages/game";
const load = () => import("./Deck");
const Deck = lazy(load);
const labels: Record<string, string> = {
  festive: "Disconnect festive OS",
  heat: "Disconnect cabin heating",
  fan: "Start purge fan",
  horn: "Sound klaxon",
  file: "Read crew archive",
  card: "Read holiday card",
  turn: "Hold to rotate valve",
  panel: "Inspect console",
};
const invitation =
  new URLSearchParams(location.search).get("room")?.toUpperCase() || "";
function Snow() {
  useEffect(() => {
    const c = document.querySelector<HTMLCanvasElement>("#snow")!,
      p = c.getContext("2d")!;
    const flakes = Array.from({ length: 230 }, () => [
      Math.random(),
      Math.random(),
      0.2 + Math.random(),
    ]);
    let f = 0;
    function draw() {
      if (c.width !== innerWidth || c.height !== innerHeight) {
        c.width = innerWidth;
        c.height = innerHeight;
      }
      p.clearRect(0, 0, c.width, c.height);
      p.strokeStyle = "#effaff50";
      for (const a of flakes) {
        const r = a[2],
          x = a[0] * c.width,
          y = a[1] * c.height;
        p.lineWidth = r;
        p.beginPath();
        p.moveTo(x, y);
        p.lineTo(x + 5 * r, y + 3 * r);
        p.stroke();
        a[0] = (a[0] + r * 0.0018) % 1;
        a[1] = (a[1] + r * 0.0014) % 1;
      }
      f = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(f);
  }, []);
  return <canvas id="snow" />;
}
function Brand() {
  return (
    <div className="brand">
      <svg
        viewBox="0 0 48 48"
        width="44"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="24" cy="24" r="20" />
        <path d="M24 0v10m0 28v10M0 24h10m28 0h10M7 32l11-15 6 7 6-12 11 20H7Zm9 0 8-8 6 8" />
      </svg>
      <div>
        DIRECTORATE–6<small>POLAR RESEARCH DIVISION</small>
      </div>
    </div>
  );
}
function App() {
  const { game: g, deck: d, error, busy, offline } = useWire();
  const [join, J] = useState(!!invitation),
    [code, C] = useState(invitation),
    [copy, K] = useState("Copy invite link");
  const [modal, M] = useState(""),
    [over, H] = useState(""),
    [text, T] = useState(""),
    [notice, N] = useState({ msg: "", until: 0 });
  const [vol, V] = useState(Number(localStorage.volume ?? 0.65)),
    [reduced, R] = useState(localStorage.reduced === "true"),
    [t, clock] = useState(now);
  const [ready, readySet] = useState(false);
  const b = d === "B",
    running = !!g?.start,
    age = running ? t - g!.start : 0,
    ending = g?.reveal ? t - g.reveal : 0,
    down = b && !g?.awake;
  const paired = g?.online.A && g.online.B;
  function toast(msg: string) {
    N({ msg, until: now() + 2700 });
  }
  useEffect(() => {
    load().then(() => readySet(true));
    const id = setInterval(() => {
      const s = useWire.getState();
      if (s.game?.start) clock(now());
      sound(s.game?.start ? s.game : undefined, s.deck);
    }, 100);
    function wake() {
      unlock();
    }
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      clearInterval(id);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        M(modal ? "" : "settings");
        return;
      }
      if (e.target instanceof HTMLInputElement || modal || e.repeat) return;
      if (e.code === "Space" && running && !g?.comms) {
        e.preventDefault();
        send("knock");
      }
      if (e.code === "Enter" && g?.comms) {
        e.preventDefault();
        document.querySelector<HTMLInputElement>("#chat")?.focus();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [modal, running, down, g?.comms]);
  useEffect(() => {
    if (running) M("");
  }, [running]);
  function exit() {
    leave();
    J(false);
    C("");
    M("");
    H("");
    K("Copy invite link");
    N({ msg: "", until: 0 });
  }
  async function invite() {
    const url = location.origin + "/?room=" + g?.code;
    try {
      await navigator.clipboard.writeText(url);
      K("Invite copied ✓");
      setTimeout(() => K("Copy invite link"), 2600);
    } catch {
      prompt("Copy this invitation", url);
    }
  }
  function use(id: string) {
    if (!g || down || g.comms) return;
    if (id === "file" || id === "card") return M(id);
    if (g.awake && !b) return;
    if (age < 11000) return toast("Normal operation  /  controls locked");
    if (id === "fan" && !g.fan && free(g) < 80)
      return toast("Overload  /  Shed festive OS and heating");
    if (id === "horn" && !g.fan)
      return toast("Interlock  /  Start purge fan first");
    if (id === "horn" && g.horns === 3) return toast("Wake sequence complete");
    if (id === "horn" && t - g.lastHorn < 3000)
      return toast("Klaxon recharging");
    click();
    send(id as Op);
  }
  return (
    <>
      {!running ? (
        <main className={g ? "lobby paired" : "lobby"}>
          {!reduced && <Snow />}
          <header>
            <Brand />
            <button className="bare" onClick={() => M("settings")}>
              ⚙　Settings
            </button>
          </header>
          <article>
            {g && <Briefing d={d} g={g} />}
            <div className="kicker">
              <i /> ANTARCTIC EXPEDITION　 /　 06
            </div>
            <h1>
              <span>R/V </span>EREBUS–6
            </h1>
            <div className="subtitle">ROSS ICE SHELF　 •　 24 DECEMBER</div>
            {!g ? (
              !join ? (
                <section>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => {
                      click();
                      connect("host");
                    }}
                  >
                    Host expedition <b>＋</b>
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      click();
                      J(true);
                    }}
                  >
                    Join expedition <b>→</b>
                  </button>
                  <small>02 OPERATORS REQUIRED　 /　 ONLINE CO-OP</small>
                </section>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    connect("join", code);
                  }}
                >
                  <input
                    aria-label="Room code"
                    value={code}
                    placeholder="ROOM CODE"
                    maxLength={6}
                    onChange={(e) =>
                      C(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, ""))
                    }
                  />
                  <button
                    className="primary"
                    disabled={busy || code.length !== 6}
                  >
                    Connect to Deck B <b>→</b>
                  </button>
                  <button type="button" className="bare" onClick={exit}>
                    ←　Back
                  </button>
                </form>
              )
            ) : (
              <section>
                <div className="code">
                  {g.code}
                  <button className="bare" onClick={invite}>
                    {copy}
                  </button>
                </div>
                <div className="crew">
                  A　OPERATIONS　{" "}
                  {d === "A"
                    ? "YOU"
                    : g.online.A
                      ? g.ready.A
                        ? "READY"
                        : "ONLINE"
                      : "OFFLINE"}
                  <br />
                  B　ENGINEERING　{" "}
                  {b
                    ? "YOU"
                    : g.online.B
                      ? g.ready.B
                        ? "READY"
                        : "ONLINE"
                      : "AWAITING CREW"}
                </div>
                {!g.ready[d] ? (
                  <button
                    className="primary"
                    disabled={!ready}
                    onClick={() => send("ready")}
                  >
                    {ready ? "I'm ready • Deck " + d : "Loading instruments…"}{" "}
                    <b>→</b>
                  </button>
                ) : !b && g.ready.B && paired ? (
                  <button className="primary" onClick={() => send("start")}>
                    Begin expedition <b>→</b>
                  </button>
                ) : (
                  <div className="standby">
                    ✓ You’re ready.{" "}
                    {b && g.ready.A
                      ? "Waiting for host to begin."
                      : "Waiting for Deck " + other(d) + " to get ready."}
                  </div>
                )}
                <button className="bare" onClick={exit}>
                  ←　Leave room
                </button>
              </section>
            )}
            {error && <p>{error}</p>}
            {busy && <p>Connecting…</p>}
          </article>
          <footer>
            <span>
              <em />
              　VHF 16　 /　 NIGHT WATCH
            </span>
            <span>77° 51′ S　 166° 40′ E</span>
          </footer>
        </main>
      ) : (
        g && (
          <main className={"play " + (!g.heat ? "cold" : "")}>
            <div
              className="scene"
              style={{
                filter: down
                  ? "blur(" +
                    (8 - 2 * g.horns) +
                    "px) brightness(" +
                    (0.24 + g.horns * 0.15) +
                    ")"
                  : "none",
              }}
            >
              <Suspense
                fallback={
                  <div className="center">Calibrating instruments…</div>
                }
              >
                <Deck
                  paused={!!modal || ending > 25000}
                  reduced={reduced}
                  onUse={use}
                  hover={H}
                />
              </Suspense>
            </div>
            <div className="glass" />
            <Watch
              g={g}
              d={d}
              t={t}
              paused={!!modal || ending >= 25000}
              help={() => M("help")}
            />
            <button className="bare menu" onClick={() => M("settings")}>
              Esc　Menu
            </button>
            {!paired && (
              <div className="lost">
                Deck {other(d)} signal lost　 /　 Waiting for reconnection
              </div>
            )}
            {age < 5400 && (
              <div className="center intro">
                24 DECEMBER　 /　 23:47<h2>ROSS ICE SHELF</h2>R/V EREBUS–6　 •　
                NIGHT WATCH
              </div>
            )}
            {!g.comms && (
              <div className="prompt">
                {notice.until > t ? (
                  notice.msg
                ) : t - Math.max(g.knock, g.reply) < 1800 ? (
                  (g.knock > g.reply ? b : !b) ? (
                    "You knocked three times"
                  ) : (
                    "Your partner knocked • Space to answer"
                  )
                ) : t - g.lastHorn < 1300 ? (
                  "Emergency klaxon • " + g.horns + " / 3"
                ) : down ? (
                  <button onClick={() => send("knock")}>
                    Space　 /　 Knock on bulkhead
                  </button>
                ) : over &&
                  (!g.awake || b || over === "card" || over === "file") ? (
                  labels[over]
                ) : (
                  "Drag to look　 •　 F face controls　 •　 Space knock"
                )}
              </div>
            )}
            {!!g.comms && (
              <div className="radio">
                <strong>CH 06　 /　 HARDWIRED INTERCOM</strong>
                {!g.checked[d] && (
                  <button
                    className="primary quick"
                    onClick={() =>
                      send("say", "I’m here. Deck " + d + " reporting in.")
                    }
                  >
                    I’m here　→
                  </button>
                )}
                {g.chat.slice(-3).map((m) => (
                  <div key={m.time + m.deck}>
                    {m.deck} ▸ {m.text}
                  </div>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (text.trim()) send("say", text);
                    T("");
                  }}
                >
                  <input
                    id="chat"
                    placeholder="Transmit to partner…"
                    maxLength={120}
                    value={text}
                    onChange={(e) => T(e.target.value)}
                  />
                  <button>Send</button>
                </form>
              </div>
            )}
            {ending > 8000 && ending < 25000 && (
              <div className="terminal">
                D–6　 /　 RESTRICTED TELEMETRY
                <br />
                AETHER DENSITY　78.4%　↓
                <h2>
                  {ending < 10500
                    ? "89° 59′ 59″ S"
                    : ending < 13300
                      ? "90° 00′ 00″ S"
                      : "GPS ERROR"}
                </h2>
                {ending < 13300 ? "RESOLVING POSITION…" : "LATITUDE > 90.00° S"}
                {ending > 19000 && <p>We're still moving south.</p>}
              </div>
            )}
            {ending >= 25000 && (
              <div className="cover">
                <section>
                  <div className="kicker">END OF TRANSMISSION</div>
                  <h2>NIGHT WATCH COMPLETE</h2>
                  <p>
                    You saved Deck B and restored the intercom. The bulkhead is
                    still sealed. GPS places the vessel beyond the South Pole.
                    This is the end of the demo.
                  </p>
                  <button onClick={exit}>Return to lobby →</button>
                </section>
              </div>
            )}
          </main>
        )
      )}
      {modal && (
        <div className={modal === "help" ? "cover help" : "cover"}>
          <section>
            {modal === "help" && g ? (
              <>
                <strong>{orders(g, d, t)[1]}</strong>
                <div>{orders(g, d, t)[2]}</div>
                <Briefing g={g} d={d} />
                <div>
                  Drag to look. Click the control marked in amber. The door
                  stays sealed even after the radio comes back.
                </div>
              </>
            ) : modal === "settings" ? (
              <>
                <div className="kicker">R/V EREBUS–6　 {g?.code}</div>
                <h2>SETTINGS</h2>
                <label>
                  Sound　{Math.round(vol * 100)}%
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step=".01"
                    value={vol}
                    onChange={(e) => {
                      localStorage.volume = e.target.value;
                      V(+e.target.value);
                      volume(+e.target.value);
                    }}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={reduced}
                    onChange={(e) => {
                      localStorage.reduced = String(e.target.checked);
                      R(e.target.checked);
                    }}
                  />
                  　Reduce motion and flashing
                </label>
                <p>
                  Drag to look. WASD to move. Click a control or hover and press
                  E. Press F to face the panel. Both decks stay live while this
                  menu is open.
                </p>
                {g && <button onClick={exit}>Leave expedition</button>}
              </>
            ) : modal === "card" ? (
              <>
                <h2>TO NIGHT WATCH</h2>
                <p>
                  One more sample, then we open the presents. I saved you the
                  last of the good coffee. If you wake me before midnight it had
                  better be important.
                </p>
                <p>Happy Christmas from B.</p>
              </>
            ) : (
              <>
                <h2>ICE CORE　/　04</h2>
                <p>
                  23:12 — Pressure inside the oldest bubbles fell again after
                  extraction. Both gauges agree. Someone at Directorate wants
                  the raw data sent south.
                </p>
                <p>
                  23:38 — Shelf fracture detected near Sentinel’s Gate.
                  Containment firmware installed remotely. Authorization field
                  blank.
                </p>
              </>
            )}
            <button className="primary" onClick={() => M("")}>
              Close　 ×
            </button>
          </section>
        </div>
      )}
      {offline && (
        <div className="lost">
          Reconnecting…{" "}
          <button className="bare" onClick={exit}>
            Leave
          </button>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
