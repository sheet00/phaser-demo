import type Phaser from 'phaser';

const STEPS = 18;
const sections = Array.from({ length: STEPS + 1 }, () => ({ x: 0, y: 0, nx: 0, ny: 0 }));

// 3次ベジェの法線に沿って輪郭と明暗を描く。断面は各象の描画が完了するたびに再利用する。
export function drawTrunk(g: Phaser.GameObjects.Graphics,
  curve: [number, number, number, number, number, number, number, number],
  base: number, tip: number, main: number, shade: number, light: number): void {
  const [ax, ay, bx, by, cx, cy, dx, dy] = curve;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const v = 1 - t;
    const s = sections[i];
    s.x = v ** 3 * ax + 3 * v * v * t * bx + 3 * v * t * t * cx + t ** 3 * dx;
    s.y = v ** 3 * ay + 3 * v * v * t * by + 3 * v * t * t * cy + t ** 3 * dy;
    const tx = v * v * (bx - ax) + 2 * v * t * (cx - bx) + t * t * (dx - cx);
    const ty = v * v * (by - ay) + 2 * v * t * (cy - by) + t * t * (dy - cy);
    const scale = (base * v + tip * t) / Math.max(0.01, Math.hypot(tx, ty));
    s.nx = -ty * scale;
    s.ny = tx * scale;
  }
  const band = (a: number, b: number, color: number, alpha = 1) => {
    g.fillStyle(color, alpha).beginPath();
    g.moveTo(ax + sections[0].nx * a, ay + sections[0].ny * a);
    for (let i = 1; i <= STEPS; i++) {
      const s = sections[i];
      g.lineTo(s.x + s.nx * a, s.y + s.ny * a);
    }
    for (let i = STEPS; i >= 0; i--) {
      const s = sections[i];
      g.lineTo(s.x + s.nx * b, s.y + s.ny * b);
    }
    g.closePath().fillPath();
  };
  band(-1, 1, shade);
  band(-0.81, 0.86, main);
  band(0.41, 0.72, light, 0.55);
  g.lineStyle(base * 0.09, shade, 0.53);
  for (let i = 2; i < STEPS; i += 4) {
    const { x, y, nx, ny } = sections[i];
    g.lineBetween(x - nx * 0.47, y - ny * 0.47, x + nx * 0.37, y + ny * 0.37);
  }
}
