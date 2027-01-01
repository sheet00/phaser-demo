import type Phaser from 'phaser';
import { drawTrunk } from './trunk';
import type { RacerState } from './types';

type Graphics = Phaser.GameObjects.Graphics;

function rider(g: Graphics, color: number, t: number, isPlayer: boolean): void {
  const wind = Math.sin(t * 5.2) * 8;
  g.fillStyle(0xc94739);
  g.fillTriangle(15, -99, 139, -146 + wind, 91, -105);
  g.fillStyle(0xff6c47).fillTriangle(15, -97, 154, -120 + wind, 117, -89);
  g.fillStyle(0x153346).fillRoundedRect(-38, -114, 80, 79, 31);
  g.fillStyle(color).fillRoundedRect(-32, -117, 67, 74, 29);
  for (const sign of [-1, 1]) {
    g.lineStyle(18, 0x223d56).lineBetween(25 * sign, -102, 59 * sign, -75);
    g.fillStyle(0xffcf7a).fillCircle(57 * sign, -74, 11);
  }
  g.fillStyle(0x143249).fillCircle(0, -141, 53);
  g.fillStyle(isPlayer ? 0xffbd32 : 0xfff8d6).fillCircle(0, -145, 49);
  g.fillStyle(0xffebac).fillEllipse(-16, -170, 40, 24);
  g.fillStyle(0x683e30).fillEllipse(-3, -134, 90, 81);
  g.fillStyle(0xe69c6a).fillEllipse(-4, -131, 84, 71);
  g.fillStyle(0xffc28b).fillEllipse(-9, -129, 73, 62);
  g.fillStyle(0x1a334a).fillRoundedRect(-52, -151, 101, 36, 17);
  for (const sign of [-1, 1]) {
    const x = sign * 22 - 4;
    g.fillStyle(0xfff5c9).fillRoundedRect(x - 20, -150, 40, 33, 14);
    g.fillStyle(0x135b73).fillRoundedRect(x - 17, -147, 34, 27, 12);
    g.fillStyle(0x49c4cb).fillEllipse(x - 2, -140, 23, 11);
    g.fillStyle(0xe8ffff).fillEllipse(x - 6, -141, 9, 5);
  }
  g.lineStyle(3.7, 0x913b2d);
  g.beginPath().arc(-4, -117, 12, 0.28, Math.PI - 0.28).strokePath();
  g.fillStyle(0xe74d38).fillRoundedRect(-35, -102, 71, 17, 8);
  g.fillStyle(0xffbd3b).fillCircle(26, -94, 7);
}

function trunk(g: Graphics, main: number, shade: number, light: number, t: number): void {
  const swing = Math.sin(t * 2.7) * 12;
  g.fillStyle(main).fillEllipse(-5, 21, 76, 60);
  drawTrunk(g, [-5, 20, -5, 187, -169 - swing, 113, -116, 45 + swing], 38, 18, main, shade, light);
  g.fillStyle(main).fillEllipse(-116, 44 + swing, 41, 29);
  g.fillStyle(shade).fillEllipse(-118, 41 + swing, 33, 18);
  g.fillStyle(0x2b3542).fillEllipse(-119, 40 + swing, 24, 11);
}

export function drawMascot(g: Graphics, x: number, y: number, size: number, r: RacerState,
  time: number, running: boolean): void {
  const mammoth = r.weight > 1.2;
  const shade = r.darkColor;
  const main = r.bodyColor;
  const light = mammoth ? 0xb78352 : 0xb4cee0;
  const color = r.saddleColor;
  const phase = time * (running ? 10.5 : 3.4);
  const step = Math.sin(phase);
  const lift = Math.abs(step) * (running ? 12 : 4);
  g.save().translateCanvas(x, y).scaleCanvas(size, size);
  g.fillStyle(0x143342, 0.2).fillEllipse(6, 173, 298 - lift * 2, 43);
  g.fillStyle(0x163541, 0.24).fillEllipse(6, 174, 210, 23);
  g.translateCanvas(0, -lift).rotateCanvas(running ? -0.078 + step * 0.026 : step * 0.023);
  g.fillStyle(shade).fillEllipse(9, 64, 228, 180);
  g.fillStyle(main).fillEllipse(5, 55, 207, 171);
  for (const side of [-1, 1]) {
    const foot = 125 + side * step * (running ? 25 : 5);
    const fx = side * (running ? 78 + side * step * 12 : 62);
    g.fillStyle(shade).fillRoundedRect(fx - 37, 49, 75, foot - 2, 30);
    g.fillStyle(main).fillRoundedRect(fx - 33, 46, 66, foot - 6, 27);
    g.fillStyle(shade).fillEllipse(fx, foot + 22, 74, 51);
    g.fillStyle(0xf3d4ab).fillEllipse(fx - 18, foot + 15, 15, 15);
    g.fillEllipse(fx, foot + 12, 16, 17).fillEllipse(fx + 18, foot + 15, 15, 15);
    const earX = side * 117;
    const earY = Math.sin(phase + 0.68) * 5 - 20;
    g.fillStyle(shade).fillEllipse(earX, earY, 161, 176);
    g.fillStyle(main).fillEllipse(earX, earY - 5, 150, 164);
    g.fillStyle(light, 0.83).fillEllipse(side * 130, earY - 59, 83, 37);
    g.fillStyle(mammoth ? 0x644139 : 0xd38478).fillEllipse(side * 124, earY + 2, 114, 123);
    g.fillStyle(mammoth ? 0x8d5142 : 0xf3aaa0).fillEllipse(side * 120, earY, 98, 111);
    g.fillStyle(shade).fillEllipse(side * 164, earY + 35, 39, 33);
    g.fillStyle(main).fillEllipse(side * 162, earY + 30, 40, 31);
  }
  rider(g, color, time, r.isPlayer);
  g.fillStyle(shade).fillEllipse(0, -5, 223, 189);
  g.fillStyle(main).fillEllipse(-2, -9, 212, 174);
  g.fillStyle(light, 0.66).fillEllipse(-15, -49, 140, 56);
  g.fillStyle(0x20384a, 0.6).fillRoundedRect(-101, -64, 202, 27, 12);
  g.fillStyle(color).fillRoundedRect(-101, -69, 202, 25, 11);
  g.fillStyle(0xffc344).fillRoundedRect(-99, -54, 198, 6, 3);
  g.fillStyle(0xffca49).fillTriangle(-25, -68, 25, -68, 0, -22);
  g.fillStyle(0xfff2be).fillTriangle(-14, -63, 14, -63, 0, -37);
  if (mammoth) {
    for (let i = -3; i <= 3; i++) {
      g.fillStyle(0x694331).fillTriangle(22 * i - 19, -49, 22 * i + 16, -49, i * 20 - 8, -18 - Math.abs(i) * 3);
    }
  }
  for (const side of [-1, 1]) {
    const ex = side * 50 - 6;
    const blinking = time % 5.7 > 5.55;
    if (blinking) {
      g.lineStyle(6, shade).lineBetween(ex - 14, -3, ex + 13, -4);
    } else {
      g.fillStyle(0xfff6d9).fillEllipse(ex, -7, 37, 43);
      g.fillStyle(0x152e40).fillEllipse(ex - 4, -5, 26, 33);
      g.fillStyle(0xffffff).fillCircle(ex - 9, -13, 6);
      g.fillCircle(ex + 2, -3, 2.5);
    }
    g.fillStyle(0xdd8e78, 0.78).fillEllipse(ex + side * 18, 20, 35, 13);
    const tip = mammoth ? -44 : 1;
    g.fillStyle(0xe1b57c).fillTriangle(side * 48, 42, side * 87, 70, side * 89, tip);
    g.fillStyle(0xfff4d4).fillTriangle(side * 49, 42, side * 78, 63, side * 89, tip);
  }
  trunk(g, main, shade, light, time);
  g.restore();
}
