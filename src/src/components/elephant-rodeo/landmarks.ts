import type Phaser from 'phaser';
import { lanePoint } from './projection';
import type { RoadSlice } from './projection';
import { quad } from './scenery';
import type { CircuitData, TrackSegment } from './types';

type Graphics = Phaser.GameObjects.Graphics;

function drawStand(g: Graphics, x: number, y: number, scale: number, time: number, color: number): void {
  const fabric = [color, 0xffc441, 0xe85846, 0x14958d, 0xfff5de];
  g.save().translateCanvas(x, y).scaleCanvas(scale, scale);
  g.fillStyle(0x222332, 0.26).fillEllipse(0, 0, 310, 45, 16);
  g.fillStyle(0x553d3a).fillRect(-130, -177, 12, 176).fillRect(118, -177, 12, 176);
  g.fillStyle(0x224259).fillRoundedRect(-143, -100, 286, 98, 7);
  g.fillStyle(0x492d36, 0.85).fillRect(-135, -138, 270, 66);
  for (let i = 0; i < 7; i++) {
    const sx = -111 + 37 * i;
    const wave = Math.sin(i * 1.13 + time * 6);
    const sy = -88 - wave * 7 - (i % 2) * 15;
    const feather = fabric[i % fabric.length];
    if (i % 2 === 0) {
      g.lineStyle(3, 0xffd170).lineBetween(sx + 16, sy + 28, sx + wave * 23, sy - 48);
      g.fillStyle(feather).fillTriangle(sx + wave * 23, sy - 48, sx + wave * 23 + 33, sy - 39, sx + wave * 23, sy - 28);
    }
    g.fillStyle(feather).fillRoundedRect(sx - 15, sy + 8, 30, 48, 11);
    g.fillStyle(i % 2 === 0 ? 0xe99751 : 0xb3a59e);
    g.fillCircle(sx, sy, 17).fillCircle(sx - 12, sy - 11, 7).fillCircle(sx + 12, sy - 11, 7);
    if (scale > 0.23) g.fillStyle(0x192c3b).fillCircle(sx - 6, sy, 2.7).fillCircle(sx + 6, sy, 2.7);
  }
  g.fillStyle(color).fillRect(-149, -60, 298, 51);
  g.fillStyle(0xffdb6b).fillRect(-151, -66, 302, 8);
  for (let i = 0; i < 10; i++) {
    const sx = -150 + i * 30;
    g.fillStyle(i % 2 ? 0xfff4d8 : color);
    quad(g, sx, -185, sx + 30, -185, sx + 30, -151, sx, -151);
    g.fillEllipse(sx + 15, -151, 30, 18, 10);
    if (i % 2) g.fillStyle(0xffe2a5).fillTriangle(sx - 12, -50, sx + 14, -50, sx, -23);
  }
  g.restore();
}

function drawSign(g: Graphics, x: number, y: number, s: number, sign: NonNullable<TrackSegment['sign']>): void {
  g.save().translateCanvas(x, y).scaleCanvas(s, s);
  g.fillStyle(0x2e323d).fillRect(-7, -95, 14, 96);
  g.fillStyle(0x112f3c).fillRoundedRect(-54, -174, 108, 100, 15);
  const gate = sign.kind === 'gate';
  g.lineStyle(6, gate ? 0xffb83d : 0x78f1ef).strokeRoundedRect(-47, -167, 94, 86, 10);
  if (gate) {
    g.fillStyle(0xffc94b);
    g.fillTriangle(34 * sign.side, -124, -4 * sign.side, -154, -4 * sign.side, -94);
    g.fillRect(sign.side > 0 ? -33 : 0, -135, 33, 22);
  } else if (sign.kind === 'ramp') {
    for (const y0 of [-146, -119]) {
      g.lineStyle(11, 0xfff9da).beginPath().moveTo(-28, y0 + 16).lineTo(0, y0).lineTo(28, y0 + 16).strokePath();
    }
  } else {
    g.fillStyle(0x52d5ff).fillCircle(0, -115, 22).fillTriangle(0, -157, -20, -123, 20, -123);
    g.fillStyle(0xe4fcff).fillEllipse(-9, -116, 8, 15);
  }
  g.restore();
}

export function drawLandmarks(g: Graphics, width: number, n: RoadSlice, c: CircuitData, t: number): void {
  const seg = c.segments[n.idx];
  if (seg.sign && n.scale > 0.065) {
    const x = lanePoint(n, seg.sign.side * 1.136);
    if (x > -90 * n.scale && x < width + 90 * n.scale) drawSign(g, x, n.y, n.scale, seg.sign);
  }
  if (n.idx !== 5 && n.idx !== 16 && n.idx !== c.length - 8 && n.idx !== c.length - 19) return;
  for (const side of [-1, 1]) {
    const x = lanePoint(n, side * 1.73);
    if (x < -175 * n.scale || x > width + 175 * n.scale || n.scale < 0.091) continue;
    drawStand(g, x, n.y, n.scale, t + side + n.idx, side < 0 ? 0xd6463b : 0x107f79);
  }
}
