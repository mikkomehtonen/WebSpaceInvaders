// bullet.ts — player bullets, bombs, enemy bullets, homing

import { CONFIG } from './types.js';
import type { Bullet } from './types.js';
import type { Player } from './player.js';

export class BulletPool {
  playerBullets: Bullet[] = [];
  enemyBullets: Bullet[] = [];

  private make(x: number, y: number, vx: number, vy: number, w: number, h: number, damage: number): Bullet {
    return { x, y, vx, vy, w, h, damage, active: true, homing: false, isBomb: false };
  }

  spawnPlayerBullet(x: number, y: number): void {
    this.playerBullets.push(
      this.make(x, y, 0, -CONFIG.PLAYER_BULLET_SPEED, CONFIG.PLAYER_BULLET_W, CONFIG.PLAYER_BULLET_H, 1)
    );
  }

  spawnBomb(x: number, y: number): void {
    const b = this.make(x, y, 0, -CONFIG.BOMB_SPEED, CONFIG.BOMB_W, CONFIG.BOMB_H, CONFIG.BOMB_DIRECT_DAMAGE);
    b.isBomb = true;
    this.playerBullets.push(b);
  }

  spawnEnemyBullet(x: number, y: number, speed: number, damage: number): void {
    this.enemyBullets.push(this.make(x, y, 0, speed, 4, 14, damage));
  }

  spawnHomingBullet(x: number, y: number, speed: number, damage: number): void {
    const b = this.make(x, y, 0, speed, CONFIG.BOSS_BULLET_W, CONFIG.BOSS_BULLET_H, damage);
    b.homing = true;
    this.enemyBullets.push(b);
  }

  update(dt: number, player: Player | null): void {
    // Player bullets (and bombs) move straight up
    for (const b of this.playerBullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y + b.h < 0) b.active = false;
    }

    // Enemy bullets move down; homing steer toward player
    for (const b of this.enemyBullets) {
      if (!b.active) continue;
      if (b.homing && player) {
        const targetX = player.centerX;
        const dx = targetX - b.x;
        const desiredVx = Math.abs(dx) > 1 ? Math.sign(dx) * CONFIG.HOMING_MAX_LATERAL : 0;
        // Steer vx toward desired
        b.vx += (desiredVx - b.vx) * Math.min(1, dt * 6);
        b.x += b.vx * dt;
      }
      b.y += b.vy * dt;
      if (b.y > CONFIG.HEIGHT) b.active = false;
    }

    // Compact pools
    this.playerBullets = this.playerBullets.filter((b) => b.active);
    this.enemyBullets = this.enemyBullets.filter((b) => b.active);
  }

  enemyBulletCount(): number {
    return this.enemyBullets.length;
  }

  clear(): void {
    this.playerBullets = [];
    this.enemyBullets = [];
  }
}
