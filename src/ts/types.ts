// types.ts — shared interfaces, GameState enum, config constants

export const enum GameState {
  Start = 0,
  Running = 1,
  WaveCleared = 2,
  GameOver = 3,
  Paused = 4,
  Victory = 5,
}

export const CONFIG = {
  // Canvas
  WIDTH: 900,
  HEIGHT: 700,
  DT_CAP: 0.25, // 250 ms

  // Background
  STAR_COUNT: 50,

  // Player
  PLAYER_W: 56,
  PLAYER_H: 24,
  PLAYER_SPEED: 360,
  PLAYER_Y_OFFSET: 70, // Y = HEIGHT - 70
  PLAYER_LEFT_BOUND: 10,
  PLAYER_RIGHT_BOUND_OFFSET: 66, // width - 66
  PLAYER_START_LIVES: 3,
  PLAYER_INVULN_TIME: 2.0,
  PLAYER_SHOOT_COOLDOWN: 0.30,
  PLAYER_BULLET_SPEED: 520,
  PLAYER_BULLET_W: 4,
  PLAYER_BULLET_H: 14,

  // Bomb
  BOMB_SPEED: 260,
  BOMB_W: 10,
  BOMB_H: 16,
  BOMB_DIRECT_DAMAGE: 4,
  BOMB_ADJACENT_DAMAGE: 2,
  BOMB_AOE_HORZ: 20,
  BOMB_AOE_VERT: 16,
  BOMB_REWARD_THRESHOLD: 1000,
  BOMB_MAX_STORED: 3,

  // Aliens
  ALIEN_W: 36,
  ALIEN_H: 26,
  ALIEN_SPACING_X: 54,
  ALIEN_SPACING_Y: 42,
  ALIEN_ANIM_INTERVAL: 0.30,
  ALIEN_MARGIN: 18,
  ALIEN_SPEED_INCREMENT: 7,
  ALIEN_COLS: 11,
  ALIEN_CRUSH_RATE: 5, // HP/s

  // Boss
  BOSS_W: 120,
  BOSS_H: 84,
  BOSS_HP: 28,
  BOSS_RETARGET_INTERVAL: 0.85,
  BOSS_BULLET_W: 12,
  BOSS_BULLET_H: 24,
  BOSS_BULLET_DAMAGE: 3,
  BOSS_FIRE_RATE: 0.40,
  BOSS_MAX_BULLETS: 4,
  BOSS_BULLET_SPEED: 320,
  BOSS_SCORE: 2000,

  // Homing
  HOMING_MAX_LATERAL: 260,

  // Bunkers
  BUNKER_COUNT: 4,
  BUNKER_ROWS: 5,
  BUNKER_COLS: 8,
  BUNKER_CELL: 10,
  BUNKER_CELL_HP: 3,
  BUNKER_PLAYER_BULLET_DMG: 2,
  BUNKER_BOMB_DMG: 3,
  BUNKER_ALIEN_CRUSH_RATE: 5,

  // Particles
  HIT_PARTICLE_MAX: 400,
  HIT_PARTICLES_PER_HIT: 14,
  FIREWORK_MAX: 360,
  FIREWORKS_PER_BURST: 34,
  FIREWORK_BURST_INTERVAL: 0.30,

  // Screen shake
  SHAKE_INTENSITY: 20,
  SHAKE_DURATION: 0.30,

  // Invulnerability shield
  SHIELD_ALPHA_MIN: 0.20,
  SHIELD_ALPHA_MAX: 0.36,

  // Audio SFX volumes
  SFX_SHOOT_VOL: 0.55,
  SFX_ALIEN_HIT_VOL: 0.55,
  SFX_ALIEN_HIT_COOLDOWN: 0.045,
  SFX_PLAYER_HIT_VOL: 0.66,
  SFX_WAVE_CLEAR_VOL: 0.55,
  SFX_GAME_OVER_VOL: 0.55,

  // BGM
  BGM_VOLUME: 0.15,
  BGM_WATCHDOG_INTERVAL: 500,
  BGM_STALL_RESTART: 8,
  BGM_VOLUME_STEP: 0.05,

  // Game progression
  TOTAL_WAVES: 6,
  BOSS_WAVE: 6,
} as const;

// Difficulty scaling formulas
export function alienSpeed(level: number): number {
  return 45 + (level - 1) * 14;
}
export function alienDrop(level: number): number {
  return 22 + Math.min(14, (level - 1) * 2);
}
export function enemyBulletSpeed(level: number): number {
  return 250 + (level - 1) * 28;
}
export function enemyShootDelay(level: number): number {
  return Math.max(0.16, 0.90 - (level - 1) * 0.08);
}
export function maxEnemyBullets(level: number): number {
  return Math.min(8, 2 + Math.floor((level - 1) / 2));
}
export function waveRows(level: number): number {
  return Math.min(7, 5 + Math.floor((level - 1) / 2));
}
export function bonusSecondShotChance(level: number): number {
  return Math.min(0.45, (level - 1) * 0.06);
}

// Score per alien row
export function alienRowScore(row: number): number {
  return (6 - row) * 10;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  damage: number;
  active: boolean;
  homing: boolean;
  isBomb: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  active: boolean;
}

export interface BunkerCell {
  hp: number;
  alive: boolean;
}

export interface Star {
  x: number;
  y: number;
  baseAlpha: number;
  phase: number;
}

export const ALIEN_COLORS = ['#ff8f8f', '#ffd67e', '#98ff95'] as const;
export const ALIEN_TYPE_ROWS: [number, number][] = [[0, 1], [2, 3], [4, 99]];

export function alienTypeForRow(row: number): number {
  if (row <= 1) return 0;
  if (row <= 3) return 1;
  return 2;
}

export function alienColor(row: number): string {
  return ALIEN_COLORS[alienTypeForRow(row)];
}
