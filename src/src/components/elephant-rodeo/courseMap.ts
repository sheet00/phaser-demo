import type Phaser from 'phaser';
import type { CircuitData } from './types';
import type { Race } from './raceModel';

type Graphics = Phaser.GameObjects.Graphics;

export function drawCircuit(g: Graphics, circuit: CircuitData, x: number, y: number, size: number,
  color: number, thickness: number): void {
  const points = circuit.minimap;
  g.lineStyle(thickness, color).beginPath().moveTo(x + points[0].x * size, y + points[0].y * size);
  for (let i = 6; i < points.length; i += 6) {
    g.lineTo(x + points[i].x * size, y + points[i].y * size);
  }
  g.closePath().strokePath();
}

export function renderMinimap(g: Graphics, race: Race, x: number, y: number, size: number): void {
  const { circuit, player } = race;
  const pts = circuit.minimap;
  const s = size / 150;
  drawCircuit(g, circuit, x, y, size, 0x123646, 13 * s);
  drawCircuit(g, circuit, x, y, size, 0xfff6db, 7 * s);
  for (const cut of circuit.shortcuts) {
    g.lineStyle(3 * s, 0x19bba2);
    const a = pts[cut.start];
    const b = pts[cut.end];
    g.lineBetween(x + a.x * size, y + a.y * size, x + b.x * size, y + b.y * size);
  }
  const start = pts[0];
  const sx = x + start.x * size;
  const sy = y + start.y * size;
  const dx = Math.sin(start.angle) * 9 * s;
  const dy = -Math.cos(start.angle) * 9 * s;
  g.lineStyle(5 * s, 0xf15a40).lineBetween(sx - dx, sy - dy, sx + dx, sy + dy);
  for (const r of race.rivals) {
    if (r.finished) continue;
    const p = pts[Math.floor(r.z) % pts.length];
    const rx = x + p.x * size;
    const ry = y + p.y * size;
    if (r.intent) g.lineStyle(3 * s, 0xff704a).strokeCircle(rx, ry, 9.5 * s);
    g.fillStyle(r.saddleColor).fillCircle(rx, ry, 5.4 * s);
    g.lineStyle(1.9 * s, 0x153348).strokeCircle(rx, ry, 5.4 * s);
  }
  const p = pts[Math.floor(player.z) % pts.length];
  g.save().translateCanvas(x + p.x * size, y + p.y * size).rotateCanvas(p.angle).scaleCanvas(s, s);
  g.fillStyle(0x153348).fillTriangle(16, 0, -10, -11, -10, 11);
  g.fillStyle(0xffc441).fillTriangle(11, 0, -7, -7, -7, 7);
  g.restore();
}
