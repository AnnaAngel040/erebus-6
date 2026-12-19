import { type Deck, type Game } from "../../packages/game";
import { adjust } from "./net";
import { found, area } from "../../packages/field";
export const files = [
  [
    "Chart archive",
    "The erased coast",
    "A nautical chart with the first layer scraped off. In the raking light the old pencil marks come back. Each apparent dead end along the Wall has a depth sounding on the other side.",
    "Sentinel’s Gate. Leviathan’s Gate. Two routes, two survey crews, one set of names. I know the man who wrote the soundings. He taught me how to sharpen a pencil on a deck plate. — M.",
  ],
  [
    "Sample lab",
    "Warm water under the ice",
    "The core is still in its tube. Black peat, a shred of leaf, then a layer of sea salt. I turned the tube over. A little beetle crawled out of the peat.",
    "The label underneath ours says THOTH • ATLAS. Same bottle number, eleven years earlier. The shoreline in the sampling notes moved eighty miles between visits. — E.",
  ],
  [
    "Bridge",
    "Four Christmas dinners",
    "Galley account, 24 December. Two dinners for the bridge and engine watch. Two packed hot in vacuum tins, marked for hand delivery beyond the shelf.",
    "We pulled away from port with two people on board. The other meals have been ordered every Christmas since Survey 03 went missing.",
  ],
  [
    "Engineering",
    "A locked door at sea",
    "Printer roll in the maintenance cradle. At 23.38 the Directorate tested the remote locks. Eleven minutes later it asked for the air pressure at the other end of Breach 04.",
    "I know this circuit. It can read a sensor on a cable. Someone had to lay the cable first.",
  ],
  [
    "Bow shelter",
    "An unposted letter",
    "Maren. When the fog lifts, put a thumb over the pale sun. Look back for our moon. That thin crescent is the last thing you’ll recognise. The sun belongs to Atlas. The moon belongs to Earth.",
    "I left the receiver up on the ridge. Two copies of the tape, two aerials. Even one tape will reach the fleet. If you want proof, follow the red cable into the Wall opposite the weather post. — Jonas",
  ],
  [
    "Stern shelter",
    "A voice in the ice",
    "Tape 06. Long pauses, a kettle on a stove. Jonas whispers that he followed a signal back through Leviathan’s Gate. Someone had put a dinner tin out for him. Still hot.",
    "At the end of the tape I can hear myself asking him if he takes sugar. I have never met this man. His red cable disappears into the Wall across from the weather post. — Ellis",
  ],
  [
    "Bow weather post",
    "A third noon",
    "Three separate sets of noon readings. Earth in black ink. Atlas in red. A third line, in a child’s pencil, marked AKUPARA. Another sun. No moon. Each day lasts as long as ours.",
    "On the back, an old route across a second wall. A hand has drawn a mountain chain on its far side. The Montane Ring. The pencil line keeps going.",
  ],
  [
    "Stern weather post",
    "Beyond the mountains",
    "The reel is mostly wind. After a minute, a woman reports crossing the Montane Ring. Below her the ground spreads out forever. A waste of ash, a belt of forest, then a wall of heat.",
    "She calls it the Outer Wastes. She gives no bearing home. The last thing on the reel is the Christmas announcement from our ship.",
  ],
  [
    "Inside the Wall",
    "A roster sealed in ice",
    "There’s a mess table in here. The handles on both mugs are turned to the left. The same chip on the rim of each. I put one inside my coat and watched the other disappear.",
    "Jonas scratched this into the paint. ‘They let me send one message. I asked them to send help. They sent us again.’ Beneath it are the signatures of every winter crew back to Survey 03. Maren. Ellis. Maren. Ellis.",
  ],
];
function notes(g: Game, d: Deck) {
  return [
    "Christmas Eve. Two relief contractors on a survey ship. The samples were already labelled when we boarded. Someone expects to find something here.",
    ...(g.wake
      ? [
          "The shelf gave way after our readings went in. The doors locked from shore. Who was waiting for that sample?",
        ]
      : []),
    ...(g.comms
      ? [
          "We passed 90° south. The ship calls the gap Breach 04. Pressure is bleeding through it. My ears still hurt.",
        ]
      : []),
    ...(g.sun
      ? [
          "A second sun ahead. Our moon behind us. The Directorate chart calls the water between them Atlas.",
        ]
      : []),
    ...(g.leg
      ? [
          "Jonas was on Survey 03. He warned us about light. The tall birds on the ice went still when we flashed them. The barefoot people beside them never moved at all.",
        ]
      : []),
    ...(g.sealed
      ? [
          "The lamps and the radio disagree. The lower the Aether reading falls, the more familiar the voice sounds.",
        ]
      : []),
    ...(g.split
      ? [
          "We both walked off the same ship. Maren sees trees. Ellis sees a black gap in the cliffs. Our receivers are picking up two copies of a distress call.",
        ]
      : []),
    ...(g.outside[d]
      ? [
          "Field rule from Survey 03. Warm up by amber lamps. Walk with your light off near a Sentinel. If your partner is being followed, trigger their distant foghorn with Space.",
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
              : "· " + (i < 4 || g.balance === 3 ? where : "Sealed")}
          </button>
        ))}
        <small>{g.records.filter(Boolean).length} / 9　COPIES SAVED</small>
      </nav>
      <article>
        <button onClick={() => open(-2)}>Close　[J]</button>
        <small>
          24　DEC　　 /　　 {f ? f[0] : d === "A" ? "MAREN" : "ELLIS"}
        </small>
        <h2>{f ? f[1] : "Christmas watch"}</h2>
        {(f ? f.slice(2) : log.slice().reverse()).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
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
  close,
}: {
  g: Game;
  d: Deck;
  t: number;
  transmit: boolean;
  close: () => void;
}) {
  const f = g.suit[d],
    { warm } = area(g, d),
    other = g.suit[d === "A" ? "B" : "A"];
  if (t - f.rescue < 2350)
    return <div className="lostIce">{f.cause}　 /　 Back in shelter</div>;
  return (
    <>
      <div
        className="exposure"
        style={{ opacity: Math.max(0, 1 - f.heat / 65) }}
      />
      <div className="thermo">
        {warm ? "WARMING" : "SUIT HEAT"}　{Math.ceil(f.heat)}%
        <span style={{ width: f.heat + "%" }} />
        {f.distract + 16000 > t
          ? "HORN • Drawing it away"
          : f.attention > 0.08
            ? "IT HEARS YOU • Walk in the dark"
            : f.torch
              ? "F • Light on"
              : "F • Light off"}
        <br />
        {other.attention > 0.08 ? "Partner being tracked" : "Partner clear"}　
        {other.distract + 38000 > t
          ? "Horn recharging"
          : "Space • Sound their horn"}
      </div>
      {transmit && (
        <section className="transmit">
          <small>SURVEY 03　 /　 SHORTWAVE</small>
          <h2>Who gets the recording?</h2>
          <p>
            One broadcast is enough to reach the fishing fleet. Both tapes must
            be erased to keep this quiet.
          </p>
          {found(g, d) ? (
            <>
              <button
                onClick={() => {
                  adjust("verdict", 1);
                  close();
                }}
              >
                Broadcast to all ships
              </button>
              <button
                onClick={() => {
                  adjust("verdict", 2);
                  close();
                }}
              >
                Erase my copy
              </button>
            </>
          ) : (
            <p>Retrieve your tape from the first amber shelter.</p>
          )}
          <button onClick={close}>Leave the radio</button>
        </section>
      )}
    </>
  );
}
