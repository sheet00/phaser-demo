import Phaser from 'phaser';
import { ITEM_CATALOG } from './types';
import type { ItemKind, RaceRenderState } from './types';

/**
 * 後ろ視点のプレイヤー象（ブリザード時はマンモス仕様）とライダーを描画する。
 * 任天堂流のスクワッシュ＆ストレッチ・風になびくスカーフ・ホップ・高速ドリフト火花・
 * 3段階チャージバー・レインボー無敵オーラ・スピン演出に対応。
 */
export function renderPlayerElephant(
  g: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  state: RaceRenderState,
): void {
  const {
    player,
    circuit,
    hopHeight,
    squashX,
    squashY,
    driftDir,
    driftCharge,
    boostTimer,
    rainbowTimer,
    bumpTimer,
    clock,
  } = state;
  const isMammoth = circuit.preset.isMammoth;
  const isRainbow = rainbowTimer > 0;
  const isSpinning = player.spinTimer > 0;
  const speedRatio = Phaser.Math.Clamp(player.speed / 28, 0, 1.35);
  const offroad = Math.abs(player.x) > 1.02;
  const isDrifting = driftDir !== 0 && !isSpinning;

  const stride = Math.sin(clock * (7 + speedRatio * 10));
  const bounce = hopHeight > 0 ? 0 : Math.abs(stride) * (2 + speedRatio * 7);
  const rumbleX = offroad && speedRatio > 0.15 && hopHeight <= 0 ? Math.sin(clock * 45) * 4 : 0;
  const bumpShake = bumpTimer > 0 ? Math.sin(clock * 55) * 10 * (bumpTimer / 0.25) : 0;

  const baseScale = Math.min(1.02, Math.max(0.72, width / 1020));
  const boostScale = boostTimer > 0 || isRainbow ? 1.05 : 1.0;
  const ex = width / 2 + player.steer * 24 + (isDrifting ? driftDir * 30 : 0) + rumbleX + bumpShake;
  const ey = height * 0.77 - bounce - hopHeight * baseScale;
  const rot = isSpinning
    ? Math.sin(clock * 24) * 0.42
    : player.steer * 0.1 + (isDrifting ? driftDir * 0.22 : 0);

  g.clear();
  g.setPosition(ex, ey);
  g.setRotation(rot);
  g.setScale(baseScale * boostScale * squashX, baseScale * boostScale * squashY);

  // 接地影（高さに合わせて縮小・薄化）
  const shadowScale = Phaser.Math.Clamp(1 - hopHeight / 210, 0.42, 1);
  g.fillStyle(0x111827, 0.26 * shadowScale);
  g.fillEllipse(0, 96 + hopHeight / Math.max(0.6, squashY), 228 * shadowScale, 34 * shadowScale);

  // レインボー無敵オーラ
  const rainbowPalette = [0xea4335, 0xff9800, 0xfbbc04, 0x34a853, 0x38bdf8, 0xa855f7];
  const rainbowCol = rainbowPalette[Math.floor(clock * 14) % rainbowPalette.length];
  if (isRainbow) {
    const pulse = 1 + Math.sin(clock * 20) * 0.07;
    g.fillStyle(rainbowCol, 0.24);
    g.fillEllipse(0, -10, 275 * pulse, 210 * pulse);
    g.lineStyle(5, rainbowCol, 0.85);
    g.strokeEllipse(0, -10, 255 * pulse, 195 * pulse);
  }

  // ドリフト中のスキッド痕＆砂煙
  if (isDrifting && hopHeight <= 2 && speedRatio > 0.35) {
    g.fillStyle(isMammoth ? 0x94a3b8 : 0x5d4037, 0.36);
    g.fillEllipse(-62 - driftDir * 18, 96, 56, 14);
    g.fillEllipse(62 - driftDir * 18, 96, 56, 14);
    for (let i = 0; i < 4; i += 1) {
      const p = (clock * 9 + i * 0.25) % 1;
      const sx = -driftDir * (35 + p * 75) + (i % 2 === 0 ? -55 : 55);
      const sy = 92 - p * 34;
      g.fillStyle(isMammoth ? 0xffffff : 0xf5e6cc, (1 - p) * 0.55);
      g.fillCircle(sx, sy, 10 + p * 18);
    }
  }

  // ミニターボ / 無敵噴射炎
  if (boostTimer > 0 || isRainbow) {
    const flameLen = 62 + Math.sin(clock * 48) * 18;
    g.fillStyle(isRainbow ? rainbowCol : 0xff6d00, 0.88);
    g.fillTriangle(-28, 72, 28, 72, 0, 72 + flameLen);
    g.fillStyle(0xfef08a, 0.96);
    g.fillTriangle(-14, 72, 14, 72, 0, 72 + flameLen * 0.68);
  }

  // ドリフト火花（白 → 青 → オレンジ → 紫）
  if (isDrifting && hopHeight <= 2 && speedRatio > 0.35) {
    const sparkColor =
      driftCharge >= 3
        ? 0xc084fc
        : driftCharge >= 2
          ? 0xff9800
          : driftCharge >= 1
            ? 0x38bdf8
            : 0xffffff;
    const sparkScale = driftCharge >= 3 ? 1.85 : driftCharge >= 2 ? 1.5 : driftCharge >= 1 ? 1.25 : 0.75;

    for (const footX of [-64, 64]) {
      if (driftCharge >= 1) {
        g.fillStyle(sparkColor, 0.44);
        g.fillCircle(footX, 90, 22 * sparkScale);
      }
      for (let i = 0; i < 6; i += 1) {
        const phase = (clock * 16 + i * 0.85 + footX) % 1;
        const sx = footX - driftDir * (14 + phase * 58 * sparkScale);
        const sy = 92 - phase * 38 * sparkScale + Math.sin(i * 5) * 8;
        g.fillStyle(sparkColor, (1 - phase) * 0.98);
        g.fillCircle(sx, sy, (8.5 - phase * 5) * sparkScale);
      }
    }
  }

  const bodyDark = isRainbow ? rainbowCol : player.darkColor;
  const bodyMain = isRainbow ? 0xffffff : player.bodyColor;
  const bodyLight = isMammoth ? 0x8d6e63 : 0x9aa2aa;
  const headShiftX = player.steer * 24 + (isDrifting ? driftDir * 28 : 0);
  const headY = -88;
  const earFlap = Math.sin(clock * (12 + speedRatio * 10)) * (3 + speedRatio * 5);
  const earSpread = 8 + speedRatio * 10 + (boostTimer > 0 ? 12 : 0) + (isDrifting ? 10 : 0) + earFlap;

  // 奥の牙
  const tuskLen = isMammoth ? 118 : 78;
  const tuskUp = isMammoth ? -48 : -6;
  g.lineStyle(isMammoth ? 13 : 9, 0xf8fafc, 1);
  g.beginPath();
  g.moveTo(headShiftX - 28, headY + 10);
  g.lineTo(headShiftX - tuskLen * 0.8, headY + 22);
  g.lineTo(headShiftX - tuskLen, headY + tuskUp);
  g.strokePath();
  g.beginPath();
  g.moveTo(headShiftX + 28, headY + 10);
  g.lineTo(headShiftX + tuskLen * 0.8, headY + 22);
  g.lineTo(headShiftX + tuskLen, headY + tuskUp);
  g.strokePath();

  // 大きな耳
  g.fillStyle(bodyDark, 0.95);
  g.fillEllipse(headShiftX - 80 - earSpread, headY + 4, 78, 92);
  g.fillEllipse(headShiftX + 80 + earSpread, headY + 4, 78, 92);
  g.fillStyle(isMammoth ? 0x6d4c41 : 0x7e868e, 0.95);
  g.fillEllipse(headShiftX - 76 - earSpread, headY, 70, 82);
  g.fillEllipse(headShiftX + 76 + earSpread, headY, 70, 82);

  // 頭頂部
  g.fillStyle(bodyDark, 1);
  g.fillCircle(headShiftX, headY + 8, 50);
  g.fillStyle(bodyMain, 1);
  g.fillCircle(headShiftX, headY + 2, 48);
  g.fillStyle(bodyLight, 0.45);
  g.fillEllipse(headShiftX, headY - 20, 54, 24);
  if (isMammoth && !isRainbow) {
    g.fillStyle(bodyDark, 1);
    g.fillEllipse(headShiftX, headY - 38, 60, 28);
  }

  // 後ろ足
  const hopTuck = Math.min(28, hopHeight * 0.28);
  const liftL = hopHeight > 0 ? hopTuck : Math.max(0, stride) * (6 + speedRatio * 12);
  const liftR = hopHeight > 0 ? hopTuck : Math.max(0, -stride) * (6 + speedRatio * 12);
  g.fillStyle(bodyDark, 1);
  g.fillRoundedRect(-80, 18 - liftL, 50, 96, 18);
  g.fillRoundedRect(30, 18 - liftR, 50, 96, 18);
  g.fillStyle(bodyMain, 1);
  g.fillRoundedRect(-75, 14 - liftL, 42, 90, 16);
  g.fillRoundedRect(33, 14 - liftR, 42, 90, 16);

  // 胴体・お尻
  g.fillStyle(bodyDark, 1);
  g.fillEllipse(0, 12, 204, 128);
  g.fillStyle(bodyMain, 1);
  g.fillEllipse(0, 0, 198, 124);
  g.fillStyle(bodyLight, 0.42);
  g.fillEllipse(0, -30, 146, 52);

  if (isMammoth && !isRainbow) {
    g.fillStyle(bodyDark, 1);
    for (let i = -3; i <= 3; i += 1) {
      g.fillTriangle(i * 26 - 14, 38, i * 26, 72 + (Math.abs(i) % 2) * 8, i * 26 + 14, 38);
    }
  }

  // 尻尾
  const tailSwing = Math.sin(clock * (8 + speedRatio * 8)) * 14 - player.steer * 22 - (isDrifting ? driftDir * 24 : 0);
  g.lineStyle(7, bodyDark, 1);
  g.beginPath();
  g.moveTo(0, 16);
  g.lineTo(tailSwing * 0.5, 48);
  g.lineTo(tailSwing, 80);
  g.strokePath();
  g.fillStyle(0x202124, 1);
  g.fillEllipse(tailSwing, 84, 11, 18);

  // 鞍
  g.fillStyle(isRainbow ? rainbowCol : boostTimer > 0 ? 0xf59e0b : 0x1a73e8, 1);
  g.fillRoundedRect(-58, -58, 116, 40, 12);
  g.fillStyle(boostTimer > 0 || isRainbow ? 0xfde047 : 0x4285f4, 1);
  g.fillRoundedRect(-52, -62, 104, 24, 10);
  g.fillStyle(0xfbbc04, 1);
  g.fillRect(-56, -42, 112, 6);

  // ライダー
  const leanX = player.steer * 16 + (isDrifting ? driftDir * 22 : 0);
  g.fillStyle(0x1e3a5f, 1);
  g.fillRoundedRect(-38 + leanX * 0.3, -64, 18, 38, 8);
  g.fillRoundedRect(20 + leanX * 0.3, -64, 18, 38, 8);
  g.fillStyle(0xc5221f, 1);
  g.fillRoundedRect(-23 + leanX * 0.6, -110, 46, 52, 12);
  g.fillStyle(0xea4335, 1);
  g.fillRoundedRect(-19 + leanX * 0.6, -108, 38, 46, 10);

  // 風になびくスカーフ（疾走感の演出）
  const scarfWave1 = Math.sin(clock * (16 + speedRatio * 12)) * (6 + speedRatio * 8) - driftDir * 18 - player.steer * 12;
  const scarfWave2 = Math.sin(clock * (16 + speedRatio * 12) - 1.2) * (10 + speedRatio * 12) - driftDir * 30 - player.steer * 18;
  g.lineStyle(11, 0xfbbc04, 0.96);
  g.beginPath();
  g.moveTo(leanX * 0.72, -108);
  g.lineTo(leanX * 0.72 + scarfWave1, -92);
  g.lineTo(leanX * 0.72 + scarfWave2, -74);
  g.strokePath();

  g.lineStyle(8, 0xc5221f, 1);
  g.lineBetween(-20 + leanX * 0.6, -94, -36 + headShiftX * 0.4, -64);
  g.lineBetween(20 + leanX * 0.6, -94, 36 + headShiftX * 0.4, -64);
  g.fillStyle(0x202124, 1);
  g.fillCircle(leanX * 0.85, -128, 17);
  g.fillStyle(0xf59e0b, 1);
  g.fillEllipse(leanX * 0.85, -135, 48, 13);
  g.fillRoundedRect(-15 + leanX * 0.85, -150, 30, 18, 6);

  // スピン中の星
  if (isSpinning) {
    g.fillStyle(0xfbbc04, 1);
    for (let i = 0; i < 4; i += 1) {
      const a = clock * 14 + (i * Math.PI) / 2;
      g.fillCircle(Math.cos(a) * 42, -162 + Math.sin(a) * 10, 6);
    }
  }

  // ドリフト中の3段階チャージバー
  if (isDrifting) {
    const bw = 138;
    const bh = 13;
    const bx = -bw / 2;
    const by = -184;
    g.fillStyle(0x202124, 0.82);
    g.fillRoundedRect(bx - 3, by - 3, bw + 6, bh + 6, 7);

    const segW = (bw - 6) / 3;
    const colors = [0x38bdf8, 0xff9800, 0xc084fc];
    for (let tier = 0; tier < 3; tier += 1) {
      const fillRatio = Phaser.Math.Clamp(driftCharge - tier, 0, 1);
      const sx = bx + tier * (segW + 3);
      g.fillStyle(0xffffff, 0.22);
      g.fillRoundedRect(sx, by, segW, bh, 4);
      if (fillRatio > 0) {
        g.fillStyle(colors[tier], 1);
        g.fillRoundedRect(sx, by, segW * fillRatio, bh, 4);
      }
    }
  }
}

/**
 * 製品レベルの特大アイテムスロット（従来の約3倍サイズ・148x148）と
 * 5種それぞれのリッチなカスタムグラフィックアイコンを描画する。
 */
export function renderLargeItemSlot(
  hud: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  size: number,
  activeItem: ItemKind | null,
  isSpinningRoulette: boolean,
  popScale: number,
  clock: number,
): void {
  const half = (size * popScale) / 2;
  const x = cx - half;
  const y = cy - half;
  const w = size * popScale;
  const h = size * popScale;
  const meta = activeItem ? ITEM_CATALOG[activeItem] : null;
  const accent = meta ? meta.hex : 0x94a3b8;

  // 外側の柔らかいドロップシャドウ
  hud.fillStyle(0x0f172a, 0.26);
  hud.fillRoundedRect(x + 4, y + 6, w, h, 26);

  // ダークガラス風の高級インナー背景（アイコンがくっきり映える！）
  hud.fillStyle(activeItem ? 0x1e293b : 0x334155, activeItem ? 0.92 : 0.72);
  hud.fillRoundedRect(x, y, w, h, 26);

  // 内側の回転サンバースト光線（アイテム所持中・ルーレット中）
  if (activeItem) {
    const rays = 8;
    const baseRot = clock * (isSpinningRoulette ? 6 : 1.4);
    for (let i = 0; i < rays; i += 1) {
      const a0 = baseRot + (i * Math.PI * 2) / rays;
      const a1 = a0 + 0.28;
      const r = half * 0.88;
      hud.fillStyle(accent, isSpinningRoulette ? 0.16 : 0.24);
      hud.fillTriangle(
        cx,
        cy - 8,
        cx + Math.cos(a0) * r,
        cy - 8 + Math.sin(a0) * r,
        cx + Math.cos(a1) * r,
        cy - 8 + Math.sin(a1) * r,
      );
    }
  }

  // 上部のガラス光沢ハイライト
  hud.fillStyle(0xffffff, 0.14);
  hud.fillRoundedRect(x + 6, y + 6, w - 12, h * 0.34, 20);

  // 2重メタリックベゼル枠
  hud.lineStyle(5, activeItem ? accent : 0xcbd5e1, 1);
  hud.strokeRoundedRect(x, y, w, h, 26);
  hud.lineStyle(2, 0xffffff, 0.9);
  hud.strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, 22);

  // 中央に大きくカスタムアイテムアイコンを描画！
  const iconY = cy - 10;
  const iconScale = (size / 144) * popScale;
  if (activeItem) {
    drawItemIconArt(hud, cx, iconY, iconScale, activeItem, clock);
  } else {
    // 空スロットの薄い枠マーク
    hud.lineStyle(3, 0xffffff, 0.25);
    hud.strokeCircle(cx, iconY, 28 * iconScale);
  }
}

function drawItemIconArt(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  s: number,
  kind: ItemKind,
  clock: number,
): void {
  const bob = Math.sin(clock * 6) * 3 * s;
  const y = cy + bob;

  if (kind === 'turbo') {
    // 炎をまとった黄金スーパーバナナ！
    g.fillStyle(0xff6d00, 0.85);
    g.fillTriangle(cx - 28 * s, y + 18 * s, cx + 28 * s, y + 18 * s, cx, y - 42 * s);
    g.fillStyle(0xfef08a, 0.9);
    g.fillTriangle(cx - 16 * s, y + 16 * s, cx + 16 * s, y + 16 * s, cx, y - 24 * s);
    // 黄金バナナ本体
    g.lineStyle(18 * s, 0xf59e0b, 1);
    g.beginPath();
    g.arc(cx - 4 * s, y + 4 * s, 26 * s, Phaser.Math.DegToRad(-45), Phaser.Math.DegToRad(130), false);
    g.strokePath();
    g.lineStyle(11 * s, 0xfde047, 1);
    g.beginPath();
    g.arc(cx - 5 * s, y + 2 * s, 26 * s, Phaser.Math.DegToRad(-38), Phaser.Math.DegToRad(120), false);
    g.strokePath();
    g.fillStyle(0x78350f, 1);
    g.fillCircle(cx + 14 * s, y - 15 * s, 5 * s);
  } else if (kind === 'banana') {
    // 皮がむけた可愛いバナナトラップ！
    g.fillStyle(0xca8a04, 1);
    g.fillTriangle(cx, y - 34 * s, cx - 34 * s, y + 24 * s, cx + 34 * s, y + 24 * s);
    g.fillStyle(0xfacc15, 1);
    g.fillTriangle(cx, y - 34 * s, cx - 24 * s, y + 22 * s, cx + 24 * s, y + 22 * s);
    g.fillStyle(0xfef08a, 1);
    g.fillTriangle(cx, y - 28 * s, cx - 10 * s, y + 20 * s, cx + 10 * s, y + 20 * s);
    // 左右に開いた皮
    g.fillStyle(0xfacc15, 1);
    g.fillEllipse(cx - 26 * s, y + 20 * s, 20 * s, 10 * s);
    g.fillEllipse(cx + 26 * s, y + 20 * s, 20 * s, 10 * s);
    // ヘタ
    g.fillStyle(0x5d4037, 1);
    g.fillRoundedRect(cx - 4 * s, y - 40 * s, 8 * s, 10 * s, 3 * s);
    // 任天堂風のチャーミングな目
    g.fillStyle(0x202124, 1);
    g.fillCircle(cx - 6 * s, y + 2 * s, 3.2 * s);
    g.fillCircle(cx + 6 * s, y + 2 * s, 3.2 * s);
  } else if (kind === 'roar') {
    // 3重に広がるパオーン衝撃波！
    const pulse = (clock * 2.5) % 1;
    g.lineStyle(5 * s, 0xef4444, 0.95);
    g.strokeCircle(cx, y, (16 + pulse * 10) * s);
    g.lineStyle(4 * s, 0xf97316, 0.85);
    g.strokeCircle(cx, y, (28 + pulse * 10) * s);
    g.lineStyle(3 * s, 0xfef08a, 0.7);
    g.strokeCircle(cx, y, (38 + pulse * 8) * s);
    // 中央の衝撃コア
    g.fillStyle(0xea4335, 1);
    g.fillCircle(cx, y, 16 * s);
    g.fillStyle(0xffffff, 0.95);
    g.fillTriangle(cx - 6 * s, y - 8 * s, cx + 10 * s, y, cx - 6 * s, y + 8 * s);
  } else if (kind === 'coconut') {
    // 緑のロックオン照準付きヤシの実！
    g.fillStyle(0x5d4037, 1);
    g.fillCircle(cx, y, 24 * s);
    g.fillStyle(0x8d6e63, 1);
    g.fillCircle(cx - 7 * s, y - 7 * s, 9 * s);
    // ヤシの実の3つ穴
    g.fillStyle(0x3e2723, 1);
    g.fillCircle(cx - 5 * s, y - 2 * s, 3.2 * s);
    g.fillCircle(cx + 5 * s, y - 2 * s, 3.2 * s);
    g.fillCircle(cx, y + 6 * s, 3.5 * s);
    // ロックオン照準
    g.lineStyle(3.5 * s, 0x22c55e, 1);
    g.strokeCircle(cx, y, 34 * s);
    g.lineBetween(cx - 42 * s, y, cx - 26 * s, y);
    g.lineBetween(cx + 26 * s, y, cx + 42 * s, y);
    g.lineBetween(cx, y - 42 * s, cx, y - 26 * s);
    g.lineBetween(cx, y + 26 * s, cx, y + 42 * s);
  } else {
    // 虹色に輝く無敵スターエンブレム！
    const cols = [0xfef08a, 0x38bdf8, 0xc084fc, 0x34d399, 0xfb7185];
    const starCol = cols[Math.floor(clock * 10) % cols.length];
    const outerR = 38 * s;
    const innerR = 17 * s;
    g.fillStyle(starCol, 1);
    g.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = cx + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillPath();
    g.lineStyle(3 * s, 0xffffff, 1);
    g.strokePath();
    // 可愛らしい縦長スターの目
    g.fillStyle(0x202124, 1);
    g.fillEllipse(cx - 7 * s, y - 2 * s, 4.5 * s, 11 * s);
    g.fillEllipse(cx + 7 * s, y - 2 * s, 4.5 * s, 11 * s);
  }
}

/**
 * スタート時の3連シグナルランプ（ジュゲム式）を描画する。
 */
export function renderStartSignal(
  hud: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  countdownValue: number,
  isGo: boolean,
): void {
  const bw = 204;
  const bh = 68;
  hud.fillStyle(0x1e293b, 0.94);
  hud.fillRoundedRect(cx - bw / 2, cy - bh / 2, bw, bh, 18);
  hud.lineStyle(3, 0xffffff, 0.9);
  hud.strokeRoundedRect(cx - bw / 2, cy - bh / 2, bw, bh, 18);

  const litCount = isGo ? 3 : 4 - countdownValue; // 3→1灯, 2→2灯, 1→3灯
  for (let i = 0; i < 3; i += 1) {
    const lx = cx - 58 + i * 58;
    const isLit = i < litCount;
    const col = isGo ? 0x22c55e : isLit ? 0xef4444 : 0x334155;
    if (isLit || isGo) {
      hud.fillStyle(col, 0.35);
      hud.fillCircle(lx, cy, 24);
    }
    hud.fillStyle(col, 1);
    hud.fillCircle(lx, cy, 17);
    hud.fillStyle(0xffffff, isLit || isGo ? 0.55 : 0.1);
    hud.fillCircle(lx - 5, cy - 5, 5);
  }
}
