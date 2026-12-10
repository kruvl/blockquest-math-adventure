/**
 * Sonidos originales sintetizados con Web Audio (no se usan archivos de terceros).
 * No suena nada antes de la primera interacción del usuario.
 */
export type Sfx = 'coin' | 'chest' | 'portal' | 'correct' | 'retry' | 'celebrate' | 'click' | 'jump' | 'gem' | 'step';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private unlocked = false;
  sfxVolume = 0.7;
  musicVolume = 0.35;
  muted = false;
  private musicWanted = false;

  constructor() {
    const unlock = (): void => {
      this.unlocked = true;
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      if (this.musicWanted) this.startMusic();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  private ensure(): AudioContext | null {
    if (!this.unlocked) return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  setVolumes(sfx: number, music: number, muted: boolean): void {
    this.sfxVolume = sfx;
    this.musicVolume = music;
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain) return;
    const t = this.ctx.currentTime;
    this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, t, 0.02);
    this.musicGain.gain.setTargetAtTime(this.muted ? 0 : this.musicVolume * 0.25, t, 0.2);
  }

  private tone(
    freq: number,
    start: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    slideTo?: number,
    dest?: AudioNode,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(dest ?? (this.sfxGain as GainNode));
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  play(name: Sfx): void {
    const ctx = this.ensure();
    if (!ctx || this.muted || this.sfxVolume <= 0) return;
    const t = ctx.currentTime;
    switch (name) {
      case 'coin':
        this.tone(988, t, 0.08, 'square', 0.12);
        this.tone(1319, t + 0.07, 0.18, 'square', 0.12);
        break;
      case 'gem':
        this.tone(1568, t, 0.1, 'triangle', 0.2);
        this.tone(2093, t + 0.08, 0.2, 'triangle', 0.18);
        break;
      case 'chest':
        this.tone(220, t, 0.25, 'sawtooth', 0.08, 440);
        this.tone(660, t + 0.2, 0.3, 'triangle', 0.15);
        break;
      case 'portal':
        [392, 494, 587, 784, 988].forEach((f, i) => this.tone(f, t + i * 0.09, 0.5, 'sine', 0.15));
        this.tone(110, t, 1.2, 'sine', 0.12, 440);
        break;
      case 'correct':
        this.tone(659, t, 0.12, 'triangle', 0.2);
        this.tone(831, t + 0.1, 0.12, 'triangle', 0.2);
        this.tone(988, t + 0.2, 0.25, 'triangle', 0.2);
        break;
      case 'retry':
        // Sonido suave, nunca un "error" estridente.
        this.tone(440, t, 0.15, 'sine', 0.12, 392);
        break;
      case 'celebrate':
        [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, t + i * 0.11, 0.25, 'triangle', 0.16));
        break;
      case 'click':
        this.tone(880, t, 0.04, 'sine', 0.08);
        break;
      case 'jump':
        this.tone(300, t, 0.15, 'sine', 0.08, 600);
        break;
      case 'step':
        this.tone(120, t, 0.05, 'sine', 0.03);
        break;
    }
  }

  /** Música ambiental suave y opcional (acordes generados). */
  startMusic(): void {
    this.musicWanted = true;
    const ctx = this.ensure();
    if (!ctx || this.musicTimer) return;
    const chords = [
      [262, 330, 392],
      [220, 262, 330],
      [175, 220, 262],
      [196, 247, 294],
    ];
    let i = 0;
    const playChord = (): void => {
      if (!this.ctx || !this.musicGain) return;
      const now = this.ctx.currentTime;
      const chord = chords[i % chords.length] as number[];
      chord.forEach((f) => this.tone(f, now, 3.8, 'sine', 0.2, undefined, this.musicGain as GainNode));
      this.tone((chord[0] as number) / 2, now, 3.8, 'triangle', 0.15, undefined, this.musicGain as GainNode);
      [0, 1, 2, 3].forEach((k) =>
        this.tone(
          (chord[k % 3] as number) * 2,
          now + k * 0.95,
          0.6,
          'sine',
          0.06,
          undefined,
          this.musicGain as GainNode,
        ),
      );
      i++;
    };
    playChord();
    this.musicTimer = setInterval(playChord, 4000);
  }

  stopMusic(): void {
    this.musicWanted = false;
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
}

export const audio = new AudioManager();
