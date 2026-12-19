# Beyond the Ice Wall • R/V Erebus–6

A desktop co-op horror game. Maren and Ellis are research contractors on Christmas Eve watch. The vessel has a wheelhouse, two stair runs, midship passage, machinery bay, a chart archive, a wet lab, two weather decks, and routes onto the ice. Both players move in the same coordinate system. A second player can join from a different network via a public deployment or temporary tunnel.

## Boarding

Host an expedition and copy the invite for Ellis, or choose Solo before the second seat is occupied. Both crew ready up. Maren begins the watch. The Christmas watch lasts as long as you need. Both sample checks start the incident after the opening dialogue. The blackout places the crew at their emergency stations. From there every deck change is on foot.

WASD moves, Shift runs, drag looks around, right-click faces the current destination, and holding G follows the route on foot. Release G to stop. Click or aim and press E for a control. Drag or scroll on dials. Tab folds the checklist. Escape opens settings. The game clock continues. Refresh the same tab to reclaim a seat.

## Voice and radio

Hold T to speak after repairing the intercom. Press Enter to type. Use headphones. Browser microphone access requires HTTPS or localhost. Audio passes through the room server in short packets without recording or end-to-end encryption. Only the last five typed messages are retained in the game state. Invitations, message content and test voice should be treated as private only to the extent you trust the server and guest. Never put secrets in chat.

The Lambda deployment sends Maren’s typed and quick-call dialogue to Bedrock during the pressure emergency. In solo, Bedrock can also answer earlier typed dialogue as Ellis. Live microphone audio never goes to the model. The local server uses authored speech, deterministic interference and a scripted crew partner. The game is playable offline on localhost without AWS.

<details><summary>Playtest guide • spoilers</summary>

1. Read the card and press SAMPLE on the power cabinet or engine panel. After the hull shudder, Ellis rings the bell with Space. Maren matches the count on the vent control and clicks the fan switch twice to cut cabin power and start extraction. Keep both airflow needles green, readjusting at halfway.
2. Each player goes to the locker on their side of the closed midship door and collects a cable. Return to your original panel. Use a jack number that works for both.
3. Ellis uses R at the observation shaft. Drag or use arrows and press Space on each target. Tell Maren both numbers. Maren uses the chart table note, subtracts 180 from the Moon, adds the Sun and divides by two. Set the dial and lock. Both players release the containment door on the map and meet in midship.
4. Go to the bridge. Ellis cuts engines and flashes the spotlight once. After the engine heat fades Maren scans and sends the Sentinel position. Ellis chooses the remaining lane. There is no crossing timer. Flashing the light twice in quick succession attracts a strike.
5. Maren stays at hull pressure. Ellis goes down both flights and around the engine to the tank wall. When the door slams shut Maren calls and lights the independent lamp. Ellis compares the call with the lamp, selects Match or Mismatch and opens the indicated red valve within the 90-second safety window. Repeat for three tanks.
6. Return to the two green midship hatches and click each door. Walk across the deck and down each ramp. Listen for the split transmission as you leave the ship. Use J for the shared case files and diary. F operates your lamp.
7. Each crew member needs a recording from their first amber shelter. Approach the front of the shelter and examine the clipboard. Amber stations restore warmth. Stay quiet in the open, turn off the lamp and use rocks for cover. Press Space to sound a distant horn for the other player. If caught or frozen, you return to shelter with the files intact.
8. Investigate the second post and follow the red line across the shelf and into the Wall for additional evidence. Get back to the mast, examine the radio and decide who should hear your tape. Each choice is personal. One surviving copy is enough to transmit. Collect all nine files in co-op to hear the complete account. Both select Replay to start again. The emergency procedures and cartography are fictional.

</details>

## Run and share

Use Node 22.12+ and npm. In a fresh checkout run `npm ci`, `npm run build`, then `npm start`. Open http://127.0.0.1:4173. The server only serves the compiled client and the /wire socket. Restart after rebuilding. Rooms stay in memory until shutdown or expiry.

For different networks, install [cloudflared](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) on PATH or use the verified copy cached in this workspace. Run `npm run share` instead of start, or double-click **Play online.cmd** on Windows. This starts a separate local server on an assigned loopback port and publishes only that game through a temporary public URL. Keep the terminal open. Ctrl+C closes this session. Each new tunnel has its own URL and rooms. Neither the invite nor the URL is a permanent account. Use only test messages.

## Tests

- `npm test` checks seat ownership, airflow interlocks, seat recovery, voice routing, course calculations, ice crossings and pressure failures.
- `node tests/play.mjs` runs two Chrome contexts with simulated microphones against the running server. Pass an HTTPS base URL as the first argument to test a public deployment. Chrome must be installed. Screenshots go to test-results.
- `npm run synth` builds the client and produces the AWS CloudFormation template in cdk.out.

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
