import type Phaser from 'phaser';
import { TEXT_STYLE } from '../old-testament-rpg/typography';
import type { RaceSession } from './raceSession';

export const INK = 0x102e42;
export const GOLD = 0xffc444;
export const PALE = 0xfff7dd;
export const CORAL = 0xee583f;
export const TEAL = 0x12897f;
export const LIGHT = '#fff7dd';
export const DARK = '#102e42';
export const YELLOW = '#ffcc4b';

export type UiAction = 'start' | 'home' | 'select' | 'difficulty' | 'help' | 'mute' | 'auto'
  | 'fullscreen' | 'pause' | 'resume' | 'retry' | 'title' | 'guidePage';

export interface RaceView extends RaceSession {
  itemGuide: boolean;
  muted: boolean;
  fullscreen: boolean;
  rankPop: number;
  itemPop: number;
  banner: string;
  bannerTime: number;
  bannerColor: number;
}

interface Region {
  action: UiAction;
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Label {
  text: Phaser.GameObjects.Text;
  size: number;
  color: string;
  frame: number;
}

interface TypeOptions {
  color?: string;
  align?: 'center' | 'left' | 'right';
  normal?: boolean;
  max?: number;
  angle?: number;
  alpha?: number;
}

export class UiCanvas {
  readonly g: Phaser.GameObjects.Graphics;
  width = 0;
  height = 0;
  unit = 1;
  private scene: Phaser.Scene;
  private labels = new Map<string, Label>();
  private regions: Region[] = [];
  private frame = 0;
  private pointerX = -1;
  private pointerY = -1;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.g = scene.add.graphics();
  }

  begin(width: number, height: number): void {
    this.unit = Math.min(width / 1200, height / 688);
    this.width = width / this.unit;
    this.height = height / this.unit;
    this.g.clear().setScale(this.unit);
    this.regions.length = 0;
    this.frame++;
  }

  end(): void {
    for (const label of this.labels.values()) {
      if (label.frame !== this.frame && label.text.visible) label.text.setVisible(false);
    }
    const canvas = this.scene.game.canvas;
    const cursor = this.hit(this.pointerX, this.pointerY) ? 'pointer' : 'default';
    if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;
  }

  move(x: number, y: number): void {
    this.pointerX = x;
    this.pointerY = y;
  }

  hit(x: number, y: number): Region | undefined {
    return this.regions.find(r => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height);
  }

  region(action: UiAction, x: number, y: number, w: number, h: number, index = 0): boolean {
    const u = this.unit;
    const rect = { action, index, x: x * u, y: y * u, width: w * u, height: h * u };
    this.regions.push(rect);
    return this.pointerX >= rect.x && this.pointerX <= rect.x + rect.width &&
      this.pointerY >= rect.y && this.pointerY <= rect.y + rect.height;
  }

  // 日本語の輪郭を保つため、画面のスケールに応じて文字を実ピクセルサイズで作り直す。
  text(id: string, content: string, x: number, y: number, size: number, options: TypeOptions = {}): Phaser.GameObjects.Text {
    const u = this.unit;
    const px = Math.max(13, Math.round(size * u));
    const color = options.color ?? LIGHT;
    let label = this.labels.get(id);
    if (!label) {
      const text = this.scene.add.text(0, 0, content, {
        ...TEXT_STYLE, color, fontSize: px, fontStyle: options.normal ? 'normal' : 'bold',
      });
      label = { text, size: px, color, frame: this.frame };
      this.labels.set(id, label);
    }
    label.frame = this.frame;
    const obj = label.text;
    if (label.size !== px) {
      obj.setFontSize(px);
      label.size = px;
    }
    if (label.color !== color) {
      obj.setColor(color);
      label.color = color;
    }
    if (content !== obj.text) obj.setText(content);
    const align = options.align === 'left' ? 0 : options.align === 'right' ? 1 : 0.5;
    const fit = options.max ? Math.min(1, options.max * u / Math.max(obj.width, 1)) : 1;
    obj.setOrigin(align, 0.5).setPosition(Math.round(x * u), Math.round(y * u))
      .setAngle(options.angle ?? 0).setScale(fit).setAlpha(options.alpha ?? 1).setVisible(true);
    return obj;
  }

  button(action: UiAction, caption: string, cx: number, cy: number, width: number, height: number,
    primary = false, size = 18): void {
    const x = cx - width / 2;
    const y = cy - height / 2;
    const hover = this.region(action, x, y, width, height);
    const fill = primary ? (hover ? PALE : GOLD) : (hover ? 0x277376 : 0x204659);
    this.g.fillStyle(0x081d2b, 0.48).fillRoundedRect(x, y + 4, width, height, 9);
    this.g.fillStyle(fill).fillRoundedRect(x, y, width, height, 9);
    if (hover) this.g.lineStyle(2.5, PALE, 0.9).strokeRoundedRect(x, y, width, height, 9);
    this.text('button-' + action, caption, cx, cy - 1, size, { color: primary ? DARK : LIGHT, max: width - 15 });
  }
}
