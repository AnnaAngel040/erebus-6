import {
  failed,
  other,
  pressure,
  type Game,
  type Deck,
} from "../../packages/game";
export function control(g: Game, d: Deck, t: number, id: string) {
  if (!id) return "";
  const b = d === "B",
    n = Number(id.at(-1));
  if (id === "card") return "[Click] Christmas card • read the message";
  if (id === "log") return "[Click] Read the midnight watch log";
  if (id.startsWith("hatch"))
    return g.hatch[d]
      ? "Hatch open • walk down the ramp"
      : g.balance === 3
        ? "[Click] Open the weather deck hatch"
        : "Exit sealed • sub-zero transit";
  if (id === "check")
    return g.checked[d]
      ? "Sample logged"
      : "[Click] Run the midnight sample check";
  if (id.startsWith("cord"))
    return g.clear
      ? g.cord[d]
        ? "Cable collected"
        : "[Click / E] Take a spare intercom cable"
      : "Spare cable locker";
  if (id === "note") return "[Click] Read Jonas’s course calculation";
  if (!g.wake) return "Night watch • systems normal";
  if (id === "knock") return "[Space] Ring the emergency bell";
  if (id === "trim")
    return g.clear ? "Air safe" : "[Drag / scroll] Airflow • hold in green";
  if (id === "duct") return "[Click] Select vent • match the bell count";
  if (id === "transfer")
    return g.fan
      ? "Fan running"
      : g.power
        ? "[Click] Route power to fan"
        : "[Click] Cut cabin heat and lights";
  if (id.startsWith("jack"))
    return !g.cord[d]
      ? "Jack " + n + " • cable locker in midship"
      : failed(g, d) === n
        ? "Broken jack " + n
        : "[Click] Green jack " + n + " • partner " + (g.jack[other(d)] || "–");
  if (id === "scope") return "[Click / R] Raise the mast scope";
  if (id === "helm") return "[Drag / scroll] Set the course using Jonas’s note";
  if (id === "lock") return "[Click] Lock course • reveal the map";
  if (
    ["radio", "light", "match", "mismatch"].includes(id) ||
    id.startsWith("tank")
  ) {
    if (!g.sealed) return "Ballast control • no local alarm";
    if (g.balance === 3) return "Tanks stable • both exits unlocked";
    if (id === "radio")
      return "[Click] Call Ellis • tank " + (pressure(g).tank + 1);
    if (id === "light") return "[Click] Flash the independent tank lamp";
    if (id.startsWith("tank"))
      return "[Click] Open valve " + (n + 1) + " • drain the lit tank";
    return id === "match"
      ? "[Click] Match • call and lamp agree"
      : "[Click] Mismatch • call and lamp differ";
  }
  if (!g.met || g.leg === 2) return "Crossing controls offline";
  if (g.leg === 1 && t - g.legAt < 9000) return "Survey 03 • tape playing";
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
