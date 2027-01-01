import Phaser from 'phaser';
import { ITEM_CATALOG } from './types';
import type { ItemKind, RaceRenderState } from './types';
import { rainbowTint } from './scenery';
import { rampSurface, segmentAt } from './raceModel';
import { drawTrunk } from './trunk';
import { worldScale, type RoadProjection } from './projection';

export function renderPlayerElephant(
  g: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  state: RaceRenderState,
  road: RoadProjection,
  reducedMotion: boolean,
): void {
  const { player, clock, camera } = state;
  const { driftDir, driftCharge } = player;
  const surface = rampSurface(state.circuit, player);
  const hopHeight = Math.max(0, player.altitude - surface);
  const isMammoth = player.weight > 1.2;
  const boostTimer = Math.max(player.boostTimer, player.chargeTimer);
  const isRainbow = player.rainbowTimer > 0;
  const isSpinning = player.spinTimer > 0;
  const isDrifting = driftDir !== 0 && !isSpinning;
  const speedRatio = Phaser.Math.Clamp(player.speed / 28, 0, 1.35);
  const stride = Math.sin(player.stride);
  const bounce = hopHeight > 0 ? 0 : Math.abs(stride) * (2 + speedRatio * 6);
  const massShift = 0.055 * player.lateralSpeed;
  const squash = player.landing * 0.42 - (hopHeight > 0 ? 0.046 : 0);
  const squashX = 1 + squash;
  const squashY = 1 - squash + (player.stomping ? 0.13 : 0);
  const scale = worldScale(width, height) * (1 - 0.09 * camera.pullback);
  const rot = isSpinning ? Math.sin(clock * 18) * (reducedMotion ? 0.12 : 0.46)
    : massShift + player.steer * 0.054 + driftDir * 0.13;
  const ground = road.footY + camera.shake * height - surface * scale;
  const sunShift = -Math.sin(road.heading + 1.5) * 18;
  g.clear();
  g.save().translateCanvas(road.centerX, ground).scaleCanvas(scale, scale);
  const shadowScale = Phaser.Math.Clamp(1 - hopHeight / 245, 0.42, 1);
  g.fillStyle(0x112836, 0.2 * shadowScale).fillEllipse(sunShift, 0, 254 * shadowScale, 44 * shadowScale);
  g.fillStyle(0x112836, 0.2 * shadowScale).fillEllipse(sunShift * 0.5, 0, 188 * shadowScale, 28 * shadowScale);
  if (!reducedMotion && speedRatio > 0.25 && hopHeight < 1) {
    for (let i = 0; i < 7; i++) {
      const progress = (player.stride * 0.48 + i / 7) % 1;
      const side = i % 2 ? 1 : -1;
      const dx = side * (66 + 72 * progress) - player.lateralSpeed * progress * 52;
      const dy = progress * 124;
      const trailColor = player.inWater ? 0xcaffff : isMammoth ? 0x3e6895 : 0x844422;
      g.fillStyle(trailColor, (1 - progress) * 0.34).fillEllipse(dx, dy, 44 + 16 * progress, 15, 12);
      if (player.inWater || player.inMud || Math.abs(player.x) > 1.02) {
        const dust = player.inWater ? 0xa6f4ff : isMammoth ? 0xfffffd : player.inMud ? 0x924929 : 0xffdb98;
        g.fillStyle(dust, 0.65 * (1 - progress)).fillCircle(dx, -Math.sin(progress * Math.PI) * 62, 11 + 13 * progress);
      }
    }
  }
  g.translateCanvas(0, -101 * squashY - hopHeight - bounce).rotateCanvas(rot).scaleCanvas(squashX, squashY);
  if (player.shieldTimer > 0 || player.hitProtection > 0 || player.chargeTimer > 0) {
    const color = player.chargeTimer ? 0xffc53b : player.wetTimer ? 0x37bdf5 : 0x8feeff;
    g.lineStyle(4.5, color, 0.86).strokeEllipse(0, -20, 302, 276);
    g.fillStyle(color, 0.15).fillEllipse(0, -20, 302, 276);
  }
  if (boostTimer && !reducedMotion) {
    for (let i = 1; i <= 3; i++) {
      g.fillStyle(0xffc02c, 0.18 / i);
      g.fillEllipse(-i * player.lateralSpeed * 12, 24 + i * 17, 208 + i * 8, 120);
    }
  }
  const rainbowCol = isRainbow ? rainbowTint(reducedMotion ? 0 : clock) : 0xffffff;
  if (isRainbow) {
    const pulse = reducedMotion ? 1 : 1 + Math.sin(clock * 5) * 0.05;
    g.fillStyle(rainbowCol, 0.24);
    g.fillEllipse(0, -10, 275 * pulse, 210 * pulse);
    g.lineStyle(5, rainbowCol, 0.85);
    g.strokeEllipse(0, -10, 255 * pulse, 195 * pulse);
  }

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

  if (boostTimer > 0 || isRainbow) {
    const flameLen = reducedMotion ? 45 : 62 + Math.sin(clock * 32) * 12;
    g.fillStyle(isRainbow ? rainbowCol : 0xff6d00, 0.88);
    g.fillTriangle(-28, 72, 28, 72, 0, 72 + flameLen);
    g.fillStyle(0xfef08a, 0.96);
    g.fillTriangle(-14, 72, 14, 72, 0, 72 + flameLen * 0.68);
  }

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
        const phase = (clock * 16 + i * 0.85 + footX + 64) % 1;
        const sx = footX - driftDir * (14 + phase * 58 * sparkScale);
        const sy = 92 - phase * 38 * sparkScale + Math.sin(i * 5) * 8;
        g.fillStyle(sparkColor, (1 - phase) * 0.98);
        g.fillCircle(sx, sy, (8.5 - phase * 5) * sparkScale);
      }
    }
  }

  const bodyDark = isRainbow ? rainbowCol : player.darkColor;
  const bodyMain = isRainbow ? 0xffffff : player.bodyColor;
  const bodyLight = isMammoth ? 0xb78352 : 0xb4cee0;
  const slopeLean = Phaser.Math.Clamp(segmentAt(state.circuit, player.z).hill, -1.5, 1.5);
  const headShiftX = player.steer * 24 + (isDrifting ? driftDir * 28 : 0);
  const headY = -88 + slopeLean * 6 + (player.chargeTimer ? 14 : 0) + Math.sin(player.stride * 2) * 2.5;
  const earFlap = Math.sin(clock * (12 + speedRatio * 10)) * (3 + speedRatio * 5);
  const earSpread = 8 + speedRatio * 10 + (boostTimer > 0 ? 12 : 0) + (isDrifting ? 10 : 0) + earFlap + (player.gliding ? 31 : 0);

  const earWidth = player.gliding ? 142 : 85 + earFlap * 0.78;
  for (const side of [-1, 1]) {
    const x = headShiftX + (77 + earSpread) * side;
    const earY = headY - side * player.steer * 11 + (player.gliding ? -22 : 4);
    g.fillStyle(bodyDark).fillEllipse(x, earY, earWidth, 97);
    g.fillStyle(isMammoth ? 0x86604b : 0x7198b0).fillEllipse(x - 2 * side, earY - 3, earWidth - 10, 86);
    g.fillStyle(isMammoth ? 0x5b4134 : 0xe59a91, 0.84).fillEllipse(x + side * 4, earY, earWidth * 0.6, 65);
    g.fillStyle(0xffedce, 0.35).fillEllipse(x, earY - 30, earWidth * 0.5, 10);
    const tuskLen = isMammoth ? 139 : 117;
    g.lineStyle(isMammoth ? 14 : 8, 0xfff2ce);
    g.beginPath().moveTo(headShiftX + side * 58, headY + 32);
    g.lineTo(headShiftX + side * 103, headY + 41);
    g.lineTo(headShiftX + side * tuskLen, headY + (isMammoth ? -24 : 6)).strokePath();
    g.fillStyle(0xffffed).fillTriangle(headShiftX + side * (tuskLen - 7), headY + 12,
      headShiftX + side * (tuskLen + 4), headY + 12, headShiftX + side * (tuskLen + 5), headY - (isMammoth ? 42 : 5));
    if (isMammoth) {
      g.fillStyle(bodyDark).fillTriangle(x - 24, earY + 28, x + 12, earY + 69, x + 27, earY + 26);
    }
  }
  const spraying = player.sprayTimer > 0;
  const trunkX = headShiftX + 49 + Math.sin(player.stride * 0.65) * 6;
  const trunkY = headY - (spraying ? 86 : 45) + Math.sin(player.stride) * 4;
  drawTrunk(g, [trunkX - 24, headY, trunkX - 4, headY - 17, trunkX + 12, trunkY + 28, trunkX, trunkY],
    21, 12, bodyMain, bodyDark, bodyLight);
  g.fillStyle(bodyDark).fillEllipse(trunkX, trunkY - 3, 18, 8);
  if (spraying) {
    for (let i = 0; i < 16; i++) {
      const t = (clock * 2.8 + i / 16) % 1;
      const x = trunkX * (1 - t) + Math.sin(i * 4) * t * 139;
      const y = trunkY - 90 * t - Math.sin(t * Math.PI) * 48;
      g.fillStyle(i % 2 ? 0x60e1ff : 0xedffff, 1 - t * 0.66).fillCircle(x, y, 6 + t * 8);
    }
  }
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

  const hopTuck = Math.min(28, hopHeight * 0.28);
  const liftL = hopHeight > 0 ? hopTuck : Math.max(0, stride) * (6 + speedRatio * 12);
  const liftR = hopHeight > 0 ? hopTuck : Math.max(0, -stride) * (6 + speedRatio * 12);
  g.fillStyle(bodyDark, 1);
  g.fillRoundedRect(-80, 18 - liftL, 50, 96, 18);
  g.fillRoundedRect(30, 18 - liftR, 50, 96, 18);
  g.fillStyle(bodyMain, 1);
  g.fillRoundedRect(-75, 14 - liftL, 42, 90, 16);
  g.fillRoundedRect(33, 14 - liftR, 42, 90, 16);

  for (const side of [-1, 1]) {
    const lift = side < 0 ? liftL : liftR;
    for (let i = -1; i <= 1; i++) {
      g.fillStyle(0xf1d4bb, 0.88).fillEllipse(side * 55 + 11 * i, 95 - lift, 10, 8);
    }
  }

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

  const tailSwing = Math.sin(player.stride + clock * 1.7) * 14 - player.steer * 22 - (isDrifting ? driftDir * 24 : 0);
  g.lineStyle(7, bodyDark, 1);
  g.beginPath();
  g.moveTo(0, 16);
  g.lineTo(tailSwing * 0.5, 48);
  g.lineTo(tailSwing, 80);
  g.strokePath();
  g.fillStyle(0x202124, 1);
  g.fillEllipse(tailSwing, 84, 11, 18);

  for (const side of [-1, 1]) {
    g.fillStyle(0x164a56).fillRoundedRect(side * 51 - 14, -42, 28, 55, 10);
    g.fillStyle(player.saddleColor).fillRoundedRect(side * 51 - 10, -42, 20, 47, 6);
    g.fillStyle(0xffca47).fillTriangle(side * 51 - 9, -5, side * 51 + 9, -5, side * 51, 6);
    g.fillStyle(0xfff0b9).fillCircle(side * 51, -19, 3.4);
  }
  g.fillStyle(isRainbow ? rainbowCol : boostTimer > 0 ? 0xf59e0b : 0x125968, 1);
  g.fillRoundedRect(-58, -58, 116, 40, 12);
  g.fillStyle(boostTimer > 0 || isRainbow ? 0xfde047 : player.saddleColor, 1);
  g.fillRoundedRect(-52, -62, 104, 24, 10);
  g.fillStyle(0xfbbc04, 1);
  g.fillRect(-56, -42, 112, 6);

  const leanX = player.steer * 16 + (isDrifting ? driftDir * 22 : 0);
  g.fillStyle(0x1e3a5f, 1);
  g.fillRoundedRect(-38 + leanX * 0.3, -64, 18, 38, 8);
  g.fillRoundedRect(20 + leanX * 0.3, -64, 18, 38, 8);
  g.fillStyle(0x112f46, 1);
  g.fillRoundedRect(-23 + leanX * 0.6, -110, 46, 52, 12);
  g.fillStyle(player.saddleColor, 1);
  g.fillRoundedRect(-19 + leanX * 0.6, -108, 38, 46, 10);

  const scarfWave1 = Math.sin(clock * (16 + speedRatio * 12)) * (6 + speedRatio * 8) - driftDir * 18 - player.steer * 12;
  const scarfWave2 = Math.sin(clock * (16 + speedRatio * 12) - 1.2) * (10 + speedRatio * 12) - driftDir * 30 - player.steer * 18;
  g.lineStyle(12, 0xf05939, 1);
  g.beginPath();
  g.moveTo(leanX * 0.72, -108);
  g.lineTo(leanX * 0.72 + scarfWave1, -92);
  g.lineTo(leanX * 0.72 + scarfWave2, -74);
  g.strokePath();

  g.lineStyle(9, 0x10676b, 1);
  g.lineBetween(-20 + leanX * 0.6, -94, -36 + headShiftX * 0.4, -64);
  g.lineBetween(20 + leanX * 0.6, -94, 36 + headShiftX * 0.4, -64);
  const helmetX = leanX * 0.85;
  g.fillStyle(0xef5838).fillRoundedRect(-26 + leanX * 0.65, -115, 52, 13, 6);
  g.fillStyle(0x152f45).fillEllipse(helmetX, -128, 57, 54);
  g.fillStyle(0xe88c25).fillEllipse(helmetX, -131, 53, 50);
  g.fillStyle(0xffc342).fillEllipse(helmetX - 2, -135, 49, 42);
  g.fillStyle(0xffedac).fillEllipse(helmetX - 10, -146, 17, 9);
  g.fillStyle(0x273948).fillRoundedRect(helmetX - 29, -133, 58, 9, 4);
  g.fillStyle(0xfff7d7).fillRoundedRect(helmetX - 8, -134, 16, 10, 3);
  g.fillStyle(0x1a5365).fillRect(helmetX - 5, -132, 10, 6);

  if (segmentAt(state.circuit, player.z).terrain === 'tunnel') {
    const lamp = Math.max(0, Math.cos(((player.z % 4) / 4) * Math.PI * 2));
    g.fillStyle(0x0c1d30, 0.23).fillEllipse(0, -24, 240, 210);
    if (lamp > 0.08) {
      g.fillStyle(0xfff1b8, lamp * 0.24).fillEllipse(headShiftX * 0.5, -52, 168, 72);
      g.fillStyle(0xfff7d4, lamp * 0.26).fillEllipse(helmetX, -138, 62, 30);
    }
  }

  if (player.wetTimer > 0) {
    g.fillStyle(0x4dd6ff, 0.22).fillEllipse(0, -14, 212, 136);
    for (let i = 0; i < 7; i++) {
      const drop = (clock * 3.2 + i * 0.19) % 1;
      const dx = -84 + i * 28 + Math.sin(clock * 6 + i) * 5;
      const dy = -68 + drop * 145;
      g.fillStyle(0x7eeeff, (1 - drop) * 0.9).fillEllipse(dx, dy, 8, 13);
      g.fillStyle(0xeaffff, (1 - drop) * 0.85).fillCircle(dx - 1.5, dy - 2.5, 2.2);
    }
  }

  if (player.draftTime > 0.25 && !reducedMotion) {
    const ratio = Phaser.Math.Clamp((player.draftTime - 0.25) / 0.9, 0, 1);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const phase = (clock * 6 + i * 0.5) % 1;
        const sx = side * (95 + i * 24 + phase * 32);
        const sy = -105 + phase * 175;
        g.lineStyle(3.2, 0xbef8ff, (1 - phase) * ratio * 0.72);
        g.lineBetween(sx, sy, sx + side * 12, sy + 44);
      }
    }
  }

  if (isSpinning) {
    g.fillStyle(0xfbbc04, 1);
    for (let i = 0; i < 4; i += 1) {
      const a = clock * 14 + (i * Math.PI) / 2;
      g.fillCircle(Math.cos(a) * 42, -162 + Math.sin(a) * 10, 6);
    }
  }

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
        g.fillRoundedRect(sx, by, segW * fillRatio, bh, Math.min(4, segW * fillRatio / 2));
      }
    }
  }
  g.restore();
}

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
  const corner = Math.min(26, w * 0.25);
  const meta = activeItem ? ITEM_CATALOG[activeItem] : null;
  const accent = meta ? meta.hex : 0x94a3b8;

  hud.fillStyle(0x0f172a, 0.26);
  hud.fillRoundedRect(x + 4, y + 6, w, h, corner);

  hud.fillStyle(activeItem ? 0x1e293b : 0x334155, activeItem ? 0.92 : 0.72);
  hud.fillRoundedRect(x, y, w, h, corner);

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

  hud.fillStyle(0xffffff, 0.14);
  hud.fillRoundedRect(x + 6, y + 6, w - 12, h * 0.34, Math.min(20, h * 0.16));

  hud.lineStyle(Math.min(5, w * 0.048), activeItem ? accent : 0xcbd5e1, 1);
  hud.strokeRoundedRect(x, y, w, h, corner);
  hud.lineStyle(2, 0xffffff, 0.9);
  hud.strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, corner - 4);

  const iconY = cy;
  const iconScale = (size / 144) * popScale;
  if (activeItem) {
    drawItemIconArt(hud, cx, iconY, iconScale, activeItem, clock);
  } else {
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
    g.fillStyle(0xff6d00, 0.85);
    g.fillTriangle(cx - 28 * s, y + 18 * s, cx + 28 * s, y + 18 * s, cx, y - 42 * s);
    g.fillStyle(0xfef08a, 0.9);
    g.fillTriangle(cx - 16 * s, y + 16 * s, cx + 16 * s, y + 16 * s, cx, y - 24 * s);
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
    g.fillStyle(0xca8a04, 1);
    g.fillTriangle(cx, y - 34 * s, cx - 34 * s, y + 24 * s, cx + 34 * s, y + 24 * s);
    g.fillStyle(0xfacc15, 1);
    g.fillTriangle(cx, y - 34 * s, cx - 24 * s, y + 22 * s, cx + 24 * s, y + 22 * s);
    g.fillStyle(0xfef08a, 1);
    g.fillTriangle(cx, y - 28 * s, cx - 10 * s, y + 20 * s, cx + 10 * s, y + 20 * s);
    g.fillStyle(0xfacc15, 1);
    g.fillEllipse(cx - 26 * s, y + 20 * s, 20 * s, 10 * s);
    g.fillEllipse(cx + 26 * s, y + 20 * s, 20 * s, 10 * s);
    g.fillStyle(0x5d4037, 1);
    g.fillRoundedRect(cx - 4 * s, y - 40 * s, 8 * s, 10 * s, 3 * s);
    g.fillStyle(0x202124, 1);
    g.fillCircle(cx - 6 * s, y + 2 * s, 3.2 * s);
    g.fillCircle(cx + 6 * s, y + 2 * s, 3.2 * s);
  } else if (kind === 'roar') {
    const pulse = (clock * 2.5) % 1;
    g.lineStyle(5 * s, 0xef4444, 0.95);
    g.strokeCircle(cx, y, (16 + pulse * 10) * s);
    g.lineStyle(4 * s, 0xf97316, 0.85);
    g.strokeCircle(cx, y, (28 + pulse * 10) * s);
    g.lineStyle(3 * s, 0xfef08a, 0.7);
    g.strokeCircle(cx, y, (38 + pulse * 8) * s);
    g.fillStyle(0xea4335, 1);
    g.fillCircle(cx, y, 16 * s);
    g.fillStyle(0xffffff, 0.95);
    g.fillTriangle(cx - 6 * s, y - 8 * s, cx + 10 * s, y, cx - 6 * s, y + 8 * s);
  } else if (kind === 'coconut') {
    g.fillStyle(0x5d4037, 1);
    g.fillCircle(cx, y, 24 * s);
    g.fillStyle(0x8d6e63, 1);
    g.fillCircle(cx - 7 * s, y - 7 * s, 9 * s);
    g.fillStyle(0x3e2723, 1);
    g.fillCircle(cx - 5 * s, y - 2 * s, 3.2 * s);
    g.fillCircle(cx + 5 * s, y - 2 * s, 3.2 * s);
    g.fillCircle(cx, y + 6 * s, 3.5 * s);
    g.lineStyle(3.5 * s, 0x22c55e, 1);
    g.strokeCircle(cx, y, 34 * s);
    g.lineBetween(cx - 42 * s, y, cx - 26 * s, y);
    g.lineBetween(cx + 26 * s, y, cx + 42 * s, y);
    g.lineBetween(cx, y - 42 * s, cx, y - 26 * s);
    g.lineBetween(cx, y + 26 * s, cx, y + 42 * s);
  } else {
    const palette = [0xff8262, 0xffd35a, 0x80ecad, 0x80caff, 0xce9bff];
    for (let i = 0; i < palette.length; i++) {
      g.lineStyle(7 * s, palette[i]).beginPath();
      g.arc(cx, y + s * 4, s * (48 - i * 6.5), Math.PI, Math.PI * 2).strokePath();
    }
    g.fillStyle(0xfff8e5);
    g.fillCircle(cx - 29 * s, y + 11 * s, 14 * s);
    g.fillCircle(cx + 29 * s, y + 11 * s, 14 * s);
    g.fillEllipse(cx, y + 9 * s, 49 * s, 40 * s);
    g.lineStyle(10 * s, 0xfff8e5).beginPath().moveTo(cx, y + 22 * s);
    g.lineTo(cx, y + 36 * s).lineTo(cx + 12 * s, y + 41 * s).lineTo(cx + 18 * s, y + 32 * s).strokePath();
    g.fillStyle(0x172e48).fillCircle(cx - 10 * s, y + 10 * s, 3.5 * s).fillCircle(cx + 10 * s, y + 10 * s, 3.5 * s);
  }
}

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
