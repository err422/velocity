# VELOCITY

**A movement-first, first-person multiplayer game built around speed, precision, and mastery.**

VELOCITY is a browser-based 3D game where movement is more than getting from A to B. Build momentum, chain techniques, learn each map's routes, and find faster ways through every course. Jump into arena matches with friends, practice against bots, or leave combat behind and focus entirely on surfing and time trials.

- **Play:** [VELOCITY](https://err422.github.io/velocity/)
- **Repository:** [err422/velocity](https://github.com/err422/velocity)

---

## Game modes

### Arena

- 1v1 Duels and 4-player Free-for-All.
- Six handcrafted arenas: **Surf Stadium**, **Aim Courtyard**, **Helix Spire**, **Cargo Killhouse**, **Skyline Run**, and **Redrock Canyon**.
- Host or join public and private rooms with short join codes.
- Peer-to-peer multiplayer using WebRTC data channels.
- Lobby discovery and connection signaling backed by Firebase.
- Map voting, scoreboards, match results, rematches, and a live match feed.
- Bot opponents for solo practice and warmups.
- In-game text chat for multiplayer rooms.

### Movement

VELOCITY's movement system rewards momentum, timing, and route knowledge. Its movement toolkit includes:

- Surfing across angled surfaces and chaining curves.
- Sliding through open routes and low-clearance sections.
- Wall-running and wall-jumps.
- Grappling and tether-based movement.
- Speed bursts, launch pads, boost rings, and momentum-preserving portals.
- Checkpoints and quick run resets.

Different maps emphasize different techniques. Learning how to preserve speed and connect routes is the heart of the experience.

### Surf and time trials

- Dedicated surf maps across **five difficulty tiers (T1–T5)**.
- Linear and staged courses with checkpoints.
- Personal-best tracking and replayable ghost runs.
- Daily seeded movement courses.
- A daily-course archive and custom seed runs.
- Shared daily leaderboards when online services are available.

### Customization and progression

- Player progression and account-backed data.
- Customizable settings for camera, aim sensitivity, crosshair, keybinds, and viewmodel framing.
- Match and course records, personal bests, and replay data.
- Guest play, with sign-in available for online identity and cloud-backed features.

---

## Getting started

VELOCITY runs in a modern browser and uses Three.js from a CDN. An internet connection is needed to load external dependencies and connect to online services.

### Run locally

**Requirements:** Node.js and npm.

1. Clone the repository:

   ```bash
   git clone https://github.com/err422/velocity.git
   cd velocity
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Start the local server:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).

You can also use `npm start` to launch the same Express server.

---

## Movement controls

Default keyboard and mouse movement bindings:

| Input | Action |
|---|---|
| `W A S D` | Move |
| Mouse | Look |
| `Space` | Jump / wall-jump |
| `Left Shift` | Slide |
| `E` | Grapple / release |
| `Q` | Speed burst |
| `T` | Reset run |
| `C` | Return to previous checkpoint |

Keybinds can be customized in Settings. Mobile players can use the on-screen movement and action controls.

---

## Tech stack

- **Three.js** — 3D rendering and scene management.
- **JavaScript ES modules** — client-side game systems.
- **WebRTC** — peer-to-peer real-time multiplayer data channels.
- **Firebase / Firestore** — authentication, cloud-backed player data, lobby discovery, and connection signaling.
- **Node.js + Express** — local development server and script-bundle endpoint.

VELOCITY is primarily a browser client. Multiplayer gameplay traffic is peer-to-peer; Firebase supports online services such as lobby discovery and connection signaling.

---

## Project structure

```text
velocity/
├── index.html              # Game shell, UI markup, and script manifest
├── server.js               # Express development server and bundle endpoint
├── package.json            # Project scripts and dependencies
├── firestore.rules         # Firestore security rules
├── styles/
│   └── main.css            # Main interface and HUD styling
├── src/
│   ├── audio/              # Audio systems
│   ├── core/               # Player, physics, input, and game loop
│   ├── maps/               # Arenas, surf courses, and daily runs
│   ├── models/             # Player, environment, and game models
│   ├── systems/            # Match, progression, online, and replay systems
│   ├── ui/                 # Menus, HUD, settings, and interface
│   ├── utils/              # Shared utilities and registries
│   └── ...                 # Additional gameplay modules
├── tests/                  # Automated Node.js tests
├── assets/                 # Game assets
└── public/                 # Public static files
```

The script manifest in `index.html` defines the client modules. When served through `server.js`, the server can provide a bundled script response; the client can fall back to loading individual modules if that endpoint is unavailable.

---

## Development

| Command | Purpose |
|---|---|
| `npm run dev` | Start the local Express server |
| `npm start` | Start the same server |
| `npm test` | Run the automated Node.js test suite |
| `npm run build` | Run JavaScript syntax checks across the server and client modules |
| `npm run lint` | Run the configured lint command and syntax checks |

Run the test suite after changing gameplay systems:

```bash
npm test
```

The current test suite includes coverage for daily courses, surf maps, ghosts, settings, match systems, bots, arenas, mobile controls, authentication helpers, chat, and other gameplay modules.

---

## Project status

VELOCITY is actively developed. Maps, movement systems, online features, progression, and balance continue to evolve. The source code on the default branch is the best reference for the current implementation.
