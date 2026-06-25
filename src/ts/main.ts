// main.ts — entry point, game loop, state machine

import { CONFIG, GameState } from './types.js';
import { Input } from './input.js';
import { Storage } from './storage.js';
import { Player } from './player.js';
import { BulletPool } from './bullet.js';
import { AlienGrid } from './alien.js';
import { Boss } from './boss.js';
import { BunkerManager } from './bunker.js';
import { ParticlePool, FireworkController } from './particle.js';
import { CollisionSystem } from './collision.js';
import type { CollisionCallbacks } from './collision.js';
import { Renderer } from './renderer.js';
import { AudioManager } from './audio.js';
import type { Alien } from './alien.js';

class Game {
  private canvas: HTMLCanvasElement;
  private renderer: Renderer;
  private input: Input;
  private storage: Storage;
  private audio: AudioManager;
  private collision = new CollisionSystem();

  private state: GameState = GameState.Start;
  private level = 1;
  private score = 0;
  private isNewRecord = false;

  private player = new Player();
  private bullets = new BulletPool();
  private grid: AlienGrid | null = null;
  private boss: Boss | null = null;
  private bunkers = new BunkerManager();
  private hitParticles = new ParticlePool(CONFIG.HIT_PARTICLE_MAX, false);
  private fireworks = new ParticlePool(CONFIG.FIREWORK_MAX, true);
  private fireworkController = new FireworkController();

  private collisionCallbacks: CollisionCallbacks = {
    onAlienKilled: (alien: Alien, points: number) => {
      this.addScore(points);
      const cx = alien.x + CONFIG.ALIEN_W / 2;
      const cy = alien.y + CONFIG.ALIEN_H / 2;
      const color = alien.row < 0 ? '#ff8844' : this.grid!.colorForRow(alien.row);
      this.hitParticles.spawnHit(cx, cy, color);
      this.audio.playSfx('alienHit');
    },
    onPlayerHit: () => {
      this.renderer.shake();
      this.audio.playSfx('playerHit');
    },
  };

  // Attract mode
  private attractX = (CONFIG.WIDTH - CONFIG.PLAYER_W) / 2;
  private attractDir = 1;

  private lastTime = 0;
  private rafId = 0;

  constructor() {
    this.canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
    this.renderer = new Renderer(this.canvas);
    this.input = new Input();
    this.storage = new Storage();
    this.audio = new AudioManager();
    this.audio.bindTrackEnded();
  }

  start(): void {
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private loop = (now: number): void => {
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (dt > CONFIG.DT_CAP) dt = CONFIG.DT_CAP;

    this.renderer.update(dt);
    this.step(dt);
    this.render();
    this.input.endFrame();
    this.rafId = requestAnimationFrame(this.loop);
  };

  // ----- State stepping -----

  private step(dt: number): void {
    // Global help overlay toggle (always available)
    if (this.input.consumePressRaw('h')) {
      this.input.helpOverlay = !this.input.helpOverlay;
    }

    switch (this.state) {
      case GameState.Start:
        this.stepStart(dt);
        break;
      case GameState.Running:
        this.stepRunning(dt);
        break;
      case GameState.WaveCleared:
        this.stepWaveCleared(dt);
        break;
      case GameState.GameOver:
        this.stepGameOver(dt);
        break;
      case GameState.Paused:
        this.stepPaused(dt);
        break;
      case GameState.Victory:
        this.stepVictory(dt);
        break;
    }
  }

  private stepStart(dt: number): void {
    // Attract mode: auto-playing ship oscillating
    this.attractX += this.attractDir * 180 * dt;
    const left = CONFIG.PLAYER_LEFT_BOUND;
    const right = CONFIG.WIDTH - CONFIG.PLAYER_RIGHT_BOUND_OFFSET;
    if (this.attractX > right) {
      this.attractX = right;
      this.attractDir = -1;
    } else if (this.attractX < left) {
      this.attractX = left;
      this.attractDir = 1;
    }
    this.hitParticles.update(dt);

    if (this.input.consumePress('enter')) {
      this.audio.init().then(() => this.audio.startMusic());
      this.newGame();
    }
  }

  private stepRunning(dt: number): void {
    // Pause toggle
    if (this.input.consumePress('p')) {
      this.state = GameState.Paused;
      return;
    }

    // Player movement
    this.player.update(dt, this.input);

    // Shooting (auto-fire while held)
    if (this.input.isDown('space') && this.player.wantsShoot()) {
      this.bullets.spawnPlayerBullet(this.player.centerX - CONFIG.PLAYER_BULLET_W / 2, this.player.y);
      this.player.notifyShot();
      this.audio.playSfx('shoot');
    }

    // Bomb (one-shot)
    if (this.input.consumePress('b') && this.player.consumeBomb()) {
      this.bullets.spawnBomb(this.player.centerX - CONFIG.BOMB_W / 2, this.player.y);
      this.audio.playSfx('shoot');
    }

    // Music controls
    this.handleMusicControls();

    // Alien grid or boss update
    if (this.grid) {
      this.grid.update(dt, this.bullets);
    }
    if (this.boss) {
      this.boss.update(dt, this.bullets, this.player);
    }

    // Bullets
    this.bullets.update(dt, this.player);

    // Collisions
    if (this.grid) {
      this.collision.checkPlayerBulletsVsAliens(this.bullets, this.grid, this.collisionCallbacks);
      this.collision.checkAlienCrushBunkers(this.grid, this.bunkers, dt);
    }
    if (this.boss) {
      this.collision.checkPlayerBulletsVsBoss(this.bullets, this.boss, this.collisionCallbacks);
    }
    this.collision.checkPlayerBulletsVsBunkers(this.bullets, this.bunkers);
    this.collision.checkEnemyBulletsVsBunkers(this.bullets, this.bunkers);
    this.collision.checkEnemyBulletsVsPlayer(this.bullets, this.player, this.collisionCallbacks);

    // Particles
    this.hitParticles.update(dt);

    // Win/lose checks
    if (this.grid && this.grid.aliveCount() === 0) {
      this.enterWaveCleared();
      return;
    }
    if (this.boss && !this.boss.alive) {
      this.enterVictory();
      return;
    }
    if (this.player.lives <= 0) {
      this.enterGameOver();
      return;
    }
    if (this.grid && this.grid.reachedBottom(this.player.y)) {
      this.enterGameOver();
      return;
    }
  }

  private stepWaveCleared(dt: number): void {
    this.hitParticles.update(dt);
    if (this.input.consumePress('enter')) {
      this.level++;
      this.startWave();
      this.state = GameState.Running;
    }
  }

  private stepGameOver(dt: number): void {
    this.hitParticles.update(dt);
    if (this.input.consumePress('enter')) {
      this.resetToStart();
    }
  }

  private stepPaused(dt: number): void {
    if (this.input.consumePress('p')) {
      this.state = GameState.Running;
    }
  }

  private stepVictory(dt: number): void {
    this.fireworkController.update(dt, this.fireworks);
    this.fireworks.update(dt);
    this.hitParticles.update(dt);
    if (this.input.consumePress('enter')) {
      this.resetToStart();
    }
  }

  // ----- State transitions -----

  private newGame(): void {
    this.level = 1;
    this.score = 0;
    this.isNewRecord = false;
    this.player.reset();
    this.hitParticles.clear();
    this.fireworks.clear();
    this.fireworkController.reset();
    this.startWave();
    this.state = GameState.Running;
  }

  private startWave(): void {
    this.bullets.clear();
    this.bunkers.reset();
    this.player.resetPosition();
    this.hitParticles.clear();
    if (this.level === CONFIG.BOSS_WAVE) {
      this.grid = null;
      this.boss = new Boss();
    } else {
      this.grid = new AlienGrid(this.level);
      this.boss = null;
    }
  }

  private enterWaveCleared(): void {
    this.state = GameState.WaveCleared;
    this.audio.playSfx('waveClear');
    this.saveHighScore();
  }

  private enterGameOver(): void {
    this.state = GameState.GameOver;
    this.audio.playSfx('gameOver');
    this.isNewRecord = this.saveHighScore();
  }

  private enterVictory(): void {
    this.state = GameState.Victory;
    this.fireworkController.reset();
    this.isNewRecord = this.saveHighScore();
  }

  private resetToStart(): void {
    this.saveHighScore();
    this.state = GameState.Start;
    this.grid = null;
    this.boss = null;
    this.bullets.clear();
    this.hitParticles.clear();
    this.fireworks.clear();
    this.player.reset();
  }

  private saveHighScore(): boolean {
    const isNew = this.storage.submitScore(this.score);
    this.storage.flush();
    return isNew;
  }

  private addScore(points: number): void {
    this.score += points;
    this.player.addScore(points);
  }

  private handleMusicControls(): void {
    if (this.input.consumePress('m')) this.audio.toggleMusic();
    if (this.input.consumePress('n')) this.audio.nextTrack();
    if (this.input.consumePress('-')) this.audio.volumeDown();
    if (this.input.consumePress('=')) this.audio.volumeUp();
  }

  // ----- Rendering -----

  private render(): void {
    const ctx = this.renderer.ctx;
    ctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

    switch (this.state) {
      case GameState.Start:
        this.renderStart();
        break;
      case GameState.Running:
        this.renderWorld();
        if (this.input.helpOverlay) this.renderer.drawHelpOverlay();
        break;
      case GameState.WaveCleared:
        this.renderWorld();
        this.renderer.drawWaveClearedScreen(this.level);
        break;
      case GameState.GameOver:
        this.renderWorld();
        this.renderer.drawGameOverScreen(this.score, this.storage.getHighScore(), this.isNewRecord);
        break;
      case GameState.Paused:
        this.renderWorld();
        this.renderer.drawPauseScreen();
        if (this.input.helpOverlay) this.renderer.drawHelpOverlay();
        break;
      case GameState.Victory:
        this.renderVictory();
        break;
    }
  }

  private renderStart(): void {
    this.renderer.drawBackground();
    // Attract ship
    const ctx = this.renderer.ctx;
    ctx.drawImage(this.renderer.playerSprite, Math.round(this.attractX), CONFIG.HEIGHT - CONFIG.PLAYER_Y_OFFSET);
    this.renderer.drawParticles([this.hitParticles]);
    this.renderer.drawStartScreen(this.storage.getHighScore(), this.input.helpOverlay);
  }

  private renderWorld(): void {
    this.renderer.drawWorld(
      this.player,
      this.grid,
      this.boss,
      this.bullets,
      this.bunkers,
      [this.hitParticles],
      this.score,
      this.storage.getHighScore(),
      this.level
    );
  }

  private renderVictory(): void {
    this.renderer.drawBackground();
    this.renderer.drawParticles([this.fireworks, this.hitParticles]);
    // Show final player ship
    const ctx = this.renderer.ctx;
    ctx.drawImage(this.renderer.playerSprite, Math.round(this.player.x), this.player.y);
    this.renderer.drawVictoryScreen(this.score, this.storage.getHighScore());
  }
}

// Expose the player sprite for attract/victory rendering
// (added as a readonly getter on Renderer via property)

function boot(): void {
  const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const game = new Game();
  game.start();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
