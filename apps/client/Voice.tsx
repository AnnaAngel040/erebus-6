import { codeFor, keyLabel } from "./Access";
import { useEffect, useState } from "react";
import { transmit } from "./net";
import { broadcast } from "./audio";
export function Voice({ paused }: { paused: boolean }) {
  const [status, S] = useState("");
  useEffect(() => {
    if (paused) return;
    let context: AudioContext | undefined,
      stream: MediaStream | undefined,
      pressed = false,
      pending = false,
      ended = false,
      end = 0;
    const receive = (e: Event) => {
      broadcast((e as CustomEvent).detail);
      if (!pressed) {
        S("Partner speaking");
        clearTimeout(end);
        end = window.setTimeout(() => {
          if (!pressed) S("");
        }, 360);
      }
    };
    function release() {
      pressed = false;
      stream?.getTracks().forEach((t) => t.stop());
      stream = undefined;
      if (context) {
        void context.close();
        context = undefined;
      }
      S("");
    }
    async function start(e: KeyboardEvent) {
      if (
        codeFor(e) !== "KeyT" ||
        e.target instanceof HTMLInputElement ||
        e.repeat ||
        pending ||
        pressed ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      pending = pressed = true;
      S("Requesting mic…");
      try {
        const ctx = new AudioContext();
        context = ctx;
        await ctx.resume();
        const audio = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: false,
        });
        if (ended || !pressed) {
          audio.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = audio;
        await ctx.audioWorklet.addModule("/ptt.js");
        if (!pressed || ended) return;
        const node = new AudioWorkletNode(ctx, "mic");
        node.port.onmessage = (e) => {
          if (pressed && !ended)
            transmit(
              btoa(String.fromCharCode(...new Uint8Array(e.data.buffer))),
            );
        };
        ctx
          .createMediaStreamSource(audio)
          .connect(node)
          .connect(ctx.destination);
        S("● Talking  •  Release T to mute");
      } catch {
        release();
        S("Mic unavailable  ·  Enter to type");
      } finally {
        pending = false;
      }
    }
    function up(e: KeyboardEvent) {
      if (codeFor(e) === "KeyT" && pressed) release();
    }
    window.addEventListener("intercom", receive);
    window.addEventListener("keydown", start);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    return () => {
      ended = true;
      clearTimeout(end);
      release();
      window.removeEventListener("intercom", receive);
      window.removeEventListener("keydown", start);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
    };
  }, [paused]);
  return (
    <span className="voice">
      {status || "Hold " + keyLabel("KeyT") + " to talk　·　Enter to type"}
    </span>
  );
}
