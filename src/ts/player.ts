// player.ts — ship movement, shooting, invulnerability

import { CONFIG } from './types.js';
import type { Input } from './input.js';

export class Player {
  x: number;
  y: number;
  w = CONFIG.PLAYER_W;
  h = CONFIG.PLAYER_H;
  lives: number = CONFIG.PLAYER_START_LIVES;
  invulnTimer = 0;
  private shootCooldown = 0;
  bombs = 0;
  private scoreSinceBomb = 0;
  alive = true;

  constructor() {
    this.x = (CONFIG.WIDTH - this.w) / 2;
    this.y = CONFIG.HEIGHT - CONFIG.PLAYER_Y_OFFSET;
  }

  reset(): void {
    this.x = (CONFIG.WIDTH - this.w) / 2;
    this.y = CONFIG.HEIGHT - CONFIG.PLAYER_Y_OFFSET;
    this.lives = CONFIG.PLAYER_START_LIVES;
    this.invulnTimer = 0;
    this.shootCooldown = 0;
    this.bombs = 0;
    this.scoreSinceBomb = 0;
    this.alive = true;
  }

  resetPosition(): void {
    this.x = (CONFIG.WIDTH - this.w) / 2;
    this.invulnTimer = 0;
    this.shootCooldown = 0;
  }

  update(dt: number, input: Input): void {
    // Movement
    let dir = 0;
    if (input.isDown('a') || input.isDown('left')) dir -= 1;
    if (input.isDown('d') || input.isDown('right')) dir += 1;
    this.x += dir * CONFIG.PLAYER_SPEED * dt;

    const leftBound = CONFIG.PLAYER_LEFT_BOUND;
    const rightBound = CONFIG.WIDTH - CONFIG.PLAYER_RIGHT_BOUND_OFFSET;
    if (this.x < leftBound) this.x = leftBound;
    if (this.x > rightBound) this.x = rightBound;

    // Timers
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
  }

  /** Returns true if the player can fire a normal shot now (space held + cooldown ready). */
  wantsShoot(): boolean {
    if (this.shootCooldown > 0) return false;
    return true;
  }

  notifyShot(): void {
    this.shootCooldown = CONFIG.PLAYER_SHOOT_COOLDOWN;
  }

  /** Register score to award bombs every threshold points. Returns count of bombs awarded. */
  addScore(points: number): number {
    const before = Math.floor(this.scoreSinceBomb / CONFIG.BOMB_REWARD_THRESHOLD);
    this.scoreSinceBomb += points;
    const after = Math.floor(this.scoreSinceBomb / CONFIG.BOMB_REWARD_THRESHOLD);
    const awarded = after - before;
    if (awarded > 0) {
      this.bombs = Math.min(CONFIG.BOMB_MAX_STORED, this.bombs + awarded);
    }
    return awarded;
  }

  consumeBomb(): boolean {
    if (this.bombs <= 0) return false;
    this.bombs -= 1;
    return true;
  }

  onHit(): boolean {
    if (this.invulnTimer > 0) return false;
    this.lives -= 1;
    this.invulnTimer = CONFIG.PLAYER_INVULN_TIME;
    if (this.lives < 0) this.lives = 0;
    return true;
  }

  isInvulnerable(): boolean {
    return this.invulnTimer > 0;
  }

  get centerX(): number {
    return this.x + this.w / 2;
  }
}
