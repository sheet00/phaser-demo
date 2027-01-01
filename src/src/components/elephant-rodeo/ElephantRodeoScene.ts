import Phaser from 'phaser';
import { TEXT_STYLE } from '../old-testament-rpg/typography';
import { renderPlayerElephant } from './elephantRenderer';
import {
  MAX_BASE_SPEED,
  MAX_BOOST_SPEED,
  TOTAL_LAPS,
  buildSavannaCircuit,
  createInitialRacers,
  formatRaceTime,
  loadBestRaceTime,
  saveBestRaceTime,
} from './types';
import type { CircuitData, RacePhase, RaceRenderState, RacerState } from './types';
import { renderMinimap, renderRaceWorld } from './worldRenderer';

interface TouchControl {
  id: 'left' | 'right' | 'drift' | 'brake';
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  pressed: boolean;
  text: Phaser.GameObjects.Text;
}

export class ElephantRodeoScene extends Phaser.Scene {
  private phase: RacePhase = 'title';
  private circuit: CircuitData = buildSavannaCircuit();
  private player!: RacerState;
  private rivals: RacerState[] = [];
  private allRacers: RacerState[] = [];

  private clock = 0;
  private raceTime = 0;
  private bestTime = loadBestRaceTime();
  private isNewBest = false;

  // カウントダウン＆ロケットスタート
  private countdownTimer = 0;
  private countdownValue = 3;
  private rocketHeldTime = 0;
  private bannerTimer = 0;

  // ドリフト＆ミニターボ状態
  private driftDir: -1 | 0 | 1 = 0;
  private driftCharge = 0; // 0..3.2
  private boostTimer = 0;
  private bumpTimer = 0;
  private autoAccel = true;

  // 描画レイヤー
  private worldGraphics!: Phaser.GameObjects.Graphics;
  private playerGraphics!: Phaser.GameObjects.Graphics;
  private hudGraphics!: Phaser.GameObjects.Graphics;
  private overlayGraphics!: Phaser.GameObjects.Graphics;

  // HUD テキスト
  private rankText!: Phaser.GameObjects.Text;
  private lapText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private speedText!: Phaser.GameObjects.Text;
  private driftStatusText!: Phaser.GameObjects.Text;
  private centerBanner!: Phaser.GameObjects.Text;
  private autoAccelBtn!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;

  // タイトル・リザルト用 UI
  private cardTitle!: Phaser.GameObjects.Text;
  private cardBody!: Phaser.GameObjects.Text;
  private cardActionBtn!: Phaser.GameObjects.Text;

  // 入力・タッチボタン
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA?: Phaser.Input.Keyboard.Key;
  private keyD?: Phaser.Input.Keyboard.Key;
  private keyW?: Phaser.Input.Keyboard.Key;
  private keyS?: Phaser.Input.Keyboard.Key;
  private keyShift?: Phaser.Input.Keyboard.Key;
  private keyZ?: Phaser.Input.Keyboard.Key;
  private keySpace?: Phaser.Input.Keyboard.Key;
  private keyEnter?: Phaser.Input.Keyboard.Key;
  private touchControls: TouchControl[] = [];
  private activePointers = new Map<number, TouchControl['id']>();

  constructor() {
    super('ElephantRodeoScene');
  }

  create(): void {
    this.resetRacers();

    this.worldGraphics = this.add.graphics();
    this.playerGraphics = this.add.graphics();
    this.hudGraphics = this.add.graphics();
    this.overlayGraphics = this.add.graphics();

    this.createHud();
    this.createCenterCard();
    this.createTouchControls();
    this.setupInputs();

    this.scale.on('resize', this.layoutAll, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.layoutAll, this);
    });

    this.enterTitle();
    this.layoutAll();
    this.renderAll();
  }

  private resetRacers(): void {
    const init = createInitialRacers();
    this.player = init.player;
    this.rivals = init.rivals;
    this.allRacers = [this.player, ...this.rivals];
  }

  private createHud(): void {
    this.rankText = this.add.text(0, 0, '1st / 6', {
      ...TEXT_STYLE,
      fontSize: '34px',
      fontStyle: 'bold',
      color: '#4285f4',
      stroke: '#ffffff',
      strokeThickness: 6,
    });

    this.lapText = this.add.text(0, 0, 'LAP 1 / 3', {
      ...TEXT_STYLE,
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#202124',
      stroke: '#ffffff',
      strokeThickness: 4,
    });

    this.timeText = this.add.text(0, 0, '0:00.00', {
      ...TEXT_STYLE,
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#3c4043',
      stroke: '#ffffff',
      strokeThickness: 4,
    });

    this.speedText = this.add.text(0, 0, '0 km/h', {
      ...TEXT_STYLE,
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#202124',
      stroke: '#ffffff',
      strokeThickness: 5,
    }).setOrigin(1, 0);

    this.driftStatusText = this.add.text(0, 0, '', {
      ...TEXT_STYLE,
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#38bdf8',
      stroke: '#202124',
      strokeThickness: 4,
    }).setOrigin(0.5);

    this.centerBanner = this.add.text(0, 0, '', {
      ...TEXT_STYLE,
      fontSize: '56px',
      fontStyle: 'bold',
      color: '#fbbc04',
      stroke: '#202124',
      strokeThickness: 8,
    }).setOrigin(0.5);
    this.centerBanner.setVisible(false);

    this.autoAccelBtn = this.add.text(0, 0, 'オートアクセル ON', {
      ...TEXT_STYLE,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#202124',
      backgroundColor: '#ffffff',
      padding: { top: 6, bottom: 5, left: 12, right: 12 },
    }).setOrigin(1, 0);
    this.autoAccelBtn.setInteractive({ useHandCursor: true });
    this.autoAccelBtn.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      this.autoAccel = !this.autoAccel;
      this.autoAccelBtn.setText(this.autoAccel ? 'オートアクセル ON' : 'オートアクセル OFF');
    });

    this.hintText = this.add.text(0, 0, '← → / A D：ハンドル　Shift / Z / Space：ドリフト（離すとターボ！）　↓ / S：ブレーキ', {
      ...TEXT_STYLE,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#202124',
      stroke: '#ffffff',
      strokeThickness: 4,
    }).setOrigin(0.5);
  }

  private createCenterCard(): void {
    this.cardTitle = this.add.text(0, 0, '', {
      ...TEXT_STYLE,
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#202124',
    }).setOrigin(0.5);

    this.cardBody = this.add.text(0, 0, '', {
      ...TEXT_STYLE,
      fontSize: '15px',
      color: '#5f6368',
      align: 'center',
      lineSpacing: 8,
    }).setOrigin(0.5);

    this.cardActionBtn = this.add.text(0, 0, '', {
      ...TEXT_STYLE,
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#ffffff',
      backgroundColor: '#4285f4',
      padding: { top: 10, bottom: 10, left: 26, right: 26 },
    }).setOrigin(0.5);
    this.cardActionBtn.setInteractive({ useHandCursor: true });
    this.cardActionBtn.on('pointerdown', () => {
      if (this.phase === 'title' || this.phase === 'finished') {
        this.startCountdown();
      }
    });
  }

  private createTouchControls(): void {
    const defs: { id: TouchControl['id']; label: string }[] = [
      { id: 'left', label: '◀ 左' },
      { id: 'drift', label: 'ドリフト' },
      { id: 'brake', label: 'ブレーキ' },
      { id: 'right', label: '右 ▶' },
    ];
    this.touchControls = defs.map(def => {
      const text = this.add.text(0, 0, def.label, {
        ...TEXT_STYLE,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#202124',
      }).setOrigin(0.5);
      return {
        id: def.id,
        label: def.label,
        x: 0,
        y: 0,
        w: 0,
        h: 0,
        pressed: false,
        text,
      };
    });
  }

  private setupInputs(): void {
    const kb = this.input.keyboard;
    if (kb) {
      this.cursors = kb.createCursorKeys();
      this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      this.keyShift = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);
      this.keyZ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z);
      this.keySpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.keyEnter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    }

    this.input.addPointer(2);
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.phase !== 'racing' && this.phase !== 'countdown') return;
      const hit = this.touchControls.find(
        b => pointer.x >= b.x && pointer.x <= b.x + b.w && pointer.y >= b.y && pointer.y <= b.y + b.h,
      );
      if (hit) {
        this.activePointers.set(pointer.id, hit.id);
        this.syncTouchControls();
      }
    });
    const release = (pointer: Phaser.Input.Pointer) => {
      if (this.activePointers.delete(pointer.id)) {
        this.syncTouchControls();
      }
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
  }

  private syncTouchControls(): void {
    const active = new Set(this.activePointers.values());
    for (const c of this.touchControls) {
      c.pressed = active.has(c.id);
    }
  }

  private enterTitle(): void {
    this.phase = 'title';
    this.resetRacers();
    this.driftDir = 0;
    this.driftCharge = 0;
    this.boostTimer = 0;
    this.bumpTimer = 0;
    this.centerBanner.setVisible(false);

    const bestLabel = this.bestTime > 0 ? `\n自己ベスト：${formatRaceTime(this.bestTime)}` : '';
    this.cardTitle.setText('ELEPHANT GRAND PRIX');
    this.cardBody.setText(
      `象を操作してライバル5頭と3周レース！\nカーブでドリフトしてミニターボを決めよう${bestLabel}`,
    );
    this.cardActionBtn.setText('レース開始（Space）');
    this.setVisibility();
    this.layoutAll();
  }

  private startCountdown(): void {
    this.phase = 'countdown';
    this.resetRacers();
    this.raceTime = 0;
    this.isNewBest = false;
    this.countdownTimer = 3.0;
    this.countdownValue = 3;
    this.rocketHeldTime = 0;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.boostTimer = 0;
    this.bumpTimer = 0;
    this.activePointers.clear();
    this.syncTouchControls();

    this.centerBanner.setText('3').setColor('#ea4335').setVisible(true);
    this.setVisibility();
    this.layoutAll();
  }

  private finishRace(): void {
    this.phase = 'finished';
    this.driftDir = 0;
    this.driftCharge = 0;
    this.boostTimer = 0;
    this.activePointers.clear();
    this.syncTouchControls();

    const rank = this.getPlayerRank();
    if (this.bestTime === 0 || this.raceTime < this.bestTime) {
      this.bestTime = this.raceTime;
      this.isNewBest = true;
      saveBestRaceTime(this.bestTime);
    }

    const suffix = rank === 1 ? 'st' : rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th';
    this.cardTitle.setText(`GOAL!  ${rank}${suffix} / 6`);
    this.cardBody.setText(
      `タイム：${formatRaceTime(this.raceTime)}${this.isNewBest ? '  （新記録！）' : ''}\n` +
      `ベスト：${formatRaceTime(this.bestTime)}`,
    );
    this.cardActionBtn.setText('もう一度レース（Space）');
    this.setVisibility();
    this.layoutAll();
  }

  private setVisibility(): void {
    const showCard = this.phase === 'title' || this.phase === 'finished';
    const showHud = this.phase === 'countdown' || this.phase === 'racing';

    this.cardTitle.setVisible(showCard);
    this.cardBody.setVisible(showCard);
    this.cardActionBtn.setVisible(showCard);

    this.rankText.setVisible(showHud);
    this.lapText.setVisible(showHud);
    this.timeText.setVisible(showHud);
    this.speedText.setVisible(showHud);
    this.driftStatusText.setVisible(showHud);
    this.hintText.setVisible(showHud);
    for (const c of this.touchControls) {
      c.text.setVisible(showHud);
    }
  }

  private layoutAll(): void {
    const { width, height } = this.scale;

    this.rankText.setPosition(22, 16);
    this.lapText.setPosition(22, 62);
    this.timeText.setPosition(22, 90);

    // 右上：共通メニューボタンの下にオートアクセル切替＆スピードメーター
    this.autoAccelBtn.setPosition(width - 16, 62);
    this.speedText.setPosition(width - 20, 102);

    this.driftStatusText.setPosition(width / 2, height * 0.62);
    this.centerBanner.setPosition(width / 2, height * 0.34);

    // 下部タッチボタン
    const btnGap = 10;
    const totalW = Math.min(500, width - 32);
    const btnW = (totalW - btnGap * 3) / 4;
    const btnH = 44;
    const startX = (width - totalW) / 2;
    const btnY = height - 58;
    this.touchControls.forEach((c, i) => {
      c.x = startX + i * (btnW + btnGap);
      c.y = btnY;
      c.w = btnW;
      c.h = btnH;
      c.text.setPosition(c.x + c.w / 2, c.y + c.h / 2);
    });
    this.hintText.setPosition(width / 2, btnY - 22);

    // 中央カード（タイトル／リザルト）
    const cardY = height * 0.22;
    this.cardTitle.setPosition(width / 2, cardY + 46);
    this.cardBody.setPosition(width / 2, cardY + 108);
    this.cardActionBtn.setPosition(width / 2, cardY + 180);
  }

  private getPlayerRank(): number {
    let rank = 1;
    for (const r of this.rivals) {
      if (r.z > this.player.z) rank += 1;
    }
    return rank;
  }

  private getCurrentLap(): number {
    return Math.min(TOTAL_LAPS, Math.floor(this.player.z / this.circuit.length) + 1);
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.clock += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0 && this.phase === 'racing') {
        this.centerBanner.setVisible(false);
      }
    }

    if (this.phase === 'title' || this.phase === 'finished') {
      // デモ走行で背景がゆっくり流れ続ける
      this.player.z = (this.player.z + dt * 9) % this.circuit.length;
      this.player.speed = 9;
      this.player.x = Math.sin(this.clock * 0.7) * 0.25;
      this.player.steer = Math.cos(this.clock * 0.7) * 0.2;
      if (
        (this.keySpace && Phaser.Input.Keyboard.JustDown(this.keySpace)) ||
        (this.keyEnter && Phaser.Input.Keyboard.JustDown(this.keyEnter))
      ) {
        this.startCountdown();
      }
      this.renderAll();
      return;
    }

    if (this.phase === 'countdown') {
      this.updateCountdown(dt);
      this.renderAll();
      return;
    }

    this.updateRacing(dt);
    this.renderAll();
  }

  private updateCountdown(dt: number): void {
    const accelPressed = Boolean(this.cursors?.up.isDown || this.keyW?.isDown || this.keySpace?.isDown);
    if (this.countdownTimer <= 1.8 && accelPressed) {
      this.rocketHeldTime += dt;
    }

    this.countdownTimer -= dt;
    const nextVal = Math.ceil(this.countdownTimer);
    if (nextVal !== this.countdownValue && nextVal >= 1) {
      this.countdownValue = nextVal;
      this.centerBanner
        .setText(String(nextVal))
        .setColor(nextVal === 1 ? '#34a853' : nextVal === 2 ? '#fbbc04' : '#ea4335');
    }

    if (this.countdownTimer <= 0) {
      this.phase = 'racing';
      this.countdownValue = 0;
      // 2〜1 の間でアクセルを合わせていたらロケットスタート！
      if (this.rocketHeldTime >= 0.4 && this.rocketHeldTime <= 1.7) {
        this.boostTimer = 1.1;
        this.player.speed = MAX_BOOST_SPEED * 0.92;
        this.centerBanner.setText('ROCKET START!').setColor('#38bdf8').setVisible(true);
      } else {
        this.centerBanner.setText('GO!').setColor('#34a853').setVisible(true);
      }
      this.bannerTimer = 0.95;
    }
  }

  private updateRacing(dt: number): void {
    const prevLap = this.getCurrentLap();
    this.raceTime += dt;

    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.bumpTimer > 0) this.bumpTimer = Math.max(0, this.bumpTimer - dt);

    // 入力取得
    const tLeft = this.touchControls.find(c => c.id === 'left')?.pressed ?? false;
    const tRight = this.touchControls.find(c => c.id === 'right')?.pressed ?? false;
    const tDrift = this.touchControls.find(c => c.id === 'drift')?.pressed ?? false;
    const tBrake = this.touchControls.find(c => c.id === 'brake')?.pressed ?? false;

    const left = Boolean(this.cursors?.left.isDown || this.keyA?.isDown || tLeft);
    const right = Boolean(this.cursors?.right.isDown || this.keyD?.isDown || tRight);
    const brake = Boolean(this.cursors?.down.isDown || this.keyS?.isDown || tBrake);
    const accel = (this.autoAccel || Boolean(this.cursors?.up.isDown || this.keyW?.isDown)) && !brake;
    const driftHeld = Boolean(this.keyShift?.isDown || this.keyZ?.isDown || this.keySpace?.isDown || tDrift);

    const steerInput = (right ? 1 : 0) - (left ? 1 : 0);
    const segIdx = ((Math.floor(this.player.z) % this.circuit.length) + this.circuit.length) % this.circuit.length;
    const seg = this.circuit.segments[segIdx];
    const offroad = Math.abs(this.player.x) > 1.02;

    // ドリフト＆3段階ミニターボ
    if (driftHeld && this.player.speed > 13) {
      if (this.driftDir === 0 && steerInput !== 0) {
        this.driftDir = steerInput as -1 | 1;
        this.driftCharge = 0;
      }
      if (this.driftDir !== 0) {
        // イン側に入力しているほどチャージが速い（マリカー式）
        const chargeRate = steerInput === this.driftDir ? 1.55 : steerInput === 0 ? 0.95 : 0.45;
        this.driftCharge = Math.min(3.2, this.driftCharge + chargeRate * dt);
      }
    } else if (this.driftDir !== 0) {
      // ドリフト解放 → チャージ段階に応じてミニターボ発動！
      if (this.driftCharge >= 3.0) {
        this.boostTimer = 1.65;
        this.showQuickBanner('ULTRA TURBO!', '#c084fc');
      } else if (this.driftCharge >= 2.0) {
        this.boostTimer = 1.15;
        this.showQuickBanner('SUPER TURBO!', '#ff9800');
      } else if (this.driftCharge >= 1.0) {
        this.boostTimer = 0.72;
        this.showQuickBanner('MINI TURBO!', '#38bdf8');
      }
      this.driftDir = 0;
      this.driftCharge = 0;
    }

    // 速度・加減速計算（ターボ中はオフロード減速を無視してショートカット可能）
    let targetTop = this.boostTimer > 0 ? MAX_BOOST_SPEED : MAX_BASE_SPEED;
    if (offroad && this.boostTimer <= 0) {
      targetTop *= 0.62;
    }
    if (this.driftDir !== 0 && this.boostTimer <= 0) {
      targetTop *= 0.94;
    }

    if (this.boostTimer > 0) {
      this.player.speed = Phaser.Math.Linear(this.player.speed, MAX_BOOST_SPEED, dt * 6.5);
    } else if (accel) {
      const accelRate = this.player.speed < 14 ? 19 : 11;
      this.player.speed = Math.min(targetTop, this.player.speed + accelRate * dt);
    } else if (brake) {
      this.player.speed = Math.max(0, this.player.speed - 28 * dt);
    } else {
      this.player.speed = Math.max(0, this.player.speed - 8 * dt);
    }
    if (this.player.speed > targetTop && this.boostTimer <= 0) {
      this.player.speed = Phaser.Math.Linear(this.player.speed, targetTop, dt * 3.8);
    }

    // ステアリング＋ドリフト旋回＋カーブ遠心力
    const speedFactor = Phaser.Math.Clamp(this.player.speed / MAX_BASE_SPEED, 0.15, 1.25);
    let lateralVel = 0;
    if (this.driftDir !== 0) {
      // ドリフト中はドリフト方向へ強く曲がりつつ、逆ハンで外へ膨らむ微調整が可能
      const adjust = steerInput === this.driftDir ? 1.45 : steerInput === -this.driftDir ? 0.25 : 0.85;
      lateralVel = this.driftDir * 1.65 * adjust * speedFactor;
    } else {
      lateralVel = steerInput * 1.55 * speedFactor;
    }

    // カーブの遠心力（右カーブ中は左方向＝負方向へ押し出される）
    const centrifugal = -seg.curve * 0.72 * speedFactor * speedFactor;
    this.player.x = Phaser.Math.Clamp(this.player.x + (lateralVel + centrifugal) * dt, -1.55, 1.55);
    this.player.steer = Phaser.Math.Linear(this.player.steer, steerInput, dt * 10);

    // 前進
    this.player.z += this.player.speed * dt;

    // ライバル象 AI 更新＆衝突バンプ判定
    this.updateRivals(dt);

    // ラップ通過・ゴール判定
    const currentLap = this.getCurrentLap();
    if (this.player.z >= this.circuit.length * TOTAL_LAPS) {
      this.player.finished = true;
      this.player.finishTime = this.raceTime;
      this.finishRace();
      return;
    }
    if (currentLap > prevLap) {
      this.showQuickBanner(currentLap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${currentLap}!`, '#fbbc04');
    }

    // HUD テキスト更新
    const rank = this.getPlayerRank();
    const suffix = rank === 1 ? 'st' : rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th';
    this.rankText
      .setText(`${rank}${suffix} / 6`)
      .setColor(rank === 1 ? '#fbbc04' : rank <= 3 ? '#4285f4' : '#ea4335');
    this.lapText.setText(`LAP ${currentLap} / ${TOTAL_LAPS}`);
    this.timeText.setText(formatRaceTime(this.raceTime));
    this.speedText.setText(`${Math.round(this.player.speed * 5)} km/h`);

    if (this.driftDir !== 0) {
      const tier =
        this.driftCharge >= 3
          ? { txt: 'ドリフト：ULTRA 準備OK!', col: '#c084fc' }
          : this.driftCharge >= 2
            ? { txt: 'ドリフト：SUPER 準備OK!', col: '#ff9800' }
            : this.driftCharge >= 1
              ? { txt: 'ドリフト：MINI 準備OK!', col: '#38bdf8' }
              : { txt: 'ドリフトチャージ中...', col: '#ffffff' };
      this.driftStatusText.setText(tier.txt).setColor(tier.col);
    } else if (this.boostTimer > 0) {
      this.driftStatusText.setText('TURBO BOOST!').setColor('#fbbc04');
    } else {
      this.driftStatusText.setText('');
    }
  }

  private updateRivals(dt: number): void {
    const goalZ = this.circuit.length * TOTAL_LAPS;
    for (const r of this.rivals) {
      const segIdx = ((Math.floor(r.z) % this.circuit.length) + this.circuit.length) % this.circuit.length;
      const seg = this.circuit.segments[segIdx];

      // 緩やかなラバーバンドで常に熱いレース展開にする
      const gap = this.player.z - r.z;
      const rubber = Phaser.Math.Clamp(gap * 0.035, -1.6, 2.4);
      const curveSlow = 1 - Math.abs(seg.curve) * 0.05;
      const targetSpeed = (r.baseTopSpeed + rubber) * curveSlow;
      r.speed = Phaser.Math.Linear(r.speed, targetSpeed, dt * 2.5);
      r.z += r.speed * dt;

      // ライン変更＆コーナーイン突き
      r.aiLaneTimer -= dt;
      if (r.aiLaneTimer <= 0) {
        r.aiLaneTimer = 1.4 + Math.random() * 2.0;
        r.targetX = Phaser.Math.Clamp(seg.curve * 0.35 + (Math.random() * 1.1 - 0.55), -0.78, 0.78);
      }
      const prevX = r.x;
      r.x = Phaser.Math.Linear(r.x, r.targetX, dt * 2.0);
      r.steer = Phaser.Math.Clamp((r.x - prevX) * 28, -1, 1);

      if (!r.finished && r.z >= goalZ) {
        r.finished = true;
        r.finishTime = this.raceTime;
      }

      // プレイヤーとの接触バンプ判定
      const dz = Math.abs(r.z - this.player.z);
      const dx = this.player.x - r.x;
      if (dz < 1.5 && Math.abs(dx) < 0.28) {
        const pushDir = dx === 0 ? 1 : Math.sign(dx);
        this.player.x = Phaser.Math.Clamp(this.player.x + pushDir * 0.09, -1.5, 1.5);
        r.x = Phaser.Math.Clamp(r.x - pushDir * 0.09, -0.9, 0.9);
        if (this.boostTimer <= 0) {
          this.player.speed *= 0.94;
        }
        this.bumpTimer = 0.22;
      }
    }
  }

  private showQuickBanner(label: string, color: string): void {
    this.centerBanner.setText(label).setColor(color).setVisible(true);
    this.bannerTimer = 0.9;
  }

  private renderAll(): void {
    const { width, height } = this.scale;
    const state: RaceRenderState = {
      phase: this.phase,
      circuit: this.circuit,
      player: this.player,
      rivals: this.rivals,
      allRacers: this.allRacers,
      playerRank: this.getPlayerRank(),
      lap: this.getCurrentLap(),
      totalLaps: TOTAL_LAPS,
      raceTime: this.raceTime,
      countdownValue: this.countdownValue,
      driftDir: this.driftDir,
      driftCharge: this.driftCharge,
      boostTimer: this.boostTimer,
      bumpTimer: this.bumpTimer,
      clock: this.clock,
      bestTime: this.bestTime,
    };

    renderRaceWorld(this.worldGraphics, width, height, state);
    renderPlayerElephant(this.playerGraphics, width, height, state);
    this.renderHudAndOverlay(width, height, state);
  }

  private renderHudAndOverlay(width: number, height: number, state: RaceRenderState): void {
    const hud = this.hudGraphics;
    const ov = this.overlayGraphics;
    hud.clear();
    ov.clear();

    // オートアクセルボタン枠
    const ab = this.autoAccelBtn.getBounds();
    hud.lineStyle(1, 0xdadce0, 1);
    hud.strokeRoundedRect(ab.x - 1, ab.y - 1, ab.width + 2, ab.height + 2, Math.min(14, ab.height / 2));

    if (this.phase === 'countdown' || this.phase === 'racing') {
      // ミニマップ描画
      renderMinimap(hud, width, height, state);

      // 下部タッチボタン描画
      for (const c of this.touchControls) {
        const fill = c.pressed
          ? c.id === 'drift'
            ? 0xff9800
            : c.id === 'brake'
              ? 0xea4335
              : 0x4285f4
          : 0xffffff;
        hud.fillStyle(fill, c.pressed ? 0.92 : 0.8);
        hud.fillRoundedRect(c.x, c.y, c.w, c.h, 12);
        hud.lineStyle(1.5, c.pressed ? 0xffffff : 0xdadce0, 1);
        hud.strokeRoundedRect(c.x, c.y, c.w, c.h, 12);
        c.text.setColor(c.pressed ? '#ffffff' : '#202124');
      }
      return;
    }

    // タイトル・ゴール結果カード
    const cardW = Math.min(420, width - 36);
    const cardH = 224;
    const cardX = (width - cardW) / 2;
    const cardY = height * 0.22;
    ov.fillStyle(0xffffff, 0.95);
    ov.fillRoundedRect(cardX, cardY, cardW, cardH, 18);
    ov.lineStyle(1.5, 0xdadce0, 1);
    ov.strokeRoundedRect(cardX, cardY, cardW, cardH, 18);
  }
}
