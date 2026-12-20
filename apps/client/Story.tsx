import { useEffect, useRef } from "react";
import lines from "../../packages/lines.json";
import type { Game, Deck } from "../../packages/game";
import { reply } from "../../packages/field";
import { speak, stopSpeech } from "./audio";

export function Story({ g, d, t }: { g: Game; d: Deck; t: number }) {
  type Line = keyof typeof lines;
  const played = useRef("");
  const cues: [number, Line, number][] = [];
  function add(at: number, id: Line, offset = 0, duration = 5000) {
    if (at && t >= at + offset) cues.push([at + offset, id, duration]);
  }
  add(g.watchAt || g.start, "holiday", 100, 5700);
  add(g.sampleDue, "shelf", 0);
  add(g.sampleDue, "lock", 4900);
  add(g.wake, "seal", 2900);
  add(g.wake, d === "B" ? "breath" : "rescue", 7300);
  if (d === "B") add(g.awake, "air");
  if (d === "A") add(g.clear, "cable");
  add(g.comms, "fault");
  add(g.comms, "siphon", 4300, 5500);
  add(g.comms, "pull", 9900, 8200);
  add(g.sun, "sun", 0, 4250);
  add(g.chart, "gate");
  add(g.chart, "jonas", 3350, 5600);
  add(g.met, "meet", 0, 2400);
  add(g.met, "meet2", 2400, 5300);
  add(g.met, "tape", 7800, 6500);
  add(g.firstFlash, "kill", 50, 1930);
  add(g.firstFlash, "why", 1990, 1410);
  add(g.firstFlash, "reaction", 3400, 4410);
  if (g.leg === 1) {
    const impact = Math.max(g.firstFlash + 7810, g.legAt);
    add(impact, "shock", 0, 4800);
    add(impact, "rush", 4800, 5900);
  }
  if (g.sealed)
    add(
      Math.max(g.sealed, g.legAt + 10700, g.firstFlash + 18510),
      "lamp",
      0,
      5700,
    );
  if (g.balance === 2) {
    add(g.balanceAt, "ground", 0, 8830);
    add(g.balanceAt, "leave", 8900, 5840);
  }
  add(g.split, "trees", 0, 5400);
  add(g.split, "cliffs", 5500, 9100);
  add(g.records[1], "chartroom", 0, 6200);
  add(g.records[2], "core", 0, 5200);
  add(
    g.records[d === "A" ? 4 : 5],
    d === "A" ? "shelterA" : "shelterB",
    400,
    7200,
  );
  add(
    g.records[d === "A" ? 6 : 7],
    d === "A" ? "sundial" : "bleed",
    150,
    d === "A" ? 6500 : 10200,
  );
  if (g.records[8] && t - g.records[8] < 18600) cues.length = 0;
  add(g.records[8], "jonasFinal", 0, 18600);
  if (g.contradiction && t - g.contradiction < 7800 && !g.end) {
    cues.length = 0;
    add(g.contradiction, "azoth", 0, 2260);
    add(g.contradiction, "deny", 2350, 2530);
    add(g.contradiction, "who", 5860, 1940);
  }
  if (g.end) cues.length = 0;
  add(g.end, reply(g), 0, 4800);
  const [at, id, length] = cues.sort((a, b) => b[0] - a[0])[0] || [
    0,
    "holiday",
    0,
  ];
  const active =
    t - at < length &&
    (!g.wake || t - g.wake > 2800) &&
    (!g.end || t < g.end + 5000);
  useEffect(() => {
    if (active && played.current !== id + at) {
      played.current = id + at;
      speak(id, length);
    } else if (!active) stopSpeech();
  }, [active, id, at, length]);
  useEffect(() => stopSpeech, []);
  if (g.end && t - g.end >= 4800) {
    const outcome = reply(g),
      age = t - g.end;
    const [who, line, drop] = {
      sealedReply: [
        "Breach control",
        "Pumps stopped. The loss has levelled off.",
        0,
      ],
      splitReply: [
        "Trawler · Kala",
        "One faint position. Altering course south.",
        4,
      ],
      openReply: [
        "Fleet command",
        "Nine files authenticated. All ships hold at sixty south. Keep the passage clear.",
        2,
      ],
      fleetReply: [
        "Fleet command",
        "Coordinates received. Three ships have turned for the breach. Erebus, guide us in.",
        8,
      ],
    }[outcome] as [string, string, number];
    const level = 12 - Math.round(Math.min(1, (age - 4800) / 5200) * drop);
    return (
      <section className="aftermath">
        <div>
          <small>
            D–6　/　BREACH 04　/　{drop ? "LOSING AETHER" : "SEALED"}
          </small>
          <h2>EARTH　{level}%</h2>
          <meter min={0} max={12} value={level} low={7} optimum={12} />
          <p>
            <b>{who}</b>　{line}
          </p>
          {age > 8500 && (
            <p>
              {d === "A"
                ? "Maren rubs the salt from the photograph. There’s a wet thumbprint on Jonas’s side of the glass."
                : "Ellis cuts the intercom wire. Maren’s voice keeps coming through the loose end."}
            </p>
          )}
          {age > 11300 && (
            <p>
              <b>{d === "A" ? "Ellis" : "Maren"}</b>　
              {d === "A"
                ? "Keep talking to me. I need to know which one is you."
                : "Four plates, Ellis. You and me. Who else came home?"}
            </p>
          )}
        </div>
      </section>
    );
  }
  if (!active) return null;
  return (
    <div className="dialogue" data-actor={lines[id][0]} aria-live="polite">
      <b>{lines[id][0]}</b>
      {id === "azoth" ? g.firstCall || lines[id][1] : lines[id][1]}
    </div>
  );
}
