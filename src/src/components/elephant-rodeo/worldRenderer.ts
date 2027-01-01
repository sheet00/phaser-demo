import Phaser from 'phaser';
import { distanceOnTrack, rampSurface, segmentAt } from './raceModel';
import { lanePoint, type RoadProjection } from './projection';
import { drawLandmarks } from './landmarks';
import { drawRoad } from './roadRenderer';
import { blendColor, drawScenery, quad, rainbowTint } from './scenery';
import type { BananaHazard, BoulderHazard, CoconutProjectile, RacerState, RaceRenderState, RoadPropKind } from './types';

type Graphics = Phaser.GameObjects.Graphics;
type RoadObject =
  | { distance: number; racer: RacerState }
  | { distance: number; banana: BananaHazard }
  | { distance: number; coconut: CoconutProjectile }
  | { distance: number; boulder: BoulderHazard };

export function renderRaceWorld(g: Graphics, width: number, height: number, state: RaceRenderState,
  road: RoadProjection, reducedMotion: boolean, fg?: Graphics): void {
  const { circuit, player, camera, phase } = state;
  const clock = reducedMotion ? 0 : state.clock;
  road.project(width, height, state);
  const { slices, centerX, footY } = road;
  const co = Math.cos(camera.bank);
  const si = Math.sin(camera.bank);
  const px = centerX * (1 - co) + footY * si;
  const py = footY * (1 - co) - centerX * si + camera.shake * height;
  g.clear().setRotation(camera.bank).setPosition(px, py);
  if (fg) fg.clear().setRotation(camera.bank).setPosition(px, py);
  drawScenery(g, width, height, road.horizon, circuit.preset, road.heading, clock);

  // 同じ区間に並んだ相手も手前の象が前に描かれるよう、描画対象だけを奥行きで整列する。
  const objects: RoadObject[] = [];
  const playerDist = player.z - road.base;
  const at = (z: number) => distanceOnTrack(z, player.z, circuit.length) + playerDist;
  if (phase !== 'title' && phase !== 'finished') {
    for (const racer of state.rivals) {
      if (!racer.finished) objects.push({ distance: at(racer.z), racer });
    }
    for (const banana of state.bananas) objects.push({ distance: at(banana.z), banana });
    for (const coconut of state.coconuts) objects.push({ distance: at(coconut.z), coconut });
    for (const boulder of state.boulders) {
      if (boulder.brokenUntil <= state.raceTime) objects.push({ distance: at(boulder.z), boulder });
    }
  }
  objects.sort((a, b) => a.distance - b.distance);
  let cursor = objects.length - 1;
  const { biome } = circuit.preset;
  const snow = biome.snowing;
  const sunOffset = Math.sin(road.heading + 1.5);
  for (let k = slices.length - 2; k >= 0; k--) {
    const n = slices[k];
    const f = slices[k + 1];
    const seg = circuit.segments[n.idx];
    const occluded = n.y > n.clipY + 2;
    const roadVisible = f.y <= n.clipY + 2;
    const tallVisible = n.y <= n.clipY + 95 * n.scale;
    if (n.y > f.y && roadVisible) drawRoad(g, width, n, f, seg, state, k === 0);
    if (tallVisible && n.y < height * 1.22) drawLandmarks(g, width, n, circuit, clock);
    if (tallVisible && n.idx === 0 && n.y < height * 1.18) drawStartGate(g, n.cx, n.y, n.half, n.scale, clock);
    if (!occluded && !seg.sign && seg.chevronDir && n.y < height * 1.18) {
      const side = -seg.chevronDir;
      const edge = seg.terrain === 'tunnel' ? 1.01 : 1.18;
      drawChevronSign(g, lanePoint(n, side * edge), n.y, n.scale, seg.chevronDir, snow);
    }
    if (tallVisible && !seg.sign && seg.terrain !== 'bridge' && seg.terrain !== 'tunnel' && n.y < height * 1.22) {
      if (seg.propLeft) drawRoadsideProp(g, lanePoint(n, -1.49), n.y, n.scale, seg.propLeft, snow, n.idx, n.fog, biome.fog, sunOffset);
      if (seg.propRight) drawRoadsideProp(g, lanePoint(n, 1.49), n.y, n.scale, seg.propRight, snow, n.idx, n.fog, biome.fog, sunOffset);
      if (!occluded && n.idx % 8 === 0) drawBunting(g, lanePoint(n, n.idx % 16 ? -1.29 : 1.29), n.y, n.scale, clock, n.idx);
    }
    if (!occluded && seg.boxes && n.y <= height * 1.05) {
      for (const box of seg.boxes) {
        if (box.respawnTimer <= 0) drawItemBox(g, lanePoint(n, box.x), n.y, n.scale, clock + box.id);
      }
    }
    while (cursor >= 0 && objects[cursor].distance >= k) {
      const obj = objects[cursor--];
      const t = obj.distance - k;
      if (t >= 1) continue;
      const y = n.y + (f.y - n.y) * t;
      if (y > height * 1.1) continue;
      const clipY = n.clipY + (f.clipY - n.clipY) * t;
      const scale = n.scale + (f.scale - n.scale) * t;
      const fog = n.fog + (f.fog - n.fog) * t;
      const lane = 'racer' in obj ? obj.racer.x : 'banana' in obj ? obj.banana.x : 'coconut' in obj ? obj.coconut.x : obj.boulder.x;
      const x = lanePoint(n, lane) * (1 - t) + lanePoint(f, lane) * t;
      if (x < -200 * scale || x > width + 200 * scale) continue;
      // プレイヤーより手前（カメラ側）にある対象は前景レイヤーに描き、追い抜きや追尾弾の前後関係を保つ。
      const target = fg && (phase === 'countdown' || phase === 'racing') && obj.distance < playerDist - 0.15 ? fg : g;
      if ('banana' in obj && y <= clipY + 6) drawBananaHazard(target, x, y, scale, obj.banana);
      if ('coconut' in obj && y <= clipY + 24 * scale) drawCoconutProjectile(target, x, y, scale, obj.coconut, clock);
      if ('boulder' in obj && y <= clipY + 62 * scale) {
        drawBoulderHazard(target, x, y, scale, obj.boulder, clock, fog, biome.fog, sunOffset);
      }
      if ('racer' in obj && y <= clipY + 85 * scale) {
        const locked = state.coconuts.some(c => c.ownerId === player.id && c.targetId === obj.racer.id);
        const inTunnel = segmentAt(circuit, obj.racer.z).terrain === 'tunnel';
        drawRivalElephant(target, x, y, scale, obj.racer, clock, locked, rampSurface(circuit, obj.racer), fog, biome.fog, inTunnel, sunOffset);
      }
    }
  }
}

function drawBunting(g: Graphics, x: number, y: number, scale: number, clock: number, index: number): void {
  const t = y - 156 * scale;
  const flutter = Math.sin(clock * 5.6 + index) * 9 * scale;
  g.fillStyle(0x1b3f4e).fillRect(x - 3 * scale, t, 6 * scale, 156 * scale);
  g.fillStyle(index % 3 ? 0xffbb2b : 0x11aea1).fillTriangle(x, t, x + 80 * scale, t + 27 * scale + flutter, x, t + 54 * scale);
  g.fillStyle(0xfff4ca).fillTriangle(x + 8 * scale, t + 14 * scale, x + 41 * scale, t + 25 * scale + flutter * 0.5, x + 8 * scale, t + 35 * scale);
}

export function renderRaceEffects(
  fx: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  state: RaceRenderState,
  reducedMotion: boolean,
): void {
  fx.clear();

  if (!reducedMotion && (state.player.boostTimer > 0 || state.player.rainbowTimer > 0 || state.player.chargeTimer > 0)) {
    const cx = width / 2;
    const cy = height * 0.45;
    const colors = [0xfbbc04, 0x38bdf8, 0xea4335, 0x34a853, 0xc084fc];
    const count = 18;
    for (let i = 0; i < count; i += 1) {
      const col = state.player.rainbowTimer > 0 ? colors[i % colors.length] : 0xffffff;
      fx.lineStyle(2.6, col, state.player.rainbowTimer > 0 ? 0.32 : 0.2);
      const angle = (i / count) * Math.PI * 2 + Math.sin(state.clock * 14 + i) * 0.04;
      const inner = Math.min(width, height) * (0.42 + ((i * 29 + Math.floor(state.clock * 32)) % 8) * 0.02);
      const outer = Math.max(width, height) * 0.8;
      fx.lineBetween(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner, cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    }
  }

  for (const s of state.shockwaves) {
    const ratio = s.life / s.maxLife;
    const r = Phaser.Math.Linear(s.radius, s.maxRadius, 1 - Math.pow(1 - ratio, 3));
    fx.lineStyle(Math.max(2, 12 * (1 - ratio)), s.color, (1 - ratio) * 0.9);
    fx.strokeCircle(s.x, s.y, r);
  }

  for (const p of state.particles) {
    const alpha = Phaser.Math.Clamp(1 - p.life / p.maxLife, 0, 1);
    if (p.shape === 'circle') {
      fx.fillStyle(p.color, alpha * 0.72);
      fx.fillCircle(p.x, p.y, p.size * (1 + (1 - alpha) * 0.5));
    } else if (p.shape === 'shard') {
      const c = Math.cos(p.rot);
      const s = Math.sin(p.rot);
      const r = p.size;
      fx.fillStyle(p.color, alpha * 0.95);
      fx.fillTriangle(
        p.x + c * r,
        p.y + s * r,
        p.x - s * r * 0.7,
        p.y + c * r * 0.7,
        p.x - c * r * 0.8,
        p.y - s * r * 0.8,
      );
    } else {
      const w = p.size;
      const h = p.size * (0.4 + Math.abs(Math.cos(p.rot)) * 0.6);
      fx.fillStyle(p.color, Math.min(1, alpha * 1.4));
      fx.fillRect(p.x - w / 2, p.y - h / 2, w, h);
    }
  }

  if (!reducedMotion && state.player.draftTime > 0.25) {
    const ratio = Phaser.Math.Clamp((state.player.draftTime - 0.25) / 0.9, 0, 1);
    const cx = width / 2;
    const cy = height * 0.48;
    for (let i = 0; i < 8; i++) {
      const phase = (state.clock * 4.5 + i * 0.23) % 1;
      const side = i % 2 ? 1 : -1;
      const x0 = cx + side * (55 + (i % 4) * 32) * (0.5 + phase * 1.1);
      const y0 = cy + (phase - 0.2) * height * 0.38;
      fx.lineStyle(2.2, 0xbef8ff, (1 - phase) * ratio * 0.55);
      fx.lineBetween(x0, y0, x0 + side * 26, y0 + 54);
    }
  }

  if (!reducedMotion && state.screenFlash > 0) {
    const alpha = Math.min(0.45, state.screenFlash);
    const edge = Math.min(width, height) * 0.085;
    fx.fillStyle(state.flashColor, alpha * 0.48);
    fx.fillRect(0, 0, width, edge);
    fx.fillRect(0, height - edge, width, edge);
    fx.fillRect(0, edge, edge, height - edge * 2);
    fx.fillRect(width - edge, edge, edge, height - edge * 2);
  }

  if (!reducedMotion && segmentAt(state.circuit, state.player.z).terrain !== 'tunnel') {
    const seg = segmentAt(state.circuit, state.player.z);
    if (seg.wind) {
      const dir = seg.wind;
      for (let i = 0; i < 14; i++) {
        const phase = ((state.clock * 2.4 + i * 0.17) % 1);
        const x0 = dir > 0 ? phase * (width + 260) - 130 : width + 130 - phase * (width + 260);
        const y0 = ((i * 97) % Math.max(1, height * 0.78)) + height * 0.08;
        fx.lineStyle(2.4, 0xdff6ff, 0.36 * (1 - Math.abs(phase - 0.5)));
        fx.lineBetween(x0, y0, x0 - dir * 135, y0 + 18);
      }
    }
    const courseId = state.circuit.preset.id;
    const color = courseId === 'blizzard' ? 0xffffff : courseId === 'sunset' ? 0xffc682 : 0xfff4c2;
    const alpha = courseId === 'blizzard' ? 0.8 : courseId === 'sunset' ? 0.42 : 0.48;
    for (const p of state.snow) {
      fx.fillStyle(color, alpha);
      if (courseId === 'sunset') fx.fillEllipse(p.x, p.y, p.size * 2.8, p.size * 0.9);
      else fx.fillCircle(p.x, p.y, p.size);
    }
  }
}

function drawStartGate(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  y: number,
  hw: number,
  scale: number,
  clock: number,
): void {
  const pillarX = hw * 1.18;
  const pillarW = Math.max(4, 18 * scale);
  const gateH = 386 * scale;
  const bannerH = 57 * scale;
  const topY = y - gateH;

  g.fillStyle(0xffffff, 0.96);
  g.fillRect(cx - pillarX - pillarW / 2, topY, pillarW, gateH);
  g.fillRect(cx + pillarX - pillarW / 2, topY, pillarW, gateH);
  g.fillStyle(0xef5547, 0.95);
  for (let i = 0; i < 4; i += 1) {
    const sy = topY + (i * gateH) / 4;
    g.fillRect(cx - pillarX - pillarW / 2, sy, pillarW, gateH / 8);
    g.fillRect(cx + pillarX - pillarW / 2, sy, pillarW, gateH / 8);
  }

  g.fillStyle(0x105668, 0.96);
  g.fillRoundedRect(cx - pillarX - pillarW / 2, topY - bannerH * 0.2, pillarX * 2 + pillarW, bannerH, Math.max(3, 8 * scale));
  g.lineStyle(Math.max(1.5, 3 * scale), 0xfbbc04, 1);
  g.strokeRoundedRect(cx - pillarX - pillarW / 2, topY - bannerH * 0.2, pillarX * 2 + pillarW, bannerH, Math.max(3, 8 * scale));

  const flags = 7;
  const flagColors = [0xef5547, 0xfbbc04, 0x34a853, 0x38bdf8];
  const span = pillarX * 1.9;
  for (let i = 0; i < flags; i += 1) {
    const fx = cx - span / 2 + ((i + 0.5) / flags) * span;
    const flutter = Math.sin(clock * 10 + i) * 5 * scale;
    g.fillStyle(flagColors[i % flagColors.length], 0.95);
    g.fillTriangle(
      fx - 12 * scale,
      topY + bannerH * 0.8,
      fx + 12 * scale,
      topY + bannerH * 0.8,
      fx + flutter,
      topY + bannerH * 0.8 + 20 * scale,
    );
  }
}

function drawChevronSign(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  scale: number,
  dir: -1 | 1,
  isIce: boolean,
): void {
  if (scale < 0.05) return;
  const s = scale * 2.2;
  g.fillStyle(0x475569, 1);
  g.fillRect(x - 3 * s, y - 48 * s, 6 * s, 48 * s);
  const w = 36 * s;
  const h = 28 * s;
  const bx = x - w / 2;
  const by = y - 62 * s;
  g.fillStyle(isIce ? 0x38bdf8 : 0xfbbc04, 1);
  g.fillRoundedRect(bx, by, w, h, 4 * s);
  g.lineStyle(Math.max(1.5, 2.5 * s), 0x202124, 1);
  g.strokeRoundedRect(bx, by, w, h, 4 * s);
  g.lineStyle(Math.max(2, 5 * s), isIce ? 0xffffff : 0x202124, 1);
  g.beginPath();
  g.moveTo(x - dir * 6 * s, by + 6 * s);
  g.lineTo(x + dir * 7 * s, by + h / 2);
  g.lineTo(x - dir * 6 * s, by + h - 6 * s);
  g.strokePath();
}

function drawRoadsideProp(g: Graphics, x: number, y: number, scale: number,
  kind: RoadPropKind, snow: boolean, index: number, fog: number, fogColor: number, sunOffset: number): void {
  if (scale < 0.052) return;
  const s = scale * (2.11 + (index % 7) * 0.087);
  const tint = (color: number) => blendColor(color, fogColor, fog * 0.78);
  g.save().translateCanvas(x, y).scaleCanvas(s, s);
  g.fillStyle(0x142b35, 0.2 * (1 - fog * 0.8)).fillEllipse(-14 - sunOffset * 12, 2, 88, 13, 12);
  if (kind === 'acacia') {
    g.fillStyle(tint(0x5c4231));
    quad(g, -8, 0, -7, -55, 0, -55, 6, 0);
    g.lineStyle(5.5, tint(0x5c4231)).beginPath().moveTo(-26, -57).lineTo(-3, -34).lineTo(29, -62).strokePath();
    g.lineStyle(2.7, tint(0xa47343)).lineBetween(2, -3, -2, -31);
    g.fillStyle(tint(0x215348)).fillEllipse(-2, -63, 112, 28, 14);
    g.fillStyle(tint(0x437956)).fillEllipse(-7, -72, 96, 26, 14);
    g.fillStyle(tint(0x729c49)).fillEllipse(20, -72, 61, 24, 12);
    g.fillStyle(tint(0x96b746)).fillEllipse(3, -82, 68, 15, 12);
    g.fillStyle(0xffe378, 0.36 * (1 - fog)).fillEllipse(15, -85, 40, 8, 10);
    g.fillStyle(tint(0x356846)).fillEllipse(-39, -54, 54, 19, 12);
  } else if (kind === 'cactus') {
    g.fillStyle(tint(0x23594c)).fillRoundedRect(-9, -66, 18, 66, 8);
    g.fillStyle(tint(0x418362)).fillRoundedRect(-5, -66, 13, 65, 6);
    for (const side of [-1, 1]) {
      const cy = side === -1 ? -46 : -35;
      g.lineStyle(11, tint(0x2c7055)).beginPath().moveTo(0, cy + 15).lineTo(side * 21, cy + 12).lineTo(side * 21, cy - 9).strokePath();
      g.fillStyle(tint(0x478b65)).fillCircle(side * 21, cy - 9, 5.5);
    }
    g.fillStyle(tint(0xf66845)).fillEllipse(0, -66, 16, 8);
    g.fillStyle(tint(0xffbf45)).fillCircle(0, -70, 4);
    g.lineStyle(1.5, tint(0xcfd766)).lineBetween(4, -53, 4, -8);
  } else if (kind === 'pine') {
    g.fillStyle(tint(0x443943)).fillRect(-6, -24, 12, 24);
    for (let i = 0; i < 3; i++) {
      const bottom = -14 - 22 * i;
      const radius = 40 - 8 * i;
      g.fillStyle(tint(0x214858)).fillTriangle(-radius, bottom, 0, bottom - 49, radius, bottom);
      g.fillStyle(tint(0x9dc7e2)).fillTriangle(-radius + 2, bottom - 6, 0, bottom - 53, radius - 2, bottom - 6);
      g.fillStyle(tint(0xf2fbff)).fillTriangle(-radius * 0.3, bottom - 6, 0, bottom - 53, radius - 2, bottom - 6);
    }
  } else {
    g.fillStyle(tint(snow ? 0x51738c : 0x884a3b));
    quad(g, -31, 0, -22, -25, 8, -39, 28, 0);
    g.fillStyle(tint(snow ? 0xa6c7dc : 0xd3804a));
    quad(g, -5, -2, 8, -39, 24, -27, 32, -2);
    g.fillStyle(tint(snow ? 0xebf8ff : 0xf0a467));
    quad(g, -23, -24, 8, -39, 23, -27, 3, -18);
    g.fillStyle(tint(snow ? 0x709dbf : 0x99472d)).fillEllipse(-29, -4, 24, 13, 10);
  }
  g.restore();
}

function drawItemBox(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  scale: number,
  phase: number,
): void {
  if (scale < 0.03) return;
  const s = Math.min(scale * 2.65, 3.2);
  const bob = Math.sin(phase * 5.2) * 8 * s;
  const cy = y - 28 * s + bob;
  const r = 24 * s;
  const colors = [0x4285f4, 0xef5547, 0xfbbc04, 0x34a853, 0xa855f7];
  const col = colors[Math.floor(phase * 4.5) % colors.length];
  const col2 = colors[(Math.floor(phase * 4.5) + 2) % colors.length];

  g.fillStyle(0x000000, 0.24);
  g.fillEllipse(x, y + 2 * s, 44 * s, 10 * s);
  g.fillStyle(col, 0.28);
  g.fillCircle(x, cy, 31 * s);

  const spinW = Math.max(0.62, Math.abs(Math.cos(phase * 2.2)));
  const rw = r * spinW;
  g.fillStyle(col, 0.9);
  g.beginPath();
  g.moveTo(x, cy - r);
  g.lineTo(x + rw, cy);
  g.lineTo(x, cy + r);
  g.lineTo(x - rw, cy);
  g.closePath();
  g.fillPath();

  g.fillStyle(col2, 0.45);
  g.fillTriangle(x, cy - r, x + rw, cy, x - rw, cy);

  g.lineStyle(Math.max(1, 3.2 * s), 0xffffff, 0.98);
  g.beginPath();
  g.moveTo(x, cy - r);
  g.lineTo(x + rw, cy);
  g.lineTo(x, cy + r);
  g.lineTo(x - rw, cy);
  g.closePath();
  g.strokePath();

  g.lineStyle(Math.max(1, 4.0 * s), 0xffffff, 1);
  g.beginPath();
  g.arc(x, cy - 6 * s, 6.2 * s, Phaser.Math.DegToRad(200), Phaser.Math.DegToRad(40), false);
  g.lineTo(x, cy + 3 * s);
  g.strokePath();
  g.fillStyle(0xffffff, 1);
  g.fillCircle(x, cy + 10 * s, 2.8 * s);
}

function drawBananaHazard(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  scale: number,
  _banana: BananaHazard,
): void {
  if (scale < 0.03) return;
  const s = Math.min(scale * 2.2, 2.8);
  g.fillStyle(0x000000, 0.24);
  g.fillEllipse(x, y + 2 * s, 36 * s, 9 * s);
  g.fillStyle(0xfbbc04, 1);
  g.fillTriangle(x, y - 26 * s, x - 19 * s, y, x + 19 * s, y);
  g.fillStyle(0xfef08a, 1);
  g.fillTriangle(x, y - 22 * s, x - 8 * s, y - 2 * s, x + 8 * s, y - 2 * s);
  g.fillStyle(0x5d4037, 1);
  g.fillCircle(x, y - 26 * s, 3.6 * s);
}

function drawCoconutProjectile(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  scale: number,
  _coco: CoconutProjectile,
  clock: number,
): void {
  if (scale < 0.03) return;
  const s = Math.min(scale * 2.1, 2.7);
  const cy = y - 20 * s;
  g.fillStyle(0x34a853, 0.38);
  g.fillCircle(x, cy, 24 * s);
  g.fillStyle(0x5d4037, 1);
  g.fillCircle(x, cy, 15 * s);
  g.fillStyle(0x8d6e63, 1);
  g.fillCircle(x + Math.cos(clock * 20) * 4.5 * s, cy - 3 * s, 5.5 * s);
}

function drawBoulderHazard(
  g: Graphics,
  x: number,
  y: number,
  scale: number,
  boulder: BoulderHazard,
  clock: number,
  fog: number,
  fogColor: number,
  sunOffset: number,
): void {
  if (scale < 0.035) return;
  const s = scale * 2.05;
  const r = 34 * s;
  const cy = y - r * 0.92;
  const roll = clock * 7 + boulder.id * 1.9;
  const tone = (c: number) => blendColor(c, fogColor, fog * 0.72);
  g.fillStyle(0x1f1412, 0.32 * (1 - fog * 0.7)).fillEllipse(x - sunOffset * 12 * s, y + 3 * s, r * 2.35, r * 0.56);
  g.fillStyle(tone(0x5b3027)).fillCircle(x, cy, r);
  g.fillStyle(tone(0x8b4a36)).fillCircle(x - r * 0.08, cy - r * 0.08, r * 0.88);
  g.fillStyle(tone(0xca784a)).fillEllipse(x - r * 0.2, cy - r * 0.3, r * 0.92, r * 0.55);
  // 転がり感を出す回転する岩の稜線・くぼみ
  for (let i = 0; i < 3; i++) {
    const a = roll + i * 2.09;
    g.fillStyle(tone(0x47231e), 0.75).fillCircle(x + Math.cos(a) * r * 0.48, cy + Math.sin(a) * r * 0.42, r * 0.2);
  }
  g.fillStyle(0xffc996, 0.38 * (1 - fog)).fillCircle(x - r * 0.28, cy - r * 0.34, r * 0.16);
}

function drawRivalElephant(g: Graphics, x: number, y: number, scale: number,
  r: RacerState, clock: number, locked: boolean, surface: number,
  fog: number, fogColor: number, inTunnel: boolean, sunOffset: number): void {
  const mammoth = r.weight > 1.2;
  const s = scale * (mammoth ? 1.87 : 1.73);
  const flying = r.altitude > 0;
  const steps = Math.sin(r.stride);
  const bob = flying ? 0 : Math.abs(steps) * 4;
  const tilt = r.steer * 11 + r.driftDir * 7 + (r.spinTimer ? Math.sin(clock * 26) * 22 : 0);
  const skirt = 36 + (r.gliding ? 18 : 0) + Math.sin(clock * 9 + r.z * 0.06) * 2;
  const power = r.chargeTimer || r.rainbowTimer || r.boostTimer;
  const haze = inTunnel ? 0 : fog * 0.68;
  const tone = (c: number) => blendColor(c, fogColor, haze);
  const rawColor = r.rainbowTimer ? rainbowTint(clock)
    : r.chargeTimer ? 0xffc443 : r.saddleColor;
  const color = tone(rawColor);
  const bodyColor = tone(r.bodyColor);
  const darkColor = tone(r.darkColor);
  g.fillStyle(0x132233, (flying ? 0.15 : 0.28) * (1 - fog * 0.7))
    .fillEllipse(x - sunOffset * 10 * s, y - surface * scale, 99 * s, 17 * s, 14);
  g.save().translateCanvas(x, y - Math.max(r.altitude, surface) * scale).scaleCanvas(s, s);
  if (power || r.driftCharge > 1) {
    const spark = power ? 0xffd148 : r.driftCharge > 2 ? 0xff892c : 0x74fcff;
    for (const side of [-1, 1]) {
      g.fillStyle(spark, 0.65).fillTriangle(side * 17, -10, side * 42, -9, side * 43 - tilt, 12 + Math.sin(clock * 36) * 8);
      g.fillStyle(0xfffcdd, 0.95).fillTriangle(side * 20, -9, side * 34, -8, side * 37 - tilt, 7);
    }
  }
  if (r.shieldTimer || r.hitProtection || r.rainbowTimer || r.chargeTimer) {
    g.fillStyle(color, 0.17).fillCircle(0, -41, 67);
    g.lineStyle(2.6, r.shieldTimer ? 0x87f5ff : color, 0.8).strokeCircle(0, -41, 67);
  }
  const ey = -39 - bob;
  if (r.sprayTimer > 0) {
    for (let i = -2; i <= 2; i++) {
      const t = (clock * 5 + i * 0.17 + 3) % 1;
      g.lineStyle(4.5, 0x59daff, 0.83).lineBetween(tilt, ey - 38, tilt + i * 24 * t, ey - 45 - t * 52);
      g.fillStyle(0xd1ffff).fillCircle(tilt + i * 24 * t, ey - 45 - t * 52, 6 * (1 - t));
    }
  }
  for (const side of [-1, 1]) {
    const footX = side * 22 - tilt * 0.27;
    const top = ey + 4 - (flying ? 10 : Math.max(0, steps * side * 8));
    g.fillStyle(darkColor).fillRoundedRect(footX - 11, top, 22, 39, 7);
    g.fillStyle(bodyColor).fillRoundedRect(footX - 8, top + 2, 16, 32, 5);
    g.fillStyle(0xf8d5c2, 0.5).fillEllipse(footX, top + 33, 15, 5, 8);
    g.fillStyle(darkColor).fillEllipse(skirt * side + tilt, ey - 27, r.gliding ? 60 : 37, 44, 12);
    g.fillStyle(bodyColor).fillEllipse((skirt - 1) * side + tilt, ey - 29, r.gliding ? 54 : 31, 37, 12);
    if (mammoth) g.fillStyle(tone(0xffe6bc)).fillTriangle(tilt + side * 44, ey - 39, tilt + side * 51, ey - 26, tilt + side * 62, ey - 59);
  }
  g.fillStyle(darkColor).fillCircle(tilt, ey - 26, 29);
  g.fillStyle(bodyColor).fillCircle(tilt, ey - 28, 26);
  g.fillStyle(darkColor).fillEllipse(0, ey, 91, 63, 18);
  g.fillStyle(bodyColor).fillEllipse(0, ey - 3, 84, 59, 18);
  g.fillStyle(0xffedd4, 0.26 * (1 - haze)).fillEllipse(-7, ey - 14, 58, 20, 12);
  g.lineStyle(3, darkColor).lineBetween(0, ey + 7, steps * 8 - tilt, ey + 33);
  g.fillStyle(darkColor).fillCircle(steps * 8 - tilt, ey + 33, 3.5);
  g.fillStyle(tone(0xffcb60)).fillRoundedRect(-26, ey - 29, 52, 23, 5);
  g.fillStyle(color).fillRoundedRect(-24, ey - 29, 48, 19, 5);
  g.fillStyle(tone(0x1a3048)).fillRoundedRect(-12 + tilt * 0.62, ey - 53, 24, 30, 7);
  g.fillStyle(color).fillRoundedRect(-10 + tilt * 0.62, ey - 52, 20, 24, 5);
  g.fillStyle(tone(0xfff8d6)).fillEllipse(tilt * 0.62, ey - 58, 25, 20, 12);
  g.fillStyle(color).fillRoundedRect(tilt * 0.62 - 16, ey - 61, 32, 5, 2);
  if (inTunnel) {
    const lamp = Math.max(0, Math.cos(((r.z % 4) / 4) * Math.PI * 2));
    g.fillStyle(0x0c1c30, 0.24).fillEllipse(0, ey - 14, 118, 92, 16);
    if (lamp > 0.1) g.fillStyle(0xfff1b8, lamp * 0.24).fillEllipse(tilt * 0.4, ey - 42, 68, 34, 12);
  }
  if (r.spinTimer) {
    g.fillStyle(0xffdb47);
    for (let i = 0; i < 3; i++) {
      const a = clock * 14 + i * Math.PI * 2 / 3;
      g.fillCircle(Math.cos(a) * 29, ey - 74 + Math.sin(a) * 8, 4.5);
    }
  }
  if (r.intent) {
    const radius = 15 + Math.sin(clock * 20) * 2;
    const signal = r.intent === 'water' ? 0x5be8fc : 0xff9a47;
    g.fillStyle(0x102e42).fillCircle(0, ey - 98, radius + 2);
    g.fillStyle(signal).fillCircle(0, ey - 98, radius);
    g.fillStyle(0x102e42).fillRoundedRect(-2.6, ey - 109, 5.2, 13, 2);
    g.fillCircle(0, ey - 90, 2.9);
  }
  if (locked) {
    const rr = 57 + Math.sin(clock * 19) * 5;
    g.lineStyle(3.3, 0x9eff69).strokeCircle(0, ey - 12, rr);
    for (const side of [-1, 1]) g.lineBetween(side * rr * 1.34, ey - 12, side * rr * 0.75, ey - 12);
  }
  g.restore();
}
