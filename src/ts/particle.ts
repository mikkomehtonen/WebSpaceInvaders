// particle.ts — pools (hit sparks, fireworks), lifecycle

import { CONFIG } from './types.js';
import type { Particle } from './types.js';

const FIREWORK_COLORS = ['#ff5b5b', '#ffd67e', '#5bff8f', '#5fb6ff', '#c98fff', '#ffffff'];

export class ParticlePool {
  private particles: Particle[] = [];
  private max: number;
  private gravity: boolean;

  constructor(max: number, gravity = false) {
    this.max = max;
    this.gravity = gravity;
  }

  private acquire(): Particle | null {
    // Reuse a dead particle if available
    for (const p of this.particles) {
      if (!p.active) return p;
    }
    if (this.particles.length < this.max) {
      const p: Particle = {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0,
        color: '#fff',
        size: 3,
        active: false,
      };
      this.particles.push(p);
      return p;
    }
    return null;
  }

  /** Spawn a burst of hit sparks (alien destruction). */
  spawnHit(x: number, y: number, color: string, count = CONFIG.HIT_PARTICLES_PER_HIT): void {
    for (let i = 0; i < count; i++) {
      const p = this.acquire();
      if (!p) return;
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 160;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.life = 0.5 + Math.random() * 0.4;
      p.maxLife = p.life;
      p.color = color;
      p.size = 2 + Math.random() * 2;
      p.active = true;
    }
  }

  /** Spawn a firework burst (victory celebration). */
  spawnFireworkBurst(x: number, y: number, count = CONFIG.FIREWORKS_PER_BURST): void {
    for (let i = 0; i < count; i++) {
      const p = this.acquire();
      if (!p) return;
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 200;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 60;
      p.life = 0.9 + Math.random() * 0.6;
      p.maxLife = p.life;
      p.color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
      p.size = 2 + Math.random() * 3;
      p.active = true;
    }
  }

  update(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (this.gravity) {
        p.vy += 320 * dt;
        p.vx *= 0.98;
      } else {
        p.vx *= 0.92;
        p.vy *= 0.92;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  clear(): void {
    for (const p of this.particles) p.active = false;
  }

  count(): number {
    let n = 0;
    for (const p of this.particles) if (p.active) n++;
    return n;
  }
}

/** Controller that spawns firework bursts at intervals during victory. */
export class FireworkController {
  private timer = 0;

  reset(): void {
    this.timer = 0;
  }

  update(dt: number, pool: ParticlePool): void {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = CONFIG.FIREWORK_BURST_INTERVAL;
      const x = 100 + Math.random() * (CONFIG.WIDTH - 200);
      const y = 100 + Math.random() * 300;
      pool.spawnFireworkBurst(x, y);
    }
  }
}
