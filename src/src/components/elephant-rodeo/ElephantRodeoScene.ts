import Phaser from 'phaser';
import { TEXT_STYLE } from '../old-testament-rpg/typography';
import {
  renderLargeItemSlot,
  renderPlayerElephant,
  renderStartSignal,
} from './elephantRenderer';
import { RaceSoundEngine } from './sound';
import {
  ALL_ITEM_KINDS,
  COURSE_PRESETS,
  ITEM_CATALOG,
  MAX_BASE_SPEED,
  MAX_BOOST_SPEED,
  MAX_RAINBOW_SPEED,
  TOTAL_LAPS,
  buildCircuit,
  createInitialRacers,
  formatRaceTime,
  loadBestRaceTime,
  rollItemForRank,
  saveBestRaceTime,
} from './types';
import type {
  BananaHazard,
  CircuitData,
  CoconutProjectile,
  CoursePreset,
  ItemKind,
  ParticleFx,
  RacePhase,
  RaceRenderState,
  RacerState,
  ShockwaveFx,
  SnowParticle,
} from './types';
import { renderMinimap, renderRaceEffects, renderRaceWorld } from './worldRenderer';

interface TouchControl {
  id: 'left' | 'drift' | 'item' | 'right';
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  pressed: boolean;
  text: Phaser.GameObjects.Text;
}

const HOP_DURATION = 0.34;
const HOP_HEIGHT = 112;

export class ElephantRodeoScene extends Phaser.Scene {
  private soundEngine = new RaceSoundEngine();

  private phase: RacePhase = 'title';
  private selectedCourseIndex = 0;
  private coursePreset: CoursePreset = COURSE_PRESETS[0];
  private circuit: CircuitData = buildCircuit(COURSE_PRESETS[0]);
  private player!: RacerState;
  private rivals: RacerState[] = [];
  private allRacers: RacerState[] = [];

  private clock = 0;
  private raceTime = 0;
  private bestTime = loadBestRaceTime(COURSE_PRESETS[0].id);
  private isNewBest = false;
  private prevRank = 6;
  private rankPopScale = 1;

  // カウントダウン＆ロケットスタート
  private countdownTimer = 0;
  private countdownValue = 3;
  private signalGoTimer = 0;
  private rocketHeldTime = 0;
  private bannerTimer = 0;

  // ホップ＆スクワッシュ＆ドリフト＆ブースト状態
  private hopTimer = 0;
  private hopQueuedDir: -1 | 0 | 1 = 0;
  private squashX = 1;
  private squashY = 1;
  private prevDriftHeld = false;
  private prevItemPressed = false;
  private driftDir: -1 | 0 | 1 = 0;
  private driftCharge = 0;
  private prevDriftTier = 0;
  private upcomingCurve = 0;
  private boostTimer = 0;
  private rainbowTimer = 0;
  private bumpTimer = 0;
  private boostPadCooldown = 0;
  private autoAccel = true;

  // アイテム＆ギミックエンティティ
  private heldItem: ItemKind | null = null;
  private pendingItem: ItemKind | null = null;
  private rouletteTimer = 0;
  private rouletteTickAccum = 0;
  private rouletteDisplayItem: ItemKind | null = null;
  private itemPopScale = 1;
  private bananas: BananaHazard[] = [];
  private coconuts: CoconutProjectile[] = [];
  private shockwaves: ShockwaveFx[] = [];
  private particles: ParticleFx[] = [];
  private snow: SnowParticle[] = [];
  private nextEntityId = 1;

  // 描画レイヤー
  private worldGraphics!: Phaser.GameObjects.Graphics;
  private playerGraphics!: Phaser.GameObjects.Graphics;
  private fxGraphics!: Phaser.GameObjects.Graphics;
  private hudGraphics!: Phaser.GameObjects.Graphics;
  private overlayGraphics!: Phaser.GameObjects.Graphics;

  // HUD テキスト
  private rankText!: Phaser.GameObjects.Text;
  private lapText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private itemSlotName!: Phaser.GameObjects.Text;
  private itemSlotHint!: Phaser.GameObjects.Text;
  private speedText!: Phaser.GameObjects.Text;
  private driftCueText!: Phaser.GameObjects.Text;
  private driftStatusText!: Phaser.GameObjects.Text;
  private centerBanner!: Phaser.GameObjects.Text;
  private muteBtn!: Phaser.GameObjects.Text;
  private autoAccelBtn!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;

  // タイトル用 UI（3コース選択）
  private titleLogo!: Phaser.GameObjects.Text;
  private titleSub!: Phaser.GameObjects.Text;
  private courseCardRects: { x: number; y: number; w: number; h: number }[] = [];
  private courseCardZones: Phaser.GameObjects.Zone[] = [];
  private courseCardBadges: Phaser.GameObjects.Text[] = [];
  private courseCardTitles: Phaser.GameObjects.Text[] = [];
  private courseCardSubs: Phaser.GameObjects.Text[] = [];
  private courseCardBests: Phaser.GameObjects.Text[] = [];
  private startRaceBtn!: Phaser.GameObjects.Text;

  // ゴールリザルト用 UI
  private resultTitle!: Phaser.GameObjects.Text;
  private resultBody!: Phaser.GameObjects.Text;
  private retryBtn!: Phaser.GameObjects.Text;
  private changeCourseBtn!: Phaser.GameObjects.Text;

  // 入力・タッチボタン
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA?: Phaser.Input.Keyboard.Key;
  private keyD?: Phaser.Input.Keyboard.Key;
  private keyW?: Phaser.Input.Keyboard.Key;
  private keyS?: Phaser.Input.Keyboard.Key;
  private keyShift?: Phaser.Input.Keyboard.Key;
  private keyZ?: Phaser.Input.Keyboard.Key;
  private keyX?: Phaser.Input.Keyboard.Key;
  private keySpace?: Phaser.Input.Keyboard.Key;
  private keyEnter?: Phaser.Input.Keyboard.Key;
  private touchControls: TouchControl[] = [];
  private activePointers = new Map<number, TouchControl['id']>();

  constructor() {
    super('ElephantRodeoScene');
  }

  create(): void {
    this.resetRacers();
    this.initSnow();

    this.worldGraphics = this.add.graphics();
    this.playerGraphics = this.add.graphics();
    this.fxGraphics = this.add.graphics();
    this.hudGraphics = this.add.graphics();
    this.overlayGraphics = this.add.graphics();

    this.createHud();
    this.createTitleUi();
    this.createResultUi();
    this.createTouchControls();
    this.setupInputs();

    this.scale.on('resize', this.layoutAll, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.layoutAll, this);
      this.soundEngine.dispose();
    });
    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      this.soundEngine.dispose();
    });

    this.selectCourse(0);
    this.enterTitle();
    this.layoutAll();
    this.renderAll();
  }

  private initSnow(): void {
    const { width, height } = this.scale;
    this.snow = [];
    for (let i = 0; i < 64; i += 1) {
      this.snow.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: -50 - Math.random() * 60,
        vy: 140 + Math.random() * 140,
        size: 2 + Math.random() * 3.5,
      });
    }
  }

  private resetRacers(): void {
    const init = createInitialRacers(this.coursePreset);
    this.player = init.player;
    this.rivals = init.rivals;
    this.allRacers = [this.player, ...this.rivals];
  }

  private createHud(): void {
    // 特大アイテムスロット内テキスト（下部に大きく表示）
    this.itemSlotName = this.add.text(0, 0, 'ITEM', {
      ...TEXT_STYLE,
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#0f172a',
      strokeThickness: 4,
    }).setOrigin(0.5);

    this.itemSlotHint = this.add.text(0, 0, 'Shift で使用！', {
      ...TEXT_STYLE,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffffff',
      backgroundColor: '#34a853',
      padding: { top: 4, bottom: 4, left: 12, right: 12 },
    }).setOrigin(0.5);
    this.itemSlotHint.setVisible(false);

    // 左下：順位＆ラップ＆タイム（大きく視認性高く）
    this.rankText = this.add.text(0, 0, '6th / 6', {
      ...TEXT_STYLE,
      fontSize: '44px',
      fontStyle: 'bold',
      color: '#4285f4',
      stroke: '#ffffff',
      strokeThickness: 7,
    }).setOrigin(0, 1);

    this.lapText = this.add.text(0, 0, 'LAP 1 / 3', {
      ...TEXT_STYLE,
      fontSize: '19px',
      fontStyle: 'bold',
      color: '#202124',
      stroke: '#ffffff',
      strokeThickness: 5,
    }).setOrigin(0, 1);

    this.timeText = this.add.text(0, 0, '0:00.00', {
      ...TEXT_STYLE,
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#3c4043',
      stroke: '#ffffff',
      strokeThickness: 4,
    }).setOrigin(0, 1);

    this.speedText = this.add.text(0, 0, '0 km/h', {
      ...TEXT_STYLE,
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#202124',
      stroke: '#ffffff',
      strokeThickness: 5,
    }).setOrigin(1, 0);

    this.driftCueText = this.add.text(0, 0, '', {
      ...TEXT_STYLE,
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#202124',
      backgroundColor: '#fbbc04',
      padding: { top: 7, bottom: 6, left: 16, right: 16 },
    }).setOrigin(0.5);
    this.driftCueText.setVisible(false);

    this.driftStatusText = this.add.text(0, 0, '', {
      ...TEXT_STYLE,
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#38bdf8',
      stroke: '#202124',
      strokeThickness: 4,
    }).setOrigin(0.5);

    this.centerBanner = this.add.text(0, 0, '', {
      ...TEXT_STYLE,
      fontSize: '52px',
      fontStyle: 'bold',
      color: '#fbbc04',
      stroke: '#202124',
      strokeThickness: 8,
    }).setOrigin(0.5);
    this.centerBanner.setVisible(false);

    this.muteBtn = this.add.text(0, 0, '音 ON', {
      ...TEXT_STYLE,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#202124',
      backgroundColor: '#ffffff',
      padding: { top: 6, bottom: 5, left: 12, right: 12 },
    }).setOrigin(1, 0);
    this.muteBtn.setInteractive({ useHandCursor: true });
    this.muteBtn.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      this.soundEngine.unlock();
      const muted = this.soundEngine.toggleMute();
      this.muteBtn.setText(muted ? '音 OFF' : '音 ON');
    });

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

    this.hintText = this.add.text(
      0,
      0,
      '← → / A D：ハンドル　Space / Z：ホップ＆ドリフト　Shift / X：アイテム使用　↓ / S：ブレーキ',
      {
        ...TEXT_STYLE,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#202124',
        stroke: '#ffffff',
        strokeThickness: 4,
      },
    ).setOrigin(0.5);
  }

  private createTitleUi(): void {
    this.titleLogo = this.add.text(0, 0, 'ELEPHANT GRAND PRIX', {
      ...TEXT_STYLE,
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#202124',
      stroke: '#ffffff',
      strokeThickness: 7,
    }).setOrigin(0.5);

    this.titleSub = this.add.text(0, 0, 'コースを選んで3周グランプリに挑もう！ ドリフト＆アイテムで1位を目指せ', {
      ...TEXT_STYLE,
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#3c4043',
      stroke: '#ffffff',
      strokeThickness: 4,
    }).setOrigin(0.5);

    COURSE_PRESETS.forEach((preset, idx) => {
      const zone = this.add.zone(0, 0, 10, 10).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => {
        this.soundEngine.unlock();
        if (this.selectedCourseIndex === idx) {
          this.startCountdown();
        } else {
          this.selectCourse(idx);
        }
      });

      const badge = this.add.text(0, 0, preset.difficultyLabel, {
        ...TEXT_STYLE,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: preset.accentColor,
        padding: { top: 4, bottom: 3, left: 10, right: 10 },
      }).setOrigin(0, 0);

      const title = this.add.text(0, 0, preset.name, {
        ...TEXT_STYLE,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#202124',
      }).setOrigin(0, 0);

      const sub = this.add.text(0, 0, preset.subtitle, {
        ...TEXT_STYLE,
        fontSize: '13px',
        color: '#5f6368',
        wordWrap: { width: 220 },
        lineSpacing: 4,
      }).setOrigin(0, 0);

      const best = this.add.text(0, 0, '', {
        ...TEXT_STYLE,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#3c4043',
      }).setOrigin(0, 0);

      this.courseCardZones.push(zone);
      this.courseCardBadges.push(badge);
      this.courseCardTitles.push(title);
      this.courseCardSubs.push(sub);
      this.courseCardBests.push(best);
      this.courseCardRects.push({ x: 0, y: 0, w: 0, h: 0 });
    });

    this.startRaceBtn = this.add.text(0, 0, 'レース開始（Space）', {
      ...TEXT_STYLE,
      fontSize: '17px',
      fontStyle: 'bold',
      color: '#ffffff',
      backgroundColor: '#4285f4',
      padding: { top: 10, bottom: 10, left: 28, right: 28 },
    }).setOrigin(0.5);
    this.startRaceBtn.setInteractive({ useHandCursor: true });
    this.startRaceBtn.on('pointerdown', () => {
      this.soundEngine.unlock();
      this.startCountdown();
    });
  }

  private createResultUi(): void {
    this.resultTitle = this.add.text(0, 0, '', {
      ...TEXT_STYLE,
      fontSize: '32px',
      fontStyle: 'bold',
      color: '#202124',
    }).setOrigin(0.5);

    this.resultBody = this.add.text(0, 0, '', {
      ...TEXT_STYLE,
      fontSize: '15px',
      color: '#3c4043',
      align: 'center',
      lineSpacing: 7,
    }).setOrigin(0.5);

    this.retryBtn = this.add.text(0, 0, 'もう一度レース', {
      ...TEXT_STYLE,
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#ffffff',
      backgroundColor: '#4285f4',
      padding: { top: 9, bottom: 9, left: 22, right: 22 },
    }).setOrigin(0.5);
    this.retryBtn.setInteractive({ useHandCursor: true });
    this.retryBtn.on('pointerdown', () => {
      this.soundEngine.unlock();
      this.startCountdown();
    });

    this.changeCourseBtn = this.add.text(0, 0, 'コース変更', {
      ...TEXT_STYLE,
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#202124',
      backgroundColor: '#f1f3f4',
      padding: { top: 9, bottom: 9, left: 20, right: 20 },
    }).setOrigin(0.5);
    this.changeCourseBtn.setInteractive({ useHandCursor: true });
    this.changeCourseBtn.on('pointerdown', () => {
      this.soundEngine.unlock();
      this.enterTitle();
    });
  }

  private createTouchControls(): void {
    const defs: { id: TouchControl['id']; label: string }[] = [
      { id: 'left', label: '◀ 左' },
      { id: 'drift', label: 'ドリフト' },
      { id: 'item', label: 'アイテム' },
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
      this.keyX = kb.addKey(Phaser.Input.Keyboard.KeyCodes.X);
      this.keySpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.keyEnter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    }

    this.input.addPointer(2);
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.soundEngine.unlock();
      if (this.phase !== 'racing' && this.phase !== 'countdown') return;
      // 左上の特大アイテムスロットを直接クリックしても使える！
      const slot = this.getItemSlotMetrics();
      if (
        pointer.x >= slot.cx - slot.size / 2 &&
        pointer.x <= slot.cx + slot.size / 2 &&
        pointer.y >= slot.cy - slot.size / 2 &&
        pointer.y <= slot.cy + slot.size / 2
      ) {
        if (this.heldItem && this.rouletteTimer <= 0 && this.player.spinTimer <= 0) {
          this.useHeldItem();
        }
        return;
      }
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

  private getItemSlotMetrics(): { cx: number; cy: number; size: number } {
    const { width } = this.scale;
    // 従来の約3倍の存在感（デスクトップで 154x154、モバイルでも 126x126）
    const size = Math.min(156, Math.max(124, width * 0.145));
    return {
      cx: 22 + size / 2,
      cy: 20 + size / 2,
      size,
    };
  }

  private selectCourse(index: number): void {
    this.selectedCourseIndex = ((index % COURSE_PRESETS.length) + COURSE_PRESETS.length) % COURSE_PRESETS.length;
    this.coursePreset = COURSE_PRESETS[this.selectedCourseIndex];
    this.circuit = buildCircuit(this.coursePreset);
    this.bestTime = loadBestRaceTime(this.coursePreset.id);
    this.resetRacers();
    this.refreshCourseBestLabels();
    this.layoutAll();
  }

  private refreshCourseBestLabels(): void {
    COURSE_PRESETS.forEach((p, idx) => {
      const best = loadBestRaceTime(p.id);
      this.courseCardBests[idx].setText(best > 0 ? `ベスト ${formatRaceTime(best)}` : '未走行');
    });
  }

  private enterTitle(): void {
    this.phase = 'title';
    this.circuit = buildCircuit(this.coursePreset);
    this.resetRacers();
    this.hopTimer = 0;
    this.hopQueuedDir = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.prevDriftHeld = false;
    this.prevItemPressed = false;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.prevDriftTier = 0;
    this.upcomingCurve = 0;
    this.boostTimer = 0;
    this.rainbowTimer = 0;
    this.bumpTimer = 0;
    this.signalGoTimer = 0;
    this.heldItem = null;
    this.pendingItem = null;
    this.rouletteTimer = 0;
    this.rouletteDisplayItem = null;
    this.itemPopScale = 1;
    this.bananas = [];
    this.coconuts = [];
    this.shockwaves = [];
    this.particles = [];
    this.driftCueText.setVisible(false);
    this.centerBanner.setVisible(false);
    this.refreshCourseBestLabels();
    this.setVisibility();
    this.layoutAll();
  }

  private startCountdown(): void {
    this.phase = 'countdown';
    this.circuit = buildCircuit(this.coursePreset);
    this.resetRacers();
    this.bestTime = loadBestRaceTime(this.coursePreset.id);
    this.raceTime = 0;
    this.isNewBest = false;
    this.prevRank = 6;
    this.rankPopScale = 1;
    this.countdownTimer = 3.0;
    this.countdownValue = 3;
    this.signalGoTimer = 0;
    this.rocketHeldTime = 0;
    this.hopTimer = 0;
    this.hopQueuedDir = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.prevDriftHeld = false;
    this.prevItemPressed = false;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.prevDriftTier = 0;
    this.upcomingCurve = 0;
    this.boostTimer = 0;
    this.rainbowTimer = 0;
    this.bumpTimer = 0;
    this.boostPadCooldown = 0;
    this.heldItem = null;
    this.pendingItem = null;
    this.rouletteTimer = 0;
    this.rouletteDisplayItem = null;
    this.itemPopScale = 1;
    this.bananas = [];
    this.coconuts = [];
    this.shockwaves = [];
    this.particles = [];
    this.driftCueText.setVisible(false);
    this.activePointers.clear();
    this.syncTouchControls();

    this.soundEngine.playCountdownBeep(false);
    this.centerBanner.setText('3').setColor('#ea4335').setVisible(true);
    this.setVisibility();
    this.layoutAll();
  }

  private finishRace(): void {
    this.phase = 'finished';
    this.hopTimer = 0;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.boostTimer = 0;
    this.rainbowTimer = 0;
    this.driftCueText.setVisible(false);
    this.activePointers.clear();
    this.syncTouchControls();

    const rank = this.getPlayerRank();
    if (this.bestTime === 0 || this.raceTime < this.bestTime) {
      this.bestTime = this.raceTime;
      this.isNewBest = true;
      saveBestRaceTime(this.coursePreset.id, this.bestTime);
    }

    // ゴール祝福の紙吹雪を画面いっぱいに舞わせる！
    this.spawnConfetti(72);
    this.soundEngine.playGoalFanfare(rank === 1);

    // 全6頭の順位リストを作成
    const standings = [...this.allRacers].sort((a, b) => b.z - a.z);
    const rankingLines = standings
      .map((r, i) => `${i + 1}位：${r.isPlayer ? '★ あなた ★' : r.name}`)
      .join('　');

    const suffix = rank === 1 ? 'st' : rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th';
    this.resultTitle
      .setText(`GOAL!  ${rank}${suffix} / 6`)
      .setColor(rank === 1 ? '#f59e0b' : rank <= 3 ? '#4285f4' : '#202124');
    this.resultBody.setText(
      `コース：${this.coursePreset.name}\n` +
      `タイム：${formatRaceTime(this.raceTime)}${this.isNewBest ? '  【新記録！】' : ''}　／　ベスト：${formatRaceTime(this.bestTime)}\n` +
      rankingLines,
    );
    this.setVisibility();
    this.layoutAll();
  }

  private setVisibility(): void {
    const isTitle = this.phase === 'title';
    const isHud = this.phase === 'countdown' || this.phase === 'racing';
    const isFinished = this.phase === 'finished';

    this.titleLogo.setVisible(isTitle);
    this.titleSub.setVisible(isTitle);
    this.startRaceBtn.setVisible(isTitle);
    for (let i = 0; i < COURSE_PRESETS.length; i += 1) {
      this.courseCardZones[i].setVisible(isTitle);
      this.courseCardBadges[i].setVisible(isTitle);
      this.courseCardTitles[i].setVisible(isTitle);
      this.courseCardSubs[i].setVisible(isTitle);
      this.courseCardBests[i].setVisible(isTitle);
    }

    this.rankText.setVisible(isHud);
    this.lapText.setVisible(isHud);
    this.timeText.setVisible(isHud);
    this.itemSlotName.setVisible(isHud);
    this.itemSlotHint.setVisible(isHud && this.heldItem !== null && this.rouletteTimer <= 0);
    this.speedText.setVisible(isHud);
    this.driftStatusText.setVisible(isHud);
    this.hintText.setVisible(isHud);
    for (const c of this.touchControls) {
      c.text.setVisible(isHud);
    }

    this.resultTitle.setVisible(isFinished);
    this.resultBody.setVisible(isFinished);
    this.retryBtn.setVisible(isFinished);
    this.changeCourseBtn.setVisible(isFinished);
  }

  private layoutAll(): void {
    const { width, height } = this.scale;

    // 左上：特大アイテムスロット（3倍存在感）
    const slot = this.getItemSlotMetrics();
    this.itemSlotName.setPosition(slot.cx, slot.cy + slot.size * 0.34);
    this.itemSlotHint.setPosition(slot.cx, slot.cy + slot.size / 2 + 18);

    // 左下：堂々たる順位・ラップ・タイム（タッチボタンの上）
    const leftBaseY = height - 84;
    this.rankText.setPosition(22, leftBaseY - 46);
    this.lapText.setPosition(24, leftBaseY - 22);
    this.timeText.setPosition(24, leftBaseY);

    // 右上：メニューボタンの下に 音・オートアクセル・スピードメーター
    this.muteBtn.setPosition(width - 16, 62);
    this.autoAccelBtn.setPosition(width - 96, 62);
    this.speedText.setPosition(width - 20, 102);

    this.driftCueText.setPosition(width / 2, 42);
    this.driftStatusText.setPosition(width / 2, height * 0.52);
    this.centerBanner.setPosition(width / 2, height * 0.36);

    // 下部タッチボタン
    const btnGap = 10;
    const totalW = Math.min(460, width - 32);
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
    this.hintText.setPosition(width / 2, btnY - 20);

    // タイトル画面（3コースカード）
    this.titleLogo.setPosition(width / 2, Math.max(54, height * 0.1));
    this.titleSub.setPosition(width / 2, Math.max(98, height * 0.17));

    const compact = width < 780;
    const cardW = compact ? Math.min(340, width - 36) : Math.min(274, (width - 96) / 3);
    const cardH = compact ? 92 : 148;
    const gap = compact ? 10 : 18;
    const cardsTotalW = compact ? cardW : cardW * 3 + gap * 2;
    const cardsStartX = (width - cardsTotalW) / 2;
    const cardsStartY = Math.max(126, height * 0.22);

    COURSE_PRESETS.forEach((_, idx) => {
      const cx = compact ? cardsStartX : cardsStartX + idx * (cardW + gap);
      const cy = compact ? cardsStartY + idx * (cardH + gap) : cardsStartY;
      this.courseCardRects[idx] = { x: cx, y: cy, w: cardW, h: cardH };
      const zone = this.courseCardZones[idx];
      zone.setPosition(cx, cy).setSize(cardW, cardH);
      if (zone.input?.hitArea instanceof Phaser.Geom.Rectangle) {
        zone.input.hitArea.setSize(cardW, cardH);
      }

      if (compact) {
        this.courseCardBadges[idx].setPosition(cx + 14, cy + 10);
        this.courseCardTitles[idx].setPosition(cx + 96, cy + 8);
        this.courseCardSubs[idx].setPosition(cx + 14, cy + 38).setWordWrapWidth(cardW - 28);
        this.courseCardBests[idx].setPosition(cx + 14, cy + 68);
      } else {
        this.courseCardBadges[idx].setPosition(cx + 16, cy + 14);
        this.courseCardTitles[idx].setPosition(cx + 16, cy + 40);
        this.courseCardSubs[idx].setPosition(cx + 16, cy + 68).setWordWrapWidth(cardW - 32);
        this.courseCardBests[idx].setPosition(cx + 16, cy + 118);
      }
    });

    const bottomOfCards = compact
      ? cardsStartY + COURSE_PRESETS.length * (cardH + gap)
      : cardsStartY + cardH + 20;
    this.startRaceBtn.setPosition(width / 2, Math.min(height - 42, bottomOfCards + 24));

    // リザルトカード
    const resY = height * 0.19;
    this.resultTitle.setPosition(width / 2, resY + 46);
    this.resultBody.setPosition(width / 2, resY + 132).setWordWrapWidth(Math.min(480, width - 72));
    this.retryBtn.setPosition(width / 2 - 74, resY + 236);
    this.changeCourseBtn.setPosition(width / 2 + 86, resY + 236);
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

  private spawnShockwave(x: number, y: number, color: number, maxRadius: number): void {
    this.shockwaves.push({
      x,
      y,
      radius: 26,
      maxRadius,
      color,
      life: 0,
      maxLife: 0.42,
    });
  }

  private spawnLandingDust(): void {
    const { width, height } = this.scale;
    const col = this.coursePreset.isMammoth ? 0xffffff : 0xf3e5cb;
    for (let i = 0; i < 12; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      this.particles.push({
        x: width / 2 + side * (28 + Math.random() * 48),
        y: height * 0.84 + Math.random() * 10,
        vx: side * (90 + Math.random() * 140),
        vy: -55 - Math.random() * 90,
        size: 8 + Math.random() * 10,
        color: col,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.25,
        gravity: 220,
        shape: 'circle',
        rot: 0,
        vrot: 0,
      });
    }
  }

  private spawnBoxShards(x: number, y: number): void {
    const colors = [0x4285f4, 0xea4335, 0xfbbc04, 0x34a853, 0xa855f7, 0xffffff];
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 140 + Math.random() * 260;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 90,
        size: 9 + Math.random() * 9,
        color: colors[i % colors.length],
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        gravity: 540,
        shape: 'shard',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
      });
    }
  }

  private spawnConfetti(count: number): void {
    const { width } = this.scale;
    const colors = [0x4285f4, 0xea4335, 0xfbbc04, 0x34a853, 0xa855f7, 0x38bdf8];
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        x: Math.random() * width,
        y: -20 - Math.random() * 260,
        vx: (Math.random() - 0.5) * 130,
        vy: 90 + Math.random() * 160,
        size: 9 + Math.random() * 7,
        color: colors[i % colors.length],
        life: 0,
        maxLife: 3.4 + Math.random() * 2.2,
        gravity: 40,
        shape: 'confetti',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
      });
    }
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.clock += dt;

    // 弾性アニメーション復帰
    this.squashX = Phaser.Math.Linear(this.squashX, 1, dt * 11);
    this.squashY = Phaser.Math.Linear(this.squashY, 1, dt * 11);
    this.itemPopScale = Phaser.Math.Linear(this.itemPopScale, 1, dt * 10);
    this.rankPopScale = Phaser.Math.Linear(this.rankPopScale, 1, dt * 10);
    this.rankText.setScale(this.rankPopScale);

    this.updateShockwaves(dt);
    this.updateParticles(dt);
    this.updateSnow(dt);

    if (this.signalGoTimer > 0) {
      this.signalGoTimer = Math.max(0, this.signalGoTimer - dt);
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0 && this.phase === 'racing') {
        this.centerBanner.setVisible(false);
      }
    }

    if (this.phase === 'title') {
      this.player.z = (this.player.z + dt * 9) % this.circuit.length;
      this.player.speed = 9;
      this.player.x = Math.sin(this.clock * 0.7) * 0.25;
      this.player.steer = Math.cos(this.clock * 0.7) * 0.2;

      if (this.cursors?.left && Phaser.Input.Keyboard.JustDown(this.cursors.left)) {
        this.soundEngine.unlock();
        this.selectCourse(this.selectedCourseIndex - 1);
      } else if (this.cursors?.right && Phaser.Input.Keyboard.JustDown(this.cursors.right)) {
        this.soundEngine.unlock();
        this.selectCourse(this.selectedCourseIndex + 1);
      } else if (
        (this.keySpace && Phaser.Input.Keyboard.JustDown(this.keySpace)) ||
        (this.keyEnter && Phaser.Input.Keyboard.JustDown(this.keyEnter))
      ) {
        this.soundEngine.unlock();
        this.startCountdown();
      }
      this.renderAll();
      return;
    }

    if (this.phase === 'finished') {
      this.player.z = (this.player.z + dt * 9) % this.circuit.length;
      this.player.speed = 9;
      if (
        (this.keySpace && Phaser.Input.Keyboard.JustDown(this.keySpace)) ||
        (this.keyEnter && Phaser.Input.Keyboard.JustDown(this.keyEnter))
      ) {
        this.soundEngine.unlock();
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
    if (accelPressed && Math.random() < 0.35) {
      // カウントダウン中の空ぶかし砂煙
      const { width, height } = this.scale;
      this.particles.push({
        x: width / 2 + (Math.random() - 0.5) * 90,
        y: height * 0.85,
        vx: (Math.random() - 0.5) * 80,
        vy: -30 - Math.random() * 50,
        size: 7 + Math.random() * 7,
        color: this.coursePreset.isMammoth ? 0xffffff : 0xf3e5cb,
        life: 0,
        maxLife: 0.35,
        gravity: 60,
        shape: 'circle',
        rot: 0,
        vrot: 0,
      });
    }
    if (this.countdownTimer <= 1.8 && accelPressed) {
      this.rocketHeldTime += dt;
    }

    this.countdownTimer -= dt;
    const nextVal = Math.ceil(this.countdownTimer);
    if (nextVal !== this.countdownValue && nextVal >= 1) {
      this.countdownValue = nextVal;
      this.soundEngine.playCountdownBeep(false);
      this.centerBanner
        .setText(String(nextVal))
        .setColor(nextVal === 1 ? '#34a853' : nextVal === 2 ? '#fbbc04' : '#ea4335');
    }

    if (this.countdownTimer <= 0) {
      this.phase = 'racing';
      this.countdownValue = 0;
      this.signalGoTimer = 1.0;
      this.soundEngine.playCountdownBeep(true);
      if (this.rocketHeldTime >= 0.4 && this.rocketHeldTime <= 1.7) {
        this.boostTimer = 1.2;
        this.player.speed = MAX_BOOST_SPEED * 0.94;
        this.squashX = 0.88;
        this.squashY = 1.14;
        this.soundEngine.playBoost(true);
        this.spawnShockwave(this.scale.width / 2, this.scale.height * 0.76, 0x38bdf8, 250);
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
    if (this.rainbowTimer > 0) this.rainbowTimer = Math.max(0, this.rainbowTimer - dt);
    if (this.bumpTimer > 0) this.bumpTimer = Math.max(0, this.bumpTimer - dt);
    if (this.boostPadCooldown > 0) this.boostPadCooldown = Math.max(0, this.boostPadCooldown - dt);
    if (this.player.spinTimer > 0) this.player.spinTimer = Math.max(0, this.player.spinTimer - dt);

    for (const box of this.circuit.itemBoxes) {
      if (box.respawnTimer > 0) box.respawnTimer = Math.max(0, box.respawnTimer - dt);
    }
    this.updateItemRoulette(dt);

    const speedRatio = Phaser.Math.Clamp(this.player.speed / MAX_BASE_SPEED, 0, 1.3);
    this.soundEngine.updateRaceBgm(dt, speedRatio, prevLap === TOTAL_LAPS, this.rainbowTimer > 0);

    // 入力取得
    const tLeft = this.touchControls.find(c => c.id === 'left')?.pressed ?? false;
    const tRight = this.touchControls.find(c => c.id === 'right')?.pressed ?? false;
    const tDrift = this.touchControls.find(c => c.id === 'drift')?.pressed ?? false;
    const tItem = this.touchControls.find(c => c.id === 'item')?.pressed ?? false;

    const left = Boolean(this.cursors?.left.isDown || this.keyA?.isDown || tLeft);
    const right = Boolean(this.cursors?.right.isDown || this.keyD?.isDown || tRight);
    const brake = Boolean(this.cursors?.down.isDown || this.keyS?.isDown);
    const accel = (this.autoAccel || Boolean(this.cursors?.up.isDown || this.keyW?.isDown)) && !brake;

    // アイテム使用（Shift / X / タッチのアイテムボタン）
    const itemBtnDown = Boolean(this.keyShift?.isDown || this.keyX?.isDown || tItem);
    const itemJustPressed = itemBtnDown && !this.prevItemPressed;
    this.prevItemPressed = itemBtnDown;
    if (itemJustPressed && this.heldItem && this.rouletteTimer <= 0 && this.player.spinTimer <= 0) {
      this.useHeldItem();
    }

    // ホップ＆ドリフト（Space / Z / タッチのドリフトボタン）
    const driftHeld = Boolean(this.keySpace?.isDown || this.keyZ?.isDown || tDrift);

    const steerInput = this.player.spinTimer > 0 ? 0 : (right ? 1 : 0) - (left ? 1 : 0);
    const segIdx = ((Math.floor(this.player.z) % this.circuit.length) + this.circuit.length) % this.circuit.length;
    const seg = this.circuit.segments[segIdx];
    const offroad = Math.abs(this.player.x) > 1.02;
    const inMud = this.checkInMud(segIdx, this.player.x);

    let curveSum = 0;
    for (let ahead = 6; ahead <= 26; ahead += 2) {
      curveSum += this.circuit.segments[(segIdx + ahead) % this.circuit.length].curve;
    }
    this.upcomingCurve = curveSum / 11;

    // ホップ＆高速ドリフト（ジャンプ発射ストレッチ＋着地スクワッシュ＆ダスト！）
    const driftJustPressed = driftHeld && !this.prevDriftHeld;
    this.prevDriftHeld = driftHeld;
    const canDriftSpeed = this.player.speed >= 12 && this.player.spinTimer <= 0;

    if (this.player.spinTimer > 0) {
      this.driftDir = 0;
      this.driftCharge = 0;
      this.prevDriftTier = 0;
      this.hopTimer = 0;
    } else if (driftJustPressed && this.hopTimer <= 0 && this.driftDir === 0) {
      this.hopTimer = HOP_DURATION;
      this.hopQueuedDir = steerInput as -1 | 0 | 1;
      this.squashX = 0.86;
      this.squashY = 1.18;
      this.soundEngine.playHop();
    }

    if (this.hopTimer > 0) {
      if (steerInput !== 0) this.hopQueuedDir = steerInput as -1 | 1;
      this.hopTimer = Math.max(0, this.hopTimer - dt);
      if (this.hopTimer === 0) {
        // 着地瞬間の任天堂流スクワッシュ＆ダスト演出！
        this.squashX = 1.18;
        this.squashY = 0.84;
        this.spawnLandingDust();
        this.soundEngine.playLand();
        if (driftHeld && canDriftSpeed) {
          const chosenDir = (steerInput !== 0 ? steerInput : this.hopQueuedDir) as -1 | 0 | 1;
          if (chosenDir !== 0) {
            this.driftDir = chosenDir;
            this.driftCharge = 0;
            this.prevDriftTier = 0;
          }
        }
      }
    } else if (driftHeld && canDriftSpeed) {
      if (this.driftDir === 0 && steerInput !== 0) {
        this.driftDir = steerInput as -1 | 1;
        this.driftCharge = 0;
        this.prevDriftTier = 0;
      }
      if (this.driftDir !== 0) {
        const chargeRate = steerInput === this.driftDir ? 3.4 : steerInput === 0 ? 2.0 : 0.9;
        this.driftCharge = Math.min(3.2, this.driftCharge + chargeRate * dt);
        const curTier = Math.floor(Math.min(3, this.driftCharge));
        if (curTier > this.prevDriftTier && (curTier === 1 || curTier === 2 || curTier === 3)) {
          this.prevDriftTier = curTier;
          this.soundEngine.playDriftTierUp(curTier);
        }
      }
    } else if (this.driftDir !== 0) {
      if (this.driftCharge >= 3.0) {
        this.boostTimer = Math.max(this.boostTimer, 1.65);
        this.squashX = 0.88;
        this.squashY = 1.14;
        this.soundEngine.playBoost(true);
        this.spawnShockwave(this.scale.width / 2, this.scale.height * 0.78, 0xc084fc, 240);
        this.showQuickBanner('ULTRA TURBO!', '#c084fc');
      } else if (this.driftCharge >= 2.0) {
        this.boostTimer = Math.max(this.boostTimer, 1.15);
        this.squashX = 0.9;
        this.squashY = 1.12;
        this.soundEngine.playBoost(true);
        this.spawnShockwave(this.scale.width / 2, this.scale.height * 0.78, 0xff9800, 210);
        this.showQuickBanner('SUPER TURBO!', '#ff9800');
      } else if (this.driftCharge >= 1.0) {
        this.boostTimer = Math.max(this.boostTimer, 0.75);
        this.squashX = 0.92;
        this.squashY = 1.09;
        this.soundEngine.playBoost(false);
        this.spawnShockwave(this.scale.width / 2, this.scale.height * 0.78, 0x38bdf8, 175);
        this.showQuickBanner('MINI TURBO!', '#38bdf8');
      }
      this.driftDir = 0;
      this.driftCharge = 0;
      this.prevDriftTier = 0;
    }

    // 速度計算
    const isBoosted = this.boostTimer > 0 || this.rainbowTimer > 0;
    let targetTop =
      this.boostTimer > 0
        ? MAX_BOOST_SPEED
        : this.rainbowTimer > 0
          ? MAX_RAINBOW_SPEED
          : MAX_BASE_SPEED;
    if (this.player.spinTimer > 0) {
      targetTop = 6;
    } else if (!isBoosted) {
      if (inMud) targetTop *= 0.52;
      else if (offroad) targetTop *= 0.62;
      if (this.driftDir !== 0) targetTop *= 0.96;
    }

    if (this.player.spinTimer > 0) {
      this.player.speed = Phaser.Math.Linear(this.player.speed, 6, dt * 6);
    } else if (isBoosted) {
      this.player.speed = Phaser.Math.Linear(this.player.speed, targetTop, dt * 6.5);
    } else if (accel) {
      const accelRate = this.player.speed < 14 ? 19 : 11;
      this.player.speed = Math.min(targetTop, this.player.speed + accelRate * dt);
    } else if (brake) {
      this.player.speed = Math.max(0, this.player.speed - 28 * dt);
    } else {
      this.player.speed = Math.max(0, this.player.speed - 8 * dt);
    }
    if (this.player.speed > targetTop && !isBoosted) {
      this.player.speed = Phaser.Math.Linear(this.player.speed, targetTop, dt * 4.2);
    }

    // ステアリング＆ドリフト高速旋回
    const speedFactor = Phaser.Math.Clamp(this.player.speed / MAX_BASE_SPEED, 0.18, 1.25);
    const grip = this.coursePreset.gripMultiplier;
    let lateralVel = 0;
    if (this.driftDir !== 0) {
      const driftTurn = steerInput === this.driftDir ? 2.55 : steerInput === -this.driftDir ? 0.30 : 1.55;
      lateralVel = this.driftDir * driftTurn * speedFactor;
    } else {
      lateralVel = steerInput * 1.32 * speedFactor;
    }

    const driftGrip = this.driftDir !== 0 ? 0.68 : 1.0;
    const centrifugal = -seg.curve * (0.72 / grip) * driftGrip * speedFactor * speedFactor;
    this.player.x = Phaser.Math.Clamp(this.player.x + (lateralVel + centrifugal) * dt, -1.55, 1.55);
    this.player.steer = Phaser.Math.Linear(this.player.steer, steerInput, dt * 10);
    this.player.z += this.player.speed * dt;

    // ギミック＆アイテム＆ライバル更新
    this.checkBoostPads(segIdx);
    this.checkItemBoxes(segIdx);
    this.updateBananas(dt);
    this.updateCoconuts(dt);
    this.updateRivals(dt);

    // ドリフト可能目印
    const showCornerCue =
      canDriftSpeed && this.driftDir === 0 && Math.abs(this.upcomingCurve) >= 0.35;
    if (showCornerCue) {
      const isRight = this.upcomingCurve > 0;
      const pulse = 0.72 + Math.abs(Math.sin(this.clock * 8)) * 0.28;
      this.driftCueText
        .setText(isRight ? '▶▶ 右カーブ！ Space + → でドリフト！' : '◀◀ 左カーブ！ Space + ← でドリフト！')
        .setVisible(true)
        .setAlpha(pulse);
    } else {
      this.driftCueText.setVisible(false);
    }

    // ラップ・ゴール判定
    const currentLap = this.getCurrentLap();
    if (this.player.z >= this.circuit.length * TOTAL_LAPS) {
      this.player.finished = true;
      this.player.finishTime = this.raceTime;
      this.finishRace();
      return;
    }
    if (currentLap > prevLap) {
      const isFinal = currentLap === TOTAL_LAPS;
      this.soundEngine.playLapFanfare(isFinal);
      this.showQuickBanner(isFinal ? 'FINAL LAP!' : `LAP ${currentLap}!`, '#fbbc04');
    }

    // 順位変動時のバウンス＆効果音
    const rank = this.getPlayerRank();
    if (rank < this.prevRank && this.raceTime > 1.2) {
      this.rankPopScale = 1.38;
      this.soundEngine.playRankUp();
    }
    this.prevRank = rank;

    const suffix = rank === 1 ? 'st' : rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th';
    this.rankText
      .setText(`${rank}${suffix} / 6`)
      .setColor(rank === 1 ? '#f59e0b' : rank <= 3 ? '#4285f4' : '#ea4335');
    this.lapText.setText(`LAP ${currentLap} / ${TOTAL_LAPS}`);
    this.timeText.setText(formatRaceTime(this.raceTime));
    this.speedText.setText(`${Math.round(this.player.speed * 5)} km/h`);

    // 特大アイテムスロットテキスト更新
    const displayKind = this.rouletteTimer > 0 ? this.rouletteDisplayItem : this.heldItem;
    if (displayKind) {
      const meta = ITEM_CATALOG[displayKind];
      this.itemSlotName.setText(meta.name).setColor('#ffffff');
    } else {
      this.itemSlotName.setText('ITEM').setColor('#94a3b8');
    }
    this.itemSlotHint.setVisible(this.heldItem !== null && this.rouletteTimer <= 0);

    if (this.rainbowTimer > 0) {
      this.driftStatusText.setText(`無敵レインボー！ (${this.rainbowTimer.toFixed(1)}s)`).setColor('#a855f7');
    } else if (this.driftDir !== 0) {
      const tier =
        this.driftCharge >= 3
          ? { txt: '離して ULTRA TURBO!!', col: '#c084fc' }
          : this.driftCharge >= 2
            ? { txt: '離して SUPER TURBO!', col: '#ff9800' }
            : this.driftCharge >= 1
              ? { txt: '離して MINI TURBO!', col: '#38bdf8' }
              : { txt: 'ドリフト中（チャージ中...）', col: '#ffffff' };
      this.driftStatusText.setText(tier.txt).setColor(tier.col);
    } else if (this.boostTimer > 0) {
      this.driftStatusText.setText('TURBO BOOST!').setColor('#fbbc04');
    } else if (inMud) {
      this.driftStatusText.setText('泥沼で減速中...').setColor('#a16207');
    } else {
      this.driftStatusText.setText('');
    }
  }

  private checkInMud(segIdx: number, x: number): boolean {
    for (const m of this.circuit.mudPatches) {
      const dz = (((segIdx - m.segIdx) % this.circuit.length) + this.circuit.length) % this.circuit.length;
      if (dz >= 0 && dz < 5 && Math.abs(x - m.x) <= m.radiusX) {
        return true;
      }
    }
    return false;
  }

  private checkBoostPads(segIdx: number): void {
    if (this.boostPadCooldown > 0) return;
    for (const pad of this.circuit.boostPads) {
      const dz = (((segIdx - pad.segIdx) % this.circuit.length) + this.circuit.length) % this.circuit.length;
      if (dz >= 0 && dz < 3 && Math.abs(this.player.x - pad.x) <= 0.34) {
        this.boostTimer = Math.max(this.boostTimer, 1.15);
        this.boostPadCooldown = 0.6;
        this.squashX = 0.9;
        this.squashY = 1.12;
        this.soundEngine.playBoost(true);
        this.cameras.main.shake(110, 0.006);
        this.spawnShockwave(this.scale.width / 2, this.scale.height * 0.78, 0xfbbc04, 220);
        this.showQuickBanner('DASH!!', '#fbbc04');
        return;
      }
    }
  }

  private checkItemBoxes(segIdx: number): void {
    for (const box of this.circuit.itemBoxes) {
      if (box.respawnTimer > 0) continue;
      const dz = Math.min(
        Math.abs(segIdx - box.segIdx),
        this.circuit.length - Math.abs(segIdx - box.segIdx),
      );
      if (dz <= 2.4 && Math.abs(this.player.x - box.x) <= 0.44) {
        box.respawnTimer = 6.0;
        this.soundEngine.playBoxBreak();
        this.spawnBoxShards(this.scale.width / 2, this.scale.height * 0.72);
        if (!this.heldItem && this.rouletteTimer <= 0) {
          this.pendingItem = rollItemForRank(this.getPlayerRank());
          this.rouletteTimer = 1.2;
          this.rouletteTickAccum = 0;
          this.rouletteDisplayItem = ALL_ITEM_KINDS[0];
          this.itemPopScale = 1.15;
          this.soundEngine.playRouletteTick();
        }
        return;
      }
    }
  }

  private updateItemRoulette(dt: number): void {
    if (this.rouletteTimer <= 0) return;
    this.rouletteTimer -= dt;
    this.rouletteTickAccum += dt;
    if (this.rouletteTickAccum >= 0.085) {
      this.rouletteTickAccum = 0;
      const idx = Math.floor(this.clock * 15) % ALL_ITEM_KINDS.length;
      this.rouletteDisplayItem = ALL_ITEM_KINDS[idx];
      this.soundEngine.playRouletteTick();
    }
    if (this.rouletteTimer <= 0) {
      this.rouletteTimer = 0;
      this.heldItem = this.pendingItem;
      this.pendingItem = null;
      this.rouletteDisplayItem = this.heldItem;
      this.itemPopScale = 1.28; // 確定時に大きくポンッと弾む！
      this.soundEngine.playItemLock();
    }
  }

  private useHeldItem(): void {
    const item = this.heldItem;
    if (!item) return;
    this.heldItem = null;
    this.itemPopScale = 0.85;

    if (item === 'turbo') {
      this.boostTimer = Math.max(this.boostTimer, 1.7);
      this.squashX = 0.88;
      this.squashY = 1.15;
      this.soundEngine.playBoost(true);
      this.spawnShockwave(this.scale.width / 2, this.scale.height * 0.76, 0xfbbc04, 250);
      this.showQuickBanner('ターボバナナ！', '#fbbc04');
    } else if (item === 'banana') {
      const zMod = (((this.player.z - 2.2) % this.circuit.length) + this.circuit.length) % this.circuit.length;
      this.bananas.push({
        id: this.nextEntityId++,
        z: zMod,
        x: this.player.x,
        graceTimer: 1.5,
      });
      this.soundEngine.playHop();
      this.showQuickBanner('バナナ設置！', '#eab308');
    } else if (item === 'roar') {
      this.soundEngine.playElephantRoar();
      this.spawnShockwave(this.scale.width / 2, this.scale.height * 0.74, 0xea4335, 340);
      this.cameras.main.shake(220, 0.012);
      let hits = 0;
      for (const r of this.rivals) {
        if (Math.abs(r.z - this.player.z) <= 22) {
          r.spinTimer = 1.45;
          r.speed *= 0.45;
          hits += 1;
        }
      }
      this.showQuickBanner(hits > 0 ? `パオーン衝撃波！ ${hits}頭ヒット！` : 'パオーン衝撃波！', '#ea4335');
    } else if (item === 'coconut') {
      this.coconuts.push({
        id: this.nextEntityId++,
        ownerId: this.player.id,
        z: this.player.z + 2,
        x: this.player.x,
        speed: Math.max(this.player.speed + 26, 48),
        life: 4.5,
      });
      this.soundEngine.playBoost(false);
      this.showQuickBanner('追尾ヤシの実 発射！', '#34a853');
    } else if (item === 'rainbow') {
      this.rainbowTimer = 6.0;
      this.soundEngine.playLapFanfare(true);
      this.spawnShockwave(this.scale.width / 2, this.scale.height * 0.74, 0xa855f7, 320);
      this.showQuickBanner('レインボー無敵！！', '#a855f7');
    }
  }

  private updateBananas(dt: number): void {
    const pZMod = ((this.player.z % this.circuit.length) + this.circuit.length) % this.circuit.length;
    for (let i = this.bananas.length - 1; i >= 0; i -= 1) {
      const b = this.bananas[i];
      if (b.graceTimer > 0) b.graceTimer = Math.max(0, b.graceTimer - dt);

      if (b.graceTimer <= 0 && this.rainbowTimer <= 0) {
        const dz = Math.min(Math.abs(pZMod - b.z), this.circuit.length - Math.abs(pZMod - b.z));
        if (dz <= 1.2 && Math.abs(this.player.x - b.x) <= 0.28) {
          this.bananas.splice(i, 1);
          this.player.spinTimer = 1.1;
          this.cameras.main.shake(160, 0.01);
          this.soundEngine.playSpinHit();
          this.showQuickBanner('バナナでスピン！', '#ea4335');
          continue;
        }
      }

      let hitRival = false;
      for (const r of this.rivals) {
        const rZMod = ((r.z % this.circuit.length) + this.circuit.length) % this.circuit.length;
        const dz = Math.min(Math.abs(rZMod - b.z), this.circuit.length - Math.abs(rZMod - b.z));
        if (dz <= 1.4 && Math.abs(r.x - b.x) <= 0.3) {
          r.spinTimer = 1.45;
          r.speed *= 0.4;
          hitRival = true;
          this.soundEngine.playSpinHit();
          this.showQuickBanner(`${r.name} がバナナでスピン！`, '#fbbc04');
          break;
        }
      }
      if (hitRival) this.bananas.splice(i, 1);
    }
  }

  private updateCoconuts(dt: number): void {
    for (let i = this.coconuts.length - 1; i >= 0; i -= 1) {
      const c = this.coconuts[i];
      c.life -= dt;
      c.z += c.speed * dt;

      let target: RacerState | null = null;
      let bestDz = Infinity;
      for (const r of this.rivals) {
        const dz = r.z - c.z;
        if (dz > -1.5 && dz < 75 && dz < bestDz) {
          bestDz = dz;
          target = r;
        }
      }
      if (target) {
        c.x = Phaser.Math.Linear(c.x, target.x, dt * 6.5);
        if (Math.abs(target.z - c.z) <= 2.2 && Math.abs(target.x - c.x) <= 0.35) {
          target.spinTimer = 1.65;
          target.speed *= 0.35;
          this.soundEngine.playSpinHit();
          this.spawnBoxShards(this.scale.width / 2, this.scale.height * 0.56);
          this.showQuickBanner(`${target.name} に命中！！`, '#34a853');
          this.coconuts.splice(i, 1);
          continue;
        }
      }

      if (c.life <= 0) this.coconuts.splice(i, 1);
    }
  }

  private updateRivals(dt: number): void {
    const goalZ = this.circuit.length * TOTAL_LAPS;
    for (const r of this.rivals) {
      if (r.spinTimer > 0) r.spinTimer = Math.max(0, r.spinTimer - dt);
      if (r.boostTimer > 0) r.boostTimer = Math.max(0, r.boostTimer - dt);

      const segIdx = ((Math.floor(r.z) % this.circuit.length) + this.circuit.length) % this.circuit.length;
      const seg = this.circuit.segments[segIdx];

      for (const pad of this.circuit.boostPads) {
        if (segIdx === pad.segIdx && Math.abs(r.x - pad.x) <= 0.32) {
          r.boostTimer = 0.85;
        }
      }

      const gap = this.player.z - r.z;
      const rubber = Phaser.Math.Clamp(gap * 0.032, -1.6, 2.3);
      const curveSlow = 1 - Math.abs(seg.curve) * 0.05;
      const targetSpeed =
        r.spinTimer > 0
          ? 6
          : (r.baseTopSpeed + rubber) * curveSlow + (r.boostTimer > 0 ? 7 : 0);
      r.speed = Phaser.Math.Linear(r.speed, targetSpeed, dt * (r.spinTimer > 0 ? 6 : 2.6));
      r.z += r.speed * dt;

      r.aiLaneTimer -= dt;
      if (r.aiLaneTimer <= 0) {
        r.aiLaneTimer = 1.4 + Math.random() * 2.0;
        r.targetX = Phaser.Math.Clamp(seg.curve * 0.35 + (Math.random() * 1.1 - 0.55), -0.78, 0.78);
      }
      const prevX = r.x;
      r.x = Phaser.Math.Linear(r.x, r.targetX, dt * 2.0);
      const rawSteer = Phaser.Math.Clamp(((r.x - prevX) / Math.max(0.008, dt)) * 0.6, -1, 1);
      r.steer = Phaser.Math.Linear(r.steer, rawSteer, dt * 8);

      if (!r.finished && r.z >= goalZ) {
        r.finished = true;
        r.finishTime = this.raceTime;
      }

      const dz = Math.abs(r.z - this.player.z);
      const dx = this.player.x - r.x;
      if (dz < 1.5 && Math.abs(dx) < 0.28) {
        const pushDir = dx === 0 ? 1 : Math.sign(dx);
        if (this.rainbowTimer > 0) {
          r.spinTimer = 1.5;
          r.speed *= 0.4;
          r.x = Phaser.Math.Clamp(r.x - pushDir * 0.35, -1.1, 1.1);
          this.soundEngine.playSpinHit();
        } else {
          this.player.x = Phaser.Math.Clamp(this.player.x + pushDir * 0.09, -1.5, 1.5);
          r.x = Phaser.Math.Clamp(r.x - pushDir * 0.09, -0.9, 0.9);
          if (this.boostTimer <= 0) this.player.speed *= 0.94;
          this.bumpTimer = 0.22;
        }
      }
    }
  }

  private updateShockwaves(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
      const s = this.shockwaves[i];
      s.life += dt;
      if (s.life >= s.maxLife) this.shockwaves.splice(i, 1);
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }
  }

  private updateSnow(dt: number): void {
    if (!this.circuit.preset.biome.snowing) return;
    const { width, height } = this.scale;
    for (const p of this.snow) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > height + 10) {
        p.y = -10;
        p.x = Math.random() * width;
      }
      if (p.x < -10) p.x = width + 10;
    }
  }

  private showQuickBanner(label: string, color: string): void {
    this.centerBanner.setText(label).setColor(color).setVisible(true);
    this.bannerTimer = 0.95;
  }

  private renderAll(): void {
    const { width, height } = this.scale;
    const hopT = this.hopTimer > 0 ? 1 - this.hopTimer / HOP_DURATION : 0;
    const hopHeight = this.hopTimer > 0 ? Math.sin(hopT * Math.PI) * HOP_HEIGHT : 0;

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
      hopHeight,
      squashX: this.squashX,
      squashY: this.squashY,
      driftDir: this.driftDir,
      driftCharge: this.driftCharge,
      upcomingCurve: this.upcomingCurve,
      canDriftNow: this.player.speed >= 12,
      boostTimer: this.boostTimer,
      rainbowTimer: this.rainbowTimer,
      bumpTimer: this.bumpTimer,
      heldItem: this.heldItem,
      rouletteTimer: this.rouletteTimer,
      rouletteDisplayItem: this.rouletteDisplayItem,
      itemPopScale: this.itemPopScale,
      bananas: this.bananas,
      coconuts: this.coconuts,
      shockwaves: this.shockwaves,
      particles: this.particles,
      snow: this.snow,
      clock: this.clock,
      bestTime: this.bestTime,
    };

    renderRaceWorld(this.worldGraphics, width, height, state);
    renderPlayerElephant(this.playerGraphics, width, height, state);
    renderRaceEffects(this.fxGraphics, width, height, state);
    this.renderHudAndOverlay(width, height, state);
  }

  private renderHudAndOverlay(width: number, height: number, state: RaceRenderState): void {
    const hud = this.hudGraphics;
    const ov = this.overlayGraphics;
    hud.clear();
    ov.clear();

    // 右上 音・オートアクセルボタン枠
    for (const btn of [this.muteBtn, this.autoAccelBtn]) {
      const b = btn.getBounds();
      hud.lineStyle(1, 0xdadce0, 1);
      hud.strokeRoundedRect(b.x - 1, b.y - 1, b.width + 2, b.height + 2, Math.min(14, b.height / 2));
    }

    if (this.phase === 'countdown' || this.phase === 'racing') {
      // 左上：特大クリスタルアイテムスロット＆カスタムアイコン描画（従来の約3倍！）
      const slot = this.getItemSlotMetrics();
      const displayKind = this.rouletteTimer > 0 ? this.rouletteDisplayItem : this.heldItem;
      renderLargeItemSlot(
        hud,
        slot.cx,
        slot.cy,
        slot.size,
        displayKind,
        this.rouletteTimer > 0,
        this.itemPopScale,
        this.clock,
      );

      // スタート時の3連シグナルランプ（ジュゲム式）
      if (this.phase === 'countdown' || this.signalGoTimer > 0) {
        renderStartSignal(hud, width / 2, 114, this.countdownValue, this.phase === 'racing');
      }

      // 右上スピードメーター下のタコメーターカラーバー
      const barW = 148;
      const barH = 10;
      const barX = width - 20 - barW;
      const barY = 142;
      const speedNorm = Phaser.Math.Clamp(this.player.speed / MAX_BOOST_SPEED, 0, 1);
      const barCol =
        this.rainbowTimer > 0
          ? 0xa855f7
          : this.boostTimer > 0
            ? 0xfbbc04
            : speedNorm > 0.65
              ? 0x4285f4
              : 0x34a853;
      hud.fillStyle(0x1e293b, 0.72);
      hud.fillRoundedRect(barX, barY, barW, barH, 5);
      hud.fillStyle(barCol, 1);
      hud.fillRoundedRect(barX, barY, barW * speedNorm, barH, 5);
      hud.lineStyle(1.5, 0xffffff, 0.9);
      hud.strokeRoundedRect(barX, barY, barW, barH, 5);

      // 右下：本格道路ミニマップ
      renderMinimap(hud, width, height, state);

      // 下部タッチボタン
      const highlightDrift =
        state.phase === 'racing' && state.canDriftNow && state.driftDir === 0 && Math.abs(state.upcomingCurve) >= 0.35;
      const highlightItem = state.phase === 'racing' && this.heldItem !== null && this.rouletteTimer <= 0;
      for (const c of this.touchControls) {
        const isDriftCue = c.id === 'drift' && highlightDrift;
        const isItemCue = c.id === 'item' && highlightItem;
        const fill = c.pressed
          ? c.id === 'drift'
            ? 0xff9800
            : c.id === 'item'
              ? 0x34a853
              : 0x4285f4
          : isDriftCue
            ? 0xfbbc04
            : isItemCue
              ? 0x34a853
              : 0xffffff;
        hud.fillStyle(fill, c.pressed ? 0.92 : isDriftCue || isItemCue ? 0.94 : 0.8);
        hud.fillRoundedRect(c.x, c.y, c.w, c.h, 12);
        hud.lineStyle(isDriftCue || isItemCue ? 2.5 : 1.5, c.pressed || isItemCue ? 0xffffff : isDriftCue ? 0xea4335 : 0xdadce0, 1);
        hud.strokeRoundedRect(c.x, c.y, c.w, c.h, 12);
        c.text.setColor(c.pressed || isItemCue ? '#ffffff' : '#202124');
      }
      return;
    }

    if (this.phase === 'title') {
      COURSE_PRESETS.forEach((preset, idx) => {
        const r = this.courseCardRects[idx];
        const selected = idx === this.selectedCourseIndex;
        ov.fillStyle(0xffffff, selected ? 0.96 : 0.86);
        ov.fillRoundedRect(r.x, r.y, r.w, r.h, 16);
        ov.lineStyle(selected ? 3 : 1.5, selected ? preset.accentHex : 0xdadce0, 1);
        ov.strokeRoundedRect(r.x, r.y, r.w, r.h, 16);
      });
      return;
    }

    if (this.phase === 'finished') {
      const cardW = Math.min(520, width - 36);
      const cardH = 280;
      const cardX = (width - cardW) / 2;
      const cardY = height * 0.19;
      ov.fillStyle(0xffffff, 0.96);
      ov.fillRoundedRect(cardX, cardY, cardW, cardH, 20);
      ov.lineStyle(2, 0xdadce0, 1);
      ov.strokeRoundedRect(cardX, cardY, cardW, cardH, 20);
    }
  }
}
