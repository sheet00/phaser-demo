/**
 * Web Audio API を用いた外部素材不要のプロシージャル音響エンジン。
 * トライバルドラムの動的リズム・象の咆哮・ジャスト成功音・風切り音などを合成する。
 */
export class RodeoSoundEngine {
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
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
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
   * プレイ中に毎フレーム呼び出し、スピードと盛り上がりに応じたトライバルパーカッションを刻む。
   */
  public updateRhythm(dt: number, intensity: number, fever: boolean): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;

    const bpm = (fever ? 156 : 114) + Math.min(34, intensity * 18);
    const stepDuration = 60 / bpm / 2; // 8分音符刻み
    this.beatAccum += dt;

    if (this.beatAccum >= stepDuration) {
      this.beatAccum -= stepDuration;
      const step = this.beatStep % 8;
      this.beatStep += 1;

      // ドスンと響くベース太鼓（象の足音感）
      if (step === 0 || step === 4) {
        this.playDrum(68, 36, 0.14, 0.34);
      } else if (step === 6 && intensity > 0.35) {
        this.playDrum(82, 42, 0.1, 0.22);
      }

      // ジャンベ風の中音パーカッション
      if (step === 2 || step === 5 || (fever && step === 7)) {
        const pitch = step === 2 ? 190 : 235;
        this.playDrum(pitch, pitch * 0.55, 0.08, 0.16);
      }

      // シェイカー（スピードが上がるほど鳴る）
      if (intensity > 0.2 || fever) {
        this.playShaker(step % 2 === 0 ? 0.06 : 0.035);
      }

      // フィーバー中は明るいマリンバ風アルペジオを重ねる
      if (fever) {
        const notes = [392, 440, 523.25, 587.33, 659.25, 587.33, 523.25, 440];
        this.playTone(notes[step], 'triangle', 0.09, 0.11);
      }
    }
  }

  public playTrumpet(deep = false): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    const base = deep ? 195 : 270;
    osc.frequency.setValueAtTime(base * 0.72, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.65, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(base * 1.35, now + 0.42);
    osc.frequency.exponentialRampToValueAtTime(base * 0.85, now + 0.62);

    lfo.frequency.value = 18;
    lfoGain.gain.value = 14;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.Q.value = 2.4;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.68);
    lfo.stop(now + 0.68);
  }

  public playTelegraphPing(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    this.playTone(620, 'sine', 0.08, 0.16);
    setTimeout(() => this.playTone(880, 'sine', 0.09, 0.18), 75);
  }

  public playParrySuccess(combo: number): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const boost = Math.min(combo, 10) * 28;
    this.playDrum(110, 40, 0.16, 0.45);
    this.playTone(523.25 + boost, 'triangle', 0.18, 0.24);
    setTimeout(() => this.playTone(659.25 + boost, 'triangle', 0.18, 0.24), 45);
    setTimeout(() => this.playTone(783.99 + boost, 'sine', 0.26, 0.28), 90);
  }

  public playBananaCollect(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    this.playTone(740, 'sine', 0.09, 0.2);
    setTimeout(() => this.playTone(1046.5, 'sine', 0.14, 0.22), 55);
  }

  public playFeverStart(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      setTimeout(() => this.playTone(freq, 'triangle', 0.28, 0.22), idx * 55);
    });
  }

  public playImpact(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    this.playDrum(95, 28, 0.22, 0.48);
  }

  public playThunder(): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(55, now + 0.9);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.0);
  }

  public playFallOff(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.42);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.46);
    setTimeout(() => this.playDrum(85, 30, 0.22, 0.45), 240);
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
    filter.frequency.value = 5200;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.05);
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
