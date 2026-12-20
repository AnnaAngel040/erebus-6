# Erebus–6 playtest handoff

The original report described a broadcast in two windows on one computer. It established where those players hesitated. It could not isolate a network fault. The runs below use local Chrome, local WebSockets, simulated devices or controlled game states. There are no blind participant results yet.

## What to look for

- Each reader finishes the card independently and can revisit the personal clue. The lobby shows preflight status. A second barrier shows loading and the two deck states. Only the server can unlock the watch. The sample switches accept either order.
- The panel under the cursor gets an outline, verb, range and action. A short move, look, lamp, journal and interaction exercise is available in the safe watch. The crew can proceed without doing drills. Open settings with Esc to change bindings, crouch mode, contrast, HUD size, caption size and effects.
- Ellis owns the vent identifier. Maren sees the live budget, with three optional hints. The bearing stays on Maren’s radar until she reports it. The rock belongs to Ellis. Voice and text work alongside a labelled bearing report. The tape and radar show time remaining. The spotlight leaves the camera where the player pointed it.
- Tank calls first agree with the wired light. The next call lies. A bad valve gives a five-second setback. The other tank stays fixed. Each player can see the pressure reset.
- Near the end of the gangway the illuminated hunter can alert but cannot chase. A low or critical heat reading directs the player toward a stove. Track marks and an interrupted transmission at the midpoint accompany the red cable. On both shores the ridge mast has a red beacon.
- Reading a shelter log alone cannot award the last file. Each player takes a key, reaches the observatory, matches their partner’s mark and operates one control. The eight-second model shows the gate opening and the exchange of Aether. Both radios explain the 60-second single vote, eight-second lock, undo, timeout and split signal. See [the story review](AUDIT.md) for spoilers.

## Verification log

| Check | Scope and result |
| --- | --- |
| Game tests | 39 passed. Both sample orders, seat reservation, duplicate receipts, restoration from disk, gates, exposure and rescue, attacks on each shore, solo navigation, all vote orders, timeout, undo, lock and replay. |
| Real local browser controls | Two Chrome pages used movement, pointer picking, sample switches, bell, breakers, intercom, mast, chart and reunion. A simulated microphone sent voice frames to the other seat. |
| End-to-end route driver | Chrome did the lobby and film. A script then drove movement and actions through the same sockets. Incomplete broadcast and suppression reached both titles. Scripted Ellis reached the all-nine-file broadcast. The clients decoded 13 recordings and started audio buffers. |
| Fault injection | Two local socket clients. Added 100 ms in each direction. Ellis logged first. The driver withheld 31 requests or acknowledgements in total and replayed actions with the same IDs. It verified 30 seat recoveries at 15 stages through both votes. The opposing vote reached the split reply. This models application message loss, not a physical link. |
| Staged browser test | A proxy used the production room reducer and delayed delivery. The first lamp request was discarded and the next acknowledgement withheld. One toggle reached game state. A frozen page resumed and reloaded. The test exercised settings, then staged positions at the model and radios and operated the actual controls in both browsers. It saw conflict, undo, broadcast and the fleet response. |
| Build | TypeScript, Vite and CDK synthesis passed. Vite warned about chunks over 500 kB. No cloud deployment was performed. |

The socket recovery stages were film, watch, first sample, gas, scope, first chart signature, Gate, bearing, each pressure round, shelter keys, tuned receivers, running model and both pending votes. Server receipts keep the latest 64 actions per seat. A reload uses the seat credential in the same tab. Closing or clearing that tab can lose the credential. The checkpoint file contains private credentials. Keep it on the host.

## Cold-load observations

One local Chrome comparison at 1024 × 640 used fresh contexts and a staged watch. Times begin with the watch request. The asset filter counts GLB and JPG requests. The long-task observer reports main-thread tasks of at least 50 ms.

| Measurement | Original | Revised |
| --- | --- | --- |
| Model and texture requests | 45 | 45 |
| Last matching asset completed | 3,071 ms | 1,178 ms |
| Longest observed startup task | 1,801 ms | 1,125 ms |
| Local deck ready mark | Unavailable | 4,988 ms |

The slowest revised task was during the hidden render passes. The last asset arriving does not mean the deck is interactive. The revised run showed no long task in the roughly 3.5 seconds after the ready mark. Earlier iterations still showed a brief stall on the first highlight. A local profile cannot predict another GPU, time spent waiting for another player, or sustained frame rate during travel. The first-use line shader now warms up under the loading card.

## Changed files

| Area | Files |
| --- | --- |
| Rules and navigation | `packages/game.ts`, `interactions.ts`, `field.ts`, `ship.ts`, `lines.json` |
| Authority and persistence | `apps/server/rooms.ts`, `checkpoints.ts`, `local.ts`, `aws.ts`, `solo.ts` |
| Lobby and input | `apps/client/main.tsx`, `net.ts`, `Prologue.tsx`, `Access.tsx`, `Watch.tsx`, `controls.ts`, `Voice.tsx` |
| Rendering and sound | `apps/client/Deck.tsx`, `room.ts`, `finish.ts`, `Film.tsx`, `SoundEngine.ts`, `style.css` |
| Goals, field work and endings | `apps/client/Clipboard.tsx`, `Journal.tsx`, `Observatory.tsx`, `Story.tsx` |
| Rule tests | `tests/collision.test.ts`, `field.test.ts`, `game.test.ts`, `ship.test.ts`, `reliability.test.ts` |
| Browser and socket checks | `tests/desktops.mjs`, `play.mjs`, `preview.mjs`, `wire.mjs`, `acceptance.mjs`, `profile.mjs`, `summary.mjs` |
| Project notes | `README.md`, `AUDIT.md`, `PLAYTEST.md` |

## Reproduction

Run these from the repository after building and starting a server. Substitute the server port for 4173. Keep Chrome idle while taking a cold profile.

```shell
npm test
npm run synth
node --import tsx tests/profile.mjs 4173 watch
node tests/play.mjs http://127.0.0.1:4173
node --import tsx tests/wire.mjs 4173 --browser
node --import tsx tests/wire.mjs 4173 --browser --seal
node --import tsx tests/wire.mjs 4173 --browser --solo
node --import tsx tests/wire.mjs 4173 --faults --reverse --split
node --import tsx tests/acceptance.mjs 4173
```

## Communication and recovery

[We Were Here](https://store.steampowered.com/app/582500/We_Were_Here/) puts separated players in contact by walkie-talkie. The bearing test asks whether the pilot can explain the missing observation and ask the radar operator for it. Track how long it takes to recover from a misunderstood direction. Erebus provides a named report that can be reread and a retry after impact.

[Keep Talking and Nobody Explodes](https://bombmanual.com/web/index.html) uses a manual, module state, a timer and visible strikes to structure decisions. Here, compare how quickly a pair can name the failed action and agree on the next attempt. The first correct valve establishes a reference before the second call becomes unreliable. Five seconds of visible relief replace the risk of losing all earlier work. These are design comparisons. No reference-game sessions or player rankings were measured.

## Blind-pair trial still needed

Use six to ten new pairs. Give each person only the invitation and their normal game screen. Keep answers and this sheet out of sight. Use separate computers on different networks. Distribute Maren and Ellis evenly across device classes. Have half the pairs use microphones and half use reports and text. Repeat a short section with roles reversed after collecting the blind observations.

1. Note browser, GPU, display dimensions, network and audio setup. Record when each loading stage becomes readable, the first accepted action and any visual interruption. Compare cold and warm starts.
2. For each gate, record when a pair notices missing information, who supplies the clue, the channel, who reasons out the answer and who operates the control. Ask each to describe what the other player knew. Note guesses separately.
3. Time periods with no viable next action that the pair can identify. Exclude deliberate reading, exploring, loading and known timers. Record blocked inputs, hints, wrong turns and time from an error to a successful retry. Log any moderator intervention.
4. In a separate recovery pass switch tabs, reload, interrupt one connection, then interrupt the other. Include the tape, valves, each key, each lever and both voting windows. Check that a lone vote expires without deciding and that a disconnection pauses lock. Test low heat, a chase, both rescues, microphone quality, reduced effects and large captions on both displays.
5. On the host run `node tests/summary.mjs 4173 ROOMXX` with the actual six-character room code before the checkpoint expires. For the built-in tunnel use port 0. The summary reads the last 240 events. It reports failed attempts, hint use, signals, acting seats and event gaps by phase. Long gaps include reading, walking and waits. They only flag moments to review. The actor may differ from the person who solved a puzzle. The summary omits credentials, message text and audio. Do not distribute the raw checkpoint.

| Pair ID | Phase and device | Stuck seconds | Failed inputs A/B | Hints A/B | Clue, sender and channel | Reasoned by / operated by | Recovery seconds | Outcome and notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | | | | | | | | |

Physical cross-network play, target GPU performance, natural microphone intelligibility, real-world packet loss and blind comprehension remain open. A staged chase test establishes state transitions, not whether first-time players will understand the warning.
