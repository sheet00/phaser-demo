import type Phaser from 'phaser';
import { isGeyserActive, RAMP_HEIGHT } from './raceModel';
import { lanePoint } from './projection';
import type { RoadSlice } from './projection';
import { blendColor, quad } from './scenery';
import type { RaceRenderState, TrackFeature, TrackSegment } from './types';

type Graphics = Phaser.GameObjects.Graphics;

function strip(g: Graphics, n: RoadSlice, f: RoadSlice, x0: number, x1: number, side: number): void {
  const nc = n.cx + n.half * n.split * side;
  const fc = f.cx + f.half * f.split * side;
  quad(g, fc + x0 * f.half, f.y, fc + x1 * f.half, f.y, nc + x1 * n.half, n.y + 0.96, nc + x0 * n.half, n.y + 0.96);
}

function drawFeature(g: Graphics, n: RoadSlice, f: RoadSlice, feature: TrackFeature,
  clock: number, snow: boolean, simTime: number): void {
  const { x, half, start, kind, length } = feature;
  const i = n.idx - start;
  const nx = lanePoint(n, x);
  const fx = lanePoint(f, x);
  if (kind === 'geyser') {
    const nw = half * n.half;
    const fw = half * f.half;
    const clear = 1 - n.fog * 0.7;
    const active = isGeyserActive(simTime, start);
    g.fillStyle(0x1f9bc4, 0.92 * clear);
    quad(g, fx - fw, f.y, fx + fw, f.y, nx + nw, n.y + 1, nx - nw, n.y + 1);
    g.fillStyle(active ? 0x9ef9ff : 0x57d6f0, 0.88 * clear);
    quad(g, fx - fw * 0.72, f.y, fx + fw * 0.72, f.y, nx + nw * 0.72, n.y + 1, nx - nw * 0.72, n.y + 1);
    if (i === Math.floor(length / 2) && n.scale > 0.06) {
      const s = n.scale;
      if (active) {
        const jetH = (175 + Math.sin(clock * 24 + start) * 26) * s;
        const jetW = Math.max(8, nw * 0.62);
        g.fillStyle(0x5be3ff, 0.72 * clear);
        quad(g, nx - jetW * 0.7, n.y, nx + jetW * 0.7, n.y, nx + jetW * 0.42, n.y - jetH, nx - jetW * 0.42, n.y - jetH);
        g.fillStyle(0xeaffff, 0.92 * clear);
        quad(g, nx - jetW * 0.36, n.y, nx + jetW * 0.36, n.y, nx + jetW * 0.2, n.y - jetH * 1.06, nx - jetW * 0.2, n.y - jetH * 1.06);
        g.fillStyle(0xffffff, 0.88 * clear).fillEllipse(nx, n.y - jetH, jetW * 1.9, Math.max(6, 26 * s));
        g.fillStyle(0x9ff8ff, 0.72 * clear).fillEllipse(nx, n.y, jetW * 2.1, Math.max(4, 14 * s));
      } else {
        for (let b = -1; b <= 1; b++) {
          const rise = ((clock * 2.6 + b * 0.31 + 2) % 1) * 34 * s;
          g.fillStyle(0xe4ffff, 0.8 * clear).fillCircle(nx + b * nw * 0.35, n.y - rise, Math.max(2, 6 * s));
        }
      }
    }
    return;
  }
  if (kind === 'water' || kind === 'mud') {
    const water = kind === 'water';
    const u = i / length;
    const v = (i + 1) / length;
    const nw = half * n.half * (0.48 + 0.52 * Math.sin(Math.PI * u));
    const fw = half * f.half * (0.48 + 0.52 * Math.sin(Math.PI * v));
    g.fillStyle(water ? 0x39c8e0 : snow ? 0x6986ab : 0x874b30, 0.96);
    quad(g, fx - fw, f.y, fx + fw, f.y, nx + nw, n.y + 1, nx - nw, n.y + 1);
    g.fillStyle(water ? 0x1d9cc2 : snow ? 0x536a94 : 0x64382c);
    quad(g, fx - fw * 0.78, f.y, fx + fw * 0.78, f.y, nx + nw * 0.78, n.y + 1, nx - nw * 0.78, n.y + 1);
    const wave = Math.sin(i * 4.12 + (water ? clock * 2.5 : 0)) * nw * 0.54;
    g.lineStyle(Math.max(1, n.scale * 2.7), water ? 0xe1ffff : snow ? 0xc5e9ff : 0xdfa664, 0.84 * (1 - n.fog * 0.7));
    g.lineBetween(nx + wave - nw * 0.25, n.y, nx + wave + nw * 0.25, n.y);
    if (water && n.scale > 0.14) {
      const shimmer = Math.sin(clock * 6 + i * 2.7) * nw * 0.42;
      g.fillStyle(0xffffff, 0.65 * (1 - n.fog));
      g.fillEllipse(nx + shimmer, n.y - 1, Math.max(3, 18 * n.scale), Math.max(1.5, 4 * n.scale));
    }
    return;
  }
  const ramp = kind === 'ramp';
  if (ramp && i === length - 1) return;
  const y0 = n.y - (ramp ? RAMP_HEIGHT * n.scale * i / (length - 1) : 0);
  const y1 = f.y - (ramp ? RAMP_HEIGHT * f.scale * (i + 1) / (length - 1) : 0);
  const nw = half * n.half;
  const fw = half * f.half;
  if (ramp) {
    for (const sign of [-1, 1]) {
      const a = nx + nw * sign;
      const b = fx + fw * sign;
      g.fillStyle(0x72412f);
      quad(g, b, f.y, b, y1, a, y0, a, n.y + 1);
    }
  }
  g.fillStyle(ramp ? 0x156978 : 0xea5530);
  quad(g, fx - fw, y1, fx + fw, y1, nx + nw, y0 + 1, nx - nw, y0 + 1);
  const glow = Math.floor(clock * 8 - i) % 3 === 0;
  g.fillStyle(ramp ? (glow ? 0x58f6ed : 0x16becc) : (glow ? 0xffdf41 : 0xff922a));
  quad(g, fx - fw * 0.92, y1, fx + fw * 0.92, y1, nx + nw * 0.92, y0 + 1, nx - nw * 0.92, y0 + 1);
  if (ramp && i % 2 === 0) return;
  g.fillStyle(0xffffe1);
  for (const sign of [-1, 1]) {
    quad(g, fx, y1, nx + nw * 0.79 * sign, y0, nx + nw * 0.45 * sign, y0, fx, y1 + (y0 - y1) * 0.48);
  }
}

function drawGate(g: Graphics, n: RoadSlice, side: -1 | 1, closed: boolean): void {
  const cx = lanePoint(n, side * 0.55);
  const hw = n.half * 0.436;
  const h = n.scale * 86;
  const y = n.y - h;
  g.fillStyle(0x133944, 0.34).fillEllipse(cx, n.y + 1, hw * 2.12, h * 0.35);
  for (const sign of [-1, 1]) {
    const sx = cx + sign * hw;
    g.fillStyle(0x142f40).fillRect(sx - h * 0.062, y - h * 0.62, h * 0.124, h * 1.68);
    g.fillStyle(closed ? 0xff553c : 0x51ffd4).fillTriangle(sx, y - h, sx - h * 0.22, y - h * 0.45, sx + h * 0.22, y - h * 0.45);
  }
  if (!closed) return;
  for (let i = 0; i < 2; i++) {
    g.fillStyle(0x693922).fillRect(cx - hw, y + h * i * 0.5, hw * 2, h * 0.47);
    g.fillStyle(0xb86737).fillRect(cx - hw, y + h * i * 0.5, hw * 2, h * 0.36);
    g.fillStyle(0xf5b35a).fillRect(cx - hw, y + h * i * 0.5, hw * 2, h * 0.057);
  }
  for (let i = -2; i <= 2; i++) {
    const x = cx + i * hw * 0.38;
    g.fillStyle(0xffea91);
    quad(g, x - hw * 0.12, n.y - h * 0.08, x + hw * 0.02, y + h * 0.08,
      x + hw * 0.14, y + h * 0.08, x, n.y - h * 0.08);
  }
}

function drawPortal(g: Graphics, width: number, n: RoadSlice, inside: boolean, snow: boolean): void {
  const top = n.y - n.scale * 476;
  const hw = n.half * 1.12;
  const left = n.cx - hw;
  const right = n.cx + hw;
  if (inside) {
    g.fillStyle(0x192c3c);
    if (top > -120) g.fillRect(-120, -120, width + 240, top + 120);
    if (left > -120) g.fillRect(-120, top - 1, left + 121, n.y - top + 4);
    if (right < width + 120) g.fillRect(right - 1, top - 1, width + 121 - right, n.y - top + 4);
    return;
  }
  const band = n.scale * 81;
  const wall = snow ? 0x6286a0 : 0x8a4a42;
  g.fillStyle(wall);
  for (const side of [-1, 1]) {
    const x = side > 0 ? right : left;
    quad(g, x, n.y, x, top, x + side * band, top - band, x + side * band * 2.1, n.y);
  }
  g.fillRect(left - band, top - band, hw * 2 + band * 2, band);
  g.fillStyle(snow ? 0xe5f5fe : 0xdd8861).fillRect(left - band * 1.1, top - band, hw * 2 + band * 2.2, band * 0.22);
  g.lineStyle(17 * n.scale, 0x192a3d).beginPath().moveTo(left, n.y).lineTo(left, top)
    .lineTo(right, top).lineTo(right, n.y).strokePath();
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      g.fillStyle(i % 2 === 0 ? 0xffbd47 : 0x183847);
      g.fillRect(n.cx + side * (hw + band * 0.4) - band * 0.2, top + i * band, band * 0.4, band);
    }
    g.fillStyle(0x81fdd4);
    const x = n.cx + side * hw * 0.52;
    g.fillTriangle(x - band * 0.34, top - band * 0.67, x + band * 0.34, top - band * 0.67, x, top - band * 0.07);
  }
}

function drawTunnel(g: Graphics, n: RoadSlice, f: RoadSlice): void {
  const a = n.y - n.scale * 476;
  const b = f.y - f.scale * 476;
  g.fillStyle(n.idx % 4 === 0 ? 0x375666 : 0x1f344a);
  quad(g, n.cx - n.half * 1.22, a, n.cx + n.half * 1.22, a,
    f.cx + f.half * 1.22, b, f.cx - f.half * 1.22, b);
  for (const side of [-1, 1]) {
    const x = n.cx + n.half * side * 1.12;
    const end = f.cx + f.half * side * 1.12;
    g.fillStyle(n.idx % 4 === 0 ? 0x527283 : 0x385064);
    quad(g, x, n.y, x, a, end, b, end, f.y);
    g.fillStyle(0xffc44f);
    quad(g, x, n.y - 84 * n.scale, x, n.y - 68 * n.scale, end, f.y - 68 * f.scale, end, f.y - 84 * f.scale);
    if (n.idx % 4 !== 0) continue;
    g.lineStyle(Math.max(1, 12 * n.scale), 0x132a44);
    g.lineBetween(x, n.y, x, a).lineBetween(x, a, n.cx, a);
    const lx = n.cx + n.half * 0.7 * side;
    g.fillStyle(0xffeb95, 0.19).fillEllipse(lx, a, 150 * n.scale, 55 * n.scale);
    g.fillStyle(0xfff9cd).fillRoundedRect(lx - 46 * n.scale, a, 92 * n.scale, 13 * n.scale, 4 * n.scale);
  }
}

function drawRail(g: Graphics, n: RoadSlice, f: RoadSlice, x: number, side: number, bridge: boolean): void {
  const nx = n.cx + n.half * (x + n.split * side);
  const fx = f.cx + f.half * (x + f.split * side);
  const h = bridge ? 64 : 34;
  if (n.idx % 2 === 0) {
    g.fillStyle(bridge ? 0x653931 : 0x233e48).fillRect(nx - 8 * n.scale, n.y - n.scale * (h + 18), 16 * n.scale, n.scale * (h + 20));
  }
  g.fillStyle(bridge ? 0x945139 : 0x135769);
  quad(g, fx, f.y - f.scale * h, nx, n.y - n.scale * h, nx, n.y - n.scale * (h - 18), fx, f.y - f.scale * (h - 18));
  g.lineStyle(Math.max(1, 4 * n.scale), bridge ? 0xffca68 : 0xb9ffed);
  g.lineBetween(fx, f.y - f.scale * h, nx, n.y - n.scale * h);
}

export function drawRoad(g: Graphics, width: number, n: RoadSlice, f: RoadSlice, seg: TrackSegment, state: RaceRenderState, nearest: boolean): void {
  const { biome, id } = state.circuit.preset;
  const fog = n.fog;
  const clear = 1 - fog;
  const alt = Math.floor(n.idx / 3) % 2 === 0;
  const bridge = seg.terrain === 'bridge';
  const ice = seg.terrain === 'ice';
  const tunnel = seg.terrain === 'tunnel';
  const snow = biome.snowing;
  const rawWater = id === 'sunset' ? 0xa9463d : snow ? 0x3c81a9 : 0x30aabe;
  // 勾配に応じた明暗（ランバート風シェーディング）で上り坂と急降下を一目で視認できるようにする。
  const slopeLight = Math.max(-0.16, Math.min(0.16, seg.hill * 0.095));
  const shadeSlope = (c: number) => (slopeLight > 0
    ? blendColor(c, 0xfff8e6, slopeLight)
    : blendColor(c, 0x201c2c, -slopeLight));
  const baseGround = bridge ? rawWater : shadeSlope(alt ? biome.grassLight : biome.grassDark);
  const groundCol = blendColor(baseGround, biome.fog, fog);
  g.fillStyle(groundCol);
  g.fillRect(-120, f.y - 0.3, width + 240, n.y - f.y + 1.5);
  if (bridge) {
    // 橋の下に落ちる水面影と、等間隔の橋脚で高架の立体感を作る
    g.fillStyle(0x0d2636, 0.34 * clear);
    strip(g, n, f, -1.24, 1.24, 0);
    if (n.idx % 5 === 0 && n.scale > 0.08) {
      const pierH = Math.min(260, 175 * n.scale);
      const pierW = Math.max(4, 24 * n.scale);
      for (const side of [-1, 1]) {
        const px = n.cx + side * n.half * 0.96;
        g.fillStyle(blendColor(0x522e27, biome.fog, fog)).fillRect(px - pierW / 2, n.y, pierW, pierH);
        g.fillStyle(blendColor(0x844b38, biome.fog, fog), 0.72).fillRect(px - pierW * 0.15, n.y, pierW * 0.34, pierH);
      }
    }
    g.fillStyle(0xfffdde, 0.27 * clear);
    const dx = width * (0.47 + Math.sin(n.idx * 34 + state.clock * 1.4) * 0.52);
    g.fillEllipse(dx, n.y, n.half * 0.8, 4 * n.scale);
  }
  const rawRoad = shadeSlope(bridge ? (alt ? 0xb97853 : 0xb16c4a)
    : ice ? (alt ? 0x99d6ef : 0x8dcbe9) : alt ? biome.roadLight : biome.roadDark);
  const road = blendColor(rawRoad, biome.fog, fog);
  const curb = blendColor(shadeSlope(alt ? biome.curbA : biome.curbB), biome.fog, fog);
  const rutColor = blendColor(rawRoad, 0x2a1d14, ice ? 0.08 : 0.16);
  const fork = !!seg.fork || f.split > 0;
  const parts = fork ? 2 : 1;
  for (let i = 0; i < parts; i++) {
    const side = fork ? i === 0 ? -1 : 1 : 0;
    const left = side === 1 ? 0.026 : -1;
    const right = side === -1 ? -0.026 : 1;
    if (!bridge && clear > 0.12) {
      g.fillStyle(0x1f1924, 0.18 * clear);
      strip(g, n, f, left - 0.145, right + 0.145, side);
    }
    g.fillStyle(0x462d2d, 0.34 * clear);
    strip(g, n, f, left - 0.089, right + 0.089, side);
    g.fillStyle(curb);
    strip(g, n, f, left - 0.069, right + 0.069, side);
    g.fillStyle(road);
    strip(g, n, f, left, right, side);
    // コーナーに沿った走行ライン（轍）で路面質感と速度感を高める
    if (!bridge && clear > 0.18) {
      const center = (left + right) * 0.5;
      const span = (right - left) * 0.5;
      const shift = Math.max(-0.18, Math.min(0.18, seg.curve * 0.11)) * span;
      const rutW = 0.072 * span;
      g.fillStyle(rutColor, (ice ? 0.18 : 0.24) * clear);
      strip(g, n, f, center + shift - 0.34 * span - rutW, center + shift - 0.34 * span + rutW, side);
      strip(g, n, f, center + shift + 0.34 * span - rutW, center + shift + 0.34 * span + rutW, side);
    }
    // 氷のオーロラ反射・夕陽の路面グレア
    if (ice && clear > 0.15) {
      const glint = Math.sin(n.idx * 0.35 + state.clock * 1.2) * 0.26;
      g.fillStyle(alt ? 0xdffbff : 0x9cf7e4, 0.22 * clear);
      strip(g, n, f, Math.max(left + 0.05, glint - 0.22), Math.min(right - 0.05, glint + 0.22), side);
    } else if (id === 'sunset' && !tunnel && !bridge && clear > 0.2) {
      g.fillStyle(0xffcb78, 0.11 * clear);
      strip(g, n, f, left + 0.18, right - 0.18, side);
    }
    g.fillStyle(blendColor(0xffffff, biome.fog, fog * 0.7), 0.72 * (0.35 + 0.65 * clear));
    strip(g, n, f, left + 0.028, left + 0.043, side);
    strip(g, n, f, right - 0.043, right - 0.028, side);
    if (side && side === seg.fork?.side) {
      g.fillStyle(0x00a199, 0.37 * clear);
      strip(g, n, f, left + 0.07, right - 0.07, side);
    }
  }
  if (bridge) {
    g.lineStyle(Math.max(1, 2.5 * n.scale), 0x71392d, 0.74 * clear);
    g.lineBetween(n.cx - n.half, n.y, n.cx + n.half, n.y);
  } else if (n.idx < 2) {
    for (let i = 0; i < 14; i++) {
      g.fillStyle(blendColor((i + n.idx) % 2 ? 0xfffff8 : 0x193545, biome.fog, fog));
      strip(g, n, f, i / 7 - 1, (i + 1) / 7 - 1, 0);
    }
  } else if (!fork && n.idx % 5 < 2) {
    g.fillStyle(blendColor(0xfff9e4, biome.fog, fog * 0.7), 0.72 * (0.35 + 0.65 * clear));
    strip(g, n, f, -0.012, 0.012, 0);
  }
  if (n.scale > 0.2 && !fork && !bridge) {
    const x = Math.sin(n.idx * 132.8) * 0.9;
    g.fillStyle(ice ? 0xfaffff : snow ? 0x639ac5 : 0x674e2a, (ice ? 0.54 : 0.16) * clear);
    g.fillEllipse(n.cx + n.half * x, n.y, (ice ? 125 : 18) * n.scale, 4 * n.scale);
  }
  if (seg.feature) {
    drawFeature(g, n, f, seg.feature, state.clock, snow, state.phase === 'title' ? state.clock : state.raceTime);
  }
  if (tunnel) {
    g.fillStyle(0x12253d, 0.38);
    strip(g, n, f, -1.12, 1.12, 0);
    if (n.idx % 4 === 0 && n.scale > 0.08) {
      for (const side of [-1, 1]) {
        g.fillStyle(0xfff2b8, 0.18 * clear);
        g.fillEllipse(n.cx + n.half * 0.58 * side, n.y, n.half * 0.56, Math.max(4, 22 * n.scale));
      }
    }
    drawTunnel(g, n, f);
    const inside = nearest;
    if (inside || state.circuit.segments[n.idx - 1]?.terrain !== 'tunnel') {
      drawPortal(g, width, n, inside, snow);
    }
  }
  if (bridge) {
    for (const sign of [-1, 1]) drawRail(g, n, f, 1.079 * sign, sign, true);
  }
  if (seg.fork) {
    if (n.split > 0.01) {
      for (const sign of [-1, 1]) drawRail(g, n, f, 0.028 * sign, sign, false);
    }
    if (n.idx === seg.fork.start) drawGate(g, n, seg.fork.side, seg.fork.openUntil <= state.raceTime);
  }
}
