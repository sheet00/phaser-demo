import Phaser from 'phaser';
import type {
  BananaHazard,
  CoconutProjectile,
  ItemBoxSpot,
  RaceRenderState,
  RacerState,
  RoadPropKind,
} from './types';

interface ProjectedSlice {
  segIdx: number;
  y: number;
  cx: number;
  hw: number;
  scale: number;
}

const DRAW_DISTANCE = 48;

/**
 * OutRun 方式で3コース別バイオーム・ランドマーク遠景・大気霞・3Dアーチゲート・
 * カーブ予告シェブロン看板・ダッシュ板・泥沼・アイテム箱・バナナ・ヤシの実・ライバル象を描画する。
 */
export function renderRaceWorld(
  g: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  state: RaceRenderState,
): void {
  const { circuit, player, rivals } = state;
  const biome = circuit.preset.biome;
  const baseSeg = Math.floor(player.z);
  const fracZ = player.z - baseSeg;
  const seg0Idx = ((baseSeg % circuit.length) + circuit.length) % circuit.length;
  const seg1Idx = (seg0Idx + 1) % circuit.length;
  const seg0 = circuit.segments[seg0Idx];
  const seg1 = circuit.segments[seg1Idx];
  const interpCurve = Phaser.Math.Linear(seg0.curve, seg1.curve, fracZ);
  const interpHill = Phaser.Math.Linear(seg0.hill, seg1.hill, fracZ);

  const horizonY = height * (0.42 + interpHill * 0.06);
  const roadHeight = height - horizonY + 12;

  g.clear();

  // 空グラデーション
  g.fillGradientStyle(biome.skyTop, biome.skyTop, biome.skyBottom, biome.skyBottom, 1);
  g.fillRect(0, 0, width, horizonY + 4);

  // オーロラ＆星（ブリザード・マンモス峰）
  if (biome.auroraAlpha > 0) {
    for (let i = 0; i < 36; i += 1) {
      const sx = (((i * 193.7 - interpCurve * 24) % width) + width) % width;
      const sy = (i * 71.3) % Math.max(40, horizonY * 0.78);
      g.fillStyle(0xffffff, 0.55 + 0.4 * Math.sin(state.clock * 3 + i));
      g.fillCircle(sx, sy, i % 3 === 0 ? 2.2 : 1.2);
    }
    for (let b = 0; b < 2; b += 1) {
      g.lineStyle(22 - b * 6, b === 0 ? 0x34d399 : 0x60a5fa, biome.auroraAlpha * 0.25);
      g.beginPath();
      for (let x = 0; x <= width; x += 36) {
        const y = horizonY * (0.28 + b * 0.16) + Math.sin(x * 0.008 + state.clock + b * 2) * 22;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokePath();
    }
  }

  // 太陽 / 月（多重ハロー）
  const bgShift = -interpCurve * width * 0.08;
  const sunX = width * 0.74 + bgShift * 0.4;
  const sunY = horizonY * (circuit.preset.id === 'sunset' ? 0.72 : 0.42);
  g.fillStyle(biome.celestialHalo, 0.22);
  g.fillCircle(sunX, sunY, 74);
  g.fillStyle(biome.celestialHalo, 0.4);
  g.fillCircle(sunX, sunY, 50);
  g.fillStyle(biome.celestial, 0.96);
  g.fillCircle(sunX, sunY, 28);

  // 流れる雲（パララックス）
  for (let i = 0; i < 4; i += 1) {
    const cx =
      (((width * (0.14 + i * 0.27) + bgShift * 0.8 + Math.sin(state.clock * 0.16 + i) * 20) % (width + 220)) +
        (width + 220)) %
        (width + 220) -
      110;
    const cy = horizonY * (0.22 + (i % 2) * 0.16);
    g.fillStyle(0xffffff, biome.auroraAlpha > 0 ? 0.24 : 0.78);
    g.fillEllipse(cx, cy, 94, 24);
    g.fillEllipse(cx - 28, cy + 6, 54, 18);
    g.fillEllipse(cx + 28, cy + 7, 58, 18);
  }

  // コース別ランドマーク遠景（キリマンジャロ / メサ岩山 / 氷山峰）
  if (circuit.preset.id === 'savanna') {
    const mx = width * 0.26 + bgShift * 0.9;
    g.fillStyle(biome.hillFar, 1);
    g.fillTriangle(mx - 190, horizonY + 8, mx, horizonY - 96, mx + 200, horizonY + 8);
    g.fillStyle(0xffffff, 0.82);
    g.fillTriangle(mx - 42, horizonY - 73, mx, horizonY - 96, mx + 44, horizonY - 73);
  } else if (circuit.preset.id === 'sunset') {
    const mx = width * 0.28 + bgShift * 0.9;
    g.fillStyle(biome.hillFar, 1);
    fillQuad(g, mx - 130, horizonY + 8, mx - 76, horizonY - 72, mx + 76, horizonY - 72, mx + 140, horizonY + 8);
    const mx2 = width * 0.76 + bgShift * 0.7;
    fillQuad(g, mx2 - 90, horizonY + 8, mx2 - 48, horizonY - 52, mx2 + 48, horizonY - 52, mx2 + 95, horizonY + 8);
  } else {
    const mx = width * 0.28 + bgShift * 0.9;
    g.fillStyle(0x94a3b8, 1);
    g.fillTriangle(mx - 140, horizonY + 8, mx - 10, horizonY - 108, mx + 110, horizonY + 8);
    g.fillStyle(0xe2e8f0, 0.92);
    g.fillTriangle(mx - 10, horizonY - 108, mx + 30, horizonY - 40, mx + 110, horizonY + 8);
    const mx2 = width * 0.72 + bgShift * 0.7;
    g.fillStyle(0x94a3b8, 1);
    g.fillTriangle(mx2 - 110, horizonY + 8, mx2 + 12, horizonY - 82, mx2 + 130, horizonY + 8);
  }

  // 遠景の丘
  g.fillStyle(biome.hillFar, 1);
  g.fillEllipse(width * 0.24 + bgShift, horizonY + 12, width * 0.66, 94);
  g.fillEllipse(width * 0.8 + bgShift, horizonY + 14, width * 0.64, 102);
  g.fillStyle(biome.hillNear, 1);
  g.fillEllipse(width * 0.52 + bgShift * 1.4, horizonY + 18, width * 0.72, 74);

  // スライス投影（厳密な連続二重積分で、カーブ通過時も境界で一切カクつかない）
  const slices: ProjectedSlice[] = [];
  const rem = 1 - fracZ;
  let curveSlope = seg0.curve * rem;
  let dx = 0.5 * seg0.curve * rem * rem;
  let hillSlope = seg0.hill * rem;
  let dy = 0.5 * seg0.hill * rem * rem;

  for (let k = 0; k <= DRAW_DISTANCE; k += 1) {
    const segIdx = (((baseSeg + k) % circuit.length) + circuit.length) % circuit.length;
    const dist = Math.max(0.7, k + rem);
    const scale = 1.65 / (dist + 1.15);
    const clampedP = Phaser.Math.Clamp(scale, 0, 1.2);

    const hw = width * (0.025 + clampedP * 0.48);
    const cx = width / 2 - player.x * hw * 0.92 + dx * width * 0.00105;
    const y = horizonY + roadHeight * Math.min(1.05, Math.pow(clampedP, 0.92)) - dy * 0.45;

    slices.push({ segIdx, y, cx, hw, scale: clampedP });

    const nextSeg = circuit.segments[(segIdx + 1) % circuit.length];
    dx += curveSlope + 0.5 * nextSeg.curve;
    curveSlope += nextSeg.curve;
    dy += hillSlope + 0.5 * nextSeg.hill;
    hillSlope += nextSeg.hill;
  }

  // セグメント別ギミック参照マップ
  const boostBySeg = new Map<number, number[]>();
  for (const pad of circuit.boostPads) {
    for (let d = 0; d < 3; d += 1) {
      const s = (pad.segIdx + d) % circuit.length;
      const arr = boostBySeg.get(s);
      if (arr) arr.push(pad.x);
      else boostBySeg.set(s, [pad.x]);
    }
  }
  const mudBySeg = new Map<number, { x: number; radiusX: number }[]>();
  for (const mud of circuit.mudPatches) {
    for (let d = 0; d < 5; d += 1) {
      const s = (mud.segIdx + d) % circuit.length;
      const arr = mudBySeg.get(s);
      if (arr) arr.push({ x: mud.x, radiusX: mud.radiusX });
      else mudBySeg.set(s, [{ x: mud.x, radiusX: mud.radiusX }]);
    }
  }
  const boxesBySeg = new Map<number, ItemBoxSpot[]>();
  for (const box of circuit.itemBoxes) {
    if (box.respawnTimer > 0) continue;
    const arr = boxesBySeg.get(box.segIdx);
    if (arr) arr.push(box);
    else boxesBySeg.set(box.segIdx, [box]);
  }

  // 追尾ヤシの実がロックオン中のライバルIDを算出
  const lockedRivalIds = new Set<string>();
  for (const coco of state.coconuts) {
    let bestId: string | null = null;
    let bestDz = Infinity;
    for (const r of rivals) {
      const dz = r.z - coco.z;
      if (dz > -1.5 && dz < 75 && dz < bestDz) {
        bestDz = dz;
        bestId = r.id;
      }
    }
    if (bestId) lockedRivalIds.add(bestId);
  }

  // 奥から手前へ描画
  for (let k = DRAW_DISTANCE - 1; k >= 0; k -= 1) {
    const far = slices[k + 1];
    const near = slices[k];
    if (near.y <= far.y) continue;

    const segIdx = near.segIdx;
    const alt = Math.floor(segIdx / 2) % 2 === 0;
    const isStartLine = segIdx <= 2;

    // 草原・雪原
    g.fillStyle(alt ? biome.grassLight : biome.grassDark, 1);
    g.fillRect(0, far.y, width, near.y - far.y + 1);

    // 縁石
    const rmbFar = far.hw * 1.14;
    const rmbNear = near.hw * 1.14;
    g.fillStyle(alt ? biome.curbA : biome.curbB, 1);
    fillQuad(g, far.cx - rmbFar, far.y, far.cx + rmbFar, far.y, near.cx + rmbNear, near.y + 1, near.cx - rmbNear, near.y + 1);

    // 路面
    g.fillStyle(alt ? biome.roadLight : biome.roadDark, 1);
    fillQuad(g, far.cx - far.hw, far.y, far.cx + far.hw, far.y, near.cx + near.hw, near.y + 1, near.cx - near.hw, near.y + 1);

    // スタート／ゴールチェッカー
    if (isStartLine) {
      const checks = 8;
      for (let c = 0; c < checks; c += 1) {
        const u0 = -1 + (c / checks) * 2;
        const u1 = -1 + ((c + 1) / checks) * 2;
        const isBlack = (c + segIdx) % 2 === 0;
        g.fillStyle(isBlack ? 0x202124 : 0xffffff, 0.96);
        fillQuad(
          g,
          far.cx + far.hw * u0,
          far.y,
          far.cx + far.hw * u1,
          far.y,
          near.cx + near.hw * u1,
          near.y + 1,
          near.cx + near.hw * u0,
          near.y + 1,
        );
      }
    } else if (alt) {
      const dwFar = Math.max(1.5, far.hw * 0.03);
      const dwNear = Math.max(2, near.hw * 0.03);
      g.fillStyle(0xffffff, 0.44);
      fillQuad(g, far.cx - dwFar, far.y, far.cx + dwFar, far.y, near.cx + dwNear, near.y + 1, near.cx - dwNear, near.y + 1);
    }

    // 泥沼
    const muds = mudBySeg.get(segIdx);
    if (muds) {
      const mudColor = circuit.preset.id === 'blizzard' ? 0x64748b : 0x5d4037;
      for (const m of muds) {
        const u0 = m.x - m.radiusX;
        const u1 = m.x + m.radiusX;
        g.fillStyle(mudColor, 0.84);
        fillQuad(
          g,
          far.cx + far.hw * u0,
          far.y,
          far.cx + far.hw * u1,
          far.y,
          near.cx + near.hw * u1,
          near.y + 1,
          near.cx + near.hw * u0,
          near.y + 1,
        );
      }
    }

    // ダッシュパネル（ネオン流れる矢印床）
    const pads = boostBySeg.get(segIdx);
    if (pads) {
      const rainbowColors = [0xfbbc04, 0xff6d00, 0x38bdf8, 0x34a853];
      const padColor = rainbowColors[Math.floor(state.clock * 14 + segIdx) % rainbowColors.length];
      for (const px of pads) {
        const halfPad = 0.25;
        g.fillStyle(padColor, 0.96);
        fillQuad(
          g,
          far.cx + far.hw * (px - halfPad),
          far.y,
          far.cx + far.hw * (px + halfPad),
          far.y,
          near.cx + near.hw * (px + halfPad),
          near.y + 1,
          near.cx + near.hw * (px - halfPad),
          near.y + 1,
        );
        const midXFar = far.cx + far.hw * px;
        const midXNear = near.cx + near.hw * px;
        g.fillStyle(0xffffff, 0.95);
        g.fillTriangle(midXFar, far.y, midXNear - near.hw * 0.15, near.y, midXNear + near.hw * 0.15, near.y);
      }
    }

    // スタート／ゴール 3D アーチゲート（1周ごとに潜り抜ける快感！）
    if (segIdx === 1 && near.scale > 0.04) {
      drawStartGate(g, near.cx, near.y, near.hw, near.scale, state.clock);
    }

    // 道沿いのプロップ＆カーブ予告シェブロン看板
    const seg = circuit.segments[segIdx];
    if (seg.chevronDir) {
      // 右カーブなら左側（外側）、左カーブなら右側（外側）に反射案内板
      const side = -seg.chevronDir;
      drawChevronSign(g, near.cx + side * near.hw * 1.24, near.y, near.scale, seg.chevronDir, circuit.preset.id === 'blizzard');
    }
    if (seg.propLeft) {
      drawRoadsideProp(g, near.cx - near.hw * 1.56, near.y, near.scale, seg.propLeft);
    }
    if (seg.propRight) {
      drawRoadsideProp(g, near.cx + near.hw * 1.56, near.y, near.scale, seg.propRight);
    }

    // 3D アイテムボックス（大きく鮮やかな虹色キューブ＋「？」）
    const boxes = boxesBySeg.get(segIdx);
    if (boxes) {
      for (const box of boxes) {
        const bx = near.cx + box.x * near.hw * 0.92;
        drawItemBox(g, bx, near.y, near.scale, state.clock + box.id);
      }
    }

    // バナナトラップ（連続補間）
    for (const banana of state.bananas) {
      const dz = getForwardDelta(banana.z, player.z, circuit.length);
      const slot = dz - rem;
      if (slot >= k && slot < k + 1) {
        const f = slot - k;
        const iy = Phaser.Math.Linear(near.y, far.y, f);
        const icx = Phaser.Math.Linear(near.cx, far.cx, f);
        const ihw = Phaser.Math.Linear(near.hw, far.hw, f);
        const iscale = Phaser.Math.Linear(near.scale, far.scale, f);
        drawBananaHazard(g, icx + banana.x * ihw * 0.92, iy, iscale, banana);
      }
    }

    // 追尾ヤシの実（連続補間）
    for (const coco of state.coconuts) {
      const dz = getForwardDelta(coco.z, player.z, circuit.length);
      const slot = dz - rem;
      if (slot >= k && slot < k + 1) {
        const f = slot - k;
        const iy = Phaser.Math.Linear(near.y, far.y, f);
        const icx = Phaser.Math.Linear(near.cx, far.cx, f);
        const ihw = Phaser.Math.Linear(near.hw, far.hw, f);
        const iscale = Phaser.Math.Linear(near.scale, far.scale, f);
        drawCoconutProjectile(g, icx + coco.x * ihw * 0.92, iy, iscale, coco, state.clock);
      }
    }

    // ライバル象（連続補間＋ロックオン照準表示）
    for (const rival of rivals) {
      const dz = getForwardDelta(rival.z, player.z, circuit.length);
      const slot = dz - rem;
      if (slot >= k && slot < k + 1) {
        const f = slot - k;
        const iy = Phaser.Math.Linear(near.y, far.y, f);
        const icx = Phaser.Math.Linear(near.cx, far.cx, f);
        const ihw = Phaser.Math.Linear(near.hw, far.hw, f);
        const iscale = Phaser.Math.Linear(near.scale, far.scale, f);
        drawRivalElephant(
          g,
          icx + rival.x * ihw * 0.92,
          iy,
          iscale,
          rival,
          state.clock,
          lockedRivalIds.has(rival.id),
        );
      }
    }
  }

  // 地平線の大気遠近感（ソフトな霞帯で絵を馴染ませる）
  g.fillGradientStyle(biome.skyBottom, biome.skyBottom, biome.skyBottom, biome.skyBottom, 0.35, 0.35, 0, 0);
  g.fillRect(0, horizonY - 4, width, 34);
}

/**
 * プレイヤー象より手前に重ねるエフェクト（集中線・衝撃波・汎用パーティクル・吹雪）を描画する。
 */
export function renderRaceEffects(
  fx: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  state: RaceRenderState,
): void {
  fx.clear();

  // ターボ or レインボー無敵時のスピード集中線
  if (state.boostTimer > 0 || state.rainbowTimer > 0) {
    const cx = width / 2;
    const cy = height * 0.45;
    const colors = [0xfbbc04, 0x38bdf8, 0xea4335, 0x34a853, 0xc084fc];
    const count = 24;
    for (let i = 0; i < count; i += 1) {
      const col = state.rainbowTimer > 0 ? colors[i % colors.length] : 0xffffff;
      fx.lineStyle(2.6, col, state.rainbowTimer > 0 ? 0.45 : 0.32);
      const angle = (i / count) * Math.PI * 2 + Math.sin(state.clock * 14 + i) * 0.04;
      const inner = Math.min(width, height) * (0.32 + ((i * 29 + Math.floor(state.clock * 32)) % 8) * 0.02);
      const outer = Math.max(width, height) * 0.8;
      fx.lineBetween(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner, cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    }
  }

  // 衝撃波リング
  for (const s of state.shockwaves) {
    const ratio = s.life / s.maxLife;
    const r = Phaser.Math.Linear(s.radius, s.maxRadius, 1 - Math.pow(1 - ratio, 3));
    fx.lineStyle(Math.max(2, 12 * (1 - ratio)), s.color, (1 - ratio) * 0.9);
    fx.strokeCircle(s.x, s.y, r);
  }

  // 汎用パーティクル（着地ダスト・ボックス破片・爆発星・ゴール紙吹雪）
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
      // ゴール紙吹雪
      const w = p.size;
      const h = p.size * (0.4 + Math.abs(Math.cos(p.rot)) * 0.6);
      fx.fillStyle(p.color, Math.min(1, alpha * 1.4));
      fx.fillRect(p.x - w / 2, p.y - h / 2, w, h);
    }
  }

  // 吹雪パーティクル
  if (state.circuit.preset.biome.snowing) {
    for (const p of state.snow) {
      fx.fillStyle(0xffffff, 0.8);
      fx.fillCircle(p.x, p.y, p.size);
    }
  }
}

function getForwardDelta(targetZ: number, playerZ: number, trackLength: number): number {
  const diff = targetZ - playerZ;
  if (diff >= -2 && diff <= DRAW_DISTANCE + 2) return diff;
  return (((targetZ - playerZ) % trackLength) + trackLength) % trackLength;
}

function fillQuad(
  g: Phaser.GameObjects.Graphics,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  x4: number,
  y4: number,
): void {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.lineTo(x3, y3);
  g.lineTo(x4, y4);
  g.closePath();
  g.fillPath();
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
  const gateH = 195 * scale;
  const bannerH = 42 * scale;
  const topY = y - gateH;

  // 左右の柱（紅白ストライプ）
  g.fillStyle(0xffffff, 0.96);
  g.fillRect(cx - pillarX - pillarW / 2, topY, pillarW, gateH);
  g.fillRect(cx + pillarX - pillarW / 2, topY, pillarW, gateH);
  g.fillStyle(0xea4335, 0.95);
  for (let i = 0; i < 4; i += 1) {
    const sy = topY + (i * gateH) / 4;
    g.fillRect(cx - pillarX - pillarW / 2, sy, pillarW, gateH / 8);
    g.fillRect(cx + pillarX - pillarW / 2, sy, pillarW, gateH / 8);
  }

  // 上部横断アーチバナー
  g.fillStyle(0x1a73e8, 0.96);
  g.fillRoundedRect(cx - pillarX - pillarW / 2, topY - bannerH * 0.2, pillarX * 2 + pillarW, bannerH, Math.max(3, 8 * scale));
  g.lineStyle(Math.max(1.5, 3 * scale), 0xfbbc04, 1);
  g.strokeRoundedRect(cx - pillarX - pillarW / 2, topY - bannerH * 0.2, pillarX * 2 + pillarW, bannerH, Math.max(3, 8 * scale));

  // バナー内のチェッカーアクセント＆はためく三角フラッグ
  const flags = 7;
  const flagColors = [0xea4335, 0xfbbc04, 0x34a853, 0x38bdf8];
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
  const s = scale * 1.45;
  // 支柱
  g.fillStyle(0x475569, 1);
  g.fillRect(x - 3 * s, y - 48 * s, 6 * s, 48 * s);
  // 反射看板プレート
  const w = 36 * s;
  const h = 28 * s;
  const bx = x - w / 2;
  const by = y - 62 * s;
  g.fillStyle(isIce ? 0x38bdf8 : 0xfbbc04, 1);
  g.fillRoundedRect(bx, by, w, h, 4 * s);
  g.lineStyle(Math.max(1.5, 2.5 * s), 0x202124, 1);
  g.strokeRoundedRect(bx, by, w, h, 4 * s);
  // シェブロン矢印（> または <）
  g.lineStyle(Math.max(2, 5 * s), isIce ? 0xffffff : 0x202124, 1);
  g.beginPath();
  g.moveTo(x - dir * 6 * s, by + 6 * s);
  g.lineTo(x + dir * 7 * s, by + h / 2);
  g.lineTo(x - dir * 6 * s, by + h - 6 * s);
  g.strokePath();
}

function drawRoadsideProp(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  scale: number,
  kind: RoadPropKind,
): void {
  if (scale < 0.05) return;
  const s = scale * 1.6;
  g.fillStyle(0x000000, 0.16);
  g.fillEllipse(x + 6 * s, y + 2 * s, 52 * s, 10 * s);

  if (kind === 'acacia') {
    g.lineStyle(Math.max(2, 8 * s), 0x5d4037, 1);
    g.lineBetween(x, y, x - 3 * s, y - 54 * s);
    g.fillStyle(0x2e7d32, 1);
    g.fillEllipse(x, y - 66 * s, 94 * s, 26 * s);
    g.fillStyle(0x43a047, 1);
    g.fillEllipse(x - 8 * s, y - 72 * s, 68 * s, 16 * s);
  } else if (kind === 'cactus') {
    g.fillStyle(0x2e7d32, 1);
    g.fillRoundedRect(x - 7 * s, y - 56 * s, 14 * s, 56 * s, 5 * s);
    g.fillRoundedRect(x - 22 * s, y - 40 * s, 16 * s, 9 * s, 4 * s);
    g.fillRoundedRect(x - 22 * s, y - 54 * s, 9 * s, 18 * s, 4 * s);
    g.fillRoundedRect(x + 6 * s, y - 34 * s, 16 * s, 9 * s, 4 * s);
    g.fillRoundedRect(x + 13 * s, y - 48 * s, 9 * s, 20 * s, 4 * s);
  } else if (kind === 'pine') {
    g.fillStyle(0x4e342e, 1);
    g.fillRect(x - 5 * s, y - 20 * s, 10 * s, 20 * s);
    g.fillStyle(0x1b4d3e, 1);
    g.fillTriangle(x - 36 * s, y - 16 * s, x, y - 82 * s, x + 36 * s, y - 16 * s);
    g.fillStyle(0xffffff, 0.92);
    g.fillTriangle(x - 16 * s, y - 52 * s, x, y - 82 * s, x + 16 * s, y - 52 * s);
  } else {
    g.fillStyle(0x616161, 1);
    g.fillEllipse(x, y - 14 * s, 52 * s, 32 * s);
    g.fillStyle(0x8d8d8d, 1);
    g.fillEllipse(x - 6 * s, y - 18 * s, 32 * s, 18 * s);
  }
}

function drawItemBox(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  scale: number,
  phase: number,
): void {
  if (scale < 0.03) return;
  // 道上のアイテムボックスを約5倍スケールで視認性・迫力抜群に描画（至近距離のみ3列が重ならない上限でクランプ）
  const s = Math.min(scale * 5.4, 4.4);
  const bob = Math.sin(phase * 5.2) * 8 * s;
  const cy = y - 28 * s + bob;
  const r = 24 * s;
  const colors = [0x4285f4, 0xea4335, 0xfbbc04, 0x34a853, 0xa855f7];
  const col = colors[Math.floor(phase * 4.5) % colors.length];
  const col2 = colors[(Math.floor(phase * 4.5) + 2) % colors.length];

  // 影と光輪
  g.fillStyle(0x000000, 0.24);
  g.fillEllipse(x, y + 2 * s, 44 * s, 10 * s);
  g.fillStyle(col, 0.28);
  g.fillCircle(x, cy, 31 * s);

  // 立体ひし形クリスタルボックス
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

  // 光沢の上半分
  g.fillStyle(col2, 0.45);
  g.fillTriangle(x, cy - r, x + rw, cy, x - rw, cy);

  g.lineStyle(Math.max(2.5, 3.2 * s), 0xffffff, 0.98);
  g.beginPath();
  g.moveTo(x, cy - r);
  g.lineTo(x + rw, cy);
  g.lineTo(x, cy + r);
  g.lineTo(x - rw, cy);
  g.closePath();
  g.strokePath();

  // はっきり見える大きな白い「？」マーク
  g.lineStyle(Math.max(3, 4.0 * s), 0xffffff, 1);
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
  const s = Math.min(scale * 4.5, 3.6);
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
  const s = Math.min(scale * 4.6, 3.8);
  const cy = y - 20 * s;
  g.fillStyle(0x34a853, 0.38);
  g.fillCircle(x, cy, 24 * s);
  g.fillStyle(0x5d4037, 1);
  g.fillCircle(x, cy, 15 * s);
  g.fillStyle(0x8d6e63, 1);
  g.fillCircle(x + Math.cos(clock * 20) * 4.5 * s, cy - 3 * s, 5.5 * s);
}

function drawRivalElephant(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  scale: number,
  rival: RacerState,
  clock: number,
  isLocked: boolean,
): void {
  if (scale < 0.04) return;
  const s = scale * 1.48;
  const spinning = rival.spinTimer > 0;
  const bounce = Math.abs(Math.sin(clock * 12 + rival.z * 0.3)) * 5 * s;
  const spinWobble = spinning ? Math.sin(clock * 32) * 18 * s : 0;
  const ey = y - 34 * s - bounce;
  const tiltX = rival.steer * 12 * s + spinWobble;

  // 接地影
  g.fillStyle(0x000000, 0.24);
  g.fillEllipse(x, y + 2 * s, 94 * s, 18 * s);

  // 耳
  g.fillStyle(rival.darkColor, 1);
  g.fillEllipse(x - 36 * s + tiltX, ey - 32 * s, 34 * s, 40 * s);
  g.fillEllipse(x + 36 * s + tiltX, ey - 32 * s, 34 * s, 40 * s);

  // 頭
  g.fillStyle(rival.bodyColor, 1);
  g.fillCircle(x + tiltX, ey - 32 * s, 24 * s);

  // 後ろ足
  g.fillStyle(rival.darkColor, 1);
  g.fillRoundedRect(x - 34 * s, ey + 6 * s, 22 * s, 36 * s, 7 * s);
  g.fillRoundedRect(x + 12 * s, ey + 6 * s, 22 * s, 36 * s, 7 * s);

  // 胴体
  g.fillStyle(rival.bodyColor, 1);
  g.fillEllipse(x, ey, 88 * s, 56 * s);

  // 鞍
  g.fillStyle(rival.saddleColor, 1);
  g.fillRoundedRect(x - 24 * s, ey - 28 * s, 48 * s, 20 * s, 6 * s);

  // ライダー
  g.fillStyle(rival.saddleColor, 1);
  g.fillRoundedRect(x - 10 * s + tiltX * 0.6, ey - 50 * s, 20 * s, 24 * s, 5 * s);
  g.fillStyle(0xf59e0b, 1);
  g.fillCircle(x + tiltX * 0.6, ey - 58 * s, 9 * s);

  // スピン中のピヨピヨ星
  if (spinning) {
    g.fillStyle(0xfbbc04, 1);
    for (let i = 0; i < 3; i += 1) {
      const a = clock * 14 + (i * Math.PI * 2) / 3;
      g.fillCircle(x + Math.cos(a) * 26 * s, ey - 68 * s + Math.sin(a) * 7 * s, 4 * s);
    }
  }

  // 追尾ヤシの実のロックオン照準リング
  if (isLocked) {
    const pulse = 1 + Math.sin(clock * 22) * 0.14;
    const rr = 46 * s * pulse;
    g.lineStyle(Math.max(2, 3.5 * s), 0x22c55e, 0.95);
    g.strokeCircle(x, ey - 16 * s, rr);
    g.lineBetween(x - rr * 1.25, ey - 16 * s, x - rr * 0.7, ey - 16 * s);
    g.lineBetween(x + rr * 0.7, ey - 16 * s, x + rr * 1.25, ey - 16 * s);
    g.lineBetween(x, ey - 16 * s - rr * 1.25, x, ey - 16 * s - rr * 0.7);
    g.lineBetween(x, ey - 16 * s + rr * 0.7, x, ey - 16 * s + rr * 1.25);
  }
}

/**
 * 画面右下にちゃんとしたサーキット道路と6頭の位置を示すミニマップを描画する。
 */
export function renderMinimap(
  hud: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  state: RaceRenderState,
): void {
  const mapSize = Math.min(176, Math.max(126, width * 0.165));
  const pad = 16;
  const boxPad = 14;
  const mx = width - mapSize - pad - boxPad;
  const my = height - mapSize - 76 - boxPad;

  hud.fillStyle(state.circuit.preset.biome.mapBg, 0.92);
  hud.fillRoundedRect(mx - boxPad, my - boxPad, mapSize + boxPad * 2, mapSize + boxPad * 2, 16);
  hud.lineStyle(2, 0xffffff, 0.95);
  hud.strokeRoundedRect(mx - boxPad, my - boxPad, mapSize + boxPad * 2, mapSize + boxPad * 2, 16);
  hud.lineStyle(1, 0xbdc1c6, 0.8);
  hud.strokeRoundedRect(mx - boxPad - 1, my - boxPad - 1, mapSize + boxPad * 2 + 2, mapSize + boxPad * 2 + 2, 17);

  const pts = state.circuit.minimap;
  const step = 3;
  const traceTrack = () => {
    hud.beginPath();
    for (let i = 0; i <= pts.length; i += step) {
      const pt = pts[i % pts.length];
      const px = mx + pt.x * mapSize;
      const py = my + pt.y * mapSize;
      if (i === 0) hud.moveTo(px, py);
      else hud.lineTo(px, py);
    }
    hud.closePath();
    hud.strokePath();
  };

  hud.lineStyle(18, 0x1e293b, 0.25);
  traceTrack();
  hud.lineStyle(14, 0xffffff, 0.98);
  traceTrack();
  hud.lineStyle(10, 0x3c4043, 1);
  traceTrack();

  hud.lineStyle(1.6, 0xfef08a, 0.72);
  for (let i = 0; i < pts.length; i += 10) {
    const a = pts[i];
    const b = pts[(i + 5) % pts.length];
    hud.lineBetween(mx + a.x * mapSize, my + a.y * mapSize, mx + b.x * mapSize, my + b.y * mapSize);
  }

  // スタート／ゴールチェッカーバー
  const sp = pts[0];
  const sx = mx + sp.x * mapSize;
  const sy = my + sp.y * mapSize;
  const nx = -Math.sin(sp.angle);
  const ny = Math.cos(sp.angle);
  hud.lineStyle(5, 0xffffff, 1);
  hud.lineBetween(sx - nx * 8, sy - ny * 8, sx + nx * 8, sy + ny * 8);
  hud.lineStyle(3, 0x202124, 1);
  hud.lineBetween(sx - nx * 6, sy - ny * 6, sx - nx * 1, sy - ny * 1);
  hud.lineBetween(sx + nx * 2, sy + ny * 2, sx + nx * 7, sy + ny * 7);

  // ライバルマーカー
  for (const r of state.rivals) {
    const idx = ((Math.floor(r.z) % pts.length) + pts.length) % pts.length;
    const pt = pts[idx];
    const rx = mx + pt.x * mapSize;
    const ry = my + pt.y * mapSize;
    hud.fillStyle(r.saddleColor, 1);
    hud.fillCircle(rx, ry, 4.5);
    hud.lineStyle(1.5, 0xffffff, 1);
    hud.strokeCircle(rx, ry, 4.5);
  }

  // プレイヤー進行方向矢印
  const pIdx = ((Math.floor(state.player.z) % pts.length) + pts.length) % pts.length;
  const pPt = pts[pIdx];
  const px = mx + pPt.x * mapSize;
  const py = my + pPt.y * mapSize;
  const dirX = Math.cos(pPt.angle);
  const dirY = Math.sin(pPt.angle);
  const perpX = -dirY;
  const perpY = dirX;

  const tipX = px + dirX * 9.5;
  const tipY = py + dirY * 9.5;
  const leftX = px - dirX * 6 + perpX * 6.5;
  const leftY = py - dirY * 6 + perpY * 6.5;
  const rightX = px - dirX * 6 - perpX * 6.5;
  const rightY = py - dirY * 6 - perpY * 6.5;

  const arrowColor = state.rainbowTimer > 0 ? 0xa855f7 : state.boostTimer > 0 ? 0xfbbc04 : 0x4285f4;
  hud.fillStyle(arrowColor, 1);
  hud.fillTriangle(tipX, tipY, leftX, leftY, rightX, rightY);
  hud.lineStyle(2, 0xffffff, 1);
  hud.beginPath();
  hud.moveTo(tipX, tipY);
  hud.lineTo(leftX, leftY);
  hud.lineTo(rightX, rightY);
  hud.closePath();
  hud.strokePath();
}
