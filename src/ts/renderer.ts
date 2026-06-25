// renderer.ts — Canvas2D: background, stars, scanlines, UI overlays

import { CONFIG, GameState } from './types.js';
import type { Star } from './types.js';
import type { Player } from './player.js';
import type { BulletPool } from './bullet.js';
import type { AlienGrid } from './alien.js';
import type { Boss } from './boss.js';
import type { BunkerManager } from './bunker.js';
import type { ParticlePool } from './particle.js';
import type { Storage } from './storage.js';

// Pixel-art patterns ('X' = filled)
const PLAYER_PATTERN = [
  '......X......',
  '.....XXX.....',
  '.....XXX.....',
  '.XXXXXXXXXXX.',
  'XXXXXXXXXXXXX',
  'XXXXXXXXXXXXX',
  'XXXXXXXXXXXXX',
];

const ALIEN_PATTERNS: string[][][] = [
  // Type 0 (red, squid)
  [
    [
      '..X.....X..',
      '...X...X...',
      '..XXXXXXX..',
      '.XX.XXX.XX.',
      'XXXXXXXXXXX',
      'X.XXXXXXX.X',
      'X.X.....X.X',
      '...XX.XX...',
    ],
    [
      '..X.....X..',
      'X..X...X..X',
      'X.XXXXXXX.X',
      'XXX.XXX.XXX',
      'XXXXXXXXXXX',
      '.XXXXXXXXX.',
      '..X.....X..',
      '.X.......X.',
    ],
  ],
  // Type 1 (yellow, crab)
  [
    [
      '..X.....X..',
      '...X...X...',
      '..XXXXXXX..',
      '.XX.XXX.XX.',
      'XXXXXXXXXXX',
      'X.XXXXXXX.X',
      'X.X.....X.X',
      '...XX.XX...',
    ],
    [
      '..X.....X..',
      'X..X...X..X',
      'X.XXXXXXX.X',
      'XXX.XXX.XXX',
      'XXXXXXXXXXX',
      '.XXXXXXXXX.',
      '..X.....X..',
      '.X.......X.',
    ],
  ],
  // Type 2 (green, octopus)
  [
    [
      '....XXXX....',
      '.XXXXXXXXXX.',
      'XXXXXXXXXXXX',
      'XXX..XX..XXX',
      'XXXXXXXXXXXX',
      '...XX..XX...',
      '..XX.XX.XX..',
      'XX........XX',
    ],
    [
      '....XXXX....',
      '.XXXXXXXXXX.',
      'XXXXXXXXXXXX',
      'XXX..XX..XXX',
      'XXXXXXXXXXXX',
      '..XXX..XXX..',
      '.XX..XX..XX.',
      '..XX....XX..',
    ],
  ],
];

function drawPattern(
  ctx: CanvasRenderingContext2D,
  pattern: string[],
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  const gridW = pattern[0].length;
  const gridH = pattern.length;
  const px = Math.floor(Math.min(w / gridW, h / gridH));
  const drawW = gridW * px;
  const drawH = gridH * px;
  const ox = x + (w - drawW) / 2;
  const oy = y + (h - drawH) / 2;
  ctx.fillStyle = color;
  for (let r = 0; r < gridH; r++) {
    for (let c = 0; c < gridW; c++) {
      if (pattern[r][c] === 'X') {
        ctx.fillRect(Math.round(ox + c * px), Math.round(oy + r * px), px, px);
      }
    }
  }
}

export class Renderer {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private stars: Star[] = [];
  private spriteCache: HTMLCanvasElement[] = [];
  renderClock = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;

  /** Cached player sprite (for attract/victory screens). */
  get playerSprite(): HTMLCanvasElement {
    return this.spriteCache[0];
  }

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.bgCanvas = document.createElement('canvas');
    this.bgCanvas.width = CONFIG.WIDTH;
    this.bgCanvas.height = CONFIG.HEIGHT;
    this.bgCtx = this.bgCanvas.getContext('2d')!;
    this.initStars();
    this.initBackground();
    this.initSprites();
  }

  private initStars(): void {
    this.stars = [];
    for (let i = 0; i < CONFIG.STAR_COUNT; i++) {
      this.stars.push({
        x: Math.random() * CONFIG.WIDTH,
        y: Math.random() * CONFIG.HEIGHT,
        baseAlpha: 0.3 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private initBackground(): void {
    const ctx = this.bgCtx;
    // Gradient
    const grad = ctx.createLinearGradient(0, 0, 0, CONFIG.HEIGHT);
    grad.addColorStop(0, '#060710');
    grad.addColorStop(0.5, '#090c18');
    grad.addColorStop(1, '#020306');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

    // Two nebula circles (blue, low opacity)
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = '#3a6fff';
    ctx.beginPath();
    ctx.arc(220, 180, 160, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(680, 420, 200, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Scanline overlay (3.5% opacity)
    ctx.globalAlpha = 0.035;
    ctx.fillStyle = '#ffffff';
    for (let y = 0; y < CONFIG.HEIGHT; y += 2) {
      ctx.fillRect(0, y, CONFIG.WIDTH, 1);
    }
    ctx.globalAlpha = 1;
  }

  private initSprites(): void {
    // Player sprite (index 0)
    this.spriteCache.push(this.makeSprite(PLAYER_PATTERN, CONFIG.PLAYER_W, CONFIG.PLAYER_H, '#7fd3ff'));
    // 6 alien frames (3 types × 2 frames), indices 1..6
    const colors = ['#ff8f8f', '#ffd67e', '#98ff95'];
    for (let t = 0; t < 3; t++) {
      for (let f = 0; f < 2; f++) {
        this.spriteCache.push(
          this.makeSprite(ALIEN_PATTERNS[t][f], CONFIG.ALIEN_W, CONFIG.ALIEN_H, colors[t])
        );
      }
    }
  }

  private makeSprite(pattern: string[], w: number, h: number, color: string): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const cx = c.getContext('2d')!;
    cx.imageSmoothingEnabled = false;
    drawPattern(cx, pattern, 0, 0, w, h, color);
    return c;
  }

  shake(): void {
    this.shakeTimer = CONFIG.SHAKE_DURATION;
    this.shakeIntensity = CONFIG.SHAKE_INTENSITY;
  }

  update(dt: number): void {
    this.renderClock += dt;
    if (this.shakeTimer > 0) this.shakeTimer -= dt;
  }

  private getShakeOffset(): { x: number; y: number } {
    if (this.shakeTimer <= 0) return { x: 0, y: 0 };
    const t = this.shakeTimer / CONFIG.SHAKE_DURATION;
    const mag = this.shakeIntensity * t;
    return {
      x: (Math.random() - 0.5) * 2 * mag,
      y: (Math.random() - 0.5) * 2 * mag,
    };
  }

  drawBackground(): void {
    const ctx = this.ctx;
    ctx.drawImage(this.bgCanvas, 0, 0);
    // Twinkling stars (sine-wave opacity)
    for (const s of this.stars) {
      const alpha = s.baseAlpha * (0.5 + 0.5 * Math.sin(this.renderClock * 3 + s.phase));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(s.x, s.y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  drawPlayer(player: Player): void {
    const ctx = this.ctx;
    if (player.invulnTimer > 0) {
      // Blink: skip drawing on alternating intervals
      if (Math.floor(this.renderClock * 12) % 2 === 0) return;
    }
    ctx.drawImage(this.spriteCache[0], Math.round(player.x), Math.round(player.y));

    // Invulnerability shield
    if (player.invulnTimer > 0) {
      const cx = player.x + player.w / 2;
      const cy = player.y + player.h / 2;
      const radius = player.w / 2 + 6 + Math.sin(this.renderClock * 16) * 3;
      const alpha = CONFIG.SHIELD_ALPHA_MIN + (CONFIG.SHIELD_ALPHA_MAX - CONFIG.SHIELD_ALPHA_MIN) * (0.5 + 0.5 * Math.sin(this.renderClock * 16));
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  drawAliens(grid: AlienGrid): void {
    const ctx = this.ctx;
    const frame = grid.animFrame;
    for (const a of grid.aliens) {
      if (!a.alive) continue;
      // sprite index: 1 + type*2 + frame
      const idx = 1 + a.type * 2 + frame;
      ctx.drawImage(this.spriteCache[idx], Math.round(a.x), Math.round(a.y));
    }
  }

  drawBoss(boss: Boss): void {
    if (!boss.alive) return;
    const ctx = this.ctx;
    // Pulsing glow
    const pulse = 0.5 + 0.5 * Math.sin(this.renderClock * 6);
    ctx.save();
    ctx.shadowColor = '#ff4422';
    ctx.shadowBlur = 20 + pulse * 16;
    // Body
    ctx.fillStyle = '#cc3322';
    ctx.fillRect(boss.x, boss.y, boss.w, boss.h);
    ctx.fillStyle = '#ff6633';
    ctx.fillRect(boss.x + 8, boss.y + 8, boss.w - 16, boss.h - 16);
    ctx.fillStyle = '#ffaa55';
    ctx.fillRect(boss.x + 20, boss.y + 20, boss.w - 40, boss.h - 40);
    // Eyes
    ctx.fillStyle = '#ffeecc';
    ctx.fillRect(boss.x + 28, boss.y + 28, 18, 14);
    ctx.fillRect(boss.x + 74, boss.y + 28, 18, 14);
    ctx.fillStyle = '#220000';
    ctx.fillRect(boss.x + 34 + Math.sin(this.renderClock * 4) * 4, boss.y + 32, 8, 8);
    ctx.fillRect(boss.x + 80 + Math.sin(this.renderClock * 4) * 4, boss.y + 32, 8, 8);
    ctx.restore();

    // HP bar above
    const barW = boss.w;
    const barH = 8;
    const bx = boss.x;
    const by = boss.y - 16;
    ctx.fillStyle = '#330000';
    ctx.fillRect(bx, by, barW, barH);
    const hpRatio = boss.hp / boss.maxHp;
    ctx.fillStyle = hpRatio > 0.5 ? '#33ff44' : hpRatio > 0.25 ? '#ffcc33' : '#ff3333';
    ctx.fillRect(bx, by, barW * hpRatio, barH);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, barW, barH);
  }

  drawBullets(bullets: BulletPool): void {
    const ctx = this.ctx;
    // Player bullets: white with blue trail
    for (const b of bullets.playerBullets) {
      if (!b.active) continue;
      if (b.isBomb) {
        // Golden bomb
        ctx.fillStyle = '#ffcc33';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = '#ffee99';
        ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
      } else {
        // Blue trail
        ctx.fillStyle = '#3a7fff';
        ctx.fillRect(b.x, b.y + b.h, b.w, 6);
        // White core
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(b.x, b.y, b.w, b.h);
      }
    }
    // Enemy bullets
    for (const b of bullets.enemyBullets) {
      if (!b.active) continue;
      if (b.homing) {
        // Boss homing: red/magenta
        ctx.fillStyle = '#ff44aa';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = '#ffddff';
        ctx.fillRect(b.x + 3, b.y + 4, b.w - 6, b.h - 8);
      } else {
        ctx.fillStyle = '#ff5544';
        ctx.fillRect(b.x, b.y, b.w, b.h);
      }
    }
  }

  drawBunkers(bunkers: BunkerManager): void {
    const ctx = this.ctx;
    for (const bunker of bunkers.bunkers) {
      for (let r = 0; r < CONFIG.BUNKER_ROWS; r++) {
        for (let c = 0; c < CONFIG.BUNKER_COLS; c++) {
          const cell = bunker.cells[r][c];
          if (!cell.alive) continue;
          const cr = bunker.cellRect(r, c);
          ctx.fillStyle = bunker.cellColor(cell.hp);
          ctx.fillRect(cr.x, cr.y, cr.w, cr.h);
        }
      }
    }
  }

  drawParticles(pools: ParticlePool[]): void {
    for (const p of pools) p.draw(this.ctx);
  }

  drawHUD(score: number, lives: number, highScore: number, wave: number, bombs: number): void {
    const ctx = this.ctx;
    ctx.font = 'bold 18px "Courier New", monospace';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';

    ctx.textAlign = 'left';
    ctx.fillText(`SCORE  ${score.toString().padStart(6, '0')}`, 16, 14);
    ctx.fillStyle = '#ffd67e';
    ctx.fillText(`HI  ${highScore.toString().padStart(6, '0')}`, 16, 36);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#7fd3ff';
    ctx.fillText(`WAVE ${wave}/${CONFIG.TOTAL_WAVES}`, CONFIG.WIDTH / 2, 14);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff5544';
    ctx.fillText(`LIVES ${lives}`, CONFIG.WIDTH - 16, 14);
    ctx.fillStyle = '#ffcc33';
    ctx.fillText(`BOMBS ${bombs}`, CONFIG.WIDTH - 16, 36);
  }

  private applyShake(): { x: number; y: number } {
    const off = this.getShakeOffset();
    if (off.x !== 0 || off.y !== 0) {
      this.ctx.save();
      this.ctx.translate(off.x, off.y);
    }
    return off;
  }

  private restoreShake(off: { x: number; y: number }): void {
    if (off.x !== 0 || off.y !== 0) {
      this.ctx.restore();
    }
  }

  /** Render the full game world (background + entities + HUD). */
  drawWorld(
    player: Player,
    grid: AlienGrid | null,
    boss: Boss | null,
    bullets: BulletPool,
    bunkers: BunkerManager,
    particles: ParticlePool[],
    score: number,
    highScore: number,
    wave: number
  ): void {
    this.drawBackground();
    const off = this.applyShake();
    this.drawBunkers(bunkers);
    if (grid) this.drawAliens(grid);
    if (boss) this.drawBoss(boss);
    this.drawBullets(bullets);
    this.drawParticles(particles);
    this.drawPlayer(player);
    this.restoreShake(off);
    this.drawHUD(score, player.lives, highScore, wave, player.bombs);
  }

  // ----- State screens -----

  drawStartScreen(highScore: number, showHelp: boolean): void {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#7fd3ff';
    ctx.font = 'bold 56px "Courier New", monospace';
    ctx.fillText('WEB SPACE INVADERS', CONFIG.WIDTH / 2, 200);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.fillText('Defend the galaxy. Six waves. One boss.', CONFIG.WIDTH / 2, 260);
    ctx.fillStyle = '#ffd67e';
    ctx.font = 'bold 18px "Courier New", monospace';
    ctx.fillText(`HIGH SCORE  ${highScore.toString().padStart(6, '0')}`, CONFIG.WIDTH / 2, 320);
    ctx.fillStyle = '#98ff95';
    ctx.font = 'bold 22px "Courier New", monospace';
    if (Math.floor(this.renderClock * 2) % 2 === 0) {
      ctx.fillText('PRESS ENTER TO START', CONFIG.WIDTH / 2, 460);
    }
    ctx.fillStyle = '#888888';
    ctx.font = '14px "Courier New", monospace';
    ctx.fillText('A/D or ←/→  Move    SPACE  Fire    B  Bomb    P  Pause    H  Help', CONFIG.WIDTH / 2, 560);
    ctx.fillText('M  Music    N  Next Track    -/+  Volume', CONFIG.WIDTH / 2, 582);
    if (showHelp) this.drawHelpOverlay();
  }

  drawWaveClearedScreen(wave: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#98ff95';
    ctx.font = 'bold 48px "Courier New", monospace';
    ctx.fillText(`WAVE ${wave} CLEARED`, CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 - 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px "Courier New", monospace';
    const next = wave + 1;
    if (next === CONFIG.BOSS_WAVE) {
      ctx.fillStyle = '#ff5544';
      ctx.fillText('WARNING: BOSS WAVE INCOMING', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 + 20);
    } else {
      ctx.fillText(`Get ready for wave ${next}`, CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 + 20);
    }
    ctx.fillStyle = '#ffd67e';
    if (Math.floor(this.renderClock * 2) % 2 === 0) {
      ctx.fillText('PRESS ENTER TO CONTINUE', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 + 70);
    }
  }

  drawGameOverScreen(score: number, highScore: number, isNewRecord: boolean): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff5544';
    ctx.font = 'bold 56px "Courier New", monospace';
    ctx.fillText('GAME OVER', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 - 60);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px "Courier New", monospace';
    ctx.fillText(`SCORE  ${score.toString().padStart(6, '0')}`, CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 + 10);
    ctx.fillStyle = '#ffd67e';
    ctx.fillText(`HIGH SCORE  ${highScore.toString().padStart(6, '0')}`, CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 + 40);
    if (isNewRecord) {
      ctx.fillStyle = '#98ff95';
      if (Math.floor(this.renderClock * 3) % 2 === 0) {
        ctx.fillText('NEW RECORD!', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 + 75);
      }
    }
    ctx.fillStyle = '#ffffff';
    if (Math.floor(this.renderClock * 2) % 2 === 0) {
      ctx.fillText('PRESS ENTER TO RESTART', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 + 130);
    }
  }

  drawVictoryScreen(score: number, highScore: number): void {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd67e';
    ctx.font = 'bold 56px "Courier New", monospace';
    ctx.fillText('VICTORY!', CONFIG.WIDTH / 2, 120);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px "Courier New", monospace';
    ctx.fillText(`SCORE  ${score.toString().padStart(6, '0')}`, CONFIG.WIDTH / 2, 180);
    ctx.fillStyle = '#ffd67e';
    ctx.fillText(`HIGH SCORE  ${highScore.toString().padStart(6, '0')}`, CONFIG.WIDTH / 2, 210);
    ctx.fillStyle = '#98ff95';
    if (Math.floor(this.renderClock * 2) % 2 === 0) {
      ctx.fillText('PRESS ENTER FOR NEW GAME', CONFIG.WIDTH / 2, CONFIG.HEIGHT - 80);
    }
  }

  drawPauseScreen(): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#7fd3ff';
    ctx.font = 'bold 48px "Courier New", monospace';
    ctx.fillText('PAUSED', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 - 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.fillText('PRESS P TO RESUME', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 + 30);
  }

  drawHelpOverlay(): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#7fd3ff';
    ctx.font = 'bold 36px "Courier New", monospace';
    ctx.fillText('HOW TO PLAY', CONFIG.WIDTH / 2, 90);
    ctx.textAlign = 'left';
    ctx.font = 'bold 18px "Courier New", monospace';
    const lines = [
      ['A / ←', 'Move left'],
      ['D / →', 'Move right'],
      ['SPACE', 'Fire (hold to auto-fire)'],
      ['B', 'Launch bomb (earned every 1000 pts, max 3)'],
      ['P', 'Pause / resume'],
      ['ENTER', 'Start / next wave / restart'],
      ['M', 'Toggle music'],
      ['N', 'Next music track'],
      ['- / +', 'Music volume down / up'],
      ['H', 'Toggle this help overlay'],
    ];
    let y = 180;
    for (const [key, desc] of lines) {
      ctx.fillStyle = '#ffd67e';
      ctx.fillText(key, CONFIG.WIDTH / 2 - 180, y);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(desc, CONFIG.WIDTH / 2 - 60, y);
      y += 34;
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#888888';
    ctx.fillText('Press H to close', CONFIG.WIDTH / 2, y + 20);
  }
}
