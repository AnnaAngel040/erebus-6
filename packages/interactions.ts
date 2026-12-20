import {
  availablePower,
  atPanel,
  type Game,
  type Deck,
  type Action,
  names,
  other,
  USE_RANGE,
  frequency,
  diff,
  star,
} from "./game";
import { near } from "./ship";
import { canInspect, found, vaultReady } from "./field";
import { camps, sign, exitZ } from "./terrain";

export function phase(g: Game) {
  if (!g.start) return "lobby";
  if (g.intro) return "archive";
  if (g.end) return "ending";
  if (!g.wake) return "watch";
  if (!g.comms) return "air";
  if (!g.shared) return g.chart ? "chart" : "scope";
  if (!g.met) return "reunion";
  if (!g.leg) return "gate";
  if (g.balance < 2) return g.balance ? "interference" : "pressure";
  if (g.records[8]) return "vote";
  if (vaultReady(g)) return "observatory";
  return "shores";
}
export const seconds = (until: number, t: number) =>
  Math.max(0, Math.ceil((until - t) / 1000)) + "s";
export const distanceReason = "Move closer";
export function blocked(g: Game, d: Deck, a: Action, t: number): string {
  const p = other(d),
    b = d === "B",
    op = a.op,
    v = a.value,
    reach = (x: number, z: number) => near(g, d, x, z, USE_RANGE);
  if (
    [
      "ready",
      "loaded",
      "solo",
      "start",
      "tick",
      "leave",
      "replay",
      "pose",
      "azimuth",
      "slide",
      "skipIntro",
    ].includes(op)
  )
    return "";
  if (!g.start || g.intro) return "Finish the archive first";
  if (!g.loaded[d]) return "Preparing your deck";
  if (g.suspended || !g.online[p] || !g.loaded[p])
    return "Waiting for " + names[p];
  if (g.end) return "Signal locked";
  if (g.suit[d].rescue && t - g.suit[d].rescue < 3600)
    return "Recovering at shelter";
  if (g.wake && t - g.wake < 3200) return "Regaining consciousness";
  switch (op) {
    case "lamp":
      return g.suit[d].battery ? "" : "Battery empty • warm up beside a stove";
    case "card":
    case "check":
      if (!atPanel(g, d)) return distanceReason;
      if (op === "card") return "";
      return g.wake
        ? "Midnight watch closed"
        : !g.card[d]
          ? "Read Jonas’s card first"
          : g.checked[d]
            ? "Sample already logged"
            : "";
    case "log":
      return reach(1.14, 11.97) ? "" : distanceReason;
    case "inspect":
      if (v === undefined || v > 8) return "Missing file";
      if (v > 0 && v < 4 && !g.comms)
        return "Cabinet locked until the intercom is back";
      if (v === 8 && !vaultReady(g)) return "Both crews need their relay keys";
      return canInspect(g, d, v) ? "" : distanceReason;
    case "takeHalf":
      return !found(g, d)
        ? "Read the shelter log"
        : g.half[d]
          ? "Relay key already fitted"
          : !canInspect(g, d, b ? 5 : 4)
            ? "Return to the first shelter"
            : "";
    case "signal":
      return !g.half[d]
        ? "Collect your relay key"
        : g.signal[d]
          ? "Partner has your signal"
          : "";
    case "tune":
    case "engage":
      if (!vaultReady(g)) return "Collect both relay keys";
      if (!canInspect(g, d, 8)) return "Move closer to the observatory";
      if (op === "tune")
        return g.tuned[d]
          ? "Already tuned"
          : v !== frequency(g, p)
            ? "No carrier • ask for " + names[p] + "’s symbol"
            : "";
      return !g.tuned.A || !g.tuned.B
        ? "Both receivers must be tuned"
        : g.engaged[d]
          ? "Control already engaged"
          : "";
    case "verdict": {
      const [x, z] = camps(d)[2];
      return g.suit[d].vote
        ? "Undo your pending vote first"
        : !g.records[8]
          ? "Run the observatory model first"
          : !reach(sign(d) * x, exitZ(d) + z)
            ? "Move closer to the ridge radio"
            : "";
    }
    case "undo":
      return !g.suit[d].vote
        ? "No pending vote"
        : t >= g.voteUntil
          ? "Signal locked"
          : "";
    case "decoy":
      return !g.split
        ? "Both crew must reach the shore"
        : g.suit[p].distract && t - g.suit[p].distract < 38000
          ? "Horn recharges in " + seconds(g.suit[p].distract + 38000, t)
          : "";
    case "hatch":
      return g.hatch[d]
        ? "Hatch open"
        : g.balance !== 2
          ? "Sealed until the pressure is stable"
          : !reach(sign(d) * 1.5, exitZ(d))
            ? distanceReason
            : "";
    case "hint":
      return !g.wake || g.comms ? "No active emergency" : "";
    case "knock":
      return !g.wake
        ? "Emergency bell on standby"
        : g.fan
          ? "Gas extraction started"
          : b && t - g.knock <= 2250
            ? "Bell still ringing"
            : !b && t - g.reply <= 2000
              ? "Repeat signal sent"
              : "";
    case "duct":
    case "heating":
    case "festive":
    case "transfer":
      if (b) return "Maren controls power";
      if (!g.wake) return "Emergency system on standby";
      if (g.fan) return "Fan already running";
      if (!atPanel(g, d)) return distanceReason;
      if (op === "festive" || op === "heating")
        return g[op] ? "Breaker already off" : "";
      if (op === "transfer") {
        if (!g.knock) return "Need Ellis’s bell signal";
        if (!g.duct || g.duct !== g.trunk)
          return "No air path • listen to the bell again";
        if (availablePower(g) < 70)
          return (
            "Fan needs " +
            (70 - availablePower(g)) +
            " kW more • overload reset"
          );
      }
      return "";
    case "resetLine":
      return !b
        ? "Ellis controls the intercom"
        : g.comms
          ? "Intercom is live"
          : !g.clear
            ? "Wait for the gas to clear"
            : !atPanel(g, d)
              ? distanceReason
              : "";
    case "mark":
    case "confirm":
      if (!g.comms) return "Restore the intercom first";
      if (g.reveal > t) return "Scope starting • " + seconds(g.reveal, t);
      if (g.fix) return "Sightings confirmed";
      if (op === "confirm")
        return b
          ? "Maren confirms the chart"
          : !reach(0, -0.64)
            ? distanceReason
            : !g.sun || !g.moon
              ? "Need both sightings from Ellis"
              : "";
      if (!b) return "Ellis operates the mast";
      if (!reach(-3.62, 22.52)) return distanceReason;
      if (
        (g.sun && Math.abs(diff(v ?? g.azimuth, star(g, true))) <= 2) ||
        (g.moon && Math.abs(diff(v ?? g.azimuth, star(g, false))) <= 2)
      )
        return "Sight already logged";
      return "";
    case "board":
      return !g.chart || t < g.chart
        ? "Confirm both sightings first"
        : g.board[d]
          ? "Chart already signed"
          : "";
    case "drift":
    case "scan":
    case "beam":
    case "report":
    case "steer": {
      if (!g.met) return "Meet at containment first";
      if (g.leg) return "Crossing complete";
      if (t - g.met < 18000)
        return "Survey 03 tape • " + seconds(g.met + 18000, t);
      const radar = op === "scan" || op === "report";
      if (b === radar)
        return radar ? "Maren operates radar" : "Ellis has the helm";
      if (!reach(b ? 3.21 : -3.1, -0.64)) return distanceReason;
      if (op === "drift") return g.drift ? "Engines stopped" : "";
      if (!g.drift) return "Ellis must cut the engines";
      if (op === "scan")
        return g.scan
          ? "Scan complete"
          : t - g.drift <= 1200
            ? "Radar cooling • " + seconds(g.drift + 1200, t)
            : "";
      if (op === "beam")
        return g.beam && t - g.beam >= 2400 ? "Rock sighting saved" : "";
      if (!g.scan) return "Maren needs a radar scan";
      if (op === "report") return g.report ? "Bearing already reported" : "";
      return g.beam ? "" : "Flash the spotlight once";
    }
    case "radio":
    case "light":
    case "pump":
      if (!g.leg) return "Pressure normal";
      if (!g.sealed)
        return "Ellis must reach Engineering • Maren stays on bridge";
      if (g.balance >= 2) return "Tanks stable";
      if ((op === "pump") !== b)
        return b
          ? "Maren operates the bridge panel"
          : "Ellis operates the valves";
      if (b ? !reach(-2.2, 25.55) || g.pose.B[1] <= 25.9 : !reach(1.52, -0.64))
        return distanceReason;
      if (t < g.setback)
        return "Relief valve open • retry in " + seconds(g.setback, t);
      if (t < Math.max(g.balanceAt, g.legAt) + 2000)
        return (
          "Pressure settling • " +
          seconds(Math.max(g.balanceAt, g.legAt) + 2000, t)
        );
      if (op === "radio") return g.radio ? "Call transmitted" : "";
      if (!g.radio) return "Waiting for Maren’s call";
      return op === "light"
        ? g.light
          ? "Lamp is on"
          : ""
        : !g.light
          ? "Waiting for the wired light"
          : "";
    case "say":
      return !g.comms
        ? "Restore the intercom first"
        : t - (g.chat.filter((m) => m.deck === d).at(-1)?.time ?? 0) <= 450
          ? "Radio busy • try again"
          : "";
    default:
      return "";
  }
}
export function result(g: Game, d: Deck, a: Action, t: number) {
  const labels: Record<string, string> = {
    check: "Sample logged",
    knock: d === "B" ? "Bell rung" : "Asked for repeat",
    duct: "Vent " + g.duct,
    heating: "Heating off",
    festive: "Music and lights off",
    transfer: "Extraction started",
    resetLine: "Intercom restored",
    confirm: "Sightings confirmed",
    mark: "Sight saved",
    board: "Chart signed",
    drift: "Engines stopped",
    scan: "Radar contact",
    report: "Bearing reported",
    beam: "Rock sighted",
    steer: "Channel clear",
    radio: "Call sent",
    light: "Lamp on",
    pump: "Tank drained",
    hatch: "Hatch open",
    takeHalf: "Relay key collected",
    signal: "Symbol sent",
    tune: "Carrier locked",
    engage: "Lever engaged",
    decoy: "Horn sounded",
    undo: "Vote withdrawn",
    verdict: "Vote pending",
    lamp: g.suit[d].torch ? "Lamp on" : "Lamp off",
    wave: "Signalled partner",
  };
  if (a.op === "beam" && g.attack === t)
    return "Light held too long • cut engines again";
  if (a.op === "steer" && g.crash === t)
    return "Impact • cut engines and scan again";
  if (a.op === "pump" && g.faultAt === t)
    return "Wrong tank • 5s pressure reset";
  if (a.op === "mark" && g.scopeMiss === t)
    return "Center the target before marking";
  return labels[a.op] || "";
}
