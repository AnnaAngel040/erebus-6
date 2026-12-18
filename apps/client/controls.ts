import {
  failed,
  other,
  route,
  pressure,
  type Game,
  type Deck,
} from "../../packages/game";
import { directions } from "./Clipboard";

export function control(g: Game, d: Deck, t: number, id: string): string {
  const b = d === "B",
    nav = g.reveal && t >= g.reveal,
    station =
      ["scan", "report", "drift", "beam"].includes(id) || id.startsWith("lane");
  if (!id) return "";
  if (id === "log") return "[Click] Watch log — read the last entry";
  if (station) {
    const left = id === "scan" || id === "report",
      i = Number(id[4]);
    if (!g.shared) return "Bridge stations — sealed until the map opens";
    if (b === left)
      return (
        "Partner’s controls — your station is on the " + (b ? "right" : "left")
      );
    if (g.balance === 3) return "Hull stable — all three tanks safe";
    if (t - Math.max(g.legAt, g.balanceAt) < 2000)
      return "Section clear — resetting controls";
    const { tank } = pressure(g);
    let label = "";
    if (g.leg === 3) {
      if (id === "scan")
        label = g.radio
          ? "Intercom — sent tank " + (tank + 1)
          : "[Click] Intercom — send tank " + (tank + 1) + " to B";
      if (id === "report")
        label = !g.radio
          ? "Wired light — send the call first"
          : g.light
            ? "Wired light — tank " + (tank + 1)
            : "[Click] Wired light — show B the real tank number";
      if (id === "drift" || id === "beam")
        label = g.verified
          ? "Light verified — use the lit tank"
          : !g.light
            ? "Compare — waiting for A’s wired light"
            : id === "drift"
              ? "[Click] Match — choose if the numbers agree"
              : "[Click] Mismatch — choose if the numbers differ";
      if (id.startsWith("lane"))
        label = g.verified
          ? "[Click] Drain tank " + (i + 1) + " — use the lit lamp"
          : "Tank " + (i + 1) + " — verify the call first";
    } else {
      if (id === "scan")
        label = g.scan
          ? "Creature — " + directions[route(g).bird]
          : !g.drift
            ? "Scanner — B must cut engines first"
            : t - g.drift <= 1200
              ? "Scanner — engine heat fading"
              : "[Click] Scan ice — locate the creature";
      if (id === "report")
        label = g.report
          ? "Creature location sent"
          : g.scan
            ? "[Click] Send location — mark the danger for B"
            : "Send location — scan the ice first";
      if (id === "drift")
        label = g.drift
          ? t - g.drift > 1200
            ? "Engines off — scanner ready"
            : "Engines off — scanner cooling"
          : "[Click] Cut engines — clear heat from A’s scanner";
      if (id === "beam")
        label = !g.drift
          ? "Spotlight — cut engines first"
          : g.beam
            ? "[Click] Flash again — risk attracting the creature • rock " +
              directions[route(g).rock]
            : "[Click] Flash spotlight once — reveal the rock";
      if (id.startsWith("lane"))
        label =
          !g.report || !g.beam
            ? "Steering — needs the rock and creature locations"
            : "[Click] Steer " + directions[i] + " — avoid both hazards";
    }
    const [x, z] = g.pose[d];
    if (Math.hypot(x - (b ? 2.11 : -2.11), z + 0.5) > 2.05)
      return "Walk closer to the " + (b ? "right" : "left") + " station [WASD]";
    return label;
  }
  if (id === "phone")
    return g.comms
      ? "[Hold T] Intercom — talk to your partner"
      : "Intercom — torn cable";
  if (g.shared)
    return "Main console — use the " + (b ? "right" : "left") + " station";
  if (id === "note") return "[Click] Pencil note — how to calculate the course";
  if (id === "cord")
    return g.cord[d]
      ? "Cable collected — right-click for desk"
      : !g.clear
        ? "Spare cable — locked until the air clears"
        : g.pose[d][0] < -2.1
          ? "[Click / E] Take spare cable — repair the intercom"
          : "Spare cable — walk left to reach it [A]";
  if (id.startsWith("jack")) {
    const n = Number(id[4]);
    if (g.comms) return "Intercom restored — hold T to talk";
    if (!g.cord[d]) return "Jack " + n + " — spare cable in the left cabinet";
    if (n === failed(g, d)) return "Red jack " + n + " — damaged";
    return (
      "[Click] Green jack " +
      n +
      " — match partner’s number (" +
      (g.jack[other(d)] || "unplugged") +
      ")"
    );
  }
  if (id === "meter") return "[Click] Airflow gauge — move closer";
  if (id === "knock" || (id === "duct" && b))
    return g.fan
      ? "Bell disconnected — fan running"
      : "[Click / Space] Ring bell — signal vent " + g.trunk;
  if (id === "duct")
    return g.power
      ? "Vent " + g.duct + " locked"
      : "[Click / scroll] Vent " + (g.duct || "–") + " — match the bell count";
  if (id === "transfer")
    return g.fan
      ? "Exhaust fan running"
      : g.power
        ? "[Click] Route power to fan — start clearing the gas"
        : "[Click] Cut cabin lights and heating — free power for fan";
  if (id === "trim")
    return !g.fan
      ? "Airflow dial — fan off"
      : g.clear
        ? "Airflow — air safe"
        : "[Drag / scroll] Airflow dial — hold needle in green";
  if (id === "screen" && !nav) return "Air system — live readings";
  if (!nav) return "Navigation — offline until intercom repair";
  if (g.fix) return "Course locked — opening map";
  if (b) return "[Click / R] Open scope — mark Moon and Sun";
  if (id === "lock") return "[Click] Lock course — reveal the map";
  if (id === "helm") return "[Drag / scroll] Course — set the calculated angle";
  return "[Click] Course — read the pencil note";
}
