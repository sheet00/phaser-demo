import { clamp, segmentAt, wrap } from './raceModel.ts';
import type { RaceRenderState, TrackSegment } from './types.ts';

export interface RoadSlice {
  idx: number;
  y: number;
  cx: number;
  half: number;
  scale: number;
  split: number;
}

export const DRAW_DISTANCE = 56;
export const BEHIND = 2;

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
    idx: 0, y: 0, cx: 0, half: 0, scale: 0, split: 0,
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
    const split = interpolate(a.split, b.split, frac) * 0.54;
    const angle = circuit.minimap[base % circuit.length].angle;
    const next = circuit.minimap[(base + 1) % circuit.length].angle;
    this.heading = angle + Math.atan2(Math.sin(next - angle), Math.cos(next - angle)) * frac;
    this.base = base - BEHIND;
    this.horizon = height * (0.395 + localSlope * 0.046 - camera.lift * 0.048);
    this.footY = height * (0.884 + camera.lift * 0.045);
    this.centerX = width / 2 + camera.sway * height;
    const scale = worldScale(width, height);
    const half = Math.min(width * 0.413, height * 0.74) * (1 - camera.pullback * 0.074);
    const depth = 4.85 - camera.pullback * 0.59;
    const lateral = player.x + Math.sign(player.x) * split;
    let turn = 0;
    let offset = 0;
    let elevation = 0;
    let previous: TrackSegment = a;

    // 先頭区間の端数も積分し、区間境界を越えたときに画面全体が跳ねないようにする。
    for (let i = 0; i < this.slices.length; i++) {
      const s = this.slices[i];
      const dist = i - BEHIND - frac;
      s.idx = wrap(this.base + i, circuit.length);
      const segment = circuit.segments[s.idx];
      if (dist > 0) {
        const ds = Math.min(dist, 1);
        offset += turn * ds + previous.curve * ds * ds * 0.5;
        turn += previous.curve * ds;
        elevation += (previous.hill - localSlope) * ds;
      }
      const perspective = depth / (depth + dist);
      s.scale = scale * perspective;
      s.half = half * perspective;
      s.cx = this.centerX + (offset * 0.0118 - lateral) * s.half;
      s.y = this.horizon + (this.footY - this.horizon - elevation * height * 0.013) * perspective;
      s.split = segment.split * 0.54;
      previous = segment;
    }
  }
}

export function advanceCamera(state: RaceRenderState, dt: number, reducedMotion: boolean): void {
  const { player: r, camera, circuit } = state;
  const curve = segmentAt(circuit, r.z).curve;
  const ease = 1 - Math.exp(-dt * 6.8);
  const power = r.boostTimer || r.rainbowTimer || r.chargeTimer;
  const speed = clamp((r.speed - 18) / 20, 0, 1);
  const bank = (curve * 0.012 + r.steer * 0.019 + r.driftDir * 0.017) * Math.min(1, r.speed / 18);
  const landing = Math.sin(r.landing * 31) * r.landing * 0.033;
  const bump = Math.sin(state.clock * 61) * r.bumpTimer * 0.016;
  camera.bank += ((reducedMotion ? 0 : -bank) - camera.bank) * ease;
  camera.pullback += ((reducedMotion ? 0 : speed * 0.7 + (power ? 0.33 : 0)) - camera.pullback) * ease;
  camera.lift += ((reducedMotion ? 0 : r.altitude / 148) - camera.lift) * ease;
  camera.sway += ((reducedMotion ? 0 : r.steer * 0.024 + r.driftDir * 0.028) - camera.sway) * ease;
  camera.shake = reducedMotion ? 0 : landing + bump;
}
