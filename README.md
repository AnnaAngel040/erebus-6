# R/V Erebus–6 • Night Watch

A two-player maritime horror game for desktop browsers. The opening starts on Christmas Eve and ends with a sealed bridge, a contaminated engineering compartment and a missing intercom. The current build covers the rescue, finding the ship’s position, crossing the ice and stabilizing the ship at the gate. Solo play is deferred.

## Play together

Use Chrome or Edge with WebGL 2 and sound enabled. Choose **Host Expedition**, send the invitation to your partner and wait for them to connect to Deck B. A six-character room code works too. Both players select **I’m ready** before Deck A can begin. Anyone holding the invitation can claim the second seat until it fills.

Both players click through each story beat. Drag to look, use WASD to walk, and drag knobs or scroll over them. Hover over a control for its label. Click levers and jacks. Right-click to return to the workbench, or face forward on the shared bridge. Press Tab to fold or unfold the watch checklist. Escape opens preferences while the session continues. Refresh in the same tab to reclaim your seat. If you lose the tab and its private token, start a new room.

## Voice and privacy

After the intercom is patched, hold T to transmit. Grant microphone access when prompted and hold T again if necessary. Release T or switch away from the window to stop the capture. Headphones help. Press Enter for the text fallback. A browser requires HTTPS or localhost for microphone access.

The game relays mono audio in 100 ms chunks over its existing WebSocket to the other occupied seat. This avoids a separate peer-to-peer connection. Audio passes through the server and is not end-to-end encrypted. The application does not record voice or add it to saved room state. It keeps the last five typed messages in the session. Never enable request-body logging for the voice route. On the shared bridge, the other operator’s avatar follows their movement. Space waves. No webcam is used.

<details>
<summary>Walkthrough for testers · spoilers</summary>

1. B rings the bell with Space. A counts the rings and selects the matching vent below the left gauge. Pull the power lever once to disconnect the cabins, then again to start the exhaust fan. A can request a repeat with Space.
2. Both players drag their airflow dials until the needles are in the green bands. At 50% the bands move. Hold both in green again until the air clears.
3. Walk left to the spare cable cabinet on each deck. Press E to take a cable and right-click to return. Each deck has a different broken jack. Choose a green jack on the right. Your partner’s number appears on the clipboard and console. Use the number that works for both.
4. After the compass fails, B opens the scope with R. Turn with the arrow keys or drag. Use Shift with arrows or scroll for fine adjustment. Center the Moon and Sun separately and press Space for each. Give both numbers to A.
5. A clicks the pencil note, subtracts 180 from the Moon reading, adds the Sun and divides by two. Turn COURSE with the dial or arrow keys and click LOCK. Both players click the map button to open the door.
6. On the shared bridge, right-click to face forward. A walks to the left scanner and B to the right steering station. B cuts the engines and flashes the spotlight once to locate the rock. A scans after the engines cool and sends the creature’s location. B steers through the remaining path. Repeat three times.
7. At the gate, A sends a tank number through the ship’s intercom, then flashes a separate wired lamp. B compares the received number with the lamp, chooses Match or Mismatch and drains the lit tank within 22 seconds. Mistakes reset this attempt. Complete all three tanks to stabilize the hull. The interference is scripted and affects only the ship’s tank calls. It leaves player speech and chat untouched.

These puzzle rules are fictional. They do not describe real emergency or navigation procedures.

</details>

## Run and share

Use Node 22.12+ and npm. In a fresh checkout run `npm ci`, `npm run build`, then `npm start`. Open http://127.0.0.1:4173. The server only serves the compiled client and the /wire socket. Restart after rebuilding. Rooms stay in memory until shutdown or expiry.

For different networks, install [cloudflared](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) on PATH or use the verified copy cached in this workspace. Run `npm run share` instead of start, or double-click **Play online.cmd** on Windows. This starts a separate local server on an assigned loopback port and publishes only that game through a temporary public URL. Keep the terminal open. Ctrl+C closes this session. Each new tunnel has its own URL and rooms. Neither the invite nor the URL is a permanent account. Use only test messages.

## Tests

- `npm test` checks seat ownership, airflow interlocks, seat recovery, voice routing, course calculations, ice crossings and pressure failures.
- `node tests/play.mjs` runs two Chrome contexts with simulated microphones against the running server. Pass an HTTPS base URL as the first argument to test a public deployment. Chrome must be installed. Screenshots go to test-results.
- `npm run synth` builds the client and produces the AWS CloudFormation template in cdk.out.

## AWS deployment

Use credentials in your own shell for the intended AWS account and region. Run `npx cdk bootstrap` once for an unbootstrapped environment, then `npm run deploy`. Check the IAM changes. The Play output is the public CloudFront address. Deployment creates billable resources. Use an AWS budget and review traffic before sharing widely. Run `npx cdk destroy` when finished. Destruction removes the session table and deployed site.

The AWS stack publishes the Vite build to a private S3 bucket behind CloudFront. During deployment it injects the API Gateway WebSocket stage address into the index. Host, join and reconnect all travel over the game socket. Lambda validates commands, calculates the simulation and commits with conditional DynamoDB transactions. Sessions expire after two hours. No AWS keys go in the browser. The local server uses the same rules in memory. Voice packets bypass the transaction path, but each still uses API Gateway, a Lambda invocation and session reads. Test latency, cost and concurrency before using this for a crowd. The AWS stack requires separate live validation after deployment.

## Collaboration

- Visuals and sound live in apps/client. Deck.tsx manages input and camera, room.ts builds the geometry and instruments, audio.ts synthesizes effects and the holiday melody.
- Networking and state live in apps/server, packages/game.ts and infrastructure. Keep puzzle rules in packages so both server adapters share them. Add a regression test when changing the protocol.
- Original generated stills provide the establishing shots, the lobby and optical views. The foreground 3D console, instruments and controls are procedural. Ship announcements and radio calls use offline Windows synthetic speech with Web Audio processing. The holiday theme uses the public-domain Jingle Bells melody with original Web Audio synthesis. IBM Plex Mono and Barlow Condensed are provided by Fontsource under the SIL Open Font License.
