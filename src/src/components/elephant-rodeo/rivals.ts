import { lateralForce } from './driving.ts';
import { nextTarget } from './raceItems.ts';
import {
  clamp, distanceOnTrack, hasPower, isGeyserActive, meanCurve, sameLane, segmentAt, STEP, underThreat, upcomingGate,
} from './raceModel.ts';
import type { DrivingInput, Race } from './raceModel.ts';
import type { RacerState } from './types.ts';

const LANES = [-0.76, -0.56, -0.34, -0.14, 0, 0.14, 0.34, 0.56, 0.76];

function chooseLine(race: Race, r: RacerState): number {
  const { circuit, difficulty, random } = race;
  const cautious = r.personality === 'defender';
  const fast = r.personality === 'sprinter';
  const heavy = r.personality === 'heavy';
  const bold = r.personality === 'attacker';
  const range = difficulty === 'expert' ? 28 : difficulty === 'easy' ? 14 : 22;
  const curve = meanCurve(circuit, r.z + 6, 13);
  const entry = meanCurve(circuit, r.z + 20, 9);
  const apex = clamp(curve * 0.36 - entry * 0.075, -0.59, 0.59);
  const gate = upcomingGate(race, r, range + 6);
  const cut = gate && (gate.openUntil > race.time || r.rainbowTimer > 0 ||
    (difficulty !== 'easy' && r.chargeCooldown < 0.1 && !cautious));
  const avoidance = cautious ? 1.55 : heavy ? 0.72 : 1;
  let bestScore = -Infinity;
  let target = r.x;
  for (const x of LANES) {
    if (r.branch && r.branch * x < 0.11) continue;
    let score = -Math.abs(apex - x) * 0.83 - Math.abs(x - r.x) * 0.38;
    if (gate) score += x * gate.side * (cut ? 2.6 : -2.2);

    for (let i = 1; i <= range; i++) {
      const idx = (Math.floor(r.z) + i) % circuit.length;
      const seg = circuit.segments[idx];
      const f = seg.feature;
      const weight = 1 - i * 0.017;
      if (f && idx === f.start && Math.abs(f.x - x) < f.half * 0.92) {
        if (f.kind === 'mud') score -= 2.9 * weight * avoidance;
        if (f.kind === 'boost') score += weight * (fast ? 2.8 : 1.8);
        if (f.kind === 'water' && !r.water) score += weight * 1.24;
        if (f.kind === 'geyser' && isGeyserActive(race.time, f.start)) score += weight * (r.water < 2 ? 2.1 : 1.4);
        if (f.kind === 'ramp') score += weight * (heavy ? 0.6 : 1.08);
      }
      if (seg.boxes && !r.item) {
        for (const box of seg.boxes) {
          if (box.respawnTimer <= i / Math.max(12, r.speed) && Math.abs(x - box.x) < 0.24) {
            score += (1.42 - Math.abs(x - box.x)) * weight;
          }
        }
      }
    }
    for (const trap of race.bananas) {
      const dz = distanceOnTrack(trap.z, r.z, circuit.length);
      if (dz > 0 && dz < range && Math.abs(x - trap.x) < 0.32) score -= 3 * avoidance;
    }
    for (const b of race.boulders) {
      if (b.brokenUntil > race.time) continue;
      const dz = distanceOnTrack(b.z, r.z, circuit.length);
      if (dz > 0 && dz < range && Math.abs(x - b.x) < 0.44) {
        score += hasPower(r) ? 1.6 : -3.6 * avoidance;
      }
    }
    for (const other of race.racers) {
      if (other === r || other.finished || !sameLane(r, other)) continue;
      const dz = distanceOnTrack(other.z, r.z, circuit.length);
      const dx = Math.abs(x - other.x);
      if (dz > -1 && dz < 10 && dx < 0.37) {
        score += r.chargeTimer > 0 ? 1.2 : -avoidance * (1.42 - dx);
      } else if (bold && dz > -7 && dz < -1 && dx < 0.26) {
        score += 0.46;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      target = x;
    }
  }
  const error = difficulty === 'easy' ? 0.23 : difficulty === 'normal' ? 0.116 : 0.05;
  return clamp(target + (random() * 2 - 1) * error, -0.85, 0.85);
}

function tactics(race: Race, r: RacerState, input: DrivingInput): void {
  const { difficulty } = race;
  const expert = difficulty === 'expert';
  const easy = difficulty === 'easy';
  const aggressive = r.personality === 'attacker';
  const defensive = r.personality === 'defender';
  const heavy = r.personality === 'heavy';
  const gate = upcomingGate(race, r, 26);
  const target = nextTarget(race, r, 72);
  const dz = target ? distanceOnTrack(target.z, r.z, race.circuit.length) : Infinity;
  const aligned = target && Math.abs(target.x - r.x) < 0.5;
  const threatened = underThreat(race, r, defensive ? 21 : 14);
  const defend = threatened && !easy && race.random() < (expert || defensive ? 0.85 : 0.4);
  const canDefend = r.item && !r.roulette && (r.item === 'banana' || r.item === 'roar' || r.item === 'rainbow');
  if (defend && canDefend) {
    input.useItem = true;
    return;
  }
  const inReach = race.racers.some(other => other !== r && !other.finished && sameLane(other, r) &&
    Math.abs(distanceOnTrack(other.z, r.z, race.circuit.length)) < 13);
  const ready = r.itemAge > (easy ? 3.3 : aggressive ? 0.36 : 0.72);
  if (ready) {
    switch (r.item) {
      case 'turbo': input.useItem = !r.boostTimer && !r.chargeTimer && !r.rainbowTimer; break;
      case 'banana': input.useItem = r.itemAge > (defensive ? 5 : 2.7) || (inReach && dz > 8); break;
      case 'roar': input.useItem = inReach || r.itemAge > 5; break;
      case 'coconut': input.useItem = dz < 72 || r.itemAge > 4.5; break;
      case 'rainbow': input.useItem = !r.chargeTimer && !r.rainbowTimer; break;
    }
  }
  if (input.useItem || r.rainbowTimer || r.chargeTimer || r.sprayTimer || r.shieldTimer) return;

  if (defend && r.water) {
    input.spray = true;
  } else if (!r.chargeCooldown && gate && gate.side * r.targetX > 0 && gate.openUntil <= race.time) {
    const distance = distanceOnTrack(gate.start, r.z, race.circuit.length);
    input.special = !r.jump && distance < 14;
  } else if (r.jump === 'ramp' && !r.chargeCooldown && inReach && r.lift < 0 && (heavy || aggressive)) {
    input.special = true;
  } else if (r.itemAge < 0.3 && race.time > 3 && !r.jump && !gate && !easy) {
    if (!r.chargeCooldown && (defend || (aligned && dz < (heavy ? 10 : 6)) ||
      (r.personality === 'sprinter' && !r.boostTimer && !r.driftDir))) {
      input.special = true;
    } else if (r.water && aligned && dz < 21 && dz > 4 && (aggressive || expert || race.random() < 0.09)) {
      input.spray = true;
    }
  }
}

export function driveRival(race: Race, r: RacerState, input: DrivingInput): void {
  const { circuit, difficulty } = race;
  r.aiLaneTimer -= STEP;
  r.decisionDelay -= STEP;
  input.gas = true;
  input.brake = false;
  input.useItem = false;
  input.spray = false;
  input.special = false;
  const easy = difficulty === 'easy';
  if (r.aiLaneTimer <= 0) {
    r.aiLaneTimer = (easy ? 0.29 : difficulty === 'expert' ? 0.09 : 0.16) + race.random() * 0.065;
    r.targetX = chooseLine(race, r);
  }
  // 近距離の放水・衝撃波には予備動作を設ける。防御目的で弾を迎撃する場合だけ即時発動。
  if (r.intent) {
    r.windup = Math.max(0, r.windup - STEP);
    if (!r.windup) {
      input.spray = r.intent === 'water';
      input.useItem = r.intent === 'roar' && r.item === 'roar';
      r.intent = null;
      r.decisionDelay = 0.28;
    }
  } else if (r.decisionDelay <= 0 && r.spinTimer <= 0) {
    r.decisionDelay = (easy ? 0.35 : difficulty === 'expert' ? 0.13 : 0.2) + race.random() * 0.05;
    tactics(race, r, input);
    if ((input.spray || (input.useItem && r.item === 'roar')) && !underThreat(race, r, 22)) {
      r.intent = input.spray ? 'water' : 'roar';
      r.windup = easy ? 0.92 : difficulty === 'expert' ? 0.52 : 0.72;
      input.spray = input.useItem = false;
    }
  }

  const seg = segmentAt(circuit, r.z);
  const look = meanCurve(circuit, r.z + 3, 9);
  const inTurn = Math.abs(look) > (easy ? 1.48 : 0.94);
  const wrongWay = r.driftDir && look * r.driftDir < 0.4;
  const drift = inTurn && !wrongWay && r.speed > 15 && !r.spinTimer && !r.inMud &&
    r.driftCharge < (r.personality === 'trickster' ? 2.08 : 2.99) && Math.abs(r.x) < 0.94;
  input.drift = r.jump === 'ramp' ? !easy : drift && (!easy || r.personality === 'trickster');

  const grip = circuit.preset.gripMultiplier * (seg.terrain === 'ice' ? 0.88 : 1);
  const force = lateralForce(r, seg, grip);
  const wind = seg.wind ? seg.wind * (r.gliding ? 0.56 : 0.34) / r.weight : 0;
  const correction = (r.targetX - r.x) * (easy ? 2.3 : 3.9) - r.lateralSpeed * 0.39;
  const aim = r.driftDir ? (correction + force - wind - r.driftDir * 0.86) / 1.31 : (correction + force - wind) / 1.78;
  input.steer = clamp(aim, -1, 1);
  if (input.drift && !r.driftDir && r.jump !== 'ramp') input.steer = Math.sign(look) * 0.54;
}
