// collision.ts — AABB, row-optimized lookup, crush detection

import { CONFIG } from './types.js';
import type { Rect } from './types.js';
import type { Bullet } from './types.js';
import type { BulletPool } from './bullet.js';
import type { AlienGrid, Alien } from './alien.js';
import type { BunkerManager, Bunker } from './bunker.js';
import type { Player } from './player.js';
import type { Boss } from './boss.js';

export function aabb(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export interface CollisionCallbacks {
  onAlienKilled: (alien: Alien, score: number) => void;
  onPlayerHit: () => void;
}

export class CollisionSystem {
  /** Player bullets & bombs vs aliens. Returns nothing; uses callbacks. */
  checkPlayerBulletsVsAliens(
    bullets: BulletPool,
    grid: AlienGrid,
    cb: CollisionCallbacks
  ): void {
    // Group alive aliens by row for row-optimized lookup
    const byRow = new Map<number, Alien[]>();
    for (const a of grid.aliens) {
      if (!a.alive) continue;
      let arr = byRow.get(a.row);
      if (!arr) {
        arr = [];
        byRow.set(a.row, arr);
      }
      arr.push(a);
    }

    for (const b of bullets.playerBullets) {
      if (!b.active) continue;
      const bRect: Rect = { x: b.x, y: b.y, w: b.w, h: b.h };

      if (b.isBomb) {
        // Bomb: find direct hit alien
        let directHit: Alien | null = null;
        for (const [, arr] of byRow) {
          // row-anchor vertical overlap check
          if (arr.length === 0) continue;
          const rowY = arr[0].y;
          if (bRect.y > rowY + CONFIG.ALIEN_H || bRect.y + bRect.h < rowY) continue;
          for (const a of arr) {
            if (aabb(bRect, { x: a.x, y: a.y, w: CONFIG.ALIEN_W, h: CONFIG.ALIEN_H })) {
              directHit = a;
              break;
            }
          }
          if (directHit) break;
        }
        if (directHit) {
          // Direct: 4 damage (kill), award score
          directHit.alive = false;
          cb.onAlienKilled(directHit, grid.scoreForRow(directHit.row));
          // AoE: adjacent aliens within +20px horiz and +16px vert
          for (const a of grid.aliens) {
            if (!a.alive || a === directHit) continue;
            const dx = Math.abs(a.x - directHit.x);
            const dy = Math.abs(a.y - directHit.y);
            if (dx <= CONFIG.ALIEN_W + CONFIG.BOMB_AOE_HORZ && dy <= CONFIG.ALIEN_H + CONFIG.BOMB_AOE_VERT) {
              a.alive = false;
              cb.onAlienKilled(a, grid.scoreForRow(a.row));
            }
          }
          b.active = false;
        }
      } else {
        // Normal bullet: 1 damage (kill first alien hit)
        let killed: Alien | null = null;
        for (const [, arr] of byRow) {
          if (arr.length === 0) continue;
          const rowY = arr[0].y;
          if (bRect.y > rowY + CONFIG.ALIEN_H || bRect.y + bRect.h < rowY) continue;
          for (const a of arr) {
            if (aabb(bRect, { x: a.x, y: a.y, w: CONFIG.ALIEN_W, h: CONFIG.ALIEN_H })) {
              killed = a;
              break;
            }
          }
          if (killed) break;
        }
        if (killed) {
          killed.alive = false;
          cb.onAlienKilled(killed, grid.scoreForRow(killed.row));
          b.active = false;
        }
      }
    }
  }

  /** Player bullets & bombs vs boss. */
  checkPlayerBulletsVsBoss(bullets: BulletPool, boss: Boss, cb: CollisionCallbacks): void {
    if (!boss.alive) return;
    const bossRect: Rect = { x: boss.x, y: boss.y, w: boss.w, h: boss.h };
    for (const b of bullets.playerBullets) {
      if (!b.active) continue;
      const bRect: Rect = { x: b.x, y: b.y, w: b.w, h: b.h };
      if (aabb(bRect, bossRect)) {
        const killed = boss.takeDamage(b.damage);
        b.active = false;
        if (killed) {
          cb.onAlienKilled({ x: boss.x, y: boss.y, row: -1, col: -1, type: -1, alive: false } as Alien, CONFIG.BOSS_SCORE);
        }
      }
    }
  }

  /** Player bullets & bombs vs bunkers. */
  checkPlayerBulletsVsBunkers(bullets: BulletPool, bunkers: BunkerManager): void {
    for (const b of bullets.playerBullets) {
      if (!b.active) continue;
      const bRect: Rect = { x: b.x, y: b.y, w: b.w, h: b.h };
      for (const bunker of bunkers.bunkers) {
        if (!aabb(bRect, { x: bunker.x, y: bunker.y, w: bunker.w, h: bunker.h })) continue;
        if (this.bulletHitsBunkerCell(b, bunker, b.isBomb ? CONFIG.BUNKER_BOMB_DMG : CONFIG.BUNKER_PLAYER_BULLET_DMG)) {
          b.active = false;
          break;
        }
      }
    }
  }

  private bulletHitsBunkerCell(b: Bullet, bunker: Bunker, dmg: number): boolean {
    const bRect: Rect = { x: b.x, y: b.y, w: b.w, h: b.h };
    for (let r = 0; r < CONFIG.BUNKER_ROWS; r++) {
      for (let c = 0; c < CONFIG.BUNKER_COLS; c++) {
        const cell = bunker.cells[r][c];
        if (!cell.alive) continue;
        const cr = bunker.cellRect(r, c);
        if (aabb(bRect, cr)) {
          bunker.damageCell(r, c, dmg);
          return true;
        }
      }
    }
    return false;
  }

  /** Enemy bullets vs player. */
  checkEnemyBulletsVsPlayer(bullets: BulletPool, player: Player, cb: CollisionCallbacks): void {
    const pRect: Rect = { x: player.x, y: player.y, w: player.w, h: player.h };
    for (const b of bullets.enemyBullets) {
      if (!b.active) continue;
      const bRect: Rect = { x: b.x, y: b.y, w: b.w, h: b.h };
      if (aabb(bRect, pRect)) {
        b.active = false;
        if (player.onHit()) {
          cb.onPlayerHit();
        }
      }
    }
  }

  /** Enemy bullets vs bunkers. */
  checkEnemyBulletsVsBunkers(bullets: BulletPool, bunkers: BunkerManager): void {
    for (const b of bullets.enemyBullets) {
      if (!b.active) continue;
      const bRect: Rect = { x: b.x, y: b.y, w: b.w, h: b.h };
      for (const bunker of bunkers.bunkers) {
        if (!aabb(bRect, { x: bunker.x, y: bunker.y, w: bunker.w, h: bunker.h })) continue;
        if (this.bulletHitsBunkerCell(b, bunker, b.damage)) {
          b.active = false;
          break;
        }
      }
    }
  }

  /** Alien crush vs bunkers (continuous, dt-based, 5 HP/s). */
  checkAlienCrushBunkers(grid: AlienGrid, bunkers: BunkerManager, dt: number): void {
    const crushDmg = CONFIG.BUNKER_ALIEN_CRUSH_RATE * dt;
    for (const a of grid.aliens) {
      if (!a.alive) continue;
      const aRect: Rect = { x: a.x, y: a.y, w: CONFIG.ALIEN_W, h: CONFIG.ALIEN_H };
      for (const bunker of bunkers.bunkers) {
        if (!aabb(aRect, { x: bunker.x, y: bunker.y, w: bunker.w, h: bunker.h })) continue;
        for (let r = 0; r < CONFIG.BUNKER_ROWS; r++) {
          for (let c = 0; c < CONFIG.BUNKER_COLS; c++) {
            const cell = bunker.cells[r][c];
            if (!cell.alive) continue;
            const cr = bunker.cellRect(r, c);
            if (aabb(aRect, cr)) {
              bunker.damageCell(r, c, crushDmg);
            }
          }
        }
      }
    }
  }
}
