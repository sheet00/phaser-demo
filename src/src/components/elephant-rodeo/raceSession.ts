import { RaceKeys } from './raceKeys.ts';
import { createRace, IDLE, STEP, wrap } from './raceModel.ts';
import type { Race } from './raceModel.ts';
import { RaceClock, stepRace } from './simulation.ts';
import { COURSE_PRESETS } from './types.ts';
import type { RaceRenderState } from './types.ts';

export interface RaceSession {
  race: Race;
  state: RaceRenderState;
  keys: RaceKeys;
  clock: RaceClock;
  courseIndex: number;
  bestTimes: number[];
  bestRanks: number[];
  isNewBest: boolean;
  isNewRank: boolean;
  autoAccel: boolean;
  reducedMotion: boolean;
  overlay: 'help' | 'pause' | null;
  countdown: number;
  phaseTime: number;
}

function renderState(race: Race): RaceRenderState {
  return {
    phase: 'title', circuit: race.circuit, player: { ...race.player }, rivals: [], raceTime: 0,
    bananas: race.bananas, coconuts: race.coconuts, boulders: race.boulders,
    shockwaves: [], particles: [], snow: [], clock: 0,
    screenFlash: 0, flashColor: 0xee583f,
    camera: { bank: 0, pullback: 0, lift: 0, sway: 0, shake: 0, pitch: 0 },
  };
}

export function createSession(
  bestTimes: number[] = COURSE_PRESETS.map(() => 0),
  bestRanks: number[] = COURSE_PRESETS.map(() => 0),
): RaceSession {
  const race = createRace(COURSE_PRESETS[0], 'normal');
  return {
    race, state: renderState(race), keys: new RaceKeys(), clock: new RaceClock(),
    courseIndex: 0, bestTimes, bestRanks, autoAccel: true, reducedMotion: false, overlay: null,
    isNewBest: false, isNewRank: false, countdown: 0, phaseTime: 0,
  };
}

export function resetSession(v: RaceSession, index: number, start: boolean, seed?: number): void {
  v.keys.clear();
  v.clock.reset();
  v.courseIndex = wrap(index, COURSE_PRESETS.length);
  v.race = createRace(COURSE_PRESETS[v.courseIndex], v.race.difficulty, seed);
  v.state = renderState(v.race);
  v.overlay = null;
  v.isNewBest = false;
  v.isNewRank = false;
  v.countdown = start ? 3 : 0;
  v.phaseTime = 0;
  if (start) {
    v.state.phase = 'countdown';
    v.state.player = v.race.player;
    v.state.rivals = v.race.rivals;
  }
}

export function setOverlay(v: RaceSession, overlay: RaceSession['overlay']): void {
  v.overlay = overlay;
  v.keys.clear();
  v.clock.reset();
}

function startSignal(v: RaceSession): void {
  const remaining = Math.max(0, Math.round(v.countdown / STEP) - 1);
  v.countdown = remaining * STEP;
  if (remaining > 0) return;
  v.countdown = 0;
  v.phaseTime = 0;
  v.state.phase = 'racing';
  if (v.keys.rocketReady()) {
    v.race.player.boostTimer = 1.24;
    v.race.player.speed = 14;
  }
}

function finish(v: RaceSession): void {
  const { player } = v.race;
  const best = v.bestTimes[v.courseIndex];
  const rank = v.race.order.indexOf(player) + 1;
  const prevRank = v.bestRanks[v.courseIndex];
  v.keys.clear();
  v.clock.reset();
  v.phaseTime = 0;
  v.state.phase = 'celebration';
  v.isNewBest = !best || player.finishTime < best;
  if (v.isNewBest) v.bestTimes[v.courseIndex] = player.finishTime;
  v.isNewRank = !prevRank || rank < prevRank;
  if (v.isNewRank) v.bestRanks[v.courseIndex] = rank;
  // ゴール後のカメラだけを進め、確定した選手の座標とタイムは以後変更しない。
  v.state.player = {
    ...player, x: 0, steer: 0, driftDir: 0, altitude: 0, speed: 0, landing: 0, bumpTimer: 0,
    rainbowTimer: 0, chargeTimer: 0, boostTimer: 0, draftTime: 0, draftBoost: 0,
  };
  v.state.rivals = [];
  v.state.coconuts = [];
  v.state.bananas = [];
  v.state.boulders = [];
}

function photoFinish(v: RaceSession, dt: number): void {
  const { race } = v;
  v.state.player.z += v.reducedMotion ? 0 : dt * 7;
  // 表彰台に未確定の順位を載せない。画面外の後続も同じ物理とAIで完走させる。
  const everyoneFinished = () => race.order[race.order.length - 1].finished;
  if (!everyoneFinished()) {
    v.clock.advance(dt * 16, () => {
      stepRace(race, IDLE);
      race.events.length = 0;
      if (everyoneFinished()) v.clock.reset();
    });
  }
  if (everyoneFinished() && v.phaseTime >= 2.65) {
    v.clock.reset();
    v.state.phase = 'finished';
    v.phaseTime = 0;
  }
}

export function advanceSession(v: RaceSession, dt: number): void {
  const { state, race } = v;
  race.events.length = 0;
  if (v.overlay) return;
  v.phaseTime += dt;
  state.clock += dt;
  if (state.phase === 'title') {
    state.player.z = (23 + (v.reducedMotion ? 0 : v.phaseTime * 5.2)) % race.circuit.length;
  } else if (state.phase === 'celebration') {
    photoFinish(v, dt);
  } else if (state.phase !== 'finished') {
    v.clock.advance(dt, () => {
      if (state.phase === 'countdown') {
        startSignal(v);
      } else {
        stepRace(race, v.keys.read(v.autoAccel));
        state.raceTime = race.time;
        if (race.player.finished) finish(v);
      }
    });
  }
}
