import { clamp, distanceOnTrack, emit, hasPower, isProtected, sameLane, SPRAY_DEFENSE_RADIUS, wrap } from './raceModel.ts';
import type { Race } from './raceModel.ts';
import type { Attack, ItemKind, RacerState } from './types.ts';

export function rollItemForRank(rank: number, gap: number, chance: number): ItemKind {
  if (rank === 1) return chance < 0.5 ? 'banana' : chance < 0.8 ? 'roar' : 'turbo';
  if (rank <= 3 && gap < 32) {
    if (chance < 0.29) return 'turbo';
    if (chance < 0.54) return 'coconut';
    if (chance < 0.77) return 'roar';
    return chance < 0.94 ? 'banana' : 'rainbow';
  }
  const recovery = clamp(gap / 140, 0, 1);
  if (chance < 0.12 + recovery * 0.26) return 'rainbow';
  if (chance < 0.48 + recovery * 0.24) return 'turbo';
  return chance < 0.86 ? 'coconut' : 'roar';
}

export function collectBox(race: Race, r: RacerState): void {
  if (r.item || r.altitude > 62 || r.spinTimer > 0) return;
  const { length, segments } = race.circuit;
  const current = Math.floor(r.z);
  for (let row = current; row <= current + 1; row++) {
    const boxes = segments[row % length].boxes;
    if (!boxes || r.lastBoxRow === row) continue;
    let best = 0.34;
    let picked;
    for (const box of boxes) {
      const dx = Math.abs(box.x - r.x);
      if (box.respawnTimer <= 0 && dx < best) {
        picked = box;
        best = dx;
      }
    }
    if (!picked) continue;
    picked.respawnTimer = 1.8;
    r.lastBoxRow = row;
    r.item = rollItemForRank(race.order.indexOf(r) + 1, race.order[0].z - r.z, race.random());
    r.roulette = 0.62;
    r.itemAge = 0;
    emit(race, r, 'box');
    return;
  }
}

export function spin(race: Race, victim: RacerState, owner: string, duration: number, attack: Attack = 'charge'): boolean {
  if (isProtected(victim)) {
    if (victim.shieldTimer > 0 || victim.chargeTimer > 0) emit(race, victim, 'guard');
    return false;
  }
  victim.intent = null;
  victim.windup = 0;
  victim.hitBy = attack;
  victim.spinTimer = duration / Math.sqrt(victim.weight);
  victim.hitProtection = victim.spinTimer + (victim.isPlayer && race.difficulty === 'easy' ? 3.1 : 1.85);
  victim.speed *= 0.58;
  victim.boostTimer = 0;
  victim.driftDir = 0;
  victim.driftCharge = 0;
  victim.stomping = false;
  victim.lateralSpeed *= 0.45;
  emit(race, victim, 'spin');
  if (owner === race.player.id && victim !== race.player) emit(race, race.player, 'attack');
  return true;
}

function repel(race: Race, r: RacerState, radius: number): number {
  let stopped = 0;
  for (let i = race.coconuts.length - 1; i >= 0; i--) {
    const c = race.coconuts[i];
    if (c.ownerId === r.id || Math.abs(distanceOnTrack(c.z, r.z, race.circuit.length)) > radius) continue;
    race.coconuts.splice(i, 1);
    stopped++;
  }
  if (stopped) emit(race, r, 'guard', stopped);
  return stopped;
}

export function shockwave(race: Race, r: RacerState, radius: number): number {
  let hits = 0;
  for (const other of race.racers) {
    if (other === r || other.finished || other.altitude > 36 || !sameLane(r, other)) continue;
    const dz = distanceOnTrack(other.z, r.z, race.circuit.length);
    if (Math.abs(dz) > radius) continue;
    if (spin(race, other, r.id, 0.92, r.stomping ? 'stomp' : 'roar')) {
      other.lateralSpeed += Math.sign(other.x - r.x || 1) * 1.8;
      hits++;
    }
  }
  repel(race, r, radius);
  return hits;
}

export function spray(race: Race, r: RacerState): void {
  if (r.water <= 0 || r.sprayTimer > 0) return;
  r.water--;
  r.sprayTimer = 0.72;
  r.shieldTimer = Math.max(r.shieldTimer, 0.72);
  const { length } = race.circuit;
  let hits = 0;
  repel(race, r, SPRAY_DEFENSE_RADIUS);
  for (const other of race.racers) {
    if (other === r || isProtected(other) || !sameLane(r, other)) continue;
    const dz = distanceOnTrack(other.z, r.z, length);
    if (dz < -0.6 || dz > 26 || Math.abs(other.x - r.x) > 0.4 + dz * 0.023) continue;
    other.wetTimer = 1.3;
    other.hitProtection = 1.55;
    other.lateralSpeed += Math.sign(other.x - r.x || 1) * 1.35 / other.weight;
    other.speed *= 0.84;
    emit(race, other, 'wet');
    hits++;
  }
  for (let i = race.bananas.length - 1; i >= 0; i--) {
    const trap = race.bananas[i];
    const dz = distanceOnTrack(trap.z, r.z, length);
    if (dz >= 0 && dz < 25 && Math.abs(trap.x - r.x) < 0.7) race.bananas.splice(i, 1);
  }
  emit(race, r, 'water', hits);
}

export function nextTarget(race: Race, owner: RacerState, range: number): RacerState | null {
  let target: RacerState | null = null;
  let best = range;
  for (const other of race.racers) {
    if (other === owner || other.finished || !sameLane(owner, other)) continue;
    const dz = distanceOnTrack(other.z, owner.z, race.circuit.length);
    if (dz > 0 && dz < best) {
      best = dz;
      target = other;
    }
  }
  return target;
}

export function useItem(race: Race, r: RacerState): void {
  if (!r.item || r.roulette > 0 || r.spinTimer > 0) return;
  const item = r.item;
  r.item = null;
  r.itemAge = 0;
  switch (item) {
    case 'turbo':
      r.boostTimer = Math.max(r.boostTimer, 2.05);
      emit(race, r, 'turbo', 3);
      break;
    case 'banana':
      r.shieldTimer = Math.max(1.1, r.shieldTimer);
      race.bananas.push({
        id: race.nextId++, ownerId: r.id, z: wrap(r.z - 1.8, race.circuit.length),
        x: r.x, graceTimer: 0.8, life: 32,
      });
      emit(race, r, 'trap');
      break;
    case 'roar':
      r.shieldTimer = Math.max(0.8, r.shieldTimer);
      emit(race, r, 'roar', shockwave(race, r, 17));
      break;
    case 'coconut': {
      const target = nextTarget(race, r, 90);
      race.coconuts.push({
        id: race.nextId++, ownerId: r.id, targetId: target?.id ?? null, x: r.x, z: r.z,
        speed: Math.min(r.speed, target?.speed ?? r.speed), life: 4.2,
      });
      emit(race, r, 'throw');
      break;
    }
    case 'rainbow':
      r.rainbowTimer = 4.1;
      r.wetTimer = 0;
      emit(race, r, 'rainbow');
      break;
  }
}

export function updateHazards(race: Race, dt: number): void {
  const { length } = race.circuit;
  for (let i = race.bananas.length - 1; i >= 0; i--) {
    const b = race.bananas[i];
    b.graceTimer -= dt;
    b.life -= dt;
    for (const r of race.racers) {
      if (r.finished || (r.id === b.ownerId && b.graceTimer > 0) || r.altitude > 14) continue;
      if (Math.abs(distanceOnTrack(r.z, b.z, length)) > 0.8 || Math.abs(r.x - b.x) > 0.22) continue;
      spin(race, r, b.ownerId, 0.83, 'banana');
      b.life = 0;
      break;
    }
    if (b.life <= 0) race.bananas.splice(i, 1);
  }
  for (let i = race.coconuts.length - 1; i >= 0; i--) {
    const c = race.coconuts[i];
    c.life -= dt;
    const target = race.racers.find(r => r.id === c.targetId);
    if (target?.finished) c.life = 0;
    // 発射直後は照準だけを出し、密着していても防御の入力猶予を残す。
    if (c.life < 3.75) c.speed = Math.min(53, c.speed + dt * 110);
    if (target) c.x += clamp(target.x - c.x, -dt * 3.1, dt * 3.1);
    c.z += c.speed * dt;
    if (c.life < 3.75) {
      for (const r of race.racers) {
        if (r.finished || r.id === c.ownerId || (target && target !== r) || r.altitude > 58) continue;
        if (Math.abs(distanceOnTrack(r.z, c.z, length)) > 1.2 || Math.abs(r.x - c.x) > 0.32) continue;
        spin(race, r, c.ownerId, 1.04, 'coconut');
        c.life = 0;
        break;
      }
      if (target && distanceOnTrack(target.z, c.z, length) < -2) c.life = 0;
    }
    if (c.life <= 0) race.coconuts.splice(i, 1);
  }
  for (const b of race.boulders) {
    if (b.brokenUntil > race.time) continue;
    b.z -= b.speed * dt;
    if (b.originZ - b.z > b.span) b.z = b.originZ;
    b.x = Math.sin(race.time * 1.25 + b.id * 2.1) * 0.6;
    for (const r of race.racers) {
      if (r.finished || r.altitude > 28) continue;
      if (Math.abs(distanceOnTrack(r.z, b.z, length)) > 1.35 || Math.abs(r.x - b.x) > 0.34) continue;
      if (hasPower(r)) {
        b.brokenUntil = race.time + 6.5;
        r.boostTimer = Math.max(r.boostTimer, 0.95);
        emit(race, r, 'smash');
        break;
      }
      spin(race, r, 'boulder', 0.86, 'boulder');
    }
  }
}
