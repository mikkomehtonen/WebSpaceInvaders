# Qt Space Invaders — Application Specification

## 1. Overview

**Name:** Qt Space Invaders  
**Bundle ID:** `com.mehtonen.QtSpaceInvaders`  
**Version:** 0.1  
**License:** Proprietary  
**Platform:** Desktop (Linux, macOS, Windows), distributable via Flatpak

A classic Space Invaders arcade game built with Qt 6 and QML. The player controls a ship at the bottom of the screen, defending against descending waves of alien invaders. Six waves of increasing difficulty culminate in a boss fight on wave 6.

## 2. Technical Architecture

### 2.1 Technology Stack
| Component | Technology |
|---|---|
| Framework | Qt 6.8+ |
| UI Layer | Qt Quick (QML) |
| Rendering | QML `Canvas` (2D, pixel-art, `FramebufferObject` target, cooperative render strategy) |
| Audio | Qt Multimedia (`SoundEffect` for SFX, `MediaPlayer` + `AudioOutput` for BGM) |
| Persistence | `QtQuick.LocalStorage` (SQLite) |
| Build System | CMake 3.16+ |
| Language | C++ entry point, QML for all game logic |

### 2.2 Project Structure
```
main.cpp                              — Qt app bootstrap, QQmlApplicationEngine
Main.qml                              — Entire game logic, rendering, input, audio (~1900 lines)
CMakeLists.txt                        — Build configuration, QML module + resources
assets/sfx/                           — WAV sound effects (5 files)
assets/music/                         — OGG background music (2 tracks)
icons/hicolor/                        — Application icons
com.mehtonen.QtSpaceInvaders.*        — Desktop entry, Flatpak manifest, AppData metadata
```

### 2.3 Window Configuration
- **Fixed size:** 900 × 700 pixels (no resize, no maximize, no fullscreen)
- **Background color:** `#06070a` (near-black)
- **Title bar:** Title + close + minimize only

## 3. Game States

The game is a finite-state machine with six states:

| State | ID | Description |
|---|---|---|
| `stateStart` | 0 | Title/attract screen with mission brief and auto-playing ship |
| `stateRunning` | 1 | Active gameplay |
| `stateWaveCleared` | 2 | Interstitial between waves; awaits Enter for next wave |
| `stateGameOver` | 3 | Player has no lives remaining |
| `statePaused` | 4 | Gameplay frozen, overlay shown |
| `stateVictory` | 5 | Boss defeated; fireworks celebration |

**State transitions:**
```
Start ──Enter──► Running ──all aliens dead──► WaveCleared ──Enter──► Running (level++)
                      │                              │
                      │ (level == 6)                 │ (level+1 == 6 → boss wave)
                      ▼                              ▼
                  Victory ◄─────────────────── Running (boss dead)
                      │
                      └──Enter──► Start (new game)

Running ──P──► Paused ──P──► Running
Running ──lives == 0──► GameOver ──Enter──► Start (new game)
```

## 4. Gameplay Mechanics

### 4.1 Player
| Property | Value |
|---|---|
| Dimensions | 56 × 24 px |
| Position | Horizontal only, Y = height − 70 |
| Speed | 360 px/s |
| Horizontal bounds | [10, width − 66] |
| Starting lives | 3 |
| Invulnerability after hit | 2.0 seconds (blinking shield effect) |
| Shoot cooldown | 0.30 seconds |
| Bullet speed | 520 px/s |

### 4.2 Player Weapons

#### Normal Shot
- Triggered by `Space` (auto-fire while held)
- Single projectile, 4 × 14 px, white with blue trail
- Deals 1 damage per hit

#### Bomb
- Triggered by `B` key
- Acquired every 1000 score points (max 3 stored)
- Slower projectile (260 px/s), 10 × 16 px, golden
- Area-of-effect: on impact, deals 4 damage to the directly hit alien and 2 damage to adjacent aliens (within +20 px horizontally and +16 px vertically of the hit target)

### 4.3 Alien Invaders

#### Standard Aliens
- **Grid:** 5–7 rows × 11 columns (rows increase with level: `min(7, 5 + floor((level-1)/2))`)
- **Dimensions:** 36 × 26 px
- **Spacing:** 54 px horizontal, 42 px vertical
- **Animation:** 2-frame animation, toggling every 0.30 seconds
- **Movement:** Horizontal oscillation; when hitting screen margin (18 px), reverse direction, increase speed by 7 px/s, and drop down by `alienDrop` pixels

#### Three Alien Types (by row)
| Rows | Type | Color | Score |
|---|---|---|---|
| 0–1 | Type 0 | `#ff8f8f` (red) | `(6 - row) × 10` → 60, 50 |
| 2–3 | Type 1 | `#ffd67e` (yellow) | 40, 30 |
| 4+ | Type 2 | `#98ff95` (green) | 20, 10 |

#### Enemy Fire
- Bottom-most alien per column selected as potential shooter
- Random shooter picked from column bottoms
- Bullet speed and fire rate scale with level
- Maximum concurrent enemy bullets increases with level: `min(8, 2 + floor((level-1)/2))`
- Higher levels have a chance to fire a bonus second shot: `min(0.45, (level-1) × 0.06)`
- Boss bullets are homing (steer toward player, max lateral speed 260 px/s, deal 3 damage)

### 4.4 Boss (Wave 6)
| Property | Value |
|---|---|
| Dimensions | 120 × 84 px |
| Hit points | 28 |
| Movement | Sine-wave horizontal tracking toward random targets, retargets every 0.85 s |
| Bullet type | Homing, 12 × 24 px, 3 damage, fire rate 0.40 s |
| Max enemy bullets | 4 |
| Bullet speed | 320 px/s |
| Score on kill | 2000 |
| Visuals | Red/orange with pulsing glow, HP bar above |

### 4.5 Bunkers (Shields)
- **Count:** 4 bunkers, evenly spaced
- **Construction:** 5-row × 8-column pixel pattern per bunker, 10 px cells
- **HP per cell:** 3 (visual degradation: green → dark green → very dark green)
- **Destruction:** Player bullets deal 2 damage, enemy bullets deal `bullet.damage` (1 or 3), alien contact deals 5 HP/s crush rate
- **Regeneration:** None (bunkers are recreated each new wave)

### 4.6 Difficulty Scaling
| Parameter | Formula |
|---|---|
| Alien speed | `45 + (level-1) × 14` px/s |
| Alien drop | `22 + min(14, (level-1) × 2)` px |
| Enemy bullet speed | `250 + (level-1) × 28` px/s |
| Enemy shoot delay | `max(0.16, 0.90 - (level-1) × 0.08)` s |
| Max enemy bullets | `min(8, 2 + floor((level-1)/2))` |
| Wave rows | `min(7, 5 + floor((level-1)/2))` |

## 5. Scoring

| Event | Points |
|---|---|
| Kill alien (row 0) | 60 |
| Kill alien (row 1) | 50 |
| Kill alien (row 2) | 40 |
| Kill alien (row 3) | 30 |
| Kill alien (row 4) | 20 |
| Kill alien (row 5+) | 10 |
| Kill boss | 2000 |
| Bomb reward threshold | Every 1000 points (max 3 bombs stored) |

**High score** persists across sessions via SQLite (`QtSpaceInvadersDB`, table `highscores`). Saved on wave clear, game over, and window close.

## 6. Visual Effects

### 6.1 Background
- Gradient: `#060710` → `#090c18` → `#020306`
- Two nebula circles (blue, low opacity)
- Scanline overlay (very subtle, 3.5% opacity)
- 50 twinkling stars (sine-wave opacity modulation)

### 6.2 Particle Systems
| System | Max count | Purpose |
|---|---|---|
| `hitParticles` | 400 | Alien destruction sparks (14 per hit, colored by alien type) |
| `fireworks` | 360 | Victory celebration (34 per burst, multi-color palette, spawned every 0.30 s) |

### 6.3 Screen Shake
- Triggered when player is hit
- Intensity: 20 px, Duration: 0.30 s

### 6.4 Player Invulnerability
- Pulsing white circle shield (radius oscillates with `sin(renderClock × 16)`)
- Alpha: 0.20–0.36

### 6.5 Rendering Optimization
- Offscreen sprite caching: 7 canvas items pre-rendered (player + 6 alien frames)
- Static background cached to offscreen canvas
- Cooperative rendering with `requestPaint()` driven by 16 ms timer

## 7. Audio

### 7.1 Sound Effects (WAV)
| ID | File | Volume |
|---|---|---|
| `sfxShoot` | `shoot.wav` | 0.55 |
| `sfxAlienHit` | `alien_hit.wav` | 0.55 (rate-limited to 0.045 s cooldown) |
| `sfxPlayerHit` | `player_hit.wav` | 0.66 |
| `sfxWaveClear` | `wave_clear.wav` | 0.55 |
| `sfxGameOver` | `game_over.wav` | 0.55 |

### 7.2 Background Music (OGG)
- **Playlist:** `orbital_siege_loop.ogg`, `galactic_onslaught.ogg`
- **Behavior:** Auto-cycling playlist, default volume 0.15
- **Watchdog:** 500 ms timer detects stalled playback (position not advancing), restarts after 8 consecutive stalls
- **Controls:** `M` toggle, `N` next track, `-`/`=` volume ±0.05

## 8. Input Controls

| Key | Action |
|---|---|
| `Enter` / `Return` | Start game / next wave / restart |
| `A` / `Left Arrow` | Move left |
| `D` / `Right Arrow` | Move right |
| `Space` | Fire (auto-repeat while held) |
| `B` | Launch bomb |
| `P` | Pause / resume |
| `H` | Toggle help overlay |
| `M` | Toggle music |
| `N` | Next music track |
| `-` / `_` | Music volume down |
| `=` / `+` | Music volume up |

Auto-repeat key events are ignored. Help overlay blocks all game input.

## 9. Collision Detection

All collisions use AABB (Axis-Aligned Bounding Box). Optimization: aliens are indexed by row, and bullet-vs-alien checks first verify vertical overlap against the row anchor before iterating individual aliens.

### Collision Matrix
| Projectile | Target | Effect |
|---|---|---|
| Player bullet | Alien | 1 damage, bullet destroyed |
| Player bullet | Bunker cell | Cell −2 HP, bullet destroyed |
| Player bomb | Alien (direct) | 4 damage, bomb destroyed |
| Player bomb | Alien (adjacent) | 2 damage (area effect) |
| Player bomb | Bunker cell | Cell −3 HP (or 0), bomb destroyed |
| Enemy bullet | Player | Lose 1 life (if not invulnerable) |
| Enemy bullet | Bunker cell | Cell −`bullet.damage` HP, bullet destroyed |
| Alien | Bunker cell | Cell −5 HP/s (continuous crush) |
| Alien | Player Y-level | Game over |

## 10. Persistence

- **Storage:** `QtQuick.LocalStorage` (synchronous SQLite)
- **Database:** `QtSpaceInvadersDB`, version 1.0
- **Schema:** `highscores(name TEXT UNIQUE, value INTEGER)`
- **Key:** `highScore`
- **Write policy:** Dirty-flagged; flushed on wave clear, game over, window hide, and window close

## 11. Game Loop

```
Timer (16 ms interval, capped dt = 250 ms)
├── Compute delta time
├── Update render clock
├── Branch by game state:
│   ├── Running  → stepSimulation(dt)
│   ├── Start    → stepStartAttractMode(dt)
│   └── Victory  → stepVictoryEffects(dt)
├── Update invader animation frame (Running only)
└── requestPaint() on gameCanvas
```

The game loop is timer-driven (not frame-rate adaptive beyond dt capping). A 1-second startup warmup timer delays loop start to allow resource loading.
