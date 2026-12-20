import {
  type Op,
  type Game,
  type Deck,
  pressure,
  USE_RANGE,
} from "../../packages/game";
import { blocked, seconds } from "../../packages/interactions";
import { keyLabel } from "./Access";
import { files } from "./Journal";
export function target(g: Game, d: Deck, t: number, id: string, dist: number) {
  const b = d === "B",
    n = Number(id.at(-1)),
    file = id.startsWith("file");
  const titles: Partial<Record<Op, string>> = {
    card: "Read Jonas’s card",
    log: "Read the midnight log",
    check: "Log midnight sample",
    hatch: "Open weather hatch",
    knock: b ? "Ring emergency bell" : "Ask for another ring",
    duct: "Select next vent",
    heating: "Disconnect heating · 45 kW",
    festive: "Cut lights and music · 15 kW",
    transfer: "Start exhaust · 70 kW",
    resetLine: "Reconnect intercom",
    confirm: "Confirm mast sightings",
    drift: "Cut engines",
    beam: "Flash spotlight once",
    scan: "Scan for movement",
    report: "Report bird bearing",
    steer: "Steer " + ["left", "center", "right"][n],
    radio: "Call Ellis" + (g.sealed ? " · tank " + (pressure(g).tank + 1) : ""),
    light: "Pulse the wired lamp",
    pump: "Open valve " + (n + 1),
    inspect: n === 8 ? "Operate Gaia model" : "Read " + files[n]?.[1],
  };
  const op = (
    file
      ? "inspect"
      : id.startsWith("tank")
        ? "pump"
        : id.startsWith("lane")
          ? "steer"
          : id.startsWith("hatch")
            ? "hatch"
            : id === "duct" && b
              ? "knock"
              : id
  ) as Op;
  const label =
    titles[op] ||
    (
      {
        scope: "Raise mast scope",
        mast: "Open ridge radio",
        note: "Read survey note",
      } as Record<string, string>
    )[id] ||
    "Examine";
  let reason = "";
  if (dist > USE_RANGE) reason = "Move closer";
  else if (op === "hatch" && id !== "hatch" + d)
    reason = "Use your own deck’s hatch";
  else if (id === "scope")
    reason = !b
      ? "Ellis operates the scope"
      : g.fix
        ? "Sightings complete"
        : !g.comms
          ? "Restore intercom first"
          : g.reveal > t
            ? "Mast starting · " + seconds(g.reveal, t)
            : "";
  else if (id === "mast") reason = !g.outside[d] ? "Leave the ship first" : "";
  else if (id === "note") reason = g.comms ? "" : "Restore intercom first";
  else if (!titles[op]) reason = "Control offline";
  else reason = blocked(g, d, { op, value: n }, t);
  return {
    op,
    n,
    reason,
    tip: id
      ? "[" +
        keyLabel("KeyE") +
        " / Click] " +
        label +
        " · " +
        dist.toFixed(1) +
        " m / " +
        USE_RANGE +
        " m" +
        (reason ? " · " + reason : "")
      : "",
  };
}
