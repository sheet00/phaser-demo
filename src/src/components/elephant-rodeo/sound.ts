/**
 * Elephant Grand Prix 用の Web Audio API プロシージャル音響エンジン（外部素材不要）。
 * カウントダウン・ホップ・ドリフト段階音・ターボ・ルーレット・アイテムSE・動的レースBGMを合成する。
 */
export class RaceSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private beatAccum = 0;
  private beatStep = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.38, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.38;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.0;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * 走行中の動的レースBGM（スピード・ファイナルラップ・無敵スター状態に応じて変化）。
   */
  public updateRaceBgm(dt: number, speedRatio: number, finalLap: boolean, rainbow: boolean): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;

    const bpm = (rainbow ? 172 : finalLap ? 148 : 126) + speedRatio * 14;
    const stepDur = 60 / bpm / 2;
    this.beatAccum += dt;
    if (this.beatAccum < stepDur) return;
    this.beatAccum -= stepDur;

    const step = this.beatStep % 16;
    this.beatStep += 1;

    // ベース太鼓（象の疾走ビート）
    if (step % 4 === 0) {
      this.playDrum(72, 34, 0.13, 0.28);
    } else if (step % 4 === 2) {
      this.playShaker(0.045);
    }

    // ジャンベ風リズム
    if (step === 2 || step === 6 || step === 10 || step === 14) {
      this.playDrum(210, 120, 0.06, 0.12);
    }

    // メロディ／ベースライン
    if (rainbow) {
      // マリカー無敵スター風の陽気なハイテンポアルペジオ！
      const starNotes = [523.25, 659.25, 783.99, 1046.5, 587.33, 739.99, 880, 1174.66];
      this.playTone(starNotes[step % starNotes.length], 'triangle', 0.08, 0.15);
    } else {
      const bass = [130.81, 130.81, 164.81, 196.0, 146.83, 146.83, 196.0, 220.0];
      if (step % 2 === 0) {
        this.playTone(bass[(step / 2) % bass.length], 'triangle', 0.11, 0.1);
      }
    }
  }

  public playCountdownBeep(isGo: boolean): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (isGo) {
      this.playTone(880, 'triangle', 0.36, 0.28);
      this.playTone(1318.5, 'sine', 0.36, 0.2);
    } else {
      this.playTone(440, 'triangle', 0.16, 0.24);
    }
  }

  public playHop(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playDriftTierUp(tier: 1 | 2 | 3): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const freq = tier === 3 ? 987.77 : tier === 2 ? 783.99 : 587.33;
    this.playTone(freq, 'triangle', 0.12, 0.2);
  }

  public playBoost(strong = false): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(strong ? 260 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(strong ? 880 : 620, now + 0.28);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1800;

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playRouletteTick(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    this.playTone(660 + Math.random() * 220, 'square', 0.04, 0.09);
  }

  public playItemLock(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    this.playTone(783.99, 'triangle', 0.12, 0.24);
    setTimeout(() => this.playTone(1046.5, 'triangle', 0.22, 0.28), 65);
  }

  public playBoxBreak(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    this.playTone(987.77, 'sine', 0.08, 0.22);
    setTimeout(() => this.playTone(1318.5, 'sine', 0.1, 0.22), 35);
    this.playShaker(0.14);
  }

  public playLand(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    this.playDrum(92, 34, 0.12, 0.26);
  }

  public playRankUp(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    this.playTone(659.25, 'triangle', 0.08, 0.16);
    setTimeout(() => this.playTone(880, 'triangle', 0.12, 0.18), 55);
  }

  public playElephantRoar(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.exponentialRampToValueAtTime(490, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.42);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.6);

    filter.type = 'bandpass';
    filter.frequency.value = 1000;
    filter.Q.value = 2.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.65);
  }

  public playSpinHit(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.28);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playLapFanfare(isFinal: boolean): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const notes = isFinal ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
    notes.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 'triangle', 0.16, 0.22), idx * 75);
    });
  }

  public playGoalFanfare(won: boolean): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const notes = won
      ? [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5]
      : [440, 493.88, 523.25, 659.25];
    notes.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 'triangle', 0.24, 0.24), idx * 95);
    });
  }

  private playDrum(startFreq: number, endFreq: number, duration: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playShaker(volume: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5400;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.045);
  }

  private playTone(freq: number, type: OscillatorType, duration: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
