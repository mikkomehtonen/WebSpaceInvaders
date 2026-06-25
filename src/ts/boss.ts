// boss.ts — sine-wave tracking, retargeting, HP bar

import { CONFIG } from './types.js';
import type { BulletPool } from './bullet.js';
import type { Player } from './player.js';

export class Boss {
  x: number;
  y: number;
  w = CONFIG.BOSS_W;
  h = CONFIG.BOSS_H;
  hp: number = CONFIG.BOSS_HP;
  maxHp: number = CONFIG.BOSS_HP;
  alive = true;
  private targetX: number;
  private retargetTimer = CONFIG.BOSS_RETARGET_INTERVAL;
  private fireTimer = CONFIG.BOSS_FIRE_RATE;
  private time = 0;
  private baseY: number;
  private speed = 140;

  constructor() {
    this.x = (CONFIG.WIDTH - this.w) / 2;
    this.baseY = 80;
    this.y = this.baseY;
    this.targetX = this.x;
    this.pickTarget();
  }

  private pickTarget(): void {
    const margin = 30;
    this.targetX = margin + Math.random() * (CONFIG.WIDTH - this.w - margin * 2);
  }

  update(dt: number, bullets: BulletPool, player: Player): void {
    if (!this.alive) return;
    this.time += dt;

    // Retarget
    this.retargetTimer -= dt;
    if (this.retargetTimer <= 0) {
      this.retargetTimer = CONFIG.BOSS_RETARGET_INTERVAL;
      this.pickTarget();
    }

    // Horizontal tracking toward target with sine-wave bob
    const dx = this.targetX - this.x;
    if (Math.abs(dx) > 1) {
      this.x += Math.sign(dx) * this.speed * dt;
    }
    // Sine-wave vertical bob
    this.y = this.baseY + Math.sin(this.time * 2.2) * 18;

    // Firing homing bullets
    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && bullets.enemyBulletCount() < CONFIG.BOSS_MAX_BULLETS) {
      this.fireTimer = CONFIG.BOSS_FIRE_RATE;
      bullets.spawnHomingBullet(
        this.x + this.w / 2 - CONFIG.BOSS_BULLET_W / 2,
        this.y + this.h,
        CONFIG.BOSS_BULLET_SPEED,
        CONFIG.BOSS_BULLET_DAMAGE
      );
    }
  }

  takeDamage(dmg: number): boolean {
    this.hp -= dmg;
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      return true;
    }
    return false;
  }

  get centerX(): number {
    return this.x + this.w / 2;
  }
}
