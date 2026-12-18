import { lazy, Suspense, useState, useEffect } from "react";
import { type Deck, type Game, other, gas, free } from "../../packages/game";

const Camera = lazy(() => import("./Camera"));
export function Briefing({ g, d }: { g: Game; d: Deck }) {
  return (
    <aside className="brief">
      <div className="kicker">NIGHT WATCH　 /　 CREW BRIEFING</div>
      <h2>Bring the radio back.</h2>
      <p>
        An ice shelf collapsed while you slept. The ship sealed the door between
        you and flooded Deck B with halon. You can’t reach each other on foot.
      </p>
      {(["A", "B"] as const).map((deck) => (
        <div key={deck} className={"assignment " + (d === deck ? "mine" : "")}>
          <span>{deck}</span>
          <div>
            <strong>
              {deck === "A" ? "Operations" : "Engineering"} ·{" "}
              {d === deck ? "YOU" : "PARTNER"}
            </strong>
            <p>
              {deck === "A"
                ? "Free power for the fan. Clear the gas and sound the klaxon to wake B."
                : "You start with blurred vision. Knock to signal A. Once awake, turn the valve to restore the intercom."}
            </p>
          </div>
        </div>
      ))}
      <div className="keys">
        <kbd>V</kbd> Partner camera　 <kbd>F</kbd> Face controls
        <br />
        <kbd>Space</kbd> Knock　 <kbd>H</kbd> Help　 <kbd>WASD</kbd> Move
      </div>
    </aside>
  );
}
export function orders(g: Game, d: Deck, t: number) {
  const b = d === "B",
    age = t - g.start,
    remaining = Math.ceil(gas(g, t)),
    delay = Math.ceil((3000 - t + g.lastHorn) / 1000);
  if (g.reveal)
    return [
      "05 / 05",
      "Both operators confirmed",
      "Watch the compass and latitude. The ship has crossed the South Pole.",
    ];
  if (g.comms)
    return g.checked[d]
      ? [
          "05 / 05",
          "Waiting for your partner",
          "Your message went through. Both decks must transmit to complete the radio check.",
        ]
      : [
          "05 / 05",
          "Check in with your partner",
          "Click “I’m here” or send a message. Both decks must transmit.",
        ];
  if (g.awake)
    return b
      ? [
          "04 / 05",
          "Hold the red wheel",
          "Hold the left mouse button on the wheel until pressure equalizes. " +
            Math.round((g.turns / 12) * 100) +
            "% complete.",
        ]
      : [
          "04 / 05",
          "Your partner is awake",
          "B must hold the valve to restore the radio. The fan runs automatically. Valve " +
            Math.round((g.turns / 12) * 100) +
            "%.",
        ];
  if (b) {
    if (!g.knock && !g.fan)
      return [
        "01 / 05",
        "Signal that you’re alive",
        "Halon has blurred your vision. Press Space to knock on the sealed door. A will hear you.",
      ];
    if (!g.fan)
      return [
        "02 / 05",
        "Wait for Deck A to start the fan",
        "Your knock reached A. You can’t move yet. Press V to watch your partner free up power.",
      ];
    return [
      "03 / 05",
      "Stay with us",
      "A is clearing the gas. " +
        remaining +
        "% left • " +
        g.horns +
        "/3 blasts. You’ll regain control when both are complete.",
    ];
  }
  if (age < 11000)
    return [
      "01 / 05",
      "Listen for Deck B",
      "Power controls unlock in " +
        Math.ceil((11000 - age) / 1000) +
        " s. Press Space to knock back or V to check on your partner.",
    ];
  if (g.festive || g.heat)
    return [
      "02 / 05",
      g.festive ? "Click FESTIVE OS" : "Click CABIN HEAT",
      (g.festive ? "Cut the holiday lights" : "Cut the heating") +
        " to power B’s rescue. " +
        free(g) +
        " of 80 kW available.",
    ];
  if (!g.fan)
    return [
      "03 / 05",
      "Click the green PURGE FAN",
      "Both breakers are off. Use the freed power to clear the gas on Deck B.",
    ];
  if (g.horns === 3)
    return [
      "03 / 05",
      "Wait for clean air",
      "All three blasts sounded. " +
        (remaining
          ? remaining + "% gas remains on B."
          : "Checking for a response…"),
    ];
  return [
    "03 / 05",
    delay > 0 ? "Klaxon charging • " + delay + " s" : "Click the red KLAXON",
    g.horns +
      " of 3 blasts sent. Sound it three times to wake your partner. Gas remaining " +
      remaining +
      "%.",
  ];
}
export function Watch({
  g,
  d,
  t,
  paused,
  help,
}: {
  g: Game;
  d: Deck;
  t: number;
  paused: boolean;
  help: () => void;
}) {
  const [cam, setCam] = useState(false);
  const partner = other(d),
    b = d === "B";
  const [step, title, body] = orders(g, d, t);
  const knocks = t - Math.max(g.knock, g.reply) < 1900;
  const status = !g.online[partner]
    ? "Signal lost"
    : knocks
      ? (g.knock > g.reply ? b : !b)
        ? "Your knocks sent"
        : "Partner knocked"
      : g.checked[partner]
        ? "Checked in"
        : g.comms
          ? "Radio online"
          : g.awake
            ? b
              ? "Fan running"
              : g.turns
                ? "Turning valve"
                : "Awake"
            : b
              ? g.fan
                ? "Purging gas"
                : !g.heat || !g.festive
                  ? "Cutting power"
                  : "At console"
              : "In halon";
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.repeat || paused || e.target instanceof HTMLInputElement) return;
      if (e.code === "KeyV") setCam((v) => !v);
      if (e.code === "KeyH") help();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [paused, help]);
  return (
    <>
      <div className="station">
        <div className="identity">
          DECK {d} · {b ? "ENGINEERING" : "OPERATIONS"}
        </div>
        <div className="link">
          <em /> Deck {partner} · {status}
        </div>
        <div className="shortcuts">
          <button onClick={() => setCam(!cam)}>
            V · {cam ? "Hide feed" : "Partner cam"}
          </button>
          <button onClick={help}>H · Help</button>
        </div>
        {cam && (
          <div className="monitor">
            {g.online[partner] ? (
              <Suspense fallback={<small>TUNING…</small>}>
                <Camera />
              </Suspense>
            ) : (
              <p>No signal</p>
            )}
            <div>●　CCTV　/　DECK {partner}</div>
          </div>
        )}
      </div>
      {!g.reveal && (
        <div className={"orders " + (g.comms ? "transmit" : "")}>
          <div className="stage">
            {step}　 ·　 {g.comms ? "RADIO CHECK" : "RESTORE RADIO"}
          </div>
          <h3>{title}</h3>
          <div>{body}</div>
          {!g.comms && (
            <div className="track">
              <span
                style={{
                  width: g.awake
                    ? (g.turns / 12) * 100 + "%"
                    : g.fan
                      ? 100 - gas(g, t) + "%"
                      : (free(g) / 80) * 100 + "%",
                }}
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}
