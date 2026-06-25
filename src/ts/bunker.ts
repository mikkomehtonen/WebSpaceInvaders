// bunker.ts — pixel grid, HP degradation, redraw

import { CONFIG } from './types.js';
import type { BunkerCell } from './types.js';

export class Bunker {
  x: number;
  y: number;
  cells: BunkerCell[][] = [];
  w = CONFIG.BUNKER_COLS * CONFIG.BUNKER_CELL;
  h = CONFIG.BUNKER_ROWS * CONFIG.BUNKER_CELL;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    for (let r = 0; r < CONFIG.BUNKER_ROWS; r++) {
      const row: BunkerCell[] = [];
      for (let c = 0; c < CONFIG.BUNKER_COLS; c++) {
        row.push({ hp: CONFIG.BUNKER_CELL_HP, alive: true });
      }
      this.cells.push(row);
    }
  }

  /** Apply damage to a cell at row/col. Returns true if cell died this call. */
  damageCell(r: number, c: number, dmg: number): boolean {
    if (r < 0 || r >= CONFIG.BUNKER_ROWS || c < 0 || c >= CONFIG.BUNKER_COLS) return false;
    const cell = this.cells[r][c];
    if (!cell.alive) return false;
    cell.hp -= dmg;
    if (cell.hp <= 0) {
      cell.hp = 0;
      cell.alive = false;
      return true;
    }
    return false;
  }

  cellRect(r: number, c: number): { x: number; y: number; w: number; h: number } {
    return {
      x: this.x + c * CONFIG.BUNKER_CELL,
      y: this.y + r * CONFIG.BUNKER_CELL,
      w: CONFIG.BUNKER_CELL,
      h: CONFIG.BUNKER_CELL,
    };
  }

  /** Color for a cell based on its HP (degradation). */
  cellColor(hp: number): string {
    if (hp >= 3) return '#3ad43a'; // green
    if (hp === 2) return '#1f8f1f'; // dark green
    return '#0f4a0f'; // very dark green
  }
}

export class BunkerManager {
  bunkers: Bunker[] = [];

  constructor() {
    this.build();
  }

  build(): void {
    this.bunkers = [];
    const count = CONFIG.BUNKER_COUNT;
    const bunkerW = CONFIG.BUNKER_COLS * CONFIG.BUNKER_CELL;
    const totalW = count * bunkerW;
    const gap = (CONFIG.WIDTH - totalW) / (count + 1);
    const y = CONFIG.HEIGHT - 180;
    for (let i = 0; i < count; i++) {
      const x = gap + i * (bunkerW + gap);
      this.bunkers.push(new Bunker(x, y));
    }
  }

  reset(): void {
    this.build();
  }
}
