import { MAX_BASE_SPEED, MAX_BOOST_SPEED, MAX_RAINBOW_SPEED, TOTAL_LAPS } from './types.ts';
import type { Direction, RacerState, TrackSegment } from './types.ts';
import { clamp, DASH_COOLDOWN, distanceOnTrack, emit, hasPower, isGeyserActive, RAMP_HEIGHT, sameLane, segmentAt, STEP, WATER_CAPACITY } from './raceModel.ts';
import type { DrivingInput, Race } from './raceModel.ts';
import { collectBox, shockwave, spray, useItem } from './raceItems.ts';

const RAMP_GRAVITY = 1330;

export function tickTimers(race: Race, r: RacerState): void {
  r.spinTimer = Math.max(0, r.spinTimer - STEP);
  r.hitProtection = Math.max(0, r.hitProtection - STEP);
  r.shieldTimer = Math.max(0, r.shieldTimer - STEP);
  r.chargeTimer = Math.max(0, r.chargeTimer - STEP);
  r.chargeCooldown = Math.max(0, r.chargeCooldown - STEP);
  r.boostTimer = Math.max(0, r.boostTimer - STEP);
  r.rainbowTimer = Math.max(0, r.rainbowTimer - STEP);
  r.bumpTimer = Math.max(0, r.bumpTimer - STEP);
  r.sprayTimer = Math.max(0, r.sprayTimer - STEP);
  r.wetTimer = Math.max(0, r.wetTimer - STEP);
  r.landing = Math.max(0, r.landing - STEP);
  r.draftBoost = Math.max(0, r.draftBoost - STEP);
  if (r.roulette > 0) {
    r.roulette = Math.max(0, r.roulette - STEP);
    if (!r.roulette) emit(race, r, 'item');
  } else if (r.item) {
    r.itemAge += STEP;
  }
}

export function activateActions(race: Race, r: RacerState, input: DrivingInput): void {
  if (r.spinTimer > 0) return;
  if (input.special && !r.chargeCooldown && (!input.brake || r.jump)) {
    const heavy = r.weight > 1.2;
    r.chargeCooldown = DASH_COOLDOWN;
    if (r.jump) {
      r.stomping = true;
      r.lift = -580;
    } else {
      r.chargeTimer = heavy ? 1.18 : 0.88;
      r.wetTimer = 0;
      emit(race, r, 'charge');
    }
  }
  if (input.spray) spray(race, r);
  if (input.useItem) useItem(race, r);
}

function updateAir(race: Race, r: RacerState, drift: boolean): void {
  if (!r.jump) return;
  const big = r.jump === 'ramp';
  r.gliding = big && drift && !r.stomping && r.lift < 100 && !r.spinTimer;
  if (r.gliding) {
    if (!r.glideTime) emit(race, r, 'glide');
    r.glideTime += STEP;
  }
  r.lift -= STEP * (big ? (r.gliding ? 360 : RAMP_GRAVITY) : 2440);
  if (r.gliding) r.lift = Math.max(-132, r.lift);
  r.altitude += r.lift * STEP;
  if (r.altitude > 0) return;
  r.altitude = 0;
  r.lift = 0;
  r.jump = null;
  r.gliding = false;
  r.landing = big || r.stomping ? 0.32 : 0.16;
  if (r.stomping) {
    const hits = shockwave(race, r, r.weight > 1.2 ? 15 : 11);
    r.stomping = false;
    r.boostTimer = Math.max(r.boostTimer, 0.78);
    emit(race, r, 'stomp', hits);
  } else if (big && !r.spinTimer) {
    const bonus = r.glideTime >= 0.3;
    r.boostTimer = Math.max(r.boostTimer, bonus ? 1.18 : 0.48);
    emit(race, r, 'land', bonus ? 2 : 1);
  } else {
    emit(race, r, 'land');
  }
  r.glideTime = 0;
}

function updateDrift(race: Race, r: RacerState, input: DrivingInput, curve: number): void {
  const drift = input.drift && !r.spinTimer;
  const justPressed = drift && !r.driftHeld;
  r.driftHeld = drift;
  if (justPressed && !r.jump && !r.landing) {
    r.jump = 'hop';
    r.lift = 368;
    emit(race, r, 'hop');
  }
  updateAir(race, r, drift);
  if (r.jump || r.speed < 11 || r.spinTimer || input.brake) {
    r.driftDir = 0;
    r.driftCharge = 0;
    return;
  }
  if (!drift) {
    const tier = Math.floor(r.driftCharge);
    if (tier && !r.inMud && Math.abs(r.x) <= 1.02) {
      r.boostTimer = Math.max(r.boostTimer, [0, 0.59, 1.04, 1.58][tier]);
      if (r.isPlayer) race.stats.driftTurbos++;
      emit(race, r, 'turbo', tier);
    }
    r.driftDir = 0;
    r.driftCharge = 0;
    return;
  }
  if (!r.driftDir && Math.abs(input.steer) > 0.14) r.driftDir = Math.sign(input.steer) as Direction;
  if (!r.driftDir) return;

  const bend = curve * r.driftDir;
  const tier = Math.floor(r.driftCharge);
  // 入力の長さだけでは溜まらない。曲率と向きが合う旋回中は逆ハンドルでも維持できる。
  if (bend > 0.32 && Math.abs(r.x) < 1.02 && !r.inMud) {
    const speed = clamp((r.speed - 9) / 17, 0.2, 1.25);
    const rate = (0.96 + Math.min(1.8, bend) * 0.86) * (1 + input.steer * r.driftDir * 0.23);
    r.driftCharge = Math.min(3, r.driftCharge + STEP * rate * speed);
  } else {
    r.driftCharge = Math.max(0, r.driftCharge - STEP * (bend < -0.3 ? 2.4 : 0.52));
  }
  if (Math.floor(r.driftCharge) > tier) emit(race, r, 'drift', tier + 1);
}

function applySurface(race: Race, r: RacerState, segment: TrackSegment, braking: boolean): void {
  const { feature } = segment;
  if (feature?.kind === 'geyser' && isGeyserActive(race.time, feature.start) &&
    Math.abs(r.x - feature.x) <= feature.half && r.altitude <= 20 &&
    !r.spinTimer && r.jump !== 'ramp' && !r.stomping) {
    r.jump = 'ramp';
    r.altitude = Math.max(r.altitude, 18);
    r.lift = 520;
    r.glideTime = 0;
    r.driftDir = 0;
    r.driftCharge = 0;
    r.water = WATER_CAPACITY;
    emit(race, r, 'geyser');
  }
  const surface = feature && Math.abs(r.x - feature.x) <= feature.half && r.altitude <= 8 ? feature : undefined;
  r.inMud = surface?.kind === 'mud';
  const inWater = surface?.kind === 'water';
  if (inWater && !r.inWater && r.water < WATER_CAPACITY) {
    r.water = WATER_CAPACITY;
    emit(race, r, 'refill');
  }
  r.inWater = inWater;
  if (surface?.kind === 'boost' && !braking && !r.spinTimer) {
    const row = Math.floor(r.z / race.circuit.length) * race.circuit.length + surface.start;
    if (r.lastPad !== row) {
      r.lastPad = row;
      r.boostTimer = Math.max(r.boostTimer, 0.93);
      emit(race, r, 'pad');
    }
  }
}

function enterSegment(race: Race, r: RacerState, index: number): void {
  const seg = race.circuit.segments[index];
  const { fork, feature } = seg;
  if (fork && index === fork.start) {
    const mainLane = fork.side === 1 ? -1 : 1;
    r.branch = r.x * fork.side > 0.12 ? fork.side : mainLane;
    if (r.branch === fork.side && fork.openUntil <= race.time) {
      if (hasPower(r)) {
        fork.openUntil = race.time + 10;
        emit(race, r, 'break');
      } else {
        r.branch = mainLane;
        r.x = r.branch * 0.28;
        r.lateralSpeed = r.branch * 0.35;
        r.speed *= 0.64;
        r.bumpTimer = 0.28;
        emit(race, r, 'blocked');
      }
    }
  } else if (!fork || index === fork.end) {
    r.branch = 0;
  }
  // 橋や分岐の境界を越えたフレームから接触判定と描画に同じレーンを使う。
  clampToLane(r, seg);
  if (!feature || r.spinTimer || Math.abs(r.x - feature.x) > feature.half) return;
  if (feature.kind === 'ramp' && index === feature.start + feature.length - 1 &&
    r.speed > 9 && r.jump !== 'ramp' && !r.stomping) {
    // 小ホップ中も台に乗れる。現在の高さに相当するエネルギーを初速から引き、頂点を揃える。
    const launchSpeed = 478 + Math.min(38, r.speed) * 3.2;
    r.jump = 'ramp';
    r.altitude = Math.max(RAMP_HEIGHT, r.altitude);
    r.lift = Math.sqrt(Math.max(0, launchSpeed ** 2 - 2 * RAMP_GRAVITY * r.altitude));
    r.glideTime = 0;
    r.driftDir = 0;
    r.driftCharge = 0;
    emit(race, r, 'launch');
  }
}

function speedLimit(race: Race, r: RacerState, segment: TrackSegment): number {
  if (r.spinTimer) return 5;
  if (r.chargeTimer) return MAX_BOOST_SPEED + (r.weight > 1.2 ? 2 : 0);
  if (r.boostTimer) return MAX_BOOST_SPEED;
  if (r.rainbowTimer) return MAX_RAINBOW_SPEED;
  let top = r.baseTopSpeed;
  if (!r.isPlayer) {
    const pace = { easy: -5.1, normal: -2.05, expert: 0.65 }[race.difficulty];
    const gap = race.player.finished ? 0 : race.player.z - r.z;
    top += pace + clamp(gap * 0.02, -0.85, 1.18);
    top *= 1 - Math.abs(segment.curve) * (r.driftDir ? 0.013 : 0.039);
  }
  if (r.altitude <= 8) {
    if (r.inMud) top *= r.weight > 1.2 ? 0.7 : 0.52;
    else if (Math.abs(r.x) > 1.02) top *= 0.62;
    if (r.driftDir) top *= 0.963;
  }
  if (r.wetTimer) top *= 0.81;
  return top * (1 - clamp(segment.hill, -1.6, 1.6) * 0.032);
}

function updateSpeed(race: Race, r: RacerState, input: DrivingInput, seg: TrackSegment): void {
  const top = speedLimit(race, r, seg);
  if (r.spinTimer > 0) {
    r.speed += (top - r.speed) * STEP * 5.9;
  } else if (input.brake) {
    // 無敵時間は維持し、強制加速だけを抑える。手動ブレーキは加速板上でも優先する。
    r.boostTimer = r.chargeTimer = 0;
    r.speed = Math.max(0, r.speed - STEP * (r.jump ? 16 : 30));
  } else if (hasPower(r) || r.boostTimer > 0) {
    r.speed += (top - r.speed) * STEP * 7.8;
  } else if (!input.gas) {
    r.speed = Math.max(0, r.speed - STEP * 7.5);
  } else if (r.speed < top) {
    const acceleration = (r.speed < 13 ? 19.8 : 12.6) / Math.sqrt(r.weight);
    r.speed = Math.min(top, r.speed + acceleration * STEP);
  } else {
    r.speed += (top - r.speed) * STEP * (r.inMud || Math.abs(r.x) > 1.02 ? 8.4 : 3.6);
  }
}

export function lateralForce(r: RacerState, seg: TrackSegment, grip: number): number {
  const speed = clamp(r.speed / MAX_BASE_SPEED, 0, 1.28);
  const drift = r.driftDir ? 0.79 : 1;
  const gripBoost = r.boostTimer || hasPower(r) ? 0.84 : 1;
  return seg.curve * 0.585 * speed * speed * drift * gripBoost / grip;
}

export function clampToLane(r: RacerState, seg: TrackSegment): void {
  const rail = seg.terrain === 'tunnel' || seg.terrain === 'bridge' || !!r.branch;
  const limit = rail ? 1.02 : 1.46;
  const center = 0.085 + seg.split * 0.06;
  const nextX = clamp(r.x, r.branch > 0 ? center : -limit, r.branch < 0 ? -center : limit);
  if (nextX !== r.x) {
    if (Math.abs(r.lateralSpeed) > 0.8 && r.bumpTimer <= 0 && rail && !hasPower(r)) {
      r.speed *= 0.94;
      r.bumpTimer = 0.14;
    }
    r.lateralSpeed *= -0.15;
    r.x = nextX;
  }
}

function steer(race: Race, r: RacerState, input: DrivingInput, seg: TrackSegment): void {
  const ice = seg.terrain === 'ice';
  const grip = race.circuit.preset.gripMultiplier * (ice ? 0.88 : 1);
  const response = (ice ? 7.4 : 13.2) * grip / Math.sqrt(r.weight);
  const aim = r.spinTimer > 0 ? 0 : input.steer;
  r.steer += (aim - r.steer) * STEP * (aim ? response : response * 1.32);
  const speed = clamp(r.speed / MAX_BASE_SPEED, 0, 1.23);
  const turn = r.driftDir ? r.driftDir * 0.86 + r.steer * 1.31 : r.steer * 1.78;
  const command = turn * Math.min(1.13, speed * 1.35);
  const force = lateralForce(r, seg, grip);
  const wind = seg.wind ? seg.wind * (r.gliding ? 0.56 : 0.34) / r.weight : 0;
  const lateral = command * (r.gliding ? 0.78 : 1) - force * (r.gliding ? 0.64 : 1) + wind;
  const inertia = (ice ? 5.4 : r.gliding ? 7 : 12.3) * grip / r.weight;
  r.lateralSpeed += (lateral - r.lateralSpeed) * STEP * inertia;
  r.x += r.lateralSpeed * STEP;
  clampToLane(r, seg);
}

function updateDraft(race: Race, r: RacerState, braking: boolean): void {
  if (braking || r.jump || r.spinTimer || r.inMud || r.speed < 18 || hasPower(r) || r.boostTimer || r.draftBoost) {
    r.draftTime = Math.max(0, r.draftTime - STEP * 2.2);
    return;
  }
  const { length } = race.circuit;
  const drafting = race.racers.some(other => {
    if (other === r || other.finished || other.altitude > 24 || !sameLane(r, other)) return false;
    const dz = distanceOnTrack(other.z, r.z, length);
    return dz >= 2.2 && dz <= 14.5 && Math.abs(other.x - r.x) < 0.36;
  });
  if (!drafting) {
    r.draftTime = Math.max(0, r.draftTime - STEP * 1.4);
    return;
  }
  r.draftTime = Math.min(1.15, r.draftTime + STEP);
  if (r.draftTime >= 1.15) {
    r.draftTime = 0;
    r.draftBoost = 1.15;
    r.boostTimer = Math.max(r.boostTimer, 0.82);
    emit(race, r, 'draft');
  }
}

export function advanceRacer(race: Race, r: RacerState, input: DrivingInput): void {
  const { length } = race.circuit;
  const oldZ = r.z;
  const seg = segmentAt(race.circuit, oldZ);
  applySurface(race, r, seg, input.brake);
  updateDrift(race, r, input, seg.curve);
  updateDraft(race, r, input.brake);
  updateSpeed(race, r, input, seg);
  steer(race, r, input, seg);
  if (r.isPlayer && r.speed > race.stats.topSpeed) race.stats.topSpeed = r.speed;

  // z は中心線上の進捗。内側の短い弧、横移動のロス、分岐の距離差を一度だけ反映する。
  const radius = 1 - seg.curve * clamp(r.x, -0.96, 0.96) * 0.054;
  const cutoff = seg.fork && r.branch === seg.fork.side ? 1 + 0.38 * seg.split : 1;
  const speedZ = r.speed * (1 - Math.min(0.065, r.lateralSpeed ** 2 * 0.012)) * cutoff / radius;
  r.z += STEP * speedZ;
  r.stride += STEP * r.speed * 0.65;
  if (Math.floor(oldZ) !== Math.floor(r.z)) enterSegment(race, r, Math.floor(r.z) % length);
  collectBox(race, r);

  const completed = Math.floor(r.z / length);
  if (completed === Math.floor(oldZ / length)) return;
  // 同じ物理ステップで通過した場合も、ゴール線と移動区間の交点で着順を確定する。
  const crossTime = race.time + STEP * ((completed * length - oldZ) / (r.z - oldZ));
  if (r.isPlayer) race.lapTimes.push(crossTime);
  if (completed === TOTAL_LAPS) {
    r.z = length * TOTAL_LAPS;
    r.finished = true;
    r.finishTime = crossTime;
    emit(race, r, 'goal');
  } else {
    emit(race, r, 'lap', completed + 1);
  }
}
