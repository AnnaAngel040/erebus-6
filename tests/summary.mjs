// Summarize only the audit trail. Never export the room object or private seat tokens.
import { readFileSync } from "node:fs";
import { join } from "node:path";
const [port, code] = process.argv.slice(2);
if (!/^\d{2,5}$/.test(port) || !/^[A-Z2-9]{6}$/.test(code))
  throw Error("Usage · node tests/summary.mjs PORT ROOM");
const {
  room: { audit },
} = JSON.parse(
  readFileSync(
    join(process.env.EREBUS_STATE || "build/sessions-" + port, code + ".json"),
    "utf8",
  ),
);
const rows = new Map();
let last;
for (const x of audit) {
  const phase = x.phase;
  const row = rows.get(phase) || {
    phase,
    seconds: 0,
    longestGap: 0,
    failedA: 0,
    failedB: 0,
    hintsA: 0,
    hintsB: 0,
    signals: [],
    actions: [],
    rejoins: 0,
  };
  if (last) {
    const prev = rows.get(last.phase),
      gap = (x.time - last.time) / 1000;
    prev.seconds += gap;
    prev.longestGap = Math.max(prev.longestGap, gap);
  }
  if (x.reason) row["failed" + x.deck]++;
  else if (x.op === "hint") row["hints" + x.deck]++;
  else if (
    ["report", "knock", "signal", "say", "light", "radio"].includes(x.op)
  )
    row.signals.push(x.deck + "/" + x.op);
  else if (
    [
      "check",
      "transfer",
      "resetLine",
      "mark",
      "confirm",
      "board",
      "scan",
      "beam",
      "steer",
      "pump",
      "hatch",
      "takeHalf",
      "tune",
      "engage",
      "verdict",
      "undo",
    ].includes(x.op)
  )
    row.actions.push(x.deck + "/" + x.op);
  else if (x.op === "loaded" && phase !== "watch") row.rejoins++;
  last = x;
  rows.set(phase, row);
}
const rowsOut = [...rows.values()].map((r) => ({
  ...r,
  seconds: Math.round(r.seconds),
  longestGap: Math.round(r.longestGap),
}));
console.log(
  JSON.stringify(
    {
      events: audit.length,
      possiblyTruncated: audit.length >= 240,
      rows: rowsOut,
    },
    null,
    2,
  ),
);
