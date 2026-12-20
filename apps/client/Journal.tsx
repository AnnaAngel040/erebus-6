import { keyLabel } from "./Access";
import { names, channels, frequency } from "../../packages/game";
import { seconds } from "../../packages/interactions";
import { send } from "./net";
import { type Deck, type Game } from "../../packages/game";
import { useMemo } from "react";
import { gaiaChart } from "./gaia";
import { adjust } from "./net";
import { found, area } from "../../packages/field";
export const files = [
  [
    "Galley • Jonas’s locker",
    "Four Christmas dinners",
    "Two plates for night watch. Two vacuum tins, waxed at the seam. The cook has marked the other pair for a trip off the ship.",
    "Wet boot prints lead from Jonas’s locker to the sample station. One heel is missing a corner. The delivery slip inside Jonas’s locker lists two Directorate observers at Post 04, nine miles beyond the Ice Wall. Their winter ration book has eleven annual stamps. Someone knows exactly where to find them.",
  ],
  [
    "Chart & radio archive",
    "Four cuts in the Treaty chart",
    "The Antarctic Treaty map blacks out the sea below 60° south. The Directorate copy has a second sheet glued behind it. Four bearings pass straight through the black exclusion band. Each has a pilot’s name and a winter supply frequency.",
    "South — Sentinel’s Gate. West — Tiger’s Gate. East — Leviathan’s Gate. North — Serpent’s Gate. A pencilled instruction beside the first bearing reads, “When the marsh closes over the stakes, navigate by the bells.”",
  ],
  [
    "Sample lab",
    "Cargo that can walk",
    "I opened the steel tube over a white tray. Between layers of blue ice was warm black peat. There was still sap in a folded leaf. A beetle climbed onto my thumbnail.",
    "THOTH — ATLAS. Nomad Continent. One circuit of Atlas every 1,500 years. The sampling party returned to the same coordinates eleven years later and found open water. Our job was to find out how far the coast had moved.",
  ],
  [
    "Engineering",
    "The Aether siphon",
    "The diagram shows two pressure gauges, one on either side of the shelf. Earth is full of Aether. Atlas has less. Cut a passage through the ice and the difference drives a rush of Aether out of our world, dragging air, water and vessels through the gap.",
    "Dense Aether stabilises Earth’s physical laws and our senses. Below 25% its opposite, Azoth, distorts space. Two doors on one hull can open miles apart. Azoth can impress a voice on the carrier before the speaker has finished. Hardwired lights still agree with the gauges. Maintenance has been ordered to leave the siphon open until the survey ship passes.",
  ],
  [
    "Bow • abandoned post",
    "The marsh before Magellan",
    "Jonas’s translation of a Proto-Yaghan account describes a channel that opened under the shelf. The paddlers marked it with stones. A later Spanish copy, filed with the Magellan breach logs, describes finding the markers already there.",
    "The Spaniards built on the high bank. Argentine and German survey teams returned in the nineteenth century. Their stove is still warm. Their boots are lined up outside. The bare footprints in the mud belong to the Cinti. I have the first half of the observatory access signal.",
  ],
  [
    "Stern • cable relay",
    "Pilot’s book of the other gates",
    "Tiger’s Gate. Steam from hot springs hides the volcanoes. The people here carry obsidian blades and have no mercy for pirates. A Tigre del Glaciar took a pack animal beside the spring. Two long saber teeth went clean through its shoulder.",
    "Serpent’s Gate. A plain of stalagmites. Blue-scaled Serpentes keep to the shade between the spires. Leviathan’s Gate. The black cliffs close like teeth. A Leviathan answered our depth sounder and the entire shoal went quiet. This relay carries the second half of the observatory access signal.",
  ],
  [
    "Bow weather post",
    "The daylight register",
    "Earth has one sun and the only moon. Atlas is twice Earth’s size and has a sun of its own. From the marsh the moon is a tiny white hook, hanging over the way home.",
    "Beyond the Montane Ring lies Akupara, six to seven times Earth’s size. Two suns cast two shadows from the same survey pole. The children there have never seen a moon.",
  ],
  [
    "Stern weather post",
    "Atlas signal bleed",
    "Men and Nevice • Isles of Deception. “The animal we tied up has put down roots. Please tell the shore party to leave the flowers alone. They’re following us.”",
    "Zurzura • “Blemmyae on the ridge. I thought someone had cut their heads off. Then the one nearest me opened its eyes. They were in its chest.” The carrier keeps going for six minutes. Nobody speaks again.",
  ],
  [
    "Inside the Wall • Directorate observatory",
    "Gaia • the uncut transmission",
    "The chart is a section through Gaia. Three bodies swell out beneath each other like a snowman. Earth at the top. Atlas below. Across the Montane Ring, twin suns over Akupara. The Infinite Outer Wastes curve around all three like an eggshell. The last contour runs off every sheet.",
    "Jonas, uncut. “We let the fleet think we were guarding a border. Every time we open it, Earth loses Aether. When it thins, their voices get through. Then their bodies. I sealed the far door myself. There were wet tracks on our side.”",
  ],
];
function notes(g: Game, d: Deck) {
  return [
    "Two contractors. Four Christmas dinners. Jonas left a card on the bridge. His locker is in the mess.",
    ...(g.wake
      ? [
          "The remote order was queued at 23:38. It executed when the shelf split. The fire gas took Ellis down.",
        ]
      : []),
    ...(g.comms
      ? ["We passed ninety south. The gas is clear. The scope still works."]
      : []),
    ...(g.sun
      ? [
          "Two skies in one instrument. The chart marks the opening as Sentinel’s Gate.",
        ]
      : []),
    ...(g.met
      ? [
          "The barefoot Cinti watch from the marsh. The tall birds stand still until the light finds them.",
        ]
      : []),
    ...(g.sealed
      ? [
          "Below 25% Aether even a familiar voice can give a false order. Trust the wire.",
        ]
      : []),
    ...(g.split
      ? [
          "Maren sees the Hargle moving along Thoth. Ellis hears a Leviathan in the channel. Two posts. Two halves of an access signal.",
        ]
      : []),
    ...(g.outside[d]
      ? [
          "Take cover and crouch with " +
            keyLabel("KeyC") +
            ". Walking keeps you quiet. " +
            keyLabel("Space") +
            " sounds a horn on the other route. Amber stoves restore heat and charge. Find the red cable opposite the weather post.",
        ]
      : []),
  ];
}
export function Journal({
  g,
  d,
  page,
  open,
}: {
  g: Game;
  d: Deck;
  page: number;
  open: (n: number) => void;
}) {
  const plate = useMemo(
    () => (page === 8 ? gaiaChart().toDataURL() : ""),
    [page],
  );
  const f = files[page],
    log = notes(g, d);
  return (
    <section className="ledger" aria-label="Field journal">
      <nav>
        <b>EREBUS　/　06</b>
        <button onClick={() => open(-1)}>Watch diary</button>
        {files.map(([where, title], i) => (
          <button
            key={title}
            disabled={!g.records[i]}
            className={i === page ? "selected" : ""}
            onClick={() => open(i)}
          >
            {g.records[i]
              ? title
              : "· " + (i < 4 || g.balance === 2 ? where : "Sealed")}
          </button>
        ))}
        <small>{g.records.filter(Boolean).length} / 9　COPIES SAVED</small>
      </nav>
      <article>
        <button onClick={() => open(-2)}>Close [{keyLabel("KeyJ")}]</button>
        <small>
          24　DEC　　 /　　 {f ? f[0] : d === "A" ? "MAREN" : "ELLIS"}
        </small>
        <h2>{f ? f[1] : "Christmas watch"}</h2>
        {plate && (
          <img
            src={plate}
            alt="The three worlds of Gaia, with the Montane Ring between Atlas and twin-sun Akupara"
            style={{ width: "100%" }}
          />
        )}
        {(f ? f.slice(2) : log.slice().reverse()).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {page === (d === "A" ? 4 : 5) && (
          <div className="collect">
            {g.half[d] ? (
              <strong>✓ Relay key · {channels[frequency(g, d)]}</strong>
            ) : (
              <button onClick={() => send("takeHalf")}>
                Take the brass relay key
              </button>
            )}
          </div>
        )}
        {f && <small>Carbon copy filed for both crew</small>}
      </article>
    </section>
  );
}
export function FieldHUD({
  g,
  d,
  t,
  transmit,
  reduced,
  close,
}: {
  g: Game;
  d: Deck;
  t: number;
  transmit: boolean;
  reduced: boolean;
  close: () => void;
}) {
  const f = g.suit[d],
    { warm, r, q } = area(g, d),
    other = g.suit[d === "A" ? "B" : "A"];
  if (t - f.rescue < 3600)
    return (
      <div
        className={
          "lostIce " + (f.cause === "Hypothermia" ? "freeze" : "attack")
        }
      >
        {f.cause}　 /　 Lamp damaged
      </div>
    );
  return (
    <>
      <div
        className="exposure"
        style={{
          opacity: Math.max(0, 1 - f.heat / 65) * (reduced ? 0.1 : 0.34),
        }}
      />
      <div className="thermo">
        {warm
          ? "WARMING"
          : f.heat < 25
            ? "CRITICAL • FIND AN AMBER STOVE"
            : f.heat < 45
              ? "LOW HEAT • SEEK SHELTER"
              : "SUIT HEAT"}
        　{Math.ceil(f.heat)}%
        <span style={{ width: f.heat + "%" }} />
        LAMP {Math.ceil(f.battery)}% {f.damage > 0 ? "• DAMAGED" : ""}{" "}
        {f.crouch ? "• LOW" : "· " + keyLabel("KeyC") + " crouch"}
        <br />
        {f.distract + 16000 > t
          ? "HORN • Drawing it away"
          : f.attention > 0.08
            ? "BREAK SIGHT • Crouch behind cover"
            : f.torch
              ? keyLabel("KeyF") + " • Light on"
              : keyLabel("KeyF") + " • Light off"}
        <br />
        {other.attention > 0.08 ? "Partner being tracked" : "Partner clear"}
        <br />
        {other.distract + 38000 > t
          ? "Horn recharging"
          : keyLabel("Space") + " • Sound their horn"}
      </div>
      {!transmit && r >= 12 && r < 16 && (
        <div className="trail">
          Gangway · safe behind the rail
          <br />
          {f.torch
            ? "Its head turned. Kill the light and crouch behind cover."
            : f.crouch
              ? "Hidden. Walk quietly. Running draws it back."
              : "Try the lamp here. On the ice, a steady beam or running draws a charge."}
        </div>
      )}
      {!transmit && g.trailSeen[d] > 0 && t - g.trailSeen[d] < 9200 && (
        <div className="trail">
          JONAS / “Turn back.”
          <br />
          His boot prints keep going. The red cable disappears with them.
        </div>
      )}
      {!transmit && (f.vote || other.vote || t - g.expired < 5000) ? (
        <div className="pending">
          {g.voteUntil
            ? (f.vote
                ? (f.vote === 1 ? "Broadcast" : "Suppress") +
                  (other.vote
                    ? other.vote === f.vote
                      ? " agreed"
                      : " · conflict, one bearing leaks"
                    : " pending")
                : "Partner has voted") +
              " · " +
              seconds(g.voteUntil, g.suspended || t)
            : "Timed out · no signal sent"}{" "}
          {!!f.vote && <button onClick={() => send("undo")}>Undo</button>}
        </div>
      ) : null}
      {transmit && (
        <section className="transmit">
          <small>SURVEY 03　 /　 SHORTWAVE</small>
          <h2>Send the coordinates?</h2>
          <p>
            A full broadcast sends Gaia and the passage coordinates to the
            global fleet. Suppress both signals to seal Breach 04.
          </p>
          {found(g, d) && g.records[8] ? (
            <>
              <p>
                One vote expires after 60 seconds. Two lock after 8 seconds.
                Opposing votes leak one bearing. Undo before lock to reopen the
                vote.
              </p>
              <p aria-live="polite">
                {names[d]} ·{" "}
                {f.vote === 1
                  ? "Broadcast"
                  : f.vote === 2
                    ? "Suppress"
                    : "Undecided"}
                <br />
                {names[d === "A" ? "B" : "A"]} ·{" "}
                {other.vote
                  ? f.vote
                    ? other.vote === 1
                      ? "Broadcast"
                      : "Suppress"
                    : "Voted"
                  : "Waiting"}
              </p>
              {!!g.voteUntil ? (
                <p>
                  {f.vote && other.vote
                    ? (f.vote !== other.vote
                        ? "CONFLICT · one aerial live"
                        : "Agreed") + " · locks in "
                    : "Pending · expires in "}
                  {seconds(g.voteUntil, g.suspended || t)}
                </p>
              ) : g.expired ? (
                <p>Timed out. No signal sent.</p>
              ) : null}
              {f.vote ? (
                <button onClick={() => send("undo")}>Undo vote</button>
              ) : (
                <>
                  <button onClick={() => adjust("verdict", 1)}>
                    Broadcast Gaia to the fleet
                  </button>
                  <button onClick={() => adjust("verdict", 2)}>
                    Suppress signal and seal the Wall
                  </button>
                </>
              )}
            </>
          ) : (
            <p>
              Collect both shelter keys. Follow the cable and run Gaia together.
            </p>
          )}
          <button onClick={close}>Leave the radio</button>
        </section>
      )}
    </>
  );
}
