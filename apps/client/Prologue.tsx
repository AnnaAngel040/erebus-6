import { useEffect, useState } from "react";
import { adjust, send } from "./net";
import { projector, speak, stopSpeech } from "./audio";
import { type Deck, type Game } from "../../packages/game";
import lines from "../../packages/lines.json";
import "./prologue.css";
type Cue = [number, keyof typeof lines];
export function Prologue({
  g,
  d,
  reduced,
}: {
  g: Game;
  d: Deck;
  reduced: boolean;
}) {
  const [review, view] = useState(false);
  const partner = d === "A" ? "B" : "A";
  const b = d === "B",
    index = review ? 2 : Math.min(4, g.slides[d]),
    waiting = g.slides[d] === 5;
  const sequences: Cue[][] = [
    [
      [0.7, "officer"],
      [5.1, "surveyor"],
    ],
    [[1.2, "station"]],
    [
      [0.42, b ? "box" : "voicemail"],
      [6.6, "cook"],
      [10.8, "plates"],
      [14.1, "left"],
    ],
    [
      [0.6, "orders"],
      [4.1, "pay"],
      [8.4, "page"],
    ],
    [
      [0.5, "cardRead"],
      [9.7, "lastSaw"],
      [14.5, "years"],
    ],
  ];
  const [spoken, set] = useState(-1),
    cues = sequences[index];
  useEffect(() => {
    set(-1);
    if (waiting) return;
    projector();
    const timers = cues.map(([time, id], i) =>
      setTimeout(() => {
        set(i);
        speak(id, ((cues[i + 1]?.[0] || time + 6) - time) * 1000);
      }, time * 1000),
    );
    if (index === 2 && b) timers.push(setTimeout(() => projector(true), 15700));
    return () => {
      timers.forEach(clearTimeout);
      stopSpeech();
    };
  }, [index, waiting, b]);
  const titles = [
    "How far does it go?",
    "Christmas Eve",
    b ? "Ellis" : "Maren",
    "Forty-eight hours",
    "The card",
  ];
  const codes = [
    "HYDROGRAPHIC ARCHIVE   /   FILE 06–1947",
    "24 DEC   /   23:41   /   ROSS SEA",
    b ? "LOWER DECK   /   ENGINEERING" : "UPPER DECK   /   BRIDGE",
    "D–6   /   EXPEDITION ORDERS",
    "PERSONAL   /   JONAS",
  ];
  const art = [
    "gate.webp",
    "ross.png",
    b ? "engine.webp" : "bridge.webp",
    "bridge.webp",
    "bridge.webp",
  ][index];
  return (
    <section
      className={"reel s" + index + (reduced ? " still" : "")}
      aria-label="Opening film"
    >
      <div
        key={index}
        className="plate"
        style={{ backgroundImage: "url(/" + art + ")" }}
      />
      {index === 0 && (
        <svg className="sector" viewBox="-200 -200 400 400">
          <circle r="184" fill="#bfbba3" stroke="#191c1b" strokeWidth="4" />
          {[45, 90, 134, 165, 179].map((r) => (
            <circle key={r} r={r} stroke="#202521" fill="none" />
          ))}
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d="M0 -179 V179"
              transform={"rotate(" + i * 15 + ")"}
              stroke="#1a271e"
              opacity=".5"
            />
          ))}
          <path
            fill="#545548"
            d="M-45 -38L-63 -83 -55 -73 -44 -50 -15 -41 0 -60 46 -50 56 -17 69 -7 54 32 17 55 -10 36 -27 45 -61 4Z M-67 -87L-94 -103 -100 -122 -136 -112 -103 -153 -69 -150 -51 -104Z M76 139L109 117 112 81 141 98 154 143 99 152Z"
          />
          <text y="-91" x="-20" fill="black">
            60° S
          </text>
          <path
            className="inkout"
            d="M-75 -55L53 -72 -81 -31 80 -42 -85 -6 83 -18 -85 23 85 9 -61 55 75 39 -34 75 43 64"
            fill="none"
            stroke="#10100f"
            strokeWidth="32"
            strokeLinecap="round"
          />
        </svg>
      )}
      {index === 2 &&
        (b ? (
          <div className="device">
            <i />
            DIRECTORATE–6
            <br />
            <small>FACTORY SEALED</small>
            <strong>DO NOT DISCONNECT</strong>
            <em>+38.2 °C</em>
          </div>
        ) : (
          <div className="photo">
            <svg viewBox="0 0 200 134">
              <defs>
                <linearGradient id="shore" x2="0" y2="1">
                  <stop stopColor="#838c9a" />
                  <stop offset=".74" stopColor="#edb981" />
                  <stop offset="1" stopColor="#704233" />
                </linearGradient>
              </defs>
              <rect width="200" height="134" fill="url(#shore)" />
              <circle cx="140" cy="80" r="16" fill="#ffdda2" />
              <path d="M0 84L50 69 95 89 200 83V134H0Z" fill="#454442" />
              <g fill="#231f20" stroke="#231f20" strokeLinecap="round">
                <circle cx="69" cy="51" r="9" />
                <circle cx="110" cy="78" r="7" />
                <path d="M69 68V97 M110 89V108" strokeWidth="18" />
                <path
                  d="M63 99L58 130M76 98L84 128M107 104L104 128M114 106L120 127M77 67L95 96 106 87M118 88L135 73M62 65L50 95"
                  fill="none"
                  strokeWidth="6"
                />
              </g>
            </svg>
            New Year, together
          </div>
        ))}
      {index === 3 && (
        <article className="orders">
          <b>R/V EREBUS–6</b>
          <hr />
          COASTAL STABILITY SURVEY
          <br />
          Ice core sampling • 48 hours
          <br />
          Personnel 02 • Return to McMurdo
          <div>
            <s /> <s />
            <strong>BREACH WINDOW — 00:00</strong>
            <s />
          </div>
        </article>
      )}
      {index === 4 && (
        <article className="orders card">{lines.cardRead[1]}</article>
      )}
      <div className="fuzz" />
      <div className="reelcopy">
        <small>{codes[index]}</small>
        <h1>{titles[index]}</h1>
        <div className="reellines" aria-live="polite">
          {cues.map(
            ([, id], i) =>
              id !== "cardRead" && (
                <p key={id} className={spoken === i ? "lit" : ""}>
                  <b>{lines[id][0]}</b> {lines[id][1]}
                </p>
              ),
          )}
        </div>
      </div>
      <footer>
        <span>
          0{index + 1} / 05　·　{b ? "Maren" : "Ellis"}{" "}
          {!g.online[partner]
            ? "offline"
            : g.slides[partner] === 5
              ? "ready"
              : g.slides[partner] + 1 + "/5"}
        </span>
        {waiting && (
          <button onClick={() => view(!review)}>
            {review ? "Back to card" : "Review my clue"}
          </button>
        )}
        {!!g.replayCount && !waiting && (
          <button onClick={() => send("skipIntro")}>Skip film</button>
        )}
        <button disabled={waiting} onClick={() => adjust("slide", index + 1)}>
          {waiting
            ? "Waiting for " + (b ? "Maren" : "Ellis")
            : index === 4
              ? "Take the watch →"
              : "Next frame →"}
        </button>
      </footer>
    </section>
  );
}
