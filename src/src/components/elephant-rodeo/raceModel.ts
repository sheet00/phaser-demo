import { buildCircuit, createInitialRacers, TOTAL_LAPS } from './types.ts';
import type {
  BananaHazard, BoulderHazard, CircuitData, CoconutProjectile, CoursePreset, Difficulty, RacerState, TrackSegment,
} from './types.ts';

export const STEP = 1 / 120;
export const WATER_CAPACITY = 2;
export const SPRAY_DEFENSE_RADIUS = 16;
export const RAMP_HEIGHT = 44;
export const DASH_COOLDOWN = 5.2;

export interface DrivingInput {
  steer: number;
  gas: boolean;
  brake: boolean;
  drift: boolean;
  useItem: boolean;
  special: boolean;
  spray: boolean;
}

export const IDLE: DrivingInput = {
  steer: 0, gas: false, brake: false, drift: false, useItem: false, special: false, spray: false,
};

export type RaceEventKind =
  | 'hop' | 'drift' | 'launch' | 'land' | 'glide' | 'stomp' | 'turbo' | 'pad' | 'draft'
  | 'geyser' | 'smash'
  | 'box' | 'item' | 'trap' | 'throw' | 'roar' | 'rainbow' | 'attack' | 'guard'
  | 'spin' | 'bump' | 'charge' | 'water' | 'refill' | 'wet' | 'break' | 'blocked'
  | 'lap' | 'pass' | 'goal';

export interface RaceEvent {
  kind: RaceEventKind;
  racer: RacerState;
  value: number;
}

export interface RaceStats {
  topSpeed: number;
  driftTurbos: number;
  guards: number;
  hits: number;
  shortcuts: number;
  drafts: number;
}

export interface Race {
  circuit: CircuitData;
  player: RacerState;
  rivals: RacerState[];
  racers: RacerState[];
  inputs: DrivingInput[];
  order: RacerState[];
  difficulty: Difficulty;
  time: number;
  lapTimes: number[];
  stats: RaceStats;
  random: () => number;
  nextId: number;
  bananas: BananaHazard[];
  coconuts: CoconutProjectile[];
  boulders: BoulderHazard[];
  events: RaceEvent[];
}

export function isGeyserActive(time: number, start: number): boolean {
  return Math.sin(time * 2.1 + start * 0.17) > -0.25;
}

function createBoulders(preset: CoursePreset): BoulderHazard[] {
  if (preset.id !== 'sunset') return [];
  return [
    { id: 1, z: 152, originZ: 154, span: 44, x: 0.2, speed: 9.5, brokenUntil: 0 },
    { id: 2, z: 278, originZ: 280, span: 42, x: -0.25, speed: 10.5, brokenUntil: 0 },
    { id: 3, z: 454, originZ: 456, span: 44, x: 0.15, speed: 10.0, brokenUntil: 0 },
  ];
}

export function createRace(preset: CoursePreset, difficulty: Difficulty, seed = Math.random() * 0x100000000): Race {
  const { player, rivals } = createInitialRacers(preset);
  const racers = [player, ...rivals];
  // 演出の乱数や描画回数で対戦結果が変わらないよう、レースごとに独立させる。
  let rng = seed >>> 0;
  const random = () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    return rng / 0x100000000;
  };
  return {
    circuit: buildCircuit(preset), player, rivals, racers, inputs: racers.map(() => ({ ...IDLE })),
    order: [...racers].sort(compareRacers), difficulty, time: 0,
    lapTimes: [], stats: { topSpeed: 0, driftTurbos: 0, guards: 0, hits: 0, shortcuts: 0, drafts: 0 },
    random, nextId: 1, bananas: [], coconuts: [], boulders: createBoulders(preset), events: [],
  };
}

export function compareRacers(a: RacerState, b: RacerState): number {
  if (a.finished && b.finished) return a.finishTime - b.finishTime;
  if (a.finished !== b.finished) return a.finished ? -1 : 1;
  return b.z - a.z;
}

export function emit(race: Race, racer: RacerState, kind: RaceEventKind, value = 0): void {
  race.events.push({ racer, kind, value });
  if (!racer.isPlayer) return;
  if (kind === 'guard') race.stats.guards++;
  else if (kind === 'break') race.stats.shortcuts++;
  else if (kind === 'draft') race.stats.drafts++;
  else if (kind === 'attack') race.stats.hits++;
  else if (kind === 'water' && value > 0) race.stats.hits += value;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function wrap(value: number, length: number): number {
  return ((value % length) + length) % length;
}

export function distanceOnTrack(z: number, origin: number, length: number): number {
  return wrap(z - origin + length / 2, length) - length / 2;
}

export function segmentAt(circuit: CircuitData, z: number): TrackSegment {
  return circuit.segments[wrap(Math.floor(z), circuit.length)];
}

export function rampSurface(circuit: CircuitData, r: RacerState): number {
  const feature = segmentAt(circuit, r.z).feature;
  if (feature?.kind !== 'ramp' || Math.abs(r.x - feature.x) > feature.half) return 0;
  const progress = (wrap(r.z, circuit.length) - feature.start) / (feature.length - 1);
  return progress < 1 ? progress * RAMP_HEIGHT : 0;
}

export function getLap(race: Race): number {
  return Math.min(TOTAL_LAPS, 1 + Math.floor(race.player.z / race.circuit.length));
}

export function meanCurve(circuit: CircuitData, z: number, distance: number): number {
  let sum = 0;
  for (let i = 0; i < distance; i += 2) sum += segmentAt(circuit, z + i).curve;
  return sum / Math.ceil(distance / 2);
}

export function upcomingGate(race: Race, racer: RacerState, range: number) {
  for (const gate of race.circuit.shortcuts) {
    const dz = distanceOnTrack(gate.start, racer.z, race.circuit.length);
    if (dz > 0 && dz <= range) return gate;
  }
}

export function underThreat(race: Race, r: RacerState, range = 40): boolean {
  return race.coconuts.some(c => c.targetId === r.id &&
    Math.abs(distanceOnTrack(r.z, c.z, race.circuit.length)) < range);
}

export function sameLane(a: RacerState, b: RacerState): boolean {
  return !a.branch || !b.branch || a.branch === b.branch;
}

export function hasPower(r: RacerState): boolean {
  return r.chargeTimer > 0 || r.rainbowTimer > 0;
}

export function isProtected(r: RacerState): boolean {
  return hasPower(r) || r.shieldTimer > 0 || r.hitProtection > 0 || r.spinTimer > 0 || r.finished;
}

export function attackWarning(race: Race, player: RacerState): 'water' | 'roar' | 'coconut' | 'approach' | null {
  if (isProtected(player)) return null;
  if (underThreat(race, player, SPRAY_DEFENSE_RADIUS)) return 'coconut';
  for (const attacker of race.racers) {
    if (!attacker.intent || attacker.finished || attacker === player || !sameLane(attacker, player)) continue;
    const dz = distanceOnTrack(player.z, attacker.z, race.circuit.length);
    if (attacker.intent === 'roar' && Math.abs(dz) <= 19) return 'roar';
    if (attacker.intent === 'water' && dz >= -1 && dz <= 28 &&
      Math.abs(attacker.x - player.x) < 0.55 + dz * 0.023) return 'water';
  }
  return underThreat(race, player, 46) ? 'approach' : null;
}

export function closeFinish(race: Race): { rival: RacerState; gap: number } | null {
  if (!race.player.finished) return null;
  let closest: { rival: RacerState; gap: number } | null = null;
  for (const rival of race.rivals) {
    if (!rival.finished) continue;
    const gap = rival.finishTime - race.player.finishTime;
    if (Math.abs(gap) > 0.25 || (closest && Math.abs(gap) >= Math.abs(closest.gap))) continue;
    closest = { rival, gap };
  }
  return closest;
}

export function rivalGap(race: Race): { label: string; ahead: boolean } | null {
  const rank = race.order.indexOf(race.player);
  const reference = rank > 0 ? race.order[rank - 1] : race.order[1];
  if (!reference || reference.finished) return null;
  const dz = Math.abs(reference.z - race.player.z);
  const seconds = dz / Math.max(18, race.player.speed || 24);
  if (seconds < 0.05) return null;
  return {
    label: (rank > 0 ? '前まで ' : '後ろ差 ') + Math.min(9.9, seconds).toFixed(1) + ' 秒',
    ahead: rank > 0,
  };
}
