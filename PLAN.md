# Web Space Invaders — Implementation Plan

## Overview
Convert the Qt/QML Space Invaders game (SPECIFICATION.md) to a TypeScript + HTML5 Canvas web game. Same game logic, playing style, and difficulty scaling — web technologies instead of Qt.

## Build Setup
- `tsconfig.json` — ES2020, strict mode, emit to `dist/js/`
- `package.json` — `tsc` + `npx serve dist` for dev
- No bundler — vanilla TS modules with `<script type="module">`

## Technology Mapping

| Qt/QML Component | Web Replacement |
|---|---|
| QML Canvas | HTML5 `<canvas>` (Canvas2D) |
| QML state machine | TS state machine |
| Qt Multimedia (SoundEffect) | Web Audio API (AudioContext + AudioBuffer pools) |
| Qt Multimedia (MediaPlayer) | HTML5 `<audio>` elements |
| QtQuick.LocalStorage (SQLite) | browser `localStorage` |
| CMake build | `tsc` compiler |
| Fixed 900×700 window | 900×700 canvas, centered on page |

## Art Style
Procedural pixel-art via Canvas2D `fillRect` — same approach as the original QML Canvas. Zero image assets needed. Retro pixel-art look for player ship, aliens, boss, bullets, bunkers, and particles.

## File Structure

```
package.json
tsconfig.json
dist/
  index.html
  css/style.css
  js/              (TypeScript compiled output)
  assets/sfx/      (WAV files: shoot, alien_hit, player_hit, wave_clear, game_over)
  assets/music/    (OGG files: orbital_siege_loop, galactic_onslaught)
src/
  ts/
    main.ts         — entry point, game loop, state machine
    types.ts        — shared interfaces, GameState enum, config constants
    input.ts        — keyboard state, auto-repeat filtering
    renderer.ts     — Canvas2D: background, stars, scanlines, UI overlays
    player.ts       — ship movement, shooting, invulnerability
    bullet.ts       — player bullets, bombs, enemy bullets, homing
    alien.ts        — grid, oscillation, row types, shooting
    boss.ts         — sine-wave tracking, retargeting, HP bar
    bunker.ts       — pixel grid, HP degradation, redraw
    collision.ts    — AABB, row-optimized lookup, crush detection
    particle.ts     — pools (hit sparks, fireworks), lifecycle
    audio.ts        — Web Audio SFX pool, HTML5 Audio BGM, watchdog
    storage.ts      — localStorage high score wrapper
  index.html       — template, canvas, audio elements
  css/style.css    — centering, background, canvas sizing
```

## Architecture Decisions

### Game Loop
`requestAnimationFrame` with dt capping at 250ms. Same logic as the 16ms timer but smoother rendering.

### Rendering
- Single `<canvas>` at 900×700 internal resolution
- Offscreen canvases for sprite caching (player + 6 alien frames)
- Static background cached to offscreen canvas
- Same visual effects: gradient background, nebula circles, scanlines, twinkling stars

### Audio
- **SFX:** Web Audio API with pre-decoded `AudioBuffer` pools for overlapping playback
- **BGM:** HTML5 `<audio>` with playlist cycling + 500ms stall watchdog (8 consecutive stalls = restart)

### Config
All spec values (speeds, dimensions, difficulty formulas) centralized in `types.ts`.

### State Machine
Same 6 states with identical transitions:
- `Start` (0) — title/attract screen
- `Running` (1) — active gameplay
- `WaveCleared` (2) — interstitial between waves
- `GameOver` (3) — no lives remaining
- `Paused` (4) — frozen gameplay
- `Victory` (5) — boss defeated, fireworks

## Implementation Order

### Phase 1: Skeleton
- HTML/CSS, TS config, build setup
- Game loop with `requestAnimationFrame`
- State machine shell
- Input handling

### Phase 2: Core Gameplay
- Player movement and shooting
- Alien grid, movement, animation, shooting
- AABB collision detection
- Scoring system

### Phase 3: Polish
- Bunkers with pixel-grid degradation
- Bomb weapon with area-of-effect
- Particle systems (hit sparks)
- Screen shake on player hit
- Invulnerability shield effect
- Difficulty scaling formulas

### Phase 4: Boss + States
- Wave 6 boss with sine-wave tracking, HP bar, homing bullets
- Start screen with attract mode
- Wave clear interstitial
- Game over screen
- Victory screen with fireworks
- Pause overlay

### Phase 5: Audio + Persistence
- Web Audio API SFX with pooling
- HTML5 Audio BGM with playlist and controls
- High score save/load via localStorage
- Music controls (M, N, +/-)
