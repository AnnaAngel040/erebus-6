import { useEffect, useRef, useState } from "react";
import {
  type Game,
  type Deck,
  other,
  stable,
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
    p = other(d);
  if (g.outside[d]) {
    const f = g.suit[d];
    return {
      key: "shore",
      title: b ? "LEVIATHAN’S GATE" : "THOTH   /   THE MOVING COAST",
      items: [
        [
          "Read the tape at the first amber shelter",
          g.records[b ? 5 : 4],
          "Tape copied",
        ],
        [
          "Read the weather log if you can",
          g.records[b ? 7 : 6],
          "Log recovered",
        ],
        [
          "Follow the red cable into the Wall if you dare",
          g.records[8],
          "Roster copied",
        ],
        ["Reach the radio mast and choose", f.vote, "Radio set"],
      ],
      reading: f.vote
        ? "Waiting for the other transmission"
        : "Warm up at lamps • Walk in the dark",
    };
  }
  if (!g.wake)
    return {
      key: "watch",
      title: "24 DEC  /  MIDNIGHT SHIFT",
      items: [
        [
          b ? "Take the Engineering watch" : "Take the bridge watch",
          true,
          "On watch",
        ],
        ["Read the card on the sample panel", g.card[d], "Card read"],
        [
          b
            ? "Optional • Read the roll behind the diesel"
            : "Optional • Check the galley slip by the tree",
          g.records[b ? 3 : 2],
          "Watch notes",
        ],
        ["Run sample when ready to leave", g.checked[d], "Sample logged"],
      ],
      reading:
        g.checked[d] && !g.checked[p]
          ? "Waiting for the other sample"
          : "R/V EREBUS–6    •    ROSS ICE SHELF",
    };
  if (!g.reveal || t < g.reveal) {
    const rings = g.knock
      ? Math.max(0, Math.min(g.trunk, 1 + Math.floor((t - g.knock) / 490)))
      : 0;
    const air = g.fan && !g.clear;
    return {
      key: "air",
      title: "01  /  RESTORE ENGINEERING AIR",
      items: [
        b
          ? [
              "Ring the bell for Vent " + g.trunk + " [Space]",
              g.knock,
              "Bell sent",
            ]
          : [
              "Count bell rings and match the vent #",
              g.knock && g.duct === g.trunk,
              "Vent matched",
            ],
        b
          ? ["Wait for the bridge to start the fan", g.fan, "Fan running"]
          : [
              "Cut cabin lights & heat to free power",
              g.power,
              "Cabin power off",
            ],
        [
          b
            ? "Hold airflow in green with your partner"
            : "Start exhaust fan & hold airflow in green",
          g.clear,
          "Air restored",
        ],
        ["Repair intercom · match green jack #", g.comms, "Intercom restored"],
      ],
      reading: g.comms
        ? "LINE OPEN   ·   HOLD T TO TALK"
        : g.clear
          ? !g.cord[d]
            ? "Cable locker   /   Midship stairs"
            : "Your jack " +
              (g.jack[d] || "–") +
              "  ·  Partner " +
              (g.jack[p] || "–") +
              "  ·  Return to desk"
          : air
            ? "Clean air " +
              Math.floor(g.purge) +
              "%  ·  You " +
              (stable(g, d) ? "✓" : "–") +
              "   Partner " +
              (stable(g, p) ? "✓" : "–")
            : b
              ? t - g.reply < 3000
                ? "Bridge requests another ring  ·  Space"
                : "Bell  /  " + g.trunk + " rings   ·   Space to repeat"
              : g.power
                ? "CABIN OFF  /  FAN POWER READY"
                : "Bell " +
                  ("● ".repeat(rings) || "–") +
                  "  Vent " +
                  (g.duct || "–") +
                  "  ·  Space asks again",
    };
  }
  if (!g.shared)
    return {
      key: "course",
      title: "02  /  FIND OUR POSITION",
      items: b
        ? [
            ["Use the mast scope to mark the Moon", g.moon, "Moon marked"],
            ["Mark the Sun through the scope", g.sun, "Sun marked"],
            [
              "Give both numbers to A to lock the course",
              g.fix,
              "Course locked",
            ],
          ]
        : [
            [
              "Ask B for the Moon and Sun readings",
              g.moon && g.sun,
              "Readings ready",
            ],
            [
              "Use the pencil note to set the course",
              g.moon && g.sun && g.course === g.axis,
              "Course set",
            ],
            ["Lock the course to reveal the map", g.fix, "Course locked"],
          ],
      reading: b
        ? "Moon " +
          (g.moon ? pad(star(g, false)) : "–") +
          "   /   Sun " +
          (g.sun ? pad(star(g, true)) : "–")
        : "Compass broken  ·  Course " + pad(g.course),
    };
  if (!g.met)
    return {
      key: "meet",
      title: "03  /  CONTAINMENT OPEN",
      items: [
        [
          "Leave your station",
          b ? g.pose.B[1] < 21 : g.pose.A[1] > 4,
          "On stairs",
        ],
        [
          "Take the stairs to midship",
          g.pose[d][1] >= 8 && g.pose[d][1] <= 16,
          "Midship",
        ],
        [
          "Meet " + (b ? "Maren" : "Ellis") + " at the steel door",
          g.met,
          "Reunited",
        ],
      ],
      reading: "BOTH CREW • MIDSHIP",
    };
  const cleared = g.leg > 0 && t - g.legAt < 2000;
  if (g.leg < 2 || cleared) {
    const n = g.leg + Number(!cleared);
    const r = route(g);
    return {
      key: "ice" + n,
      title: "03  /  CROSS THE ICE   " + n + " OF 2",
      items: b
        ? [
            [
              "Cut engines at the right station",
              cleared || g.drift,
              "Engines off",
            ],
            [
              "Flash the spotlight once to find the rock",
              cleared || g.beam,
              "Rock spotted",
            ],
            [
              "Check A’s warning and steer through the open path",
              cleared,
              "Passage clear",
            ],
          ]
        : [
            [
              "Wait for B to cut the engines",
              cleared || g.drift,
              "Engines off",
            ],
            [
              "Scan for the creature at the left station",
              cleared || g.scan,
              "Creature found",
            ],
            [
              "Send its location to B and cross safely",
              cleared,
              "Passage clear",
            ],
          ],
      reading:
        g.leg === 1 && !cleared && t - g.legAt < 9000
          ? "SURVEY 03  /  TAPE PLAYING"
          : cleared
            ? "SHIP CLEAR   /   " + n + " OF 2"
            : t - g.crash < 3000
              ? "Impact  ·  Engines restarted"
              : b
                ? "Rock " +
                  (g.beam ? directions[r.rock] : "–") +
                  "  /  Creature " +
                  (g.report ? directions[r.bird] : "–")
                : g.scan
                  ? "Creature " +
                    directions[r.bird] +
                    (g.report ? "  ·  SENT" : "  ·  NOT SENT")
                  : g.drift
                    ? t - g.drift > 1200
                      ? "Scanner ready"
                      : "Cooling scanner…"
                    : "Scanner blocked by engine heat",
    };
  }
  if (!g.sealed)
    return {
      key: "shock",
      title: "04  /  AETHER 21% — AZOTH RISING",
      items: [
        ["Check the pressure alarm", true, "Shockwave"],
        ["Maren • Stay on the bridge", g.pose.A[1] < 4, "On bridge"],
        ["Ellis • Go downstairs to the tanks", g.sealed, "Sealed"],
      ],
      reading: "BALLAST PIPE RUPTURE",
    };
  if (g.balance === 3 && t - g.balanceAt > 2000)
    return {
      key: "exit",
      title: "GROUNDED  /  OUTSIDE BREACH 04",
      items: [
        [
          "Return to the midship airlock",
          g.hatch[d] || (g.pose[d][1] >= 8 && g.pose[d][1] <= 16),
          "Landing",
        ],
        ["Open main deck exit", g.hatch[d], "Hatch open"],
        [
          "Descend the " + (b ? "stern" : "bow") + " gangway",
          g.outside[d],
          "Outside",
        ],
      ],
      reading: "AETHER 12%   /   PRESSURE EQUALIZED",
    };
  const done = g.balance === 3 || (g.balance > 0 && t - g.balanceAt < 2000);
  const n = g.balance + Number(!done);
  const { tank, call } = pressure(g);
  return {
    key: "hull" + n,
    title: "04  /  BALANCE THE SHIP   " + n + " OF 3",
    items: [
      [
        b
          ? "Receive A’s tank number on the intercom"
          : "Send the high pressure tank number to B",
        done || g.radio,
        b ? "Call received" : "Call sent",
      ],
      [
        b
          ? "Look for A’s wired light"
          : "Flash the wired light to confirm the tank",
        done || g.light,
        "Light on",
      ],
      [
        b
          ? "Compare call & light · Match or Mismatch"
          : "Have B check if the call was altered",
        done || g.verified,
        "Signal verified",
      ],
      [
        b
          ? "Drain the tank under the lit lamp"
          : "Keep watch while B drains the lit tank",
        done,
        g.balance === 3 ? "Hull stable" : "Tank safe",
      ],
    ],
    reading: done
      ? n === 3
        ? "HULL STABLE   /   WATCH COMPLETE"
        : "PRESSURE SAFE"
      : g.fault && !g.radio
        ? g.fault
        : b
          ? "Call " +
            (g.radio ? call + 1 : "–") +
            "  /  Light " +
            (g.light ? tank + 1 : "–")
          : "High pressure  /  Tank " + (tank + 1),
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
