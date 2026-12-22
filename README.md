
# R/V EREBUS-6

### A Psychological Horror & Cooperative Survival Experience

Erebus-6
<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white">
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react">
  <img src="https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs">
  <img src="https://img.shields.io/badge/AWS-FF9900?style=for-the-badge&logo=amazonwebservices&logoColor=white">
  <img src="https://img.shields.io/badge/WebSocket-010101?style=for-the-badge&logo=socketdotio">
</p>
<p align="center">
  <a href="https://65.0.32.106/"><strong>🎮 PLAY NOW</strong></a>
  ·
  <a href="PLAYTEST.md">Playtesting</a>
  ·
  <a href="ASSETS.md">Credits</a>
</p>

———

> Two crew members. One research vessel. A signal neither of you can trust.

Erebus-6 is a browser-based, first-person psychological horror game that combines asymmetric cooperative gameplay, environmental storytelling, real-time communication and survival mechanics.

Set aboard a research vessel surrounded by frozen wilderness, players must work together to uncover the truth behind a mysterious anomaly while navigating failing systems, hostile environments and increasingly unreliable communications.

Every discovery brings you closer to the truth. Every decision carries consequences.


## Key Features

###  Asymmetric Multiplayer

- Two-player cooperative gameplay.
- Independent perspectives and responsibilities.
- Real-time synchronization through WebSockets.
- Information-based puzzles that require communication.
- Private multiplayer rooms with invite codes.


### Generative AI Integration

- Amazon Bedrock-powered contextual dialogue in the serverless deployment.
- AI-generated communication interference.
- Amazon Polly-generated machine announcements.
- Scripted fallback mechanisms to maintain gameplay reliability.


### Single-Player Experience

- Scripted companion behaviour.
- Independent exploration and puzzle assistance.
- Story progression without requiring a second player.

———

##  Game Modes

| Mode | Description |
|---|---|
| Multiplayer Expedition | Explore the story with another player in real time. |
| Single-Player Expedition | Experience the expedition alongside a scripted companion. |


##  Game Preview

| The Research Vessel | Engineering |
|---|---|
| Bridge | Engineering |
| Frozen Wilderness | The Anomaly |
| Cold | Gate |

Artwork from the game's cinematic sequences.

———

## ☁️ AWS Cloud Integration

Erebus-6 includes two deployment architectures. The hosted game runs on Amazon EC2, while an additional serverless architecture supports generative AI and managed multiplayer infrastructure.

| AWS Service | Implementation |
|---|---|
| Amazon EC2 | Hosts the deployed game and multiplayer server. |
| Amazon Bedrock | Generates contextual dialogue and psychological interference. |
| Amazon Nova Lite | Foundation model for generative AI responses. |
| Amazon Polly | Generates machine voices and announcements. |
| AWS Lambda | Processes multiplayer events and game logic. |
| Amazon API Gateway | Provides real-time WebSocket communication. |
| Amazon DynamoDB | Stores multiplayer sessions and game state. |
| Amazon S3 | Stores and serves static game assets through CloudFront. |
| Amazon CloudFront | Delivers frontend resources globally. |
| AWS IAM | Manages service permissions and access. |
| AWS CDK | Defines and provisions cloud infrastructure. |



———

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React, TypeScript |
| 3D Rendering | Three.js, React Three Fiber, WebGL 2 |
| Backend | Node.js, TypeScript |
| Real-time Communication | WebSockets |
| State Management | Zustand |
| Audio | Web Audio API, Amazon Polly |
| Generative AI | Amazon Bedrock, Amazon Nova Lite |
| Database | DynamoDB, local checkpoint storage |
| Cloud Infrastructure | AWS EC2, Lambda, S3, CloudFront |
| Infrastructure as Code | AWS CDK |
| Build Tools | Vite, esbuild |
| Testing | Playwright, Node.js Test Runner |
| Deployment | Nginx, PM2 |

———

## 🚀 Getting Started

### Prerequisites

- Node.js 22.12+ or a compatible newer release
- npm
- Git
- WebGL 2-compatible desktop browser
- Headphones recommended

### Installation

1. Clone the repository

git clone https://github.com/shreyas-sha3/erebus-6.git
cd erebus-6

2. Install dependencies

npm ci

3. Start the game

npm run dev

4. Open your browser

http://127.0.0.1:4173

Local gameplay works without AWS credentials.

———

## 🌐 Playing Multiplayer

1. Open the hosted game.
2. Select Multiplayer expedition.
3. Share your private room link or six-character room code.
4. Your partner selects Join multiplayer room or opens the invitation.
5. Connect to Deck B.
6. Select Begin expedition once both players are ready.
7. Complete the introductory sequence independently.

Both players must finish the introduction before movement is unlocked.

### Hosting a Temporary Multiplayer Session

With Cloudflare Tunnel installed, run:

npm run build
npm run share

Share the generated public URL with your teammate.

———


## 🧪 Testing

Run the automated test suite:

npm test

### Latest Recorded Test Results

| Metric | Result |
|---|---|
| Total Tests | 39 |
| Passed | 39 |
| Failed | 0 |
| Pass Rate | 100% |
| Production Build | Successful |
| TypeScript Compilation | Successful |

Testing covers multiplayer synchronization, collision detection, environmental hazards, session recovery, companion navigation and narrative outcomes.

See PLAYTEST.md for detailed testing methodology and results.


———

## 📚 Documentation

- Playtesting and Reliability (PLAYTEST.md)
- Asset Credits and Attribution (ASSETS.md)
- Narrative, Discoveries and Endings (AUDIT.md) — Contains spoilers
- AWS Infrastructure (infrastructure/stack.ts)
- Game Logic (packages/game.ts)

———
<p align="center">
  <strong>R/V EREBUS-6</strong>
  <br><br>
  <em>The ice remembers what the expedition forgot.</em>
  <br><br>
  <a href="https://65.0.32.106/"><strong>BEGIN YOUR EXPEDITION →</strong></a>
</p>
