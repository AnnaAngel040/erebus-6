import { useState } from "react";
const actions: Record<string, string> = {
  KeyW: "Forward",
  KeyS: "Back",
  KeyA: "Left",
  KeyD: "Right",
  ShiftLeft: "Run",
  KeyE: "Use",
  KeyF: "Lamp",
  KeyC: "Crouch",
  KeyJ: "Diary",
  KeyR: "Scope",
  Space: "Signal / mark",
  Tab: "Checklist",
  KeyT: "Talk",
  ArrowLeft: "Sight left",
  ArrowRight: "Sight right",
};
const prefs = {
  hud: 110,
  captions: 115,
  contrast: false,
  toggle: false,
  bindings: {} as Record<string, string>,
};
try {
  Object.assign(prefs, JSON.parse(localStorage.erebusAccess || "{}"));
} catch {}
function apply() {
  const el = document.documentElement;
  el.style.setProperty("--hud", String(prefs.hud / 100));
  el.style.setProperty("--captions", String(prefs.captions / 100));
  el.classList.toggle("contrast", prefs.contrast);
  localStorage.erebusAccess = JSON.stringify(prefs);
}
apply();
export const toggleCrouch = () => prefs.toggle;
export const codeFor = (e: KeyboardEvent) =>
  Object.keys(actions).find((k) => (prefs.bindings[k] || k) === e.code) ??
  (e.code in actions ? "" : e.code);
export const keyLabel = (key: string) =>
  (prefs.bindings[key] || key)
    .replace(/^Key|^Digit/g, "")
    .replace("ArrowLeft", "←")
    .replace("ArrowRight", "→")
    .replace("ArrowUp", "↑")
    .replace("ArrowDown", "↓")
    .replace("ShiftLeft", "Shift");
export function Access() {
  const [pick, P] = useState(""),
    [, render] = useState(0);
  function refresh() {
    apply();
    render((n) => n + 1);
  }
  return (
    <div className="access">
      {(["hud", "captions"] as const).map((k) => (
        <label key={k}>
          {k === "hud" ? "HUD" : "Captions"} {prefs[k]}%{" "}
          <input
            type="range"
            min="100"
            max="160"
            step="5"
            value={prefs[k]}
            onChange={(e) => {
              prefs[k] = +e.target.value;
              refresh();
            }}
          />
        </label>
      ))}
      {(["contrast", "toggle"] as const).map((k) => (
        <label key={k}>
          <input
            type="checkbox"
            checked={prefs[k]}
            onChange={() => {
              prefs[k] = !prefs[k];
              refresh();
            }}
          />
          {k === "contrast"
            ? "High contrast"
            : "Toggle crouch instead of holding"}
        </label>
      ))}
      <details>
        <summary>Change controls</summary>
        <div>
          {Object.entries(actions).map(([k, label]) => (
            <button
              key={k}
              onClick={() => P(k)}
              onBlur={() => P("")}
              onKeyDown={(e) => {
                if (
                  pick !== k ||
                  !/^(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down)|Shift(Left|Right)|Tab|Space)$/.test(
                    e.code,
                  )
                )
                  return;
                e.preventDefault();
                e.stopPropagation();
                const old = codeFor(e.nativeEvent);
                if (old in actions)
                  prefs.bindings[old] = prefs.bindings[k] || k;
                prefs.bindings[k] = e.code;
                P("");
                refresh();
              }}
            >
              {label} · {pick === k ? "Press key" : keyLabel(k)}
            </button>
          ))}
          <button
            onClick={() => {
              prefs.bindings = {};
              refresh();
            }}
          >
            Reset keys
          </button>
        </div>
      </details>
    </div>
  );
}
