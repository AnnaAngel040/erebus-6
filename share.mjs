import { fork, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const tool = fileURLToPath(
  new URL("../../work/cloudflared.exe", import.meta.url),
);
const cached = process.platform === "win32" && existsSync(tool);
if (
  cached &&
  createHash("sha256").update(readFileSync(tool)).digest("hex") !==
    "6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264"
)
  throw Error("Unexpected Cloudflare executable. Install cloudflared on PATH.");
const server = fork("apps/server/local.ts", [], {
  execArgv: ["--import", "tsx"],
  env: { ...process.env, PORT: "0" },
});
let tunnel;
server.once("message", (port) => {
  if (!Number.isInteger(port)) throw Error("Invalid listening port");
  tunnel = spawn(
    cached ? tool : "cloudflared",
    [
      "tunnel",
      "--no-autoupdate",
      "--protocol",
      "http2",
      "--url",
      "http://127.0.0.1:" + port,
    ],
    { windowsHide: true },
  );
  tunnel.stderr.on("data", (data) => {
    const url = String(data).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (url)
      console.log(
        "\nPlay here → " +
          url[0] +
          "\nKeep this window open. Press Ctrl+C to end the playtest.\n",
      );
    else if (String(data).includes(" ERR ")) console.error(String(data));
  });
  tunnel.on("error", () => {
    console.error("Install cloudflared and try again.");
    server.kill();
  });
  tunnel.on("exit", () => server.kill());
});
server.on("exit", () => tunnel?.kill());
process.on("SIGINT", () => {
  tunnel?.kill();
  server.kill();
});
