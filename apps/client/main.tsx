import { Access } from "./Access";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./style.css";
import { Prologue } from "./Prologue";
import { Briefing, Watch } from "./Watch";
import { connect, useWire, now, leave, send } from "./net";
import { unlock, sound, click, volume } from "./audio";
import { other } from "../../packages/game";
const load = () => import("./Deck");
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
    running = !!g?.start;
  const [single, chooseSolo] = useState(false);
  useEffect(() => {
    if (!g || g.start || offline) return;
    if (ready && !g.ready[d]) send("ready");
    if (single && !g.solo && !g.online.B && d === "A") send("solo");
  }, [ready, g?.code, g?.ready[d], single, offline]);
  const paired = g?.online.A && g.online.B;
  useEffect(() => {
    Promise.all([
      load(),
      ...["bridge", "engine", "gate"].map((name) => {
        const img = new Image();
        img.src = "/" + name + ".webp";
        return img.decode().catch(() => {});
      }),
    ]).then(() => readySet(true));
    const id = setInterval(() => {
      const s = useWire.getState();
      if (s.game?.start) clock(now());
      sound(s.game?.start && !s.game.intro ? s.game : undefined, s.deck);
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
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [modal]);
  useEffect(() => {
    if (running) M("");
  }, [running]);
  function exit() {
    chooseSolo(false);
    leave();
    J(false);
    C("");
    M("");

    K("Copy invite link");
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
            {g && <Briefing d={d} />}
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
                    Multiplayer expedition <b>＋</b>
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      click();
                      J(true);
                    }}
                  >
                    Join multiplayer room <b>→</b>
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      click();
                      chooseSolo(true);
                      connect("host");
                    }}
                  >
                    Single-player expedition <b>◎</b>
                  </button>
                  <small>Choose a mode to begin</small>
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
                {!b && !single && !g.online.B && (
                  <button onClick={() => send("solo")}>
                    Start single-player mode
                  </button>
                )}
                <div className="crew">
                  A　BRIDGE　{" "}
                  {d === "A"
                    ? g.ready.A
                      ? "YOU • READY"
                      : "YOU • PREPARING"
                    : g.online.A
                      ? g.ready.A
                        ? "READY"
                        : "ONLINE"
                      : "OFFLINE"}
                  <br />
                  B　{g.solo ? "ELLIS • SOLO" : "ENGINEERING"}　{" "}
                  {b
                    ? g.ready.B
                      ? "YOU • READY"
                      : "YOU • PREPARING"
                    : g.online.B
                      ? g.ready.B
                        ? "READY"
                        : "ONLINE"
                      : "AWAITING CREW"}
                </div>
                {!b && g.ready.A && (g.solo || (g.ready.B && paired)) ? (
                  <button className="primary" onClick={() => send("start")}>
                    Begin expedition <b>→</b>
                  </button>
                ) : (
                  <div className="standby">
                    ✓{" "}
                    {g.solo
                      ? "Single-player mode selected."
                      : paired
                        ? "Both crew connected."
                        : "Waiting for another player to join."}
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
            <span>60° S　 /　 ROSS SECTOR</span>
          </footer>
        </main>
      ) : (
        g &&
        (g.intro ? (
          <Prologue g={g} d={d} reduced={reduced} />
        ) : (
          <Watch
            g={g}
            d={d}
            t={t}
            reduced={reduced}
            modal={!!modal}
            menu={() => M("settings")}
            exit={exit}
          />
        ))
      )}
      {modal && (
        <div className="cover">
          <section>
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
              　Reduce motion, flashes and frost
            </label>
            <Access />
            <p>
              Drag to look. Click to use. Enter opens text. Voice passes through
              the room server without recording. Enter opens text. On AWS, typed
              messages during the final emergency and solo dialogue may go to
              Bedrock. Both decks stay live.
            </p>
            {g && <button onClick={exit}>Leave expedition</button>}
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
