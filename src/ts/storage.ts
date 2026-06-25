// storage.ts — localStorage high score wrapper

const KEY = 'webSpaceInvaders.highScore';

export class Storage {
  private highScore: number;
  private dirty = false;

  constructor() {
    this.highScore = this.load();
  }

  private load(): number {
    try {
      const v = localStorage.getItem(KEY);
      return v ? parseInt(v, 10) || 0 : 0;
    } catch {
      return 0;
    }
  }

  getHighScore(): number {
    return this.highScore;
  }

  /** Update high score if score beats it. Returns true if a new record was set. */
  submitScore(score: number): boolean {
    if (score > this.highScore) {
      this.highScore = score;
      this.dirty = true;
      return true;
    }
    return false;
  }

  flush(): void {
    if (!this.dirty) return;
    try {
      localStorage.setItem(KEY, String(this.highScore));
    } catch {
      /* ignore quota / private mode errors */
    }
    this.dirty = false;
  }
}
