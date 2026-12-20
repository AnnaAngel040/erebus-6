# R/V Erebus–6 • Night Watch

A first-person expedition for two players or one player with a scripted partner. For spoilers see [the script, discoveries and endings](AUDIT.md). [Credits](ASSETS.md) lists the source material and recordings.

## Boarding

Use a desktop browser with WebGL 2 and headphones. Run `npm ci`, then `npm run dev` to build and start the game at http://127.0.0.1:4173. Rebuild and restart after changes. `npm start` alone serves the last build.

- Maren selects **Multiplayer expedition** and shares the room link. Ellis opens the link in another browser tab or on a different computer and selects **Connect to Deck B**. The six characters also work from the join screen.
- For a single player, choose **Single-player expedition**. Ellis explores the other shore and follows your final decision.
- Once both seats show ready, Maren clicks **Begin expedition**. Each crew member advances five frames independently. Both must finish and both decks must render before movement begins. The last frame counts as reading Jonas’s card. Reconnecting in the same browser tab restores a reserved seat while the session is available.
- Walk with WASD, drag to look and click a control or aim and press E. Tab toggles the watch card, J opens the diary and Esc opens settings. F9 shows active collision boxes. Hover to see range and prerequisites. Esc opens HUD and caption scales, contrast, motion, crouch and key bindings. The bindings below are the defaults.
- Space rings the bell, marks a sight when the scope is open, or sounds your partner’s horn outside. R opens the mast scope beside the engineering controls. F toggles the flashlight. Hold C to crouch behind cover or Shift to run.
- After repairing the intercom, hold T to talk and use Enter to type. The browser needs microphone permission on localhost or HTTPS. Live microphone packets go to the other seat through the game server. They do not go to the language model. This is a playtest, so keep room links private and avoid sensitive information.

For different networks, install [cloudflared](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) on PATH or use the local cached copy. Run `npm run build` and then `npm run share`. This publishes the game through a temporary public tunnel on a separate loopback port. Share the invite from the public site. Keep that machine awake. Ctrl+C ends this session. Each new tunnel has a different URL and separate rooms.

## Audio

The local mix combines 13 CC0 recordings with Web Audio effects and music. The holiday theme uses the public-domain Jingle Bells melody. The general distress calls and breathing are excerpts. Most scripted lines are captioned, accompanied by squelch and signal tones. There is no system speech engine.

The script keys are in [lines.json](packages/lines.json). Drop a cleared performance such as `meet.wav` or `meet.mp3` into `public/assets/voices/`. Rebuild to regenerate the manifest, then restart. Use one format per ID, natural delivery and a take that fits the cue in Story.tsx or Prologue.tsx. Human dialogue goes through a 350–2800 Hz radio filter at original speed. Voice files for Cabin OS and Directorate–6 are generated separately with Polly on AWS deployment. Keep original recordings outside the public directory if they should stay private.

## Recovery and playtesting

Refresh in the same tab to reclaim your seat. Leave the server and the original browser tab available if the network drops. The connection retries automatically. The local server restores unexpired checkpoints at startup from the same port and project folder. Local room files under `build/sessions-PORT` include private seat tokens and recent text chat. Keep them out of bug reports. `EREBUS_STATE` overrides the directory. The temporary tunnel server uses `sessions-0`. Voice is forwarded live.

[Playtest notes](PLAYTEST.md) covers observations, the recovery matrix and the blind-pair protocol.

## Verification

Run `npm test` for game state, navigation, recovery, interference, coop and solo checks. Run `npm run synth` for the client build and CDK template. From a second shell with the game running locally and Chrome installed, run the following.

```shell
node tests/play.mjs http://127.0.0.1:4173
node --import tsx tests/wire.mjs 4173 --browser
node --import tsx tests/wire.mjs 4173 --browser --solo
node --import tsx tests/preview.mjs A B
```

The first test uses mouse and keyboard input through reunion with a simulated microphone. The next two click through the lobby and film, then drive ordinary actions over those browser sessions with accelerated movement. They check the title, decoded recordings and console errors. The last command stages screenshots in test-results for visual inspection.

## AWS deployment

Configure AWS credentials and a region with access to the chosen model and both neural voices. For a new environment run `npx cdk bootstrap` once. Run `npm run deploy` to render and cache the machine announcements, build the game and deploy the stack. Check the IAM changes. The Play output gives the public CloudFront address. This creates billable resources. Use `npx cdk destroy` to tear down a disposable stack, including its session table and published content.

The CDK stack puts the client in private S3 behind CloudFront. It injects the API Gateway WebSocket endpoint into the page. Lambda validates seat tokens and shares the same game rules as the local server. DynamoDB uses revision checks and session expiry. Bedrock Converse uses `amazon.nova-lite-v1:0` by default. To change it, set BEDROCK_MODEL_ID to a directly invokable foundation model before synthesis. The model receives eligible pressure messages, solo text and solo discovery context. A 1.05-second model deadline and validation keep the lamp and tank independent of generated dialogue. The local server runs deterministic interference and scripted Ellis without cloud calls.

## Implementation notes

The ship and scope are Three.js scenes. The crew, hunters, fog and weather are procedural. The opening uses existing stills with animated overlays. The installed Three.js revision uses filtered PCF shadows. A custom single-pass shader handles highlights, grain, colour separation and frost. Grounded movement uses a shared Box3 registry with a 0.38 m radius. Curved ice and boulders use segmented collision approximations. F9 displays active boundaries.
