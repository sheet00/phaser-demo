import Phaser from 'phaser';
import { renderPlayerElephant } from './elephantRenderer';
import { advanceCamera, RoadProjection } from './projection';
import { animateEffects, banner, celebrate, handleRaceEvent, makeSnow, rocketBurst } from './raceFeedback';
import { renderHud } from './raceHud';
import { commandFor, isGameKey } from './raceKeys';
import { renderFinishCamera, renderGuide, renderResults, renderTitle } from './raceMenus';
import { getLap } from './raceModel';
import { advanceSession, createSession, resetSession, setOverlay } from './raceSession';
import { RaceSoundEngine } from './sound';
import {
  COURSE_PRESETS, DIFFICULTIES, loadBestRaceRank, loadBestRaceTime, MAX_BASE_SPEED,
  saveBestRaceRank, saveBestRaceTime, TOTAL_LAPS,
} from './types';
import { GOLD, UiCanvas } from './uiCanvas';
import type { RaceView, UiAction } from './uiCanvas';
import { renderRaceEffects, renderRaceWorld } from './worldRenderer';

export const EXIT_RODEO = 'elephant-rodeo:exit';

export class ElephantRodeoScene extends Phaser.Scene {
  private world!: Phaser.GameObjects.Graphics;
  private elephant!: Phaser.GameObjects.Graphics;
  private foreground!: Phaser.GameObjects.Graphics;
  private effects!: Phaser.GameObjects.Graphics;
  private ui!: UiCanvas;
  private view!: RaceView;
  private road = new RoadProjection();
  private audio = new RaceSoundEngine();
  private motion!: MediaQueryList;
  private ignoreDelta = false;
  private worldDirty = true;

  constructor() {
    super('ElephantRodeoScene');
  }

  create(): void {
    this.world = this.add.graphics();
    this.elephant = this.add.graphics();
    this.foreground = this.add.graphics();
    this.effects = this.add.graphics();
    this.ui = new UiCanvas(this);
    this.motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.game.canvas.style.imageRendering = 'auto';
    this.view = {
      ...createSession(
        COURSE_PRESETS.map(c => loadBestRaceTime(c.id)),
        COURSE_PRESETS.map(c => loadBestRaceRank(c.id)),
      ),
      itemGuide: false, muted: this.audio.isMuted(), fullscreen: this.scale.isFullscreen, reducedMotion: this.motion.matches,
      rankPop: 0, itemPop: 0, banner: '', bannerTime: 0, bannerColor: GOLD,
    };
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    window.addEventListener('blur', this.loseFocus);
    document.addEventListener('visibilitychange', this.visibility);
    this.input.on('pointerdown', this.click);
    this.input.on('pointermove', this.move);
    this.scale.on('resize', this.resize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanup);
    this.resize();
    this.renderFrame();
  }

  private cleanup = (): void => {
    window.removeEventListener('keydown', this.keyDown);
    window.removeEventListener('keyup', this.keyUp);
    window.removeEventListener('blur', this.loseFocus);
    document.removeEventListener('visibilitychange', this.visibility);
    this.input?.off('pointerdown', this.click);
    this.input?.off('pointermove', this.move);
    this.scale?.off('resize', this.resize);
    this.events?.off(Phaser.Scenes.Events.SHUTDOWN, this.cleanup);
    this.events?.off(Phaser.Scenes.Events.DESTROY, this.cleanup);
    this.view.keys.clear();
    this.audio.dispose();
  };

  private resize = (): void => {
    const { width, height } = this.scale;
    this.view.state.snow = makeSnow(width, height, this.view.race.circuit.preset.id);
    this.worldDirty = true;
  };

  private visibility = (): void => {
    if (document.hidden) this.loseFocus();
  };

  private loseFocus = (): void => {
    this.view.keys.clear();
    const phase = this.view.state.phase;
    if (phase === 'countdown' || phase === 'racing') this.act('pause');
    this.ignoreDelta = true;
  };

  private keyUp = (event: KeyboardEvent): void => {
    this.view.keys.up(event.code);
  };

  private keyDown = (event: KeyboardEvent): void => {
    if (event.metaKey || event.altKey || event.ctrlKey || event.isComposing || !isGameKey(event.code)) return;
    event.preventDefault();
    if (event.repeat || document.hidden) return;
    const { state, overlay, courseIndex } = this.view;
    const action = commandFor(event.code, state.phase, overlay);
    this.audio.unlock();
    if (action === 'prev' || action === 'next') {
      this.act('select', courseIndex + (action === 'prev' ? -1 : 1));
    } else if (action) {
      this.act(action);
    } else if (!overlay && (state.phase === 'countdown' || state.phase === 'racing')) {
      this.view.keys.down(event.code, this.view.countdown);
    }
  };

  private move = (pointer: Phaser.Input.Pointer): void => {
    this.ui.move(pointer.x, pointer.y);
  };

  private click = (pointer: Phaser.Input.Pointer): void => {
    if (pointer.button !== 0) return;
    this.audio.unlock();
    const hit = this.ui.hit(pointer.x, pointer.y);
    if (hit) this.act(hit.action, hit.index);
  };

  private resetRace(index: number, start: boolean): void {
    const v = this.view;
    resetSession(v, index, start);
    this.ignoreDelta = true;
    v.rankPop = v.itemPop = v.bannerTime = 0;
    this.resize();
    this.audio.resetRace();
    if (start) this.audio.playCountdownBeep(false);
  }

  private act(action: UiAction, index = 0): void {
    const v = this.view;
    const phase = v.state.phase;
    switch (action) {
      case 'select':
        if (phase === 'title' && !v.overlay) {
          this.resetRace(index, false);
          this.audio.playUiMove();
        }
        break;
      case 'difficulty': {
        if (phase !== 'title' || v.overlay) break;
        const current = DIFFICULTIES.indexOf(v.race.difficulty);
        v.race.difficulty = DIFFICULTIES[(current + 1) % DIFFICULTIES.length];
        this.audio.playUiMove();
        break;
      }
      case 'guidePage':
        if (v.overlay) {
          v.itemGuide = !v.itemGuide;
          this.audio.playUiMove();
        }
        break;
      case 'help':
        v.itemGuide = false;
        if (phase === 'title') {
          setOverlay(v, 'help');
          this.audio.playUiConfirm();
        }
        break;
      case 'start':
        if (phase === 'title' && !v.overlay) {
          this.audio.playUiConfirm();
          this.resetRace(v.courseIndex, true);
        }
        break;
      case 'retry':
        if (phase === 'finished' || v.overlay === 'pause') {
          this.audio.playUiConfirm();
          this.resetRace(v.courseIndex, true);
        }
        break;
      case 'title':
        this.audio.playUiCancel();
        this.resetRace(v.courseIndex, false);
        break;
      case 'home':
        this.audio.playUiCancel();
        this.game.events.emit(EXIT_RODEO);
        break;
      case 'auto':
        v.autoAccel = !v.autoAccel;
        this.audio.playUiMove();
        if (phase === 'racing') banner(v, v.autoAccel ? 'オートアクセル ON' : '手動アクセル　↑ で加速');
        break;
      case 'mute':
        v.muted = this.audio.toggleMute();
        if (phase === 'racing') banner(v, v.muted ? '音 OFF' : '音 ON');
        break;
      case 'fullscreen':
        this.scale.toggleFullscreen();
        break;
      case 'pause':
        if (phase !== 'countdown' && phase !== 'racing') break;
        if (!v.overlay) v.itemGuide = false;
        this.audio.playUiCancel();
        setOverlay(v, 'pause');
        this.audio.setPaused(true);
        break;
      case 'resume':
        setOverlay(v, null);
        this.ignoreDelta = true;
        this.audio.setPaused(false);
        this.audio.playUiConfirm();
        break;
    }
  }

  private advance(dt: number): void {
    const v = this.view;
    const { race, state } = v;
    const { width, height } = this.scale;
    const from = state.phase;
    const light = Math.ceil(v.countdown);
    const rouletteStep = Math.floor(race.player.roulette / 0.09);
    advanceSession(v, dt);
    if (light !== Math.ceil(v.countdown)) {
      this.audio.playCountdownBeep(!v.countdown);
      if (!v.countdown && race.player.boostTimer) {
        this.audio.playBoost(true);
        rocketBurst(v, width, height);
      }
    }
    if (state.phase === 'racing') {
      if (rouletteStep !== Math.floor(race.player.roulette / 0.09)) this.audio.playRouletteTick();
      this.audio.updateRaceBgm(
        dt,
        race.player.speed / MAX_BASE_SPEED,
        getLap(race) === TOTAL_LAPS,
        !!race.player.rainbowTimer,
        race.circuit.preset.id,
      );
      for (const event of race.events) handleRaceEvent(v, this.audio, event, width, height);
    }
    if (state.phase === 'celebration' && from === 'racing') {
      if (v.isNewBest) saveBestRaceTime(race.circuit.preset.id, race.player.finishTime);
      if (v.isNewRank) saveBestRaceRank(race.circuit.preset.id, race.order.indexOf(race.player) + 1);
      this.audio.playGoalFanfare(race.order[0] === race.player);
      celebrate(v, width, height);
    }
    if (state.phase === 'finished' && from === 'celebration' && race.order[0].isPlayer) {
      celebrate(v, width, height);
    }
  }

  update(_time: number, delta: number): void {
    const v = this.view;
    const state = v.state;
    const dt = this.ignoreDelta ? 0 : Math.min(0.25, delta / 1000);
    this.ignoreDelta = false;
    v.fullscreen = this.scale.isFullscreen;
    if (v.reducedMotion !== this.motion.matches) this.worldDirty = true;
    v.reducedMotion = this.motion.matches;
    if (!v.overlay) {
      v.bannerTime = Math.max(0, v.bannerTime - dt);
      v.itemPop = Math.max(0, v.itemPop - dt * 3.8);
      v.rankPop = Math.max(0, v.rankPop - dt * 4.2);
      this.advance(dt);
      advanceCamera(state, dt, v.reducedMotion);
      animateEffects(state, this.scale.width, this.scale.height, dt);
    }
    this.renderFrame();
  }

  private renderFrame(): void {
    const { width, height } = this.scale;
    if (width <= 0 || height <= 0) return;
    const { state, overlay, reducedMotion } = this.view;
    // 停止中はコースの再投影を省き、メニューだけをマウス操作に追従させる。
    if (!overlay || this.worldDirty) {
      renderRaceWorld(this.world, width, height, state, this.road, reducedMotion, this.foreground);
      if (state.phase === 'countdown' || state.phase === 'racing') {
        renderPlayerElephant(this.elephant, width, height, state, this.road, reducedMotion);
      } else this.elephant.clear();
      renderRaceEffects(this.effects, width, height, state, reducedMotion);
      this.worldDirty = false;
    }
    this.ui.begin(width, height);
    if (overlay) renderGuide(this.ui, this.view);
    else if (state.phase === 'title') renderTitle(this.ui, this.view);
    else if (state.phase === 'celebration') renderFinishCamera(this.ui, this.view);
    else if (state.phase === 'finished') renderResults(this.ui, this.view);
    else renderHud(this.ui, this.view);
    this.ui.end();
  }
}
