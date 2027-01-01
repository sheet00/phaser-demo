import Phaser from 'phaser';
import type { RaceRenderState } from './types';

/**
 * 後ろ視点のプレイヤー象とライダーを描画する。
 * ステアリング傾き・ドリフト角・3段階ドリフト火花・ミニターボ噴射を表現する。
 */
export function renderPlayerElephant(
  g: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  state: RaceRenderState,
): void {
  const { player, driftDir, driftCharge, boostTimer, bumpTimer, clock } = state;
  const speedRatio = Phaser.Math.Clamp(player.speed / 28, 0, 1.35);
  const offroad = Math.abs(player.x) > 1.02;

  // 走行時の上下バウンド＋オフロードのガタガタ揺れ
  const stride = Math.sin(clock * (7 + speedRatio * 10));
  const bounce = Math.abs(stride) * (2 + speedRatio * 7);
  const rumbleX = offroad && speedRatio > 0.15 ? Math.sin(clock * 45) * 4 : 0;
  const bumpShake = bumpTimer > 0 ? Math.sin(clock * 55) * 10 * (bumpTimer / 0.25) : 0;

  const baseScale = Math.min(1.02, Math.max(0.72, width / 1020));
  const scale = baseScale * (boostTimer > 0 ? 1.04 : 1.0);
  const ex = width / 2 + player.steer * 26 + driftDir * 16 + rumbleX + bumpShake;
  const ey = height * 0.77 - bounce;
  const rot = player.steer * 0.11 + driftDir * 0.08;

  g.clear();
  g.setPosition(ex, ey);
  g.setRotation(rot);
  g.setScale(scale);

  // 接地影
  g.fillStyle(0x111827, 0.25);
  g.fillEllipse(0, 96, 224, 34);

  // ミニターボ噴射炎（後ろ足の間から勢いよく噴き出す）
  if (boostTimer > 0) {
    const flameLen = 48 + Math.sin(clock * 48) * 16;
    g.fillStyle(0xff6d00, 0.85);
    g.fillTriangle(-24, 72, 24, 72, 0, 72 + flameLen);
    g.fillStyle(0xfef08a, 0.95);
    g.fillTriangle(-12, 72, 12, 72, 0, 72 + flameLen * 0.65);
  }

  // ドリフト火花（青 → オレンジ → 紫の3段階）
  if (driftDir !== 0 && speedRatio > 0.35) {
    const sparkColor =
      driftCharge >= 3
        ? 0xc084fc // 紫（ウルトラ）
        : driftCharge >= 2
          ? 0xff9800 // オレンジ（スーパー）
          : driftCharge >= 1
            ? 0x38bdf8 // 青（ミニ）
            : 0xffffff; // チャージ中
    const sparkScale = driftCharge >= 3 ? 1.5 : driftCharge >= 2 ? 1.25 : driftCharge >= 1 ? 1.05 : 0.65;

    for (const footX of [-62, 62]) {
      for (let i = 0; i < 4; i += 1) {
        const phase = (clock * 14 + i * 1.3 + footX) % 1;
        const sx = footX - driftDir * (14 + phase * 42 * sparkScale);
        const sy = 90 - phase * 26 * sparkScale + Math.sin(i * 4) * 6;
        g.fillStyle(sparkColor, (1 - phase) * 0.95);
        g.fillCircle(sx, sy, (7 - phase * 4) * sparkScale);
      }
    }
  }

  const bodyDark = player.darkColor;
  const bodyMain = player.bodyColor;
  const bodyLight = 0x9aa2aa;
  const headShiftX = player.steer * 26 + driftDir * 14;
  const headY = -88;
  const earSpread = 8 + speedRatio * 10 + (boostTimer > 0 ? 10 : 0);

  // 奥の牙
  g.lineStyle(9, 0xf8fafc, 1);
  g.beginPath();
  g.moveTo(headShiftX - 28, headY + 10);
  g.lineTo(headShiftX - 66, headY + 20);
  g.lineTo(headShiftX - 78, headY - 6);
  g.strokePath();
  g.beginPath();
  g.moveTo(headShiftX + 28, headY + 10);
  g.lineTo(headShiftX + 66, headY + 20);
  g.lineTo(headShiftX + 78, headY - 6);
  g.strokePath();

  // 大きな耳（スピードで風になびく）
  g.fillStyle(bodyDark, 0.95);
  g.fillEllipse(headShiftX - 80 - earSpread, headY + 4, 78, 92);
  g.fillEllipse(headShiftX + 80 + earSpread, headY + 4, 78, 92);
  g.fillStyle(0x7e868e, 0.95);
  g.fillEllipse(headShiftX - 76 - earSpread, headY, 70, 82);
  g.fillEllipse(headShiftX + 76 + earSpread, headY, 70, 82);

  // 頭頂部
  g.fillStyle(bodyDark, 1);
  g.fillCircle(headShiftX, headY + 8, 50);
  g.fillStyle(bodyMain, 1);
  g.fillCircle(headShiftX, headY + 2, 48);
  g.fillStyle(bodyLight, 0.45);
  g.fillEllipse(headShiftX, headY - 20, 54, 24);

  // 後ろ足（交互に高速踏みしめ）
  const liftL = Math.max(0, stride) * (6 + speedRatio * 12);
  const liftR = Math.max(0, -stride) * (6 + speedRatio * 12);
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

  // 尻尾
  const tailSwing = Math.sin(clock * (8 + speedRatio * 8)) * 14 - player.steer * 24;
  g.lineStyle(7, bodyDark, 1);
  g.beginPath();
  g.moveTo(0, 16);
  g.lineTo(tailSwing * 0.5, 48);
  g.lineTo(tailSwing, 80);
  g.strokePath();
  g.fillStyle(0x202124, 1);
  g.fillEllipse(tailSwing, 84, 11, 18);

  // 鞍（ターボ中はゴールドに光る）
  g.fillStyle(boostTimer > 0 ? 0xf59e0b : 0x1a73e8, 1);
  g.fillRoundedRect(-58, -58, 116, 40, 12);
  g.fillStyle(boostTimer > 0 ? 0xfde047 : 0x4285f4, 1);
  g.fillRoundedRect(-52, -62, 104, 24, 10);
  g.fillStyle(0xfbbc04, 1);
  g.fillRect(-56, -42, 112, 6);

  // ライダー（ステアリングに合わせて体をイン側へ倒す！）
  const leanX = player.steer * 18 + driftDir * 12;
  // 脚
  g.fillStyle(0x1e3a5f, 1);
  g.fillRoundedRect(-38 + leanX * 0.3, -64, 18, 38, 8);
  g.fillRoundedRect(20 + leanX * 0.3, -64, 18, 38, 8);
  // 胴体
  g.fillStyle(0xc5221f, 1);
  g.fillRoundedRect(-23 + leanX * 0.6, -110, 46, 52, 12);
  g.fillStyle(0xea4335, 1);
  g.fillRoundedRect(-19 + leanX * 0.6, -108, 38, 46, 10);
  // 手綱を握る腕
  g.lineStyle(8, 0xc5221f, 1);
  g.lineBetween(-20 + leanX * 0.6, -94, -36 + headShiftX * 0.4, -64);
  g.lineBetween(20 + leanX * 0.6, -94, 36 + headShiftX * 0.4, -64);
  // 頭＆ヘルメット/帽子
  g.fillStyle(0x202124, 1);
  g.fillCircle(leanX * 0.85, -128, 17);
  g.fillStyle(0xf59e0b, 1);
  g.fillEllipse(leanX * 0.85, -135, 48, 13);
  g.fillRoundedRect(-15 + leanX * 0.85, -150, 30, 18, 6);
}
