# R/V Erebus–6 • Night Watch

A desktop browser game for two people. Milestone 1 ends at the impossible latitude. Solo and later chapters are deferred.

## Play together

Open the same public address on two devices with WebGL 2 and sound enabled. Use Chrome or Edge. On the host, choose Host Expedition and Copy invite link. The other player opens that link, selects Connect to Deck B, and reads the crew briefing. Both players select **I’m ready**. Deck A can then choose Begin Expedition. A six-character code works too. Anyone holding the invitation can claim the second seat until it fills.

Press **V** to toggle the other deck’s live in-game camera and **H** for current instructions. The door stays sealed throughout this demo. Press Space on either deck to knock before the intercom comes online. Follow the amber corner marks on the console. Drag to look, use WASD to walk and F to face the console. Click controls or hover and press E. Click the CRT for the archive. Escape opens preferences while time continues. Refresh in the same tab to recover a seat. If you lose the tab and its private token, start a new room.

Deck A waits for the alert, cuts both upper breakers, starts the green fan, and sounds the red klaxon three times at least three seconds apart. Deck B presses Space to knock while impaired. After clearance, hold the wheel until the override reaches 100%. Both players must send a message or select **I’m here**. After both check in, watch the compass and GPS. No microphone required.

## Run and share

Use Node 22.12+ and npm. In a fresh checkout run `npm ci`, `npm run build`, then `npm start`. Open http://127.0.0.1:4173. The server only serves the compiled client and the /wire socket. Restart after rebuilding. Rooms stay in memory until shutdown or expiry.

For different networks, install [cloudflared](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) on PATH or use the verified copy cached in this workspace. Run `npm run share` instead of start, or double-click **Play online.cmd** on Windows. This starts a separate local server on an assigned loopback port and publishes only that game through a temporary public URL. Keep the terminal open. Ctrl+C closes this session. Each new tunnel has its own URL and rooms. Neither the invite nor the URL is a permanent account. Use only test messages. No voice recording.

## Tests

- `npm test` checks seat ownership, power limits, timing, recovery and intercom activation.
- `node tests/play.mjs` runs two Chrome contexts against the running server. Pass an HTTPS base URL as the first argument to test a public deployment. Chrome must be installed. Screenshots go to test-results.
- `npm run synth` builds the client and produces the AWS CloudFormation template in cdk.out.

## AWS deployment

Use credentials in your own shell for the intended AWS account and region. Run `npx cdk bootstrap` once for an unbootstrapped environment, then `npm run deploy`. Check the IAM changes. The Play output is the public CloudFront address. Deployment creates billable resources. Use an AWS budget and review traffic before sharing widely. Run `npx cdk destroy` when finished. Destruction removes the session table and deployed site.

The AWS stack publishes the Vite build to a private S3 bucket behind CloudFront. During deployment it injects the API Gateway WebSocket stage address into the index. Host, join and reconnect all travel over the game socket. Lambda validates commands, calculates the simulation and commits with conditional DynamoDB transactions. Sessions expire after two hours. No AWS keys go in the browser. The local server uses the same rules in memory. The AWS stack requires separate live validation after deployment.

## Collaboration

- Visuals and sound live in apps/client. Deck.tsx manages input and camera, room.ts builds the geometry and instruments, audio.ts synthesizes effects and the holiday melody.
- Networking and state live in apps/server, packages/game.ts and infrastructure. Keep puzzle rules in packages so both server adapters share them. Add a regression test when changing the protocol.
- Original generated vessel artwork in public/ross.png. The 3D models and materials are procedural. The holiday theme uses the public-domain Jingle Bells melody with original Web Audio synthesis. IBM Plex Mono and Barlow Condensed are provided by Fontsource under the SIL Open Font License.
