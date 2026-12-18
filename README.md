# R/V Erebus–6 • Night Watch

A two-player maritime horror game for desktop browsers. The opening starts on Christmas Eve and ends with a sealed bridge, a contaminated engineering compartment and a missing intercom. The current build includes the rescue and celestial navigation and a three-channel marsh crossing. Solo play is deferred.

## Play together

Use Chrome or Edge with WebGL 2 and sound enabled. Choose **Host Expedition**, send the invitation to your partner and wait for them to connect to Deck B. A six-character room code works too. Both players select **I’m ready** before Deck A can begin. Anyone holding the invitation can claim the second seat until it fills.

Both players click through each story beat. Drag to look, use WASD to walk, and drag knobs or scroll over them. Click levers and sockets. Right-click to return to the workbench. Escape opens preferences while the session continues. Refresh in the same tab to reclaim your seat. If you lose the tab and its private token, start a new room.

## Voice and privacy

After the intercom is patched, hold T to transmit. Grant microphone access when prompted and hold T again if necessary. Release T or switch away from the window to stop the capture. Headphones help. Press Enter for the text fallback. A browser requires HTTPS or localhost for microphone access.

The game relays mono audio in 100 ms chunks over its existing WebSocket to the other occupied seat. This avoids a separate peer-to-peer connection. Audio passes through the server and is not end-to-end encrypted. The application does not record voice or add it to saved room state. It keeps the last five typed messages in the session. Never enable request-body logging for the voice route. On the shared bridge, the other operator’s avatar follows their movement. Space waves. No webcam is used.

<details>
<summary>Walkthrough for testers · spoilers</summary>

1. Deck B can reach the call bell even while dazed. Press Space. Deck A counts the strikes, sets TRUNK to the same number and pulls DIVERT. A can request a repeat with Space.
2. Deck A regulates exhaust and Deck B adjusts the inlet. Keep both needles inside their green bands. When the extractor changes to the flush cycle, trim both again. Opening the inlet depends on the draw from A.
3. Once the air clears, walk left to the spare leads locker on each deck. Press E to take a coil and right-click to return. Each deck sees a different shorted pair. Patch a green socket on the right. A yellow light shows a usable pair selected by your partner. Move the two plugs onto the same intact line.
4. After GPS fails, B raises the mast optics with R. Sweep using left and right arrows or drag. Shift with arrows or scroll for fine adjustment. Centre the Moon and the pale sun separately and press Space for each. Read both values to A over the repaired line.
5. A reverses the Moon bearing by subtracting 180 degrees and averages that result with the sun bearing. Set COURSE with the dial or arrow keys and pull LOCK. The chart opens automatically.
6. Both players unseal the bulkhead. A walks to the port thermal scanner and B to the starboard helm. Cut engines, scan after exhaust clears, and flash the light once to locate the rock. Share the bearings and steer down the remaining channel. Repeat for three reaches. Flashing twice in quick succession attracts a charge.

These puzzle rules are fictional. They do not describe real emergency or navigation procedures.

</details>

## Run and share

Use Node 22.12+ and npm. In a fresh checkout run `npm ci`, `npm run build`, then `npm start`. Open http://127.0.0.1:4173. The server only serves the compiled client and the /wire socket. Restart after rebuilding. Rooms stay in memory until shutdown or expiry.

For different networks, install [cloudflared](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) on PATH or use the verified copy cached in this workspace. Run `npm run share` instead of start, or double-click **Play online.cmd** on Windows. This starts a separate local server on an assigned loopback port and publishes only that game through a temporary public URL. Keep the terminal open. Ctrl+C closes this session. Each new tunnel has its own URL and rooms. Neither the invite nor the URL is a permanent account. Use only test messages.

## Tests

- `npm test` checks seat ownership, airflow interlocks, seat recovery, voice routing and gyro fixes.
- `node tests/play.mjs` runs two Chrome contexts with simulated microphones against the running server. Pass an HTTPS base URL as the first argument to test a public deployment. Chrome must be installed. Screenshots go to test-results.
- `npm run synth` builds the client and produces the AWS CloudFormation template in cdk.out.

## AWS deployment

Use credentials in your own shell for the intended AWS account and region. Run `npx cdk bootstrap` once for an unbootstrapped environment, then `npm run deploy`. Check the IAM changes. The Play output is the public CloudFront address. Deployment creates billable resources. Use an AWS budget and review traffic before sharing widely. Run `npx cdk destroy` when finished. Destruction removes the session table and deployed site.

The AWS stack publishes the Vite build to a private S3 bucket behind CloudFront. During deployment it injects the API Gateway WebSocket stage address into the index. Host, join and reconnect all travel over the game socket. Lambda validates commands, calculates the simulation and commits with conditional DynamoDB transactions. Sessions expire after two hours. No AWS keys go in the browser. The local server uses the same rules in memory. Voice packets bypass the transaction path, but each still uses API Gateway, a Lambda invocation and session reads. Test latency, cost and concurrency before using this for a crowd. The AWS stack requires separate live validation after deployment.

## Collaboration

- Visuals and sound live in apps/client. Deck.tsx manages input and camera, room.ts builds the geometry and instruments, audio.ts synthesizes effects and the holiday melody.
- Networking and state live in apps/server, packages/game.ts and infrastructure. Keep puzzle rules in packages so both server adapters share them. Add a regression test when changing the protocol.
- Original generated stills provide the establishing shots, the lobby and optical views. The foreground 3D console, instruments and controls are procedural. Ship announcements and radio calls use offline Windows synthetic speech with Web Audio processing. The holiday theme uses the public-domain Jingle Bells melody with original Web Audio synthesis. IBM Plex Mono and Barlow Condensed are provided by Fontsource under the SIL Open Font License.
