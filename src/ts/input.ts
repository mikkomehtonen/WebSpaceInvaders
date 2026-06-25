// input.ts — keyboard state, auto-repeat filtering

export class Input {
  private held = new Set<string>();
  private pressed = new Set<string>();
  private released = new Set<string>();
  helpOverlay = false;

  constructor() {
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    window.addEventListener('blur', () => this.clear());
  }

  private normalize(e: KeyboardEvent): string {
    switch (e.key) {
      case 'Enter':
        return 'enter';
      case 'ArrowLeft':
        return 'left';
      case 'ArrowRight':
        return 'right';
      case ' ':
        return 'space';
      case '_':
        return '-';
      case '+':
        return '=';
      default:
        return e.key.toLowerCase();
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    const k = this.normalize(e);
    // Block default for game keys (scrolling, etc.)
    if (
      k === 'space' ||
      k === 'left' ||
      k === 'right' ||
      k === 'enter' ||
      ['a', 'd', 'b', 'p', 'h', 'm', 'n', '-', '='].includes(k)
    ) {
      e.preventDefault();
    }
    // Ignore auto-repeat key events
    if (e.repeat) return;
    if (!this.held.has(k)) {
      this.pressed.add(k);
    }
    this.held.add(k);
  }

  private onKeyUp(e: KeyboardEvent): void {
    const k = this.normalize(e);
    this.held.delete(k);
    this.released.add(k);
  }

  private clear(): void {
    this.held.clear();
  }

  /** Whether a key is currently held down. */
  isDown(k: string): boolean {
    if (this.helpOverlay) return false;
    return this.held.has(k);
  }

  /** Whether a key was pressed (edge) since the last consume. One-shot. */
  consumePress(k: string): boolean {
    if (this.helpOverlay) return false;
    return this.pressed.delete(k);
  }

  /** Consume a press bypassing the help-overlay input block (for the H toggle itself). */
  consumePressRaw(k: string): boolean {
    return this.pressed.delete(k);
  }

  /** Raw press check (does not consume). */
  wasPressed(k: string): boolean {
    if (this.helpOverlay) return false;
    return this.pressed.has(k);
  }

  /** End of frame: clear edge sets. */
  endFrame(): void {
    this.pressed.clear();
    this.released.clear();
  }
}
