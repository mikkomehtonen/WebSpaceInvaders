# Web Space Invaders

A classic Space Invaders arcade game built with TypeScript and HTML5 Canvas.
Defend the galaxy across six waves of increasing difficulty, culminating in a
boss fight on wave 6.

This is a web port of a Qt/QML Space Invaders game, preserving the same game
logic, playing style, and difficulty scaling using web technologies instead of
Qt.

## Tech Stack

| Component | Technology |
|---|---|
| Language | TypeScript (ES2020, strict mode) |
| Rendering | HTML5 Canvas (Canvas2D, procedural pixel-art) |
| Audio (SFX) | Web Audio API (AudioBuffer pools) |
| Audio (BGM) | HTML5 `<audio>` elements |
| Persistence | browser `localStorage` |
| Build | `tsc` compiler (no bundler) |

Zero image assets — all sprites are drawn procedurally with `fillRect`.

## Prerequisites

- [Node.js](https://nodejs.org/) 18+ (for the TypeScript compiler and dev server)
- A modern browser with ES2020 module support

## Getting Started

```bash
# Install dependencies
npm install

# Build and serve the game
npm run dev
```

This compiles the TypeScript to `dist/js/` and serves the `dist/` directory.
Open the printed URL in your browser to play.

### Other Scripts

| Command | Description |
|---|---|
| `npm run build` | Compile TypeScript to `dist/js/` |
| `npm run watch` | Recompile on file changes |
| `npm run typecheck` | Type-check without emitting output |
| `npm run dev` | Build + serve `dist/` on a local port |

## How to Play

| Key | Action |
|---|---|
| `Enter` | Start game / next wave / restart |
| `A` / `←` | Move left |
| `D` / `→` | Move right |
| `Space` | Fire (hold to auto-fire) |
| `B` | Launch bomb |
| `P` | Pause / resume |
| `H` | Toggle help overlay |
| `M` | Toggle music |
| `N` | Next music track |
| `-` / `+` | Music volume down / up |

## Gameplay

### Waves

Six waves of increasing difficulty. The alien grid grows from 5 to 7 rows,
enemies fire faster and more frequently, and bullets travel quicker as levels
progress. Clear all aliens to advance.

### Player

- 3 lives, 2 seconds of invulnerability after a hit (blinking shield effect)
- Normal shots: rapid-fire white projectiles with blue trails
- Bombs: slower golden projectiles with area-of-effect damage (earned every
  1000 points, max 3 stored)

### Aliens

Three alien types by row, each with different colors and score values:

| Rows | Color | Score |
|---|---|---|
| 0–1 | Red | 60, 50 |
| 2–3 | Yellow | 40, 30 |
| 4+ | Green | 20, 10 |

### Boss (Wave 6)

A large boss with 28 HP that moves in a sine-wave pattern, retargets every
0.85 seconds, and fires homing bullets. Defeat it to win the game.

### Bunkers

Four destructible bunkers provide cover. Each is a pixel grid with 3 HP per
cell, degrading from green to dark green as it takes damage. Bunkers are
rebuilt at the start of each wave.

### Scoring

Alien kills award points based on row position. The boss is worth 2000 points.
High scores persist across sessions via `localStorage`.

## Project Structure

```
package.json              — npm scripts and dependencies
tsconfig.json             — TypeScript compiler config
src/ts/                   — TypeScript source
  main.ts                 — entry point, game loop, state machine
  types.ts                — shared interfaces, GameState enum, config constants
  input.ts                — keyboard state, auto-repeat filtering
  renderer.ts             — Canvas2D: background, stars, scanlines, UI overlays
  player.ts               — ship movement, shooting, invulnerability
  bullet.ts               — player bullets, bombs, enemy bullets, homing
  alien.ts                — grid, oscillation, row types, shooting
  boss.ts                 — sine-wave tracking, retargeting, HP bar
  bunker.ts               — pixel grid, HP degradation, redraw
  collision.ts            — AABB, row-optimized lookup, crush detection
  particle.ts             — pools (hit sparks, fireworks), lifecycle
  audio.ts                — Web Audio SFX pool, HTML5 Audio BGM, watchdog
  storage.ts              — localStorage high score wrapper
dist/                     — compiled output (served by dev server)
  index.html              — canvas and audio elements
  css/style.css           — centering, background, canvas sizing
  js/                     — compiled JavaScript
  assets/sfx/             — WAV sound effects
  assets/music/           — OGG background music
```

## Architecture

### Game Loop

`requestAnimationFrame` with delta-time capping at 250ms. The loop branches by
game state each frame, stepping the simulation, updating effects, and rendering.

### State Machine

Six states with transitions matching the original spec:

- **Start** — title/attract screen with auto-playing ship
- **Running** — active gameplay
- **WaveCleared** — interstitial between waves (press Enter to continue)
- **GameOver** — no lives remaining (press Enter to restart)
- **Paused** — frozen gameplay with overlay (press P to resume)
- **Victory** — boss defeated, fireworks celebration (press Enter for new game)

### Rendering

- Single 900×700 canvas, centered on the page
- Offscreen canvases cache pre-rendered sprites (player ship + 6 alien frames)
- Static background (gradient, nebula, scanlines) cached to an offscreen canvas
- Twinkling stars with sine-wave opacity modulation
- Screen shake on player hit

### Audio

- **SFX:** Web Audio API with pre-decoded `AudioBuffer` pools for overlapping
  playback. Alien-hit sounds are rate-limited to avoid clutter.
- **BGM:** HTML5 `<audio>` elements with auto-cycling playlist and a 500ms
  watchdog that restarts stalled playback after 8 consecutive stalls.

## License

Proprietary. See `SPECIFICATION.md` for the original application specification
and `PLAN.md` for the implementation plan.
