import { useEffect, useRef, useState } from "react";
import {
  type Game,
  type Deck,
  other,
  pad,
  star,
  route,
  pressure,
} from "../../packages/game";
import { checkSound } from "./audio";

export const directions = ["LEFT", "CENTER", "RIGHT"];
type Item = [string, boolean | number, string];
type Sheet = { key: string; title: string; items: Item[]; reading: string };

export function sheet(g: Game, d: Deck, t: number): Sheet {
  const b = d === "B",
    f = g.suit[d],
    p = other(d);
  if (!g.wake)
    return {
      key: "watch",
      title: "24 DEC   /   ROSS SHELF",
      items: [
        ["Read the card on the sample panel", g.card[d], "Card read"],
        [
          b
            ? "Optional • Dossier behind the diesel"
            : "Optional • Jonas’s locker in the mess",
          g.records[b ? 3 : 2],
          "File saved",
        ],
        ["Log a sample when ready", g.checked[d], "Sample logged"],
      ],
      reading:
        g.checked[d] && !g.checked[p]
          ? "Waiting for the other sample"
          : "Off watch until both samples arrive",
    };
  if (!g.comms) {
    const rings = g.knock
      ? Math.min(g.trunk, 1 + Math.floor((t - g.knock) / 490))
      : 0;
    return {
      key: "air",
      title: "01   /   GET ELLIS AIR",
      items: b
        ? [
            [
              "Ring vent " + g.trunk + " on the bell · Space",
              g.knock,
              "Signal sent",
            ],
            ["Wait for Maren to start the fan", g.clear, "Air clear"],
            ["Connect the green intercom socket", g.jack.B, "Line connected"],
          ]
        : [
            [
              "Match the vent to the bell count",
              g.knock && g.duct === g.trunk,
              "Vent matched",
            ],
            [
              "Use FAN to cut the heat and Christmas lights",
              g.power,
              "Power free",
            ],
            ["Press FAN again to clear Engineering", g.clear, "Air clear"],
            ["Connect the green intercom socket", g.jack.A, "Line connected"],
          ],
      reading: g.jack[d]
        ? "Waiting for the other line"
        : g.clear
          ? "Spare lead • on your panel"
          : g.fan
            ? "Extracting gas…"
            : b
              ? "Vent " + g.trunk + "   /   Space to repeat"
              : "Bell " +
                ("● ".repeat(Math.max(0, rings)) || "–") +
                "   Vent " +
                (g.duct || "–"),
    };
  }
  if (!g.shared)
    return {
      key: "sky",
      title: "02   /   TWO SKIES",
      items: [
        [
          b
            ? "Use mast scope by air panel · R"
            : "Listen for Ellis at the mast scope",
          g.moon || g.sun,
          "Scope active",
        ],
        [
          b
            ? "Centre the moon · Space to mark"
            : "Confirm moon on chart repeater",
          g.moon,
          "Moon marked",
        ],
        [
          b ? "Find and mark the pale sun" : "Watch for a second sun",
          g.sun,
          "Sun marked",
        ],
        ["Open the hidden passage on the chart", g.board[d], "Chart accepted"],
      ],
      reading: b
        ? "Drag scope to turn • Space to mark"
        : "Ellis is taking readings • Explore freely",
    };
  if (!g.met)
    return {
      key: "meet",
      title: "MIDSHIP   /   DOOR OPEN",
      items: [
        [
          "Follow the green stairs to midship",
          g.pose[d][1] >= 8 && g.pose[d][1] <= 16,
          "At landing",
        ],
        [
          "Meet " + (b ? "Maren" : "Ellis") + " at containment",
          g.met,
          "Together",
        ],
      ],
      reading: "Archive and sample lab open",
    };
  if (!g.leg) {
    const r = route(g),
      tape = t - g.met < 18000;
    return {
      key: "gate",
      title: "03   /   SENTINEL’S GATE",
      items: [
        ["Listen to Survey 03 on the way to the bridge", !tape, "Log complete"],
        [
          b ? "Cut engines at the right helm" : "Wait for the engines to stop",
          g.drift,
          "Engines off",
        ],
        [
          b ? "Flash once to see the rocks" : "Scan for the bird on left radar",
          b ? g.beam : g.scan,
          "Contact",
        ],
        [
          b ? "Steer clear of bird and rock" : "Send the bird’s position",
          b ? g.leg : g.report,
          "Reported",
        ],
      ],
      reading: tape
        ? "SURVEY 03   /   PLAYING"
        : t - g.crash < 3000
          ? "Impact • Restart crossing"
          : b
            ? "Rock " +
              (g.beam ? directions[r.rock] : "–") +
              " / Bird " +
              (g.report ? directions[r.bird] : "–")
            : g.scan
              ? "Bird " + directions[r.bird]
              : g.drift
                ? "Radar cooling • Scan after a moment"
                : "Listen for the engine cut",
    };
  }
  if (!g.sealed)
    return {
      key: "shock",
      title: "04   /   AETHER 21%",
      items: [
        ["Maren • Stay on the bridge", g.pose.A[1] < 4, "Bridge"],
        [
          "Ellis • Downstairs, behind the diesel",
          g.pose.B[1] >= 20,
          "Engineering",
        ],
      ],
      reading: "Pressure leak • Azoth rising",
    };
  if (g.balance < 2) {
    const { tank, call } = pressure(g);
    return {
      key: "pressure" + g.balance,
      title: "04   /   PRESSURE   " + (g.balance + 1) + " OF 2",
      items: [
        [
          b ? "Listen to Maren’s call" : "Call Ellis on the pressure panel",
          g.radio,
          "Call sent",
        ],
        [
          b ? "Check the hardwired lamp" : "Flash the wired lamp",
          g.light,
          "Lamp on",
        ],
        [
          b ? "Compare • Match or Mismatch" : "Let Ellis compare call and lamp",
          g.verified,
          "Checked",
        ],
        [
          b ? "Open valve under the light" : "Wait for the lit tank to drain",
          false,
          "Safe",
        ],
      ],
      reading:
        g.fault && !g.radio
          ? g.fault
          : b
            ? "Call " +
              (g.radio ? call + 1 : "–") +
              " / Lamp " +
              (g.light ? tank + 1 : "–")
            : "High pressure • Tank " + (tank + 1),
    };
  }
  if (!g.outside[d])
    return {
      key: "exit",
      title: "GROUNDED   /   AETHER 12%",
      items: [
        [
          "Return to your midship airlock",
          g.pose[d][1] >= 8 && g.pose[d][1] <= 16,
          "On landing",
        ],
        ["Open the green exit", g.hatch[d], "Door open"],
        ["Descend the gangway", g.outside[d], "Outside"],
      ],
      reading: "Exterior pressure equalized",
    };
  return {
    key: "shore",
    title: b ? "LEVIATHAN’S GATE" : "THOTH   /   SENTINEL MARSH",
    items: [
      ["Read the first amber shelter log", g.records[b ? 5 : 4], "Half signal"],
      [
        "Optional • Investigate the weather post",
        g.records[b ? 7 : 6],
        "Log saved",
      ],
      [
        "Follow red cable into the Wall • Copy Gaia",
        g.records[8],
        "Gaia copied",
      ],
      ["Decide at the ridge transmitter", f.vote, "Signal set"],
    ],
    reading: f.vote
      ? "Waiting for partner"
      : g.records[8]
        ? "Return to the mast with the red light"
        : g.records[b ? 5 : 4] && !g.records[b ? 4 : 5]
          ? "Partner needs the other signal"
          : "Stoves restore heat • Stay low",
  };
}
export function Clipboard({
  g,
  d,
  t,
  modal,
}: {
  g: Game;
  d: Deck;
  t: number;
  modal: boolean;
}) {
  const [open, setOpen] = useState(true);
  const form = sheet(g, d, t);
  const previous = useRef(form);
  const [checks, update] = useState<{ line: string; until: number }[]>([]);
  useEffect(() => {
    const before = previous.current;
    previous.current = form;
    if (before.key !== form.key) return;
    const added = form.items.filter(
      (item, i) => item[1] && !before.items[i][1],
    );
    if (!added.length) {
      if (form.items.some((item, i) => !item[1] && before.items[i][1]))
        update((old) =>
          old.filter(
            (c) => !form.items.some((item) => !item[1] && item[2] === c.line),
          ),
        );
      return;
    }
    checkSound();
    update((old) => [
      ...old.filter(
        (c) => c.until > t && !added.some((item) => item[2] === c.line),
      ),
      ...added.map((item) => ({ line: item[2], until: t + 2000 })),
    ]);
  }, [form, t]);
  useEffect(() => {
    function toggle(e: KeyboardEvent) {
      if (
        e.key !== "Tab" ||
        modal ||
        e.target instanceof HTMLInputElement ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey
      )
        return;
      e.preventDefault();
      if (!e.repeat) setOpen((v) => !v);
    }
    window.addEventListener("keydown", toggle);
    return () => window.removeEventListener("keydown", toggle);
  }, [modal]);
  const watch = form.key === "watch";
  return (
    <>
      <aside
        className={
          "clipboard " + (watch ? "holiday " : "") + (open ? "" : "folded")
        }
        aria-label="Watch checklist"
      >
        <button
          className="binder"
          aria-expanded={open}
          onClick={(e) => {
            e.currentTarget.blur();
            setOpen(!open);
          }}
        >
          {open
            ? watch
              ? "CHRISTMAS EVE WATCH"
              : form.key === "shore"
                ? "FIELD NOTES"
                : "EMERGENCY PROCEDURE"
            : "CHECKLIST"}
          <kbd>Tab</kbd>
        </button>
        {open && (
          <>
            <strong>{form.title}</strong>
            <ol>
              {form.items.map(([label, done], i) => (
                <li key={form.key + i} className={done ? "checked" : ""}>
                  <i>{done ? "✓" : ""}</i>
                  <span>{label}</span>
                </li>
              ))}
            </ol>
            <div className="reading">{form.reading}</div>
          </>
        )}
      </aside>
      <div className="confirm" role="status">
        {checks
          .filter((c) => c.until > t)
          .map((c) => (
            <div key={c.line + c.until}>✓ {c.line}</div>
          ))}
      </div>
    </>
  );
}
