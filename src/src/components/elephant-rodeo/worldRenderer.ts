import Phaser from 'phaser';
import type { RaceRenderState, RacerState } from './types';

interface ProjectedSlice {
  segIdx: number;
  y: number;
  cx: number;
  hw: number;
  scale: number;
}

const DRAW_DISTANCE = 48; // 奥に何セグメント先まで描画するか

/**
 * OutRun 方式で周回3Dコース・スタートチェッカー・道沿いの木岩・ライバル象を描画する。
 */
export function renderRaceWorld(
  g: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  state: RaceRenderState,
): void {
  const { circuit, player, rivals } = state;
  const baseSeg = Math.floor(player.z);
  const fracZ = player.z - baseSeg;
  const currentSeg = circuit.segments[((baseSeg % circuit.length) + circuit.length) % circuit.length];

  const horizonY = height * (0.42 + currentSeg.hill * 0.06);
  const roadHeight = height - horizonY + 12;

  g.clear();

  // 空（爽やかなサバンナ晴天グラデーション）
  g.fillGradientStyle(0x3b82f6, 0x3b82f6, 0xdbeafe, 0xdbeafe, 1);
  g.fillRect(0, 0, width, horizonY + 4);

  // 遠景の丘（現在のカーブに合わせてわずかに横スクロール）
  const bgShift = -currentSeg.curve * width * 0.08;
  g.fillStyle(0x86c5a3, 1);
  g.fillEllipse(width * 0.25 + bgShift, horizonY + 12, width * 0.65, 92);
  g.fillEllipse(width * 0.8 + bgShift, horizonY + 14, width * 0.62, 102);
  g.fillStyle(0x5cad7a, 1);
  g.fillEllipse(width * 0.52 + bgShift * 1.4, horizonY + 18, width * 0.72, 74);

  // 各スライス（手前 k=0 → 奥 k=DRAW_DISTANCE）の透視座標を事前計算
  const slices: ProjectedSlice[] = [];
  let curveAccum = 0;
  let dx = 0;
  let hillAccum = 0;
  let dy = 0;

  for (let k = 0; k <= DRAW_DISTANCE; k += 1) {
    const segIdx = (((baseSeg + k) % circuit.length) + circuit.length) % circuit.length;
    const seg = circuit.segments[segIdx];

    // 距離 zDepth（手前ほど小さい）を逆数プロジェクション
    const dist = Math.max(0.7, k + (1 - fracZ));
    const scale = 1.65 / (dist + 1.15); // 手前≈0.9, 奥≈0.03
    const clampedP = Phaser.Math.Clamp(scale, 0, 1.2);

    const hw = width * (0.025 + clampedP * 0.48);
    // プレイヤーの横位置 player.x だけ道全体を反対へずらす（これが3Dステアリング感の核！）
    const cx = width / 2 - player.x * hw * 0.92 + dx * width * 0.0011;
    const y = horizonY + roadHeight * Math.min(1.05, Math.pow(clampedP, 0.92)) - dy * 1.6;

    slices.push({ segIdx, y, cx, hw, scale: clampedP });

    curveAccum += seg.curve;
    dx += curveAccum * (1 - clampedP * 0.4);
    hillAccum += seg.hill;
    dy += hillAccum * 0.28;
  }

  // 奥から手前へ路面スライスを描画（正しい隠面消去）
  for (let k = DRAW_DISTANCE - 1; k >= 0; k -= 1) {
    const far = slices[k + 1];
    const near = slices[k];
    if (near.y <= far.y) continue;

    const segIdx = near.segIdx;
    const alt = Math.floor(segIdx / 2) % 2 === 0;
    const isStartLine = segIdx <= 2;

    // 草原（オフロード）
    g.fillStyle(alt ? 0x8fd182 : 0x7ac06e, 1);
    g.fillRect(0, far.y, width, near.y - far.y + 1);

    // 路肩の縁石（赤白ストライプでカーブが見やすい）
    const rmbFar = far.hw * 1.14;
    const rmbNear = near.hw * 1.14;
    g.fillStyle(alt ? 0xea4335 : 0xffffff, 1);
    fillQuad(g, far.cx - rmbFar, far.y, far.cx + rmbFar, far.y, near.cx + rmbNear, near.y + 1, near.cx - rmbNear, near.y + 1);

    // 舗装路 / サバンナトラック
    g.fillStyle(alt ? 0xeadac0 : 0xdec9a8, 1);
    fillQuad(g, far.cx - far.hw, far.y, far.cx + far.hw, far.y, near.cx + near.hw, near.y + 1, near.cx - near.hw, near.y + 1);

    // スタート＆ゴールライン（チェッカーフラッグ模様）
    if (isStartLine) {
      const checks = 8;
      for (let c = 0; c < checks; c += 1) {
        const u0 = -1 + (c / checks) * 2;
        const u1 = -1 + ((c + 1) / checks) * 2;
        const isBlack = (c + segIdx) % 2 === 0;
        g.fillStyle(isBlack ? 0x202124 : 0xffffff, 0.95);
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
      // 中央レーン線（速度感が伝わる）
      const dwFar = Math.max(1.5, far.hw * 0.03);
      const dwNear = Math.max(2, near.hw * 0.03);
      g.fillStyle(0xffffff, 0.45);
      fillQuad(g, far.cx - dwFar, far.y, far.cx + dwFar, far.y, near.cx + dwNear, near.y + 1, near.cx - dwNear, near.y + 1);
    }

    // 道沿いのプロップ（木・岩）
    const seg = circuit.segments[segIdx];
    if (seg.propLeft) {
      drawRoadsideProp(g, near.cx - near.hw * 1.48, near.y, near.scale, seg.propLeft);
    }
    if (seg.propRight) {
      drawRoadsideProp(g, near.cx + near.hw * 1.48, near.y, near.scale, seg.propRight);
    }

    // このスライス付近にいるライバル象を奥から順に描画
    for (const rival of rivals) {
      const dz = getForwardDelta(rival.z, player.z, circuit.length);
      if (dz >= k + 0.2 && dz < k + 1.2) {
        const rx = near.cx + rival.x * near.hw * 0.92;
        drawRivalElephant(g, rx, near.y, near.scale, rival, state.clock);
      }
    }
  }
}

/**
 * 周回コース上でプレイヤーの前方（0..length）にある相対距離を求める。
 */
function getForwardDelta(targetZ: number, playerZ: number, trackLength: number): number {
  const diff = targetZ - playerZ;
  if (diff >= -2 && diff <= DRAW_DISTANCE + 2) return diff;
  // 周回遅れ・周回先行でも視界内なら見えるようにラップ補正
  const mod = (((targetZ - playerZ) % trackLength) + trackLength) % trackLength;
  return mod;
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

function drawRoadsideProp(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  scale: number,
  kind: 'acacia' | 'rock',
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
  } else {
    g.fillStyle(0x616161, 1);
    g.fillEllipse(x, y - 14 * s, 52 * s, 32 * s);
    g.fillStyle(0x8d8d8d, 1);
    g.fillEllipse(x - 6 * s, y - 18 * s, 32 * s, 18 * s);
  }
}

function drawRivalElephant(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  scale: number,
  rival: RacerState,
  clock: number,
): void {
  if (scale < 0.04) return;
  const s = scale * 1.45;
  const bounce = Math.abs(Math.sin(clock * 12 + rival.z * 0.3)) * 5 * s;
  const ey = y - 34 * s - bounce;
  const tiltX = rival.steer * 12 * s;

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

  // お尻・胴体
  g.fillStyle(rival.bodyColor, 1);
  g.fillEllipse(x, ey, 88 * s, 56 * s);

  // ライバル色付き鞍（識別しやすい）
  g.fillStyle(rival.saddleColor, 1);
  g.fillRoundedRect(x - 24 * s, ey - 28 * s, 48 * s, 20 * s, 6 * s);

  // 乗っているライバルライダー（簡略シルエット）
  g.fillStyle(rival.saddleColor, 1);
  g.fillRoundedRect(x - 10 * s + tiltX * 0.6, ey - 50 * s, 20 * s, 24 * s, 5 * s);
  g.fillStyle(0xf59e0b, 1);
  g.fillCircle(x + tiltX * 0.6, ey - 58 * s, 9 * s);
}

/**
 * 画面右下にコース図と6頭のリアルタイム位置を示すミニマップを描画する。
 */
export function renderMinimap(
  hud: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  state: RaceRenderState,
): void {
  const size = Math.min(126, Math.max(92, width * 0.14));
  const pad = 16;
  const mx = width - size - pad;
  const my = height - size - 78;

  // 背景パネル
  hud.fillStyle(0xffffff, 0.86);
  hud.fillRoundedRect(mx - 10, my - 10, size + 20, size + 20, 14);
  hud.lineStyle(1.5, 0xdadce0, 1);
  hud.strokeRoundedRect(mx - 10, my - 10, size + 20, size + 20, 14);

  const pts = state.circuit.minimap;
  const step = 4;

  // コース枠線
  hud.lineStyle(6, 0xbdc1c6, 1);
  hud.beginPath();
  for (let i = 0; i <= pts.length; i += step) {
    const pt = pts[i % pts.length];
    const px = mx + pt.x * size;
    const py = my + pt.y * size;
    if (i === 0) hud.moveTo(px, py);
    else hud.lineTo(px, py);
  }
  hud.closePath();
  hud.strokePath();

  // コース内側ライン
  hud.lineStyle(3, 0xf8f9fa, 1);
  hud.strokePath();

  // スタート地点マーカー
  const startPt = pts[0];
  hud.fillStyle(0x202124, 1);
  hud.fillRect(mx + startPt.x * size - 4, my + startPt.y * size - 4, 8, 8);

  // ライバルドット
  for (const r of state.rivals) {
    const idx = ((Math.floor(r.z) % pts.length) + pts.length) % pts.length;
    const pt = pts[idx];
    hud.fillStyle(r.saddleColor, 1);
    hud.fillCircle(mx + pt.x * size, my + pt.y * size, 4);
  }

  // プレイヤードット（最前面で目立つ白縁青）
  const pIdx = ((Math.floor(state.player.z) % pts.length) + pts.length) % pts.length;
  const pPt = pts[pIdx];
  hud.fillStyle(0x4285f4, 1);
  hud.fillCircle(mx + pPt.x * size, my + pPt.y * size, 6);
  hud.lineStyle(2, 0xffffff, 1);
  hud.strokeCircle(mx + pPt.x * size, my + pPt.y * size, 6);
}
