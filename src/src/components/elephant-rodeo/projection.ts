import { clamp, segmentAt, wrap } from './raceModel.ts';
import type { RaceRenderState, TrackSegment } from './types.ts';

export interface RoadSlice {
  idx: number;
  y: number;
  cx: number;
  half: number;
  scale: number;
  split: number;
  fog: number;
  clipY: number;
}

export const DRAW_DISTANCE = 56;
export const BEHIND = 2;

export function fogFactor(distance: number): number {
  const u = clamp((distance - 15) / (DRAW_DISTANCE - 15), 0, 1);
  return u * u * 0.86;
}

export function worldScale(width: number, height: number): number {
  return Math.min(width / 1240, height / 740);
}

export function lanePoint(s: RoadSlice, x: number): number {
  return s.cx + (x + Math.sign(x) * s.split) * s.half;
}

function interpolate(a: number, b: number, fraction: number): number {
  return a + (b - a) * fraction;
}

export class RoadProjection {
  readonly slices: RoadSlice[] = Array.from({ length: DRAW_DISTANCE + BEHIND + 1 }, () => ({
    idx: 0, y: 0, cx: 0, half: 0, scale: 0, split: 0, fog: 0, clipY: 0,
  }));
  horizon = 0;
  base = 0;
  heading = 0;
  footY = 0;
  centerX = 0;

  project(width: number, height: number, state: RaceRenderState): void {
    const { player, camera, circuit } = state;
    const base = Math.floor(player.z);
    const frac = player.z - base;
    const a = segmentAt(circuit, base);
    const b = segmentAt(circuit, base + 1);
    const localSlope = interpolate(a.hill, b.hill, frac);
    const playerElevation = interpolate(a.elevation, b.elevation, frac);
    const split = interpolate(a.split, b.split, frac) * 0.54;
    const angle = circuit.minimap[base % circuit.length].angle;
    const next = circuit.minimap[(base + 1) % circuit.length].angle;
    this.heading = angle + Math.atan2(Math.sin(next - angle), Math.cos(next - angle)) * frac;
    this.base = base - BEHIND;
    const pitchShift = clamp(camera.pitch, -1.8, 1.8) * 0.135;
    this.horizon = height * clamp(0.4 + pitchShift - camera.lift * 0.045, 0.16, 0.65);
    this.footY = height * (0.884 + camera.lift * 0.045);
    this.centerX = width / 2 + camera.sway * height;
    const scale = worldScale(width, height);
    const half = Math.min(width * 0.413, height * 0.74) * (1 - camera.pullback * 0.074);
    const depth = 4.85 - camera.pullback * 0.59;
    const lateral = player.x + Math.sign(player.x) * split;
    let turn = 0;
    let offset = 0;
    let previous: TrackSegment = a;

    // 絶対標高とカメラのピッチ角から射影し、上り坂のせり上がりと急降下の見晴らしを出す。
    for (let i = 0; i < this.slices.length; i++) {
      const s = this.slices[i];
      const dist = i - BEHIND - frac;
      s.idx = wrap(this.base + i, circuit.length);
      const segment = circuit.segments[s.idx];
      if (dist > 0) {
        const ds = Math.min(dist, 1);
        offset += turn * ds + previous.curve * ds * ds * 0.5;
        turn += previous.curve * ds;
      }
      const perspective = depth / (depth + dist);
      const dy = dist > 0
        ? (segment.elevation - playerElevation) - camera.pitch * dist
        : (localSlope - camera.pitch) * dist;
      s.scale = scale * perspective;
      s.half = half * perspective;
      s.cx = this.centerX + (offset * 0.0118 - lateral) * s.half;
      s.y = this.horizon + (this.footY - this.horizon) * perspective - dy * height * 0.042 * perspective;
      s.split = segment.split * 0.54;
      s.fog = fogFactor(Math.max(0, dist));
      previous = segment;
    }

    // 手前の丘の頂上より下に潜る奥のスライスを記録し、丘の裏側の透けを防ぐ。
    let minHillY = height * 1.3;
    for (let i = 0; i < this.slices.length; i++) {
      const s = this.slices[i];
      s.clipY = minHillY;
      if (i >= BEHIND && s.y < minHillY) minHillY = s.y;
    }
  }
}

export function advanceCamera(state: RaceRenderState, dt: number, reducedMotion: boolean): void {
  const { player: r, camera, circuit } = state;
  const current = segmentAt(circuit, r.z);
  const ahead = segmentAt(circuit, r.z + 5);
  const curve = current.curve;
  const ease = 1 - Math.exp(-dt * 6.8);
  const pitchEase = 1 - Math.exp(-dt * 3.4);
  const power = r.boostTimer || r.rainbowTimer || r.chargeTimer;
  const speed = clamp((r.speed - 18) / 20, 0, 1);
  const bank = (curve * 0.012 + r.steer * 0.019 + r.driftDir * 0.017) * Math.min(1, r.speed / 18);
  const landing = Math.sin(r.landing * 31) * r.landing * 0.033;
  const bump = Math.sin(state.clock * 61) * r.bumpTimer * 0.016;
  const targetPitch = (current.hill * 0.68 + ahead.hill * 0.32) * (reducedMotion ? 0.25 : 1);
  camera.bank += ((reducedMotion ? 0 : -bank) - camera.bank) * ease;
  camera.pullback += ((reducedMotion ? 0 : speed * 0.7 + (power ? 0.33 : 0)) - camera.pullback) * ease;
  camera.lift += ((reducedMotion ? 0 : r.altitude / 148) - camera.lift) * ease;
  camera.sway += ((reducedMotion ? 0 : r.steer * 0.024 + r.driftDir * 0.028) - camera.sway) * ease;
  camera.pitch += (targetPitch - camera.pitch) * pitchEase;
  camera.shake = reducedMotion ? 0 : landing + bump;
}
