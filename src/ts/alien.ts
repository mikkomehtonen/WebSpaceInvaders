// alien.ts — grid, oscillation, row types, shooting

import {
  CONFIG,
  alienSpeed,
  alienDrop,
  enemyBulletSpeed,
  enemyShootDelay,
  maxEnemyBullets,
  waveRows,
  bonusSecondShotChance,
  alienTypeForRow,
  alienColor,
  alienRowScore,
} from './types.js';
import type { BulletPool } from './bullet.js';

export interface Alien {
  x: number;
  y: number;
  row: number;
  col: number;
  type: number;
  alive: boolean;
}

export class AlienGrid {
  aliens: Alien[] = [];
  direction = 1;
  private speed: number;
  private drop: number;
  animTimer = 0;
  animFrame = 0;
  private shootTimer: number;
  level: number;
  rows: number;
  cols = CONFIG.ALIEN_COLS;

  constructor(level: number) {
    this.level = level;
    this.rows = waveRows(level);
    this.speed = alienSpeed(level);
    this.drop = alienDrop(level);
    this.shootTimer = enemyShootDelay(level);
    this.build();
  }

  private build(): void {
    const gridW = (this.cols - 1) * CONFIG.ALIEN_SPACING_X + CONFIG.ALIEN_W;
    const startX = (CONFIG.WIDTH - gridW) / 2;
    const startY = 90;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.aliens.push({
          x: startX + c * CONFIG.ALIEN_SPACING_X,
          y: startY + r * CONFIG.ALIEN_SPACING_Y,
          row: r,
          col: c,
          type: alienTypeForRow(r),
          alive: true,
        });
      }
    }
  }

  aliveCount(): number {
    let n = 0;
    for (const a of this.aliens) if (a.alive) n++;
    return n;
  }

  /** Bottom-most alive alien per column. Returns array of aliens. */
  private columnShooters(): Alien[] {
    const bottom: (Alien | null)[] = new Array(this.cols).fill(null);
    for (const a of this.aliens) {
      if (!a.alive) continue;
      const cur = bottom[a.col];
      if (cur === null || a.y > cur.y) bottom[a.col] = a;
    }
    return bottom.filter((a): a is Alien => a !== null);
  }

  update(dt: number, bullets: BulletPool): void {
    // Movement
    const dx = this.speed * dt * this.direction;
    let hitEdge = false;
    for (const a of this.aliens) {
      if (!a.alive) continue;
      a.x += dx;
    }
    // Check bounds
    let minLeft = Infinity;
    let maxRight = -Infinity;
    for (const a of this.aliens) {
      if (!a.alive) continue;
      if (a.x < minLeft) minLeft = a.x;
      if (a.x + CONFIG.ALIEN_W > maxRight) maxRight = a.x + CONFIG.ALIEN_W;
    }
    if (this.direction === 1 && maxRight > CONFIG.WIDTH - CONFIG.ALIEN_MARGIN) {
      hitEdge = true;
    } else if (this.direction === -1 && minLeft < CONFIG.ALIEN_MARGIN) {
      hitEdge = true;
    }
    if (hitEdge) {
      this.direction *= -1;
      this.speed += CONFIG.ALIEN_SPEED_INCREMENT;
      for (const a of this.aliens) {
        if (!a.alive) continue;
        a.y += this.drop;
        // undo overshoot
        if (this.direction === 1) a.x += CONFIG.ALIEN_SPEED_INCREMENT * dt;
        else a.x -= CONFIG.ALIEN_SPEED_INCREMENT * dt;
      }
    }

    // Animation
    this.animTimer += dt;
    if (this.animTimer >= CONFIG.ALIEN_ANIM_INTERVAL) {
      this.animTimer -= CONFIG.ALIEN_ANIM_INTERVAL;
      this.animFrame = this.animFrame === 0 ? 1 : 0;
    }

    // Shooting
    this.shootTimer -= dt;
    if (this.shootTimer <= 0) {
      const shooters = this.columnShooters();
      if (shooters.length > 0 && bullets.enemyBulletCount() < maxEnemyBullets(this.level)) {
        const shooter = shooters[Math.floor(Math.random() * shooters.length)];
        const bs = enemyBulletSpeed(this.level);
        bullets.spawnEnemyBullet(shooter.x + CONFIG.ALIEN_W / 2 - 2, shooter.y + CONFIG.ALIEN_H, bs, 1);
        // Bonus second shot
        if (Math.random() < bonusSecondShotChance(this.level) && shooters.length > 1) {
          let s2 = shooters[Math.floor(Math.random() * shooters.length)];
          if (s2 === shooter) s2 = shooters[(shooters.indexOf(s2) + 1) % shooters.length];
          bullets.spawnEnemyBullet(s2.x + CONFIG.ALIEN_W / 2 - 2, s2.y + CONFIG.ALIEN_H, bs, 1);
        }
      }
      this.shootTimer = enemyShootDelay(this.level);
    }
  }

  /** Has any alien reached the player's Y level (game over condition)? */
  reachedBottom(playerY: number): boolean {
    for (const a of this.aliens) {
      if (!a.alive) continue;
      if (a.y + CONFIG.ALIEN_H >= playerY) return true;
    }
    return false;
  }

  colorForRow(row: number): string {
    return alienColor(row);
  }

  scoreForRow(row: number): number {
    return alienRowScore(row);
  }
}
