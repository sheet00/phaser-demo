import type Phaser from 'phaser';
import type { CoursePreset } from './types';
import { wrap } from './raceModel';
import { worldScale } from './projection';

type Graphics = Phaser.GameObjects.Graphics;

export function rainbowTint(clock: number): number {
  const phase = clock * 3.2;
  const channel = (offset: number) => Math.round(177 + Math.sin(phase + offset) * 78);
  return (channel(0) << 16) | (channel(2.094) << 8) | channel(4.189);
}

export function quad(g: Graphics, x1: number, y1: number, x2: number, y2: number,
  x3: number, y3: number, x4: number, y4: number): void {
  g.beginPath().moveTo(x1, y1).lineTo(x2, y2).lineTo(x3, y3).lineTo(x4, y4).closePath().fillPath();
}

function mountain(g: Graphics, x: number, y: number, w: number, h: number, ice: boolean): void {
  const peak = x - w * 0.13;
  const top = y - h;
  g.fillStyle(ice ? 0x7299bb : 0x78a79f);
  g.fillTriangle(x - w, y, peak, top, x + w, y);
  g.fillStyle(ice ? 0x416d97 : 0x648e89);
  g.fillTriangle(peak, top, peak + w * 0.19, y, x + w, y);
  g.fillStyle(ice ? 0xdef7ff : 0xfff4cd);
  g.fillTriangle(peak, top, x - w * 0.5, top + h * 0.42, x + w * 0.28, top + h * 0.36);
  g.fillTriangle(peak, top, peak + w * 0.065, top + h * 0.56, x - w * 0.27, top + h * 0.25);
  if (ice) {
    g.fillStyle(0xabcddd);
    g.fillTriangle(peak, top, x + w * 0.38, top + h * 0.45, x + w * 0.05, top + h * 0.32);
  }
}

function mesa(g: Graphics, x: number, y: number, w: number, h: number, near: boolean): void {
  const top = y - h;
  g.fillStyle(near ? 0x884051 : 0xb55550);
  quad(g, x - w, y, x - w * 0.62, top, x + w * 0.56, top, x + w, y);
  g.fillStyle(near ? 0x663449 : 0x914553);
  quad(g, x - w, y, x - w * 0.62, top, x - w * 0.06, top, x - w * 0.32, y);
  g.fillStyle(0xff9c57, 0.52);
  quad(g, x + w * 0.28, top, x + w * 0.56, top, x + w * 0.9, y - h * 0.22, x + w * 0.43, y - h * 0.22);
  g.fillStyle(near ? 0xb55849 : 0xe17c55);
  g.fillRect(x - w * 0.65, top, w * 1.25, h * 0.055);
  g.fillStyle(0x4b2e43, 0.3);
  g.fillRect(x - w * 0.69, top + h * 0.19, w * 1.33, h * 0.066);
}

function balloon(g: Graphics, x: number, y: number, scale: number): void {
  const s = scale;
  g.lineStyle(1.4 * s, 0x76413a);
  for (const side of [-1, 1]) g.lineBetween(x + side * 11 * s, y + 17 * s, x + side * 4 * s, y + 32 * s);
  g.fillStyle(0xaf4135).fillEllipse(x, y, 39 * s, 45 * s);
  g.fillStyle(0xffbe37).fillEllipse(x, y, 28 * s, 45 * s);
  g.fillStyle(0xff6744).fillEllipse(x, y, 12 * s, 45 * s);
  g.fillStyle(0xffedb3).fillEllipse(x - 5 * s, y - 13 * s, 16 * s, 5 * s);
  g.fillStyle(0x783c30).fillRect(x - 5 * s, y + 30 * s, 10 * s, 7 * s);
}

function aurora(g: Graphics, width: number, height: number, shift: number, t: number): void {
  for (let i = 0; i < 40; i++) {
    const x = wrap(i * 198.13 + shift, width + 160) - 80;
    const y = (i * 93.5) % Math.max(1, height * 0.68);
    g.fillStyle(0xffffff, 0.6 + 0.35 * Math.sin(i + t * 1.9)).fillCircle(x, y, i % 4 ? 1 : 1.8);
  }
  for (let band = 0; band < 3; band++) {
    const color = [0x84f9c5, 0x5ae2f6, 0xbcafff][band];
    g.fillGradientStyle(color, color, color, color, 0, 0, 0.22, 0.22);
    for (let x = -96; x < width + 96; x += 18) {
      const phase = (x + shift) * 0.0064 + band * 0.76 + t * 0.43;
      const bottom = height * (0.28 + band * 0.09 + Math.sin(phase) * 0.12 + Math.cos(phase * 2.9) * 0.06);
      g.fillRect(x, bottom - height * 0.36, 18, height * 0.36);
    }
  }
}

export function drawScenery(g: Graphics, width: number, height: number, horizon: number,
  preset: CoursePreset, heading: number, clock: number): void {
  const { biome, id } = preset;
  const unit = worldScale(width, height);
  const far = Math.sin(heading + 1.5) * width * -0.085;
  const near = Math.sin(heading + 1.5) * width * -0.21;
  const skyWidth = width + 240;
  g.fillStyle(biome.skyTop).fillRect(-120, -120, skyWidth, horizon + 124);
  g.fillGradientStyle(biome.skyTop, biome.skyTop, biome.skyBottom, biome.skyBottom, 1);
  g.fillRect(-120, -40, skyWidth, horizon + 49);
  if (biome.auroraAlpha) aurora(g, width, horizon, far, clock);

  const sx = width * (id === 'sunset' ? 0.65 : 0.77) + far;
  const sy = horizon * (id === 'sunset' ? 0.62 : 0.41);
  const sr = (id === 'sunset' ? 60 : id === 'savanna' ? 38 : 30) * unit;
  g.fillStyle(biome.celestialHalo, 0.14).fillCircle(sx, sy, sr * 2.6);
  g.fillStyle(biome.celestialHalo, 0.3).fillCircle(sx, sy, sr * 1.55);
  g.fillStyle(biome.celestial).fillCircle(sx, sy, sr);
  g.fillStyle(id === 'blizzard' ? 0xeafaff : 0xfff5b8).fillCircle(sx, sy - sr * 0.05, sr * 0.92);
  if (id === 'sunset') {
    g.fillStyle(0xff995b, 0.8);
    for (let i = 0; i < 4; i++) g.fillRect(sx - sr, sy + i * sr * 0.17, sr * 2, sr * (i + 1) * 0.029);
  }

  for (let i = 0; i < 5; i++) {
    const x = wrap(width * (0.16 + i * 0.243) + near * 0.6 + clock * (i + 1) * 1.4, width + 360) - 180;
    const y = horizon * (0.22 + (i % 3) * 0.14);
    const w = unit * (96 + (i % 3) * 33);
    g.fillStyle(id === 'sunset' ? 0xffc185 : 0xffffff, id === 'blizzard' ? 0.16 : 0.73);
    g.fillEllipse(x, y, w, w * 0.166);
    g.fillEllipse(x - w * 0.22, y - w * 0.061, w * 0.34, w * 0.18);
    g.fillEllipse(x + w * 0.08, y - w * 0.084, w * 0.38, w * 0.27);
    g.fillEllipse(x + w * 0.48, y + w * 0.088, w * 0.43, w * 0.04);
  }

  for (let i = -2; i <= 7; i++) {
    const x = width * (0.084 + i * 0.183) + far;
    const h = horizon * (0.23 + 0.19 * Math.abs(Math.sin(i * 7.8)));
    if (id === 'sunset') {
      mesa(g, x, horizon + 12, width * 0.093, h, false);
      if (i % 2) mesa(g, x + width * 0.068, horizon + 28, width * 0.034, h * 1.36, true);
    } else if (id === 'blizzard') mountain(g, x, horizon + 28, width * 0.17, h * 1.6, true);
    else if (i % 3 === 1) mountain(g, x, horizon + 18, width * 0.24, h * 1.25, false);
  }
  for (let i = -2; i <= 6; i++) {
    g.fillStyle(biome.hillFar);
    g.fillEllipse(width * i * 0.27 + near * 0.6, horizon + 10, width * 0.45, horizon * (0.36 + 0.15 * Math.sin(i * 4)));
    g.fillStyle(biome.hillNear);
    g.fillEllipse(width * (i * 0.27 + 0.09) + near, horizon + 23, width * 0.49, horizon * (0.32 + 0.12 * Math.cos(i * 0.6)));
  }
  if (id === 'savanna') {
    balloon(g, width * 0.28 + near + Math.sin(clock * 0.08) * 42, horizon * 0.33 + Math.sin(clock) * 6, unit);
    for (let i = -3; i < 13; i++) {
      const x = width * i * 0.098 + near;
      const y = horizon - unit * (21 + Math.sin(i * 43) * 16);
      const w = unit * (27 + Math.cos(i * 11) * 11);
      g.fillStyle(0x346f58).fillRect(x - 3 * unit, y, 6 * unit, horizon + 28 - y);
      g.fillEllipse(x, y, w * 2, w * 0.59);
      g.fillEllipse(x + w * 0.66, y + w * 0.28, w * 1.5, w * 0.42);
    }
  }
  g.fillStyle(biome.hillNear).fillRect(-120, horizon - 1, skyWidth, height + 120);
}
