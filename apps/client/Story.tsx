import { useEffect, useRef } from "react";
import lines from "../../packages/lines.json";
import type { Game, Deck } from "../../packages/game";
import { speak, stopSpeech } from "./audio";

export function Story({ g, d, t }: { g: Game; d: Deck; t: number }) {
  type Line = keyof typeof lines;
  const played = useRef("");
  const cues: [number, Line, number][] = [];
  function add(at: number, id: Line, offset = 0, duration = 5000) {
    if (at && t >= at + offset) cues.push([at + offset, id, duration]);
  }
  add(g.start, "holiday", 100, 5700);
  add(g.start, "maren", 5900);
  add(g.start, "ellis", 10900);
  add(g.sampleDue, "shelf", 0);
  add(g.sampleDue, "lock", 4900);
  add(g.wake, "seal", 2900);
  add(g.wake, d === "B" ? "breath" : "rescue", 7300);
  if (d === "B") add(g.awake, "air");
  if (d === "A") add(g.clear, "cable");
  add(g.comms, "fault");
  add(g.comms, "siphon", 4300, 5500);
  add(g.comms, "pull", 9900, 8200);
  add(g.sun, "sun", 0, 5500);
  add(g.fix, "gate");
  add(g.fix, "jonas", 3350, 5600);
  add(g.met, "meet");
  add(g.met, "meet2", 4650);
  if (g.leg === 1) {
    add(g.legAt, "tape", 0, 4900);
    add(g.legAt, "reaction", 4900, 4100);
  }
  if (g.leg === 2) {
    add(g.legAt, "shock", 0, 4800);
    add(g.legAt, "rush", 4800, 5900);
  }
  if (g.sealed) add(Math.max(g.sealed, g.legAt + 10700), "lamp", 0, 5700);
  if (g.balance === 3) add(g.balanceAt, "ground", 0, 7300);
  add(g.split, "trees", 0, 5400);
  add(g.split, "cliffs", 5500, 5300);
  add(g.records[0], "chartroom", 0, 6200);
  add(g.records[1], "core", 0, 5200);
  add(g.records[d === "A" ? 4 : 5], "echo", 400, 7200);
  add(g.records[d === "A" ? 6 : 7], "sundial", 150, 6500);
  add(g.records[8], "roster", 0, 5300);
  add(g.end, "signal", 0, 4800);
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
  if (!active) return null;
  return (
    <div className="dialogue">
      <b>{lines[id][0]}</b>
      {lines[id][1]}
    </div>
  );
}
