import {
  channels,
  frequency,
  names,
  other,
  MODEL_MS,
  type Game,
  type Deck,
} from "../../packages/game";
import { adjust, send } from "./net";
export function Observatory({
  g,
  d,
  t,
  close,
  read,
}: {
  g: Game;
  d: Deck;
  t: number;
  close: () => void;
  read: () => void;
}) {
  const p = other(d),
    name = names[p],
    both = g.tuned.A && g.tuned.B;
  const elapsed = g.simulation ? (g.suspended || t) - g.simulation : 0;
  const gap = Math.min(1, Math.max(0, elapsed / 1500)),
    flow = Math.max(0, Math.min(1, (elapsed - 1500) / (MODEL_MS - 1500))),
    loss = Math.round(flow * 79);
  return (
    <section className="model" aria-label="Gaia observatory">
      <svg
        viewBox="0 0 344 456"
        role="img"
        aria-label={
          (gap ? "Passage opening. " : "Passage sealed. ") +
          "Earth Aether " +
          (100 - loss) +
          " percent"
        }
      >
        <defs>
          <radialGradient id="sea" cx=".3" cy=".2" r=".78">
            <stop stopColor="#326763" />
            <stop offset="1" stopColor="#061919" />
          </radialGradient>
          <pattern
            id="grid"
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <path d="M20 0H0V20" fill="none" stroke="#a9f6d419" />
          </pattern>
        </defs>
        <rect width="344" height="456" fill="url(#grid)" />
        <ellipse
          cx="170"
          cy="228"
          rx="158"
          ry="220"
          stroke="#addcd5"
          strokeDasharray="2 6"
          fill="none"
        />
        {[
          [74, 42],
          [204, 74],
          [348, 96],
        ].map(([y, r], i) => (
          <g key={i} transform={"translate(156 " + y + ")"} stroke="#93c5b8">
            <circle r={r} fill="url(#sea)" />
            {[-0.6, -0.3, 0, 0.3, 0.6].map((a) => (
              <ellipse
                key={a}
                ry={r * 0.12}
                rx={r * Math.sqrt(1 - a * a)}
                cy={r * a}
                fill="none"
                opacity=".28"
              />
            ))}
            <ellipse ry={r} rx={r * 0.35} fill="none" opacity=".3" />
            <path
              d={
                "M" +
                -r * 0.8 +
                " " +
                -r * 0.25 +
                "l18 5 9 -13 12 9 -7 18 -10 5 -8 14 -3 -21z"
              }
              fill="#94ac8c"
              opacity=".7"
            />
            <text stroke="none" textAnchor="middle" y={5}>
              {["EARTH", "ATLAS", "AKUPĀRA"][i]}
            </text>
            <circle
              cx={r + 16}
              cy={-r * 0.42}
              r="7"
              fill="#ffbf62"
              stroke="#ffbd61"
            />
            {i === 0 && <circle cx="-55" cy="-10" r="5" fill="#fff" />}
            {i === 2 && (
              <circle
                cx={r + 43}
                cy={-r * 0.32}
                r="6"
                fill="#ffbd61"
                stroke="#ffbd61"
              />
            )}
          </g>
        ))}
        <path
          d={
            "M80 122H" + (156 - gap * 34) + "M" + (156 + gap * 34) + " 122H232"
          }
          stroke="#f8c470"
          strokeWidth="6"
        />
        {gap > 0 &&
          [-1, 0, 1].map((n) => (
            <path
              key={n}
              transform={"translate(" + n * gap * 12 + " 0)"}
              d="M156 94V175"
              stroke="#ffd68c"
              strokeDasharray="5 8"
              strokeDashoffset={-flow * 210}
              strokeWidth="3"
              opacity={gap}
            />
          ))}
        <text x="6" y="109">
          04
        </text>
        <text x="12" y="264">
          MONTANE RING
        </text>
      </svg>
      <article>
        <button className="bare returnKey" onClick={close}>
          Step away ×
        </button>
        <small>D–6 / RELAY {d} / RECONSTRUCTION</small>
        <h2>Gaia</h2>
        <div className="meters">
          {["Earth", "Atlas"].map((w, i) => (
            <label key={w}>
              {w} Aether　{i ? 12 + loss : 100 - loss}%
              <meter
                value={i ? 12 + loss : 100 - loss}
                max={100}
                low={25}
                optimum={100}
              />
            </label>
          ))}
        </div>
        {!g.simulation ? (
          <>
            <p>
              Your key bears a <b>{channels[frequency(g, d)]}</b>. Your receiver
              needs {name}’s mark.
            </p>
            <button disabled={!!g.signal[d]} onClick={() => send("signal")}>
              {g.signal[d] ? "✓ Symbol sent" : "Signal my symbol"}
            </button>
            <p role="status">
              {g.signal[p]
                ? name + " reports " + channels[frequency(g, p)]
                : name + "’s key · no report"}
              {g.tuned[p] ? " · tuned" : ""}
            </p>
            {!g.tuned[d] ? (
              <div>
                {channels.map((k, i) => (
                  <button key={k} onClick={() => adjust("tune", i)}>
                    {k}
                  </button>
                ))}
              </div>
            ) : !both ? (
              <p>Receiver tuned. Waiting for {name} to match your key.</p>
            ) : (
              <button disabled={!!g.engaged[d]} onClick={() => send("engage")}>
                {g.engaged[d]
                  ? "Holding · waiting for " + name
                  : d === "A"
                    ? "Lift the Earth seal"
                    : "Open the Atlas intake"}
              </button>
            )}
            {!!g.engaged[p] && <p>{name} is holding the other lever.</p>}
          </>
        ) : (
          <>
            <h3>
              {g.records[8]
                ? "EARTH BELOW 25%"
                : "BREACH 04　/　" + (gap < 1 ? "OPENING" : "OPEN")}
            </h3>
            <p>
              {g.records[8]
                ? "The receiver plays Ellis’s next words before he moves his lips. Someone kept this passage open for eleven winters."
                : "The gate cuts through the ice. Watch where the Aether goes."}
            </p>
            {!!g.records[8] && (
              <button onClick={read}>IX · Jonas’s last recording →</button>
            )}
          </>
        )}
      </article>
    </section>
  );
}
