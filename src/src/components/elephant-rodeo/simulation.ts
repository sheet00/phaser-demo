import { activateActions, advanceRacer, clampToLane, tickTimers } from './driving.ts';
import { spin, updateHazards } from './raceItems.ts';
import { compareRacers, distanceOnTrack, emit, hasPower, sameLane, segmentAt, STEP } from './raceModel.ts';
import type { DrivingInput, Race } from './raceModel.ts';
import { driveRival } from './rivals.ts';
import type { RacerState } from './types.ts';

export class RaceClock {
  private pending = 0;

  reset(): void {
    this.pending = 0;
  }

  advance(seconds: number, step: () => void): void {
    this.pending += seconds;
    while (this.pending + 1e-9 >= STEP) {
      this.pending -= STEP;
      step();
    }
  }
}

function contact(race: Race, a: RacerState, b: RacerState): void {
  if (a.finished || b.finished || !sameLane(a, b) || Math.abs(a.altitude - b.altitude) > 38) return;
  const dz = distanceOnTrack(a.z, b.z, race.circuit.length);
  const dx = a.x - b.x;
  const overlap = 0.309 - Math.abs(dx);
  if (Math.abs(dz) > 1.73 || overlap <= 0) return;
  const dir = Math.sign(dx || dz || 1);
  const sum = a.weight + b.weight;
  a.x += dir * overlap * b.weight / sum;
  b.x -= dir * overlap * a.weight / sum;
  if (!a.bumpTimer && !b.bumpTimer) {
    const powerA = hasPower(a);
    const powerB = hasPower(b);
    if (powerA && !powerB) spin(race, b, a.id, a.weight > 1.2 ? 1.18 : 0.92);
    if (powerB && !powerA) spin(race, a, b.id, b.weight > 1.2 ? 1.18 : 0.92);
    const push = Math.min(1.45, 0.64 + Math.abs(a.speed - b.speed) * 0.055);
    if (!powerA) a.lateralSpeed += dir * push * b.weight / a.weight;
    if (!powerB) b.lateralSpeed -= dir * push * a.weight / b.weight;
    if (!powerA && !powerB) {
      const rear = dz > 0 ? b : a;
      if (!rear.boostTimer && !rear.shieldTimer) rear.speed *= 0.956;
    }
    a.bumpTimer = b.bumpTimer = 0.29;
    emit(race, a, 'bump');
    emit(race, b, 'bump');
  }
  clampToLane(a, segmentAt(race.circuit, a.z));
  clampToLane(b, segmentAt(race.circuit, b.z));
}

// 単一ステップの間に一部のCPUだけが更新後の座標を参照しないよう、判断と移動を分ける。
export function stepRace(race: Race, playerInput: DrivingInput): void {
  const { racers, player, inputs } = race;
  const previous = race.order.indexOf(player);
  inputs[0] = playerInput;
  for (const box of race.circuit.itemBoxes) box.respawnTimer = Math.max(0, box.respawnTimer - STEP);
  for (let i = 0; i < racers.length; i++) {
    const racer = racers[i];
    if (racer.finished) continue;
    tickTimers(race, racer);
    if (!racer.isPlayer) driveRival(race, racer, inputs[i]);
  }
  for (let i = 0; i < racers.length; i++) {
    if (!racers[i].finished) activateActions(race, racers[i], inputs[i]);
  }
  for (let i = 0; i < racers.length; i++) {
    if (!racers[i].finished) advanceRacer(race, racers[i], inputs[i]);
  }
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) contact(race, racers[i], racers[j]);
  }
  updateHazards(race, STEP);
  race.time += STEP;
  race.order.sort(compareRacers);
  const place = race.order.indexOf(player);
  if (place < previous && !player.finished && race.time > 1.2) emit(race, player, 'pass', place + 1);
}
