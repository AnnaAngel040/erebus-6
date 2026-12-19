import { other, pressure, type Game, type Deck } from "../../packages/game";
export function control(g: Game, d: Deck, t: number, id: string) {
  if (!id) return "";
  const b = d === "B",
    n = Number(id.at(-1));
  if (id === "card") return "[Click] Christmas card • read the message";
  if (id === "log") return "[Click] Read the midnight watch log";
  if (id.startsWith("hatch"))
    return g.hatch[d]
      ? "Hatch open • walk down the ramp"
      : g.balance === 2
        ? "[Click] Open the weather deck hatch"
        : "Exit sealed • sub-zero transit";
  if (id === "check")
    return g.checked[d]
      ? "Sample logged"
      : "[Click] Run the midnight sample check";
  if (g.comms && id === "note") return "[E] Read Jonas’s sky notes";
  if (!g.wake) return "Night watch • systems normal";
  if (id === "knock") return "[Space] Ring the emergency bell";
  if (id === "duct") return "[Click] Select vent • match the bell count";
  if (id === "transfer")
    return g.fan ? "Fan running" : "[Click] Start exhaust fan • needs 70 kW";
  if (id === "festive")
    return g.festive
      ? "Christmas lights off"
      : "[Click] Cut Christmas lights and music • free 15 kW";
  if (id === "heating")
    return g.heating ? "Heating off" : "[Click] Cut cabin heating • free 45 kW";
  if (id === "resetLine")
    return g.comms
      ? "Intercom restored"
      : g.clear
        ? "[Click] Pull lever to restore the intercom"
        : "Reset locked until air clears";
  if (id === "confirm")
    return g.fix
      ? "Sights confirmed"
      : g.moon && g.sun
        ? "[Click] Confirm both sights • reveal the chart"
        : "Waiting for mast readings";
  if (id === "scope") return "[Click / R] Raise the mast scope";
  if (["radio", "light"].includes(id) || id.startsWith("tank")) {
    if (!g.sealed) return "Ballast control • no local alarm";
    if (g.balance === 2) return "Tanks stable • both exits unlocked";
    if (id === "radio")
      return "[Click] Call Ellis • tank " + (pressure(g).tank + 1);
    if (id === "light") return "[Click] Flash the independent tank lamp";
    if (id.startsWith("tank"))
      return g.light
        ? "[Click] Open valve " + (n + 1) + " • drain the lit tank"
        : "Valve " + (n + 1) + " • wait for the wired light";
  }
  if (!g.met || g.leg === 1) return "Crossing controls offline";
  if (g.met && !g.leg && t - g.met < 18000) return "Survey 03 • tape playing";
  if (id.startsWith("lane"))
    return (
      "[Click] Steer " +
      ["left", "center", "right"][n] +
      " • avoid both hazards"
    );
  return (
    (
      {
        scan: "[Click] Scan for the Sentinel after engines cool",
        report: "[Click] Send the creature’s position",
        drift: "[Click] Cut engines • clear radar interference",
        beam: "[Click] Flash once to reveal the rock",
      } as Record<string, string>
    )[id] || ""
  );
}
