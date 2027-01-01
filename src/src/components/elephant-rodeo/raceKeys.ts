import type { DrivingInput } from './raceModel';
import type { RacePhase } from './types';
import type { RaceSession } from './raceSession';
import type { UiAction } from './uiCanvas';

const gameKeys = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'KeyW', 'KeyS',
  'Space', 'KeyX', 'KeyZ', 'KeyC', 'KeyV', 'ShiftLeft', 'ShiftRight', 'Escape',
  'KeyP', 'KeyB', 'KeyF', 'KeyM', 'KeyH', 'KeyT', 'KeyR', 'KeyQ', 'Enter', 'NumpadEnter',
]);

export function isGameKey(code: string): boolean {
  return gameKeys.has(code);
}

export function commandFor(code: string, phase: RacePhase, overlay: RaceSession['overlay']): UiAction | 'next' | 'prev' | null {
  const accept = code === 'Space' || code === 'Enter' || code === 'NumpadEnter';
  const escape = code === 'Escape' || code === 'KeyP';
  if (code === 'KeyM') return 'mute';
  if (code === 'KeyF') return 'fullscreen';
  if (code === 'KeyB') return 'auto';
  if (overlay) {
    if (code === 'ArrowLeft' || code === 'ArrowRight') return 'guidePage';
    if (escape || accept || code === 'KeyH') return 'resume';
    if (overlay === 'pause' && code === 'KeyR') return 'retry';
    if (overlay === 'pause' && code === 'KeyQ') return 'title';
  } else if (phase === 'title') {
    if (accept) return 'start';
    if (code === 'KeyT') return 'difficulty';
    if (code === 'KeyH') return 'help';
    if (code === 'KeyQ') return 'home';
    if (['ArrowRight', 'ArrowDown', 'KeyD', 'KeyS'].includes(code)) return 'next';
    if (['ArrowLeft', 'ArrowUp', 'KeyA', 'KeyW'].includes(code)) return 'prev';
  } else if (phase === 'finished') {
    if (accept || code === 'KeyR') return 'retry';
    if (code === 'KeyQ' || code === 'Escape') return 'title';
    if (code === 'KeyH') return 'home';
  } else if (phase !== 'celebration' && escape) {
    return 'pause';
  }
  return null;
}

export class RaceKeys {
  private held = new Set<string>();
  private tapped = new Set<string>();
  private blocked = new Set<string>();
  private launchKey = '';

  down(code: string, countdown: number): void {
    this.held.add(code);
    // カウントダウン中に押したドリフトやアイテムを、発走直後の操作として予約しない。
    if (countdown > 0) {
      if (countdown <= 1 && (code === 'ArrowUp' || code === 'KeyW')) this.launchKey = code;
      if (code === 'Space' || code === 'KeyZ') this.blocked.add(code);
    } else {
      this.blocked.delete(code);
      this.tapped.add(code);
    }
  }

  up(code: string): void {
    this.held.delete(code);
    this.blocked.delete(code);
    if (this.launchKey === code) this.launchKey = '';
  }

  rocketReady(): boolean {
    return !!this.launchKey && this.held.has(this.launchKey);
  }

  clear(): void {
    this.held.clear();
    this.tapped.clear();
    this.blocked.clear();
    this.launchKey = '';
  }

  read(autoAccel: boolean): DrivingInput {
    const down = (code: string) => this.held.has(code) || this.tapped.has(code);
    const driftKey = (code: string) => !this.blocked.has(code) && down(code);
    const left = down('ArrowLeft') || down('KeyA');
    const right = down('ArrowRight') || down('KeyD');
    const brake = down('ArrowDown') || down('KeyS');
    const input = {
      steer: Number(right) - Number(left),
      gas: !brake && (autoAccel || down('ArrowUp') || down('KeyW')),
      brake,
      drift: driftKey('Space') || driftKey('KeyZ'),
      useItem: this.tapped.has('KeyX') || this.tapped.has('ShiftLeft') || this.tapped.has('ShiftRight'),
      special: this.tapped.has('KeyC'),
      spray: this.tapped.has('KeyV'),
    };
    this.tapped.clear();
    return input;
  }
}
