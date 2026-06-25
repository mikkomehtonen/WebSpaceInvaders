// audio.ts — Web Audio SFX pool, HTML5 Audio BGM, watchdog

import { CONFIG } from './types.js';

type SfxName = 'shoot' | 'alienHit' | 'playerHit' | 'waveClear' | 'gameOver';

const SFX_FILES: Record<SfxName, string> = {
  shoot: 'assets/sfx/shoot.wav',
  alienHit: 'assets/sfx/alien_hit.wav',
  playerHit: 'assets/sfx/player_hit.wav',
  waveClear: 'assets/sfx/wave_clear.wav',
  gameOver: 'assets/sfx/game_over.wav',
};

const SFX_VOLUMES: Record<SfxName, number> = {
  shoot: CONFIG.SFX_SHOOT_VOL,
  alienHit: CONFIG.SFX_ALIEN_HIT_VOL,
  playerHit: CONFIG.SFX_PLAYER_HIT_VOL,
  waveClear: CONFIG.SFX_WAVE_CLEAR_VOL,
  gameOver: CONFIG.SFX_GAME_OVER_VOL,
};

export class AudioManager {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SfxName, AudioBuffer>();
  private masterGain: GainNode | null = null;
  private sfxEnabled = true;
  private lastAlienHit = 0;
  private loaded = false;

  // BGM
  private bgmElements: HTMLAudioElement[] = [];
  private bgmIndex = 0;
  private musicEnabled = true;
  private musicVolume: number = CONFIG.BGM_VOLUME;
  private watchdogId: number | null = null;
  private lastPosition = 0;
  private stallCount = 0;
  private lastWatchdogTime = 0;

  constructor() {
    // Grab BGM audio elements
    const e0 = document.getElementById('bgm0') as HTMLAudioElement | null;
    const e1 = document.getElementById('bgm1') as HTMLAudioElement | null;
    if (e0) this.bgmElements.push(e0);
    if (e1) this.bgmElements.push(e1);
    this.applyMusicVolume();
  }

  /** Must be called from a user gesture to satisfy autoplay policies. */
  async init(): Promise<void> {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctor();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 1;
    this.masterGain.connect(this.ctx.destination);

    // Load SFX buffers
    const entries = Object.entries(SFX_FILES) as [SfxName, string][];
    await Promise.all(
      entries.map(async ([name, url]) => {
        try {
          const res = await fetch(url);
          const arr = await res.arrayBuffer();
          const buf = await this.ctx!.decodeAudioData(arr);
          this.buffers.set(name, buf);
        } catch {
          /* ignore missing audio */
        }
      })
    );
    this.loaded = true;
  }

  playSfx(name: SfxName): void {
    if (!this.sfxEnabled || !this.ctx || !this.loaded) return;
    // Rate-limit alien_hit
    if (name === 'alienHit') {
      const now = this.ctx.currentTime;
      if (now - this.lastAlienHit < CONFIG.SFX_ALIEN_HIT_COOLDOWN) return;
      this.lastAlienHit = now;
    }
    const buf = this.buffers.get(name);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.value = SFX_VOLUMES[name];
    src.connect(gain);
    gain.connect(this.masterGain!);
    src.start();
  }

  setSfxEnabled(on: boolean): void {
    this.sfxEnabled = on;
  }

  // ----- BGM -----

  startMusic(): void {
    if (!this.musicEnabled || this.bgmElements.length === 0) return;
    const el = this.bgmElements[this.bgmIndex];
    el.volume = this.musicVolume;
    el.play().catch(() => {});
    this.startWatchdog();
  }

  private startWatchdog(): void {
    if (this.watchdogId !== null) return;
    this.lastPosition = 0;
    this.stallCount = 0;
    this.lastWatchdogTime = performance.now();
    this.watchdogId = window.setInterval(() => this.watchdog(), CONFIG.BGM_WATCHDOG_INTERVAL);
  }

  private watchdog(): void {
    if (!this.musicEnabled || this.bgmElements.length === 0) return;
    const el = this.bgmElements[this.bgmIndex];
    const pos = el.currentTime;
    if (pos === this.lastPosition) {
      // Stalled (not advancing) — but only count if not paused at start
      if (pos > 0 || el.readyState >= 2) {
        this.stallCount++;
      }
    } else {
      this.stallCount = 0;
    }
    this.lastPosition = pos;
    if (this.stallCount >= CONFIG.BGM_STALL_RESTART) {
      // Restart current track
      this.stallCount = 0;
      el.pause();
      el.currentTime = 0;
      el.play().catch(() => {});
    }
  }

  private applyMusicVolume(): void {
    for (const el of this.bgmElements) el.volume = this.musicVolume;
  }

  toggleMusic(): boolean {
    this.musicEnabled = !this.musicEnabled;
    const el = this.bgmElements[this.bgmIndex];
    if (this.musicEnabled) {
      el.play().catch(() => {});
      this.startWatchdog();
    } else {
      el.pause();
      if (this.watchdogId !== null) {
        clearInterval(this.watchdogId);
        this.watchdogId = null;
      }
    }
    return this.musicEnabled;
  }

  nextTrack(): void {
    if (this.bgmElements.length === 0) return;
    const cur = this.bgmElements[this.bgmIndex];
    cur.pause();
    cur.currentTime = 0;
    this.bgmIndex = (this.bgmIndex + 1) % this.bgmElements.length;
    const next = this.bgmElements[this.bgmIndex];
    next.volume = this.musicVolume;
    if (this.musicEnabled) next.play().catch(() => {});
    this.lastPosition = 0;
    this.stallCount = 0;
  }

  volumeUp(): void {
    this.musicVolume = Math.min(1, this.musicVolume + CONFIG.BGM_VOLUME_STEP);
    this.applyMusicVolume();
  }

  volumeDown(): void {
    this.musicVolume = Math.max(0, this.musicVolume - CONFIG.BGM_VOLUME_STEP);
    this.applyMusicVolume();
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  /** Advance playlist when a track ends. */
  onTrackEnded(): void {
    this.nextTrack();
  }

  bindTrackEnded(): void {
    for (const el of this.bgmElements) {
      el.addEventListener('ended', () => this.onTrackEnded());
    }
  }
}
