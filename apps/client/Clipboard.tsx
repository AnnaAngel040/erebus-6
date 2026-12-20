import { send } from "./net";
import { names } from "../../packages/game";
import { seconds } from "../../packages/interactions";
import { keyLabel, codeFor } from "./Access";
import { useEffect, useRef, useState } from "react";
import {
  availablePower,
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
      title: "24 DEC / ROSS SHELF",
      items: [
        ["Read Jonas’s Christmas card", g.card[d], "Card read"],
        b
          ? ["Optional • Read the log at midship", g.logged, "Lock order found"]
          : [
              "Optional • Check Jonas’s locker in the mess",
              g.records[0],
              "Dispatch found",
            ],
        ["Log the midnight sample when ready", g.checked[d], "Sample logged"],
      ],
      reading: g.checked[d]
        ? g.checked[p]
          ? "Sample analysis · " + seconds(g.sampleDue + 9800, t)
          : "Waiting for " + names[p] + "’s sample"
        : "No rush • Explore the ship",
    };
  if (!g.comms)
    return {
      key: "air",
      title: "GET ELLIS AIR",
      items: b
        ? [
            ["Signal the leaking vent to Maren", g.knock, "Signal sent"],
            ["Wait for clean air", g.clear, "Air clear"],
            ["Restore the intercom", g.comms, "Intercom live"],
          ]
        : [
            [
              "Identify the leaking vent",
              g.knock && g.duct === g.trunk,
              "Vent matched",
            ],
            [
              "Free at least 70 kW for extraction",
              availablePower(g) >= 70,
              "Power available",
            ],
            ["Extract the gas", g.clear, "Air clear"],
          ],
      reading: g.clear
        ? "Ellis • reset the intercom"
        : g.fan
          ? "Clearing gas • " + seconds(g.fan + 4000, t)
          : b
            ? "Leak in vent " +
              g.trunk +
              " · " +
              keyLabel("Space") +
              " bell" +
              (g.reply > g.knock ? " · Repeat requested" : "")
            : "Bell " +
              (g.knock
                ? "● ".repeat(
                    Math.min(
                      g.trunk,
                      1 + Math.max(0, Math.floor((t - g.knock) / 560)),
                    ),
                  )
                : "–") +
              " / " +
              availablePower(g) +
              " kW free · fan 70 kW",
    };
  if (!g.shared)
    return {
      key: "sky",
      title: "TWO SKIES",
      items: [
        [
          b
            ? "Raise mast scope by bell · " + keyLabel("KeyR")
            : "Watch Ellis’s sights on the centre screen",
          g.moon || g.sun,
          "First sight",
        ],
        [
          b
            ? "Centre Moon and Sun · " + keyLabel("Space")
            : "Wait for Moon and Sun marks",
          g.sun && g.moon,
          "Both marked",
        ],
        [
          b
            ? "Let Maren confirm the sights"
            : "Click CONFIRM SIGHTS on chart panel",
          g.fix,
          "Sights confirmed",
        ],
        ["Review the hidden chart", g.board[d], "Accepted"],
      ],
      reading: g.fix
        ? "Passage chart recovered"
        : g.sun && g.moon
          ? "Ellis ready · Maren to confirm"
          : (g.moon ? "Moon " + pad(star(g, false)) : "Moon —") +
            " / " +
            (g.sun ? "Sun " + pad(star(g, true)) : "Sun —"),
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
      tape = g.met + 18000;
    return {
      key: "gate",
      title: "03 / SENTINEL’S GATE",
      items: [
        ["Listen on the way to the bridge", t >= tape, "Tape complete"],
        [
          b
            ? "Find the rocks from the right helm"
            : "Track the bird on the left radar",
          b ? g.beam : g.scan,
          "Contact",
        ],
        [
          b
            ? "Steer clear of both hazards"
            : g.solo
              ? "Send Ellis the bearing"
              : "Help Ellis find a clear passage",
          b ? g.leg : g.solo ? g.report : g.leg,
          "Reported",
        ],
      ],
      reading:
        t < tape
          ? "Survey 03 tape · " + seconds(tape, t)
          : t - g.crash < 3000
            ? "Impact · restart crossing"
            : !g.drift
              ? "Engines masking radar"
              : b
                ? "Rock " +
                  (g.beam ? directions[r.rock] : "–") +
                  (g.report
                    ? " · Maren reports bird " + directions[r.bird]
                    : " · Awaiting bearing")
                : g.scan
                  ? "Bird " +
                    directions[r.bird] +
                    (g.report ? " · Report sent" : "")
                  : t <= g.drift + 1200
                    ? "Radar cooling · " + seconds(g.drift + 1200, t)
                    : "Radar ready",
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
    const { tank } = pressure(g);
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
          b ? "Drain the threatened tank" : "Wait for Ellis to drain the tank",
          false,
          "Safe",
        ],
      ],
      reading:
        t < g.setback
          ? "Relief valve open · retry in " + seconds(g.setback, t)
          : g.fault && !g.radio
            ? g.fault
            : b
              ? g.balance
                ? "Listen carefully. Check the wiring."
                : "Check call and lamp together"
              : "High pressure · tank " + (tank + 1),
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
      ["Retrieve a relay key at the first shelter", g.half[d], "Relay key"],
      [
        "Optional • Investigate the weather post",
        g.records[b ? 7 : 6],
        "Log saved",
      ],
      ["Follow red cable · run Gaia together", g.records[8], "Gaia copied"],
      ["Decide at the ridge transmitter", f.vote, "Signal set"],
    ],
    reading: f.vote
      ? "Waiting for partner"
      : g.records[8]
        ? "Return to the mast with the red light"
        : g.half[d] && !g.half[p]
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
  useEffect(() => {
    const before = previous.current;
    previous.current = form;
    if (
      before.key === form.key &&
      form.items.some((it, i) => it[1] && !before.items[i]?.[1])
    )
      checkSound();
  }, [form]);
  const hints =
    d === "A"
      ? [
          "The bell still carries through the steel. Count the strikes.",
          "Check what each breaker costs. The fan draws from the same supply.",
          "Match the dial to the bell count. Cut music and heating, then start the fan.",
        ]
      : [
          "The intercom is dead. Look for the brass bell.",
          "The number of strikes gives Maren the vent number.",
          "Press " +
            keyLabel("Space") +
            " to ring the vent number. Reset the intercom when the air clears.",
        ];
  useEffect(() => {
    function toggle(e: KeyboardEvent) {
      if (
        codeFor(e) !== "Tab" ||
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
          <kbd>{keyLabel("Tab")}</kbd>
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
            <div className="reading" aria-live="polite">
              {form.reading}
            </div>
            {form.key === "air" && !g.fan && (
              <div className="aid">
                {hints[g.hints[d] - 1]}
                {g.hints[d] < 3 && (
                  <button onClick={() => send("hint")}>
                    Field hint · {g.hints[d] + 1}/3
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </aside>
    </>
  );
}
