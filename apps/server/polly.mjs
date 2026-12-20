// Build cache: no browser AWS credentials, no per-player speech charges.
import { PollyClient, SynthesizeSpeechCommand } from "@aws-sdk/client-polly";
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import { createHash } from "node:crypto";
const client = new PollyClient({});
await mkdir("build", { recursive: true });
const lines = JSON.parse(await readFile("packages/lines.json", "utf8"));
await mkdir("public/assets/voices", { recursive: true });
const voices = { "Cabin OS": "Amy", "Directorate–6": "Ruth" };
for (const [key, [actor, Text]] of Object.entries(lines)) {
  if (!Object.hasOwn(voices, actor)) continue;
  const input = {
    VoiceId: voices[actor],
    Text,
    Engine: "neural",
    OutputFormat: "pcm",
    SampleRate: "16000",
  };
  const hash = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const file = "public/assets/voices/" + key + ".wav",
    cache = "build/" + key + ".polly";
  if (
    (await readFile(cache, "utf8").catch(() => "")) === hash &&
    (await access(file).then(
      () => true,
      () => false,
    ))
  )
    continue;
  const { AudioStream } = await client.send(new SynthesizeSpeechCommand(input));
  const data = Buffer.from(await AudioStream.transformToByteArray());
  const header = Buffer.alloc(44);
  header.write("RIFF");
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(16000, 24);
  header.writeUInt32LE(32000, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  await writeFile(file, Buffer.concat([header, data]));
  await writeFile(cache, hash);
  console.log("Polly", key);
}
