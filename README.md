# Beyond the Ice Wall • R/V Erebus–6

A browser co-op horror game for two players on Christmas Eve watch. Maren and Ellis have the whole ship to explore until both finish the midnight sample. Two people signed on. Someone has packed four dinners.

## Boarding

Host an expedition and copy the invitation. Ellis opens it on the same server and joins Deck B. Both crew members ready up, then Maren begins the watch. For a solo run choose Ellis before a guest occupies the second seat.

| Control | Action |
| --- | --- |
| WASD and left drag | Move and look around |
| Click or E | Use a nearby control or examine a file |
| Tab and J | Fold the clipboard or read the shared journal |
| R and Space at the mast scope | Raise the scope as Ellis and mark a centered target |
| F, C and left Shift | Toggle the lamp, hold to crouch or hold to sprint |
| Space | Ring the bell during rescue, wave after meeting or sound the horn across the other shore |
| Hold T or press Enter | Voice or typed radio after repair |
| F9 | Toggle active collision boxes. Red indicates doors, amber indicates cover and cyan indicates other solids |
| Esc | Menu |

## Voice and radio

Use headphones and allow microphone access on HTTPS or localhost. The room server relays short audio packets after intercom repair. It does not record them. Only the last five text entries persist in room state. Invitations give access to a seat. Share them with your intended partner only.

On AWS, Lambda can send typed dialogue and preset tank calls to Bedrock for the Azoth effect. Solo Ellis can also reply to typed dialogue. Live microphone samples stay out of the model. The local server uses deterministic interference and scripted solo actions. The [field guide](AUDIT.md) contains full spoilers.

## Run and share

Use Node 22.12+ and npm. In a fresh checkout run `npm ci`, `npm run build`, then `npm start`. Open http://127.0.0.1:4173. The server only serves the compiled client and the /wire socket. Restart after rebuilding. Rooms stay in memory until shutdown or expiry.

For different networks, install [cloudflared](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) on PATH or use the verified copy cached in this workspace. Run `npm run share` instead of start, or double-click **Play online.cmd** on Windows. This starts a separate local server on an assigned loopback port and publishes only that game through a temporary public URL. Keep the terminal open. Ctrl+C closes this session. Each new tunnel has its own URL and rooms. Neither the invite nor the URL is a permanent account. Use only test messages.

## Tests

See the [verification steps](AUDIT.md#how-to-test-the-build). The audit includes story spoilers. Run `npm run synth` for the client build and AWS template.

## AWS deployment

The tracked WAV files provide local playback. With AWS credentials, a configured region and permission for Polly synthesis, npm run polly renders the dialogue in packages/lines.json with neural Polly voices. The render cache lives in build. npm run deploy runs this step before publishing the audio to CloudFront. Choose a region that supports the selected voices and model. npm run synth does not call Polly.

Lambda calls Bedrock Converse with amazon.nova-micro-v1:0 by default. BEDROCK_MODEL_ID selects a different directly invokable foundation model during CDK synthesis. IAM grants InvokeModel on the selected model. Interference alternates over successive tank calls and typed messages. The lamp and authoritative tank remain independent of generated text. Invalid output, service errors and the 1.5 second budget use the deterministic fallback. Scripted crew actions remain authoritative for solo play.


Use credentials in your own shell for the intended AWS account and region. Run `npx cdk bootstrap` once for an unbootstrapped environment, then `npm run deploy`. Check the IAM changes. The Play output is the public CloudFront address. Deployment creates billable resources. Use an AWS budget and review traffic before sharing widely. Run `npx cdk destroy` when finished. Destruction removes the session table and deployed site.

The AWS stack publishes the Vite build to a private S3 bucket behind CloudFront. During deployment it injects the API Gateway WebSocket stage address into the index. Host, join and reconnect all travel over the game socket. Lambda validates commands, calculates the simulation and commits with conditional DynamoDB transactions. Sessions expire after two hours. No AWS keys go in the browser. The local server uses the same rules in memory. Voice packets bypass the transaction path, but each still uses API Gateway, a Lambda invocation and session reads. Test latency, cost and concurrency before using this for a crowd. The AWS stack requires separate live validation after deployment.

## Collaboration

- Visuals and sound live in apps/client. Deck.tsx manages input and camera, room.ts builds the geometry and instruments, audio.ts synthesizes effects and the holiday melody.
- Networking and state live in apps/server, packages/game.ts and infrastructure. Keep puzzle rules in packages so both server adapters share them. Add a regression test when changing the protocol.
- Original generated stills provide the lobby and optical views. The foreground 3D console, instruments and controls are procedural. Ship announcements and radio calls use offline Windows synthetic speech with Web Audio processing. The holiday theme uses the public-domain Jingle Bells melody with original Web Audio synthesis. IBM Plex Mono and Barlow Condensed are provided by Fontsource under the SIL Open Font License.

Read the [design audit](AUDIT.md) for the story references, spoiler guide and limitations. See [asset credits](ASSETS.md) for the CC0 prop and material sources.
