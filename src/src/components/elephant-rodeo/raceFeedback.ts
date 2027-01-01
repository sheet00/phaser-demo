import { CORAL, GOLD, PALE } from './uiCanvas';
import type { RaceView } from './uiCanvas';
import type { RaceEvent } from './raceModel';
import type { RaceSoundEngine } from './sound';
import type { CourseId, RaceRenderState, SnowParticle } from './types';
import { TOTAL_LAPS } from './types';

export function makeSnow(width: number, height: number, courseId: CourseId = 'blizzard'): SnowParticle[] {
  const count = courseId === 'blizzard' ? 66 : courseId === 'sunset' ? 42 : 34;
  return Array.from({ length: count }, () => {
    if (courseId === 'savanna') {
      return {
        x: Math.random() * width, y: Math.random() * height,
        vx: -18 - Math.random() * 28, vy: -8 + Math.random() * 24, size: 1.5 + Math.random() * 2.2,
      };
    }
    if (courseId === 'sunset') {
      return {
        x: Math.random() * width, y: Math.random() * height,
        vx: -95 - Math.random() * 110, vy: 18 + Math.random() * 44, size: 1.4 + Math.random() * 2.4,
      };
    }
    return {
      x: Math.random() * width, y: Math.random() * height,
      vx: -40 - Math.random() * 78, vy: 110 + Math.random() * 142, size: 1.2 + Math.random() * 2.9,
    };
  });
}

export function animateEffects(state: RaceRenderState, width: number, height: number, dt: number): void {
  state.screenFlash = Math.max(0, state.screenFlash - dt * 1.8);
  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const s = state.shockwaves[i];
    s.life += dt;
    if (s.life >= s.maxLife) state.shockwaves.splice(i, 1);
  }
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.vy += p.gravity * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt;
  }
  for (const p of state.snow) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < -8) p.x = width + 7;
    else if (p.x > width + 8) p.x = -7;
    if (p.y > height + 8) {
      p.x = Math.random() * width;
      p.y = -7;
    } else if (p.y < -8) {
      p.x = Math.random() * width;
      p.y = height + 7;
    }
  }
}

export function banner(v: RaceView, content: string, color = GOLD, duration = 0.78): void {
  v.banner = content;
  v.bannerColor = color;
  v.bannerTime = duration;
}

const colors = [0x21b5a2, 0xff6f4d, GOLD, 0x81dafa, 0xca91ef, PALE];

export function celebrate(v: RaceView, width: number, height: number): void {
  if (v.reducedMotion) return;
  for (let i = 0; i < 126; i++) {
    v.state.particles.push({
      x: Math.random() * width, y: -10 - Math.random() * height * 0.5,
      vx: (Math.random() - 0.5) * 148, vy: height * (0.08 + Math.random() * 0.22),
      size: 7 + Math.random() * 9, color: colors[i % colors.length],
      life: 0, maxLife: 3.4 + Math.random() * 2.2, gravity: 40,
      shape: 'confetti', rot: 0, vrot: (Math.random() - 0.5) * 10,
    });
  }
}

function burst(v: RaceView, width: number, height: number,
  type: 'box' | 'land' | 'wood' | 'spark' | 'splash' | 'wind'): void {
  if (v.reducedMotion) return;
  const falling = type === 'box' || type === 'wood' || type === 'spark';
  const dust = v.state.circuit.preset.isMammoth ? 0xffffff : 0xf3dfb6;
  const scale = Math.min(width / 1200, height / 690);
  const count = type === 'box' || type === 'wood' ? 22 : type === 'splash' ? 18 : 12;
  for (let i = 0; i < count; i++) {
    const x = (i % 2 ? 1 : -1) * (24 + Math.random() * 58);
    const color = type === 'box' ? colors[i % colors.length]
      : type === 'wood' ? (i % 2 ? 0xae642d : GOLD)
      : type === 'spark' ? (i % 2 ? GOLD : 0xfff5c0)
      : type === 'splash' ? (i % 2 ? 0x5be3ff : 0xe4ffff)
      : type === 'wind' ? (i % 2 ? 0x8ef6ff : 0xffffff)
      : dust;
    v.state.particles.push({
      x: width * 0.5 + x * scale, y: height * (type === 'land' ? 0.87 : 0.77),
      vx: x * (falling ? 6 : type === 'wind' ? 4.8 : 3.4) * scale,
      vy: -(48 + Math.random() * (falling ? 240 : type === 'wind' ? 185 : 130)) * scale,
      size: (6 + Math.random() * 11) * scale, life: 0, maxLife: 0.36 + Math.random() * 0.3,
      color,
      gravity: (falling ? 628 : type === 'wind' ? 40 : 290) * scale,
      shape: falling ? 'shard' : 'circle',
      rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 17,
    });
  }
}

function flash(v: RaceView, color: number, amount = 0.42): void {
  if (v.reducedMotion) return;
  v.state.flashColor = color;
  v.state.screenFlash = Math.max(v.state.screenFlash, amount);
}

function ring(v: RaceView, width: number, height: number, color: number): void {
  if (v.reducedMotion) return;
  v.state.shockwaves.push({
    x: width / 2, y: height * 0.77, radius: 26, maxRadius: height * 0.59,
    color, life: 0, maxLife: 0.49,
  });
}

export function rocketBurst(v: RaceView, width: number, height: number): void {
  ring(v, width, height, GOLD);
  burst(v, width, height, 'spark');
  flash(v, GOLD, 0.28);
}

export function handleRaceEvent(v: RaceView, sound: RaceSoundEngine, event: RaceEvent, width: number, height: number): void {
  const { kind, value, racer } = event;
  if (!racer.isPlayer) return;
  switch (kind) {
    case 'hop':
      sound.playHop();
      break;
    case 'drift':
      sound.playDriftTierUp(value as 1 | 2 | 3);
      break;
    case 'land':
      sound.playLand();
      if (value) {
        burst(v, width, height, 'land');
        sound.playBoost(value === 2);
        if (value === 2) ring(v, width, height, 0x7cecff);
        banner(v, value === 2 ? '滑空ボーナス！' : '着地ターボ！');
      }
      break;
    case 'launch':
      sound.playLaunch();
      burst(v, width, height, 'wind');
      break;
    case 'geyser':
      sound.playGeyser();
      burst(v, width, height, 'splash');
      ring(v, width, height, 0x5be3ff);
      banner(v, '間欠泉ジャンプ！', 0x7cecff);
      break;
    case 'smash':
      sound.playBoulderSmash();
      burst(v, width, height, 'wood');
      burst(v, width, height, 'spark');
      ring(v, width, height, GOLD);
      banner(v, '大岩を粉砕！', GOLD);
      break;
    case 'glide':
      sound.playGlide();
      ring(v, width, height, 0x7cecff);
      break;
    case 'draft':
      sound.playDraft();
      ring(v, width, height, 0x7cecff);
      burst(v, width, height, 'wind');
      banner(v, 'スリップストリーム！', 0x8ef6ff, 0.9);
      break;
    case 'bump':
      sound.playBump();
      burst(v, width, height, 'spark');
      break;
    case 'wet':
      sound.playWetHit();
      burst(v, width, height, 'splash');
      flash(v, 0x38bdf8, 0.34);
      break;
    case 'stomp':
      sound.playLand();
      sound.playElephantRoar();
      burst(v, width, height, 'land');
      ring(v, width, height, GOLD);
      banner(v, value ? '踏みつけ！　' + value + '頭に命中' : '踏みつけターボ！');
      break;
    case 'charge':
      sound.playBoost(true);
      ring(v, width, height, GOLD);
      banner(v, racer.weight > 1.2 ? 'マンモス突進！' : '突進！');
      break;
    case 'guard':
      sound.playItemLock();
      ring(v, width, height, 0x55dbff);
      banner(v, '防御成功！', 0x8dffda);
      break;
    case 'water':
      sound.playWaterSpray();
      burst(v, width, height, 'splash');
      if (value) {
        banner(v, '放水！　' + value + '頭に命中', 0x77e8ff);
        sound.playItemLock();
      }
      break;
    case 'refill':
      banner(v, '給水完了　 V で放水', 0x8eefff);
      sound.playItemLock();
      break;
    case 'break':
      sound.playBoxBreak();
      burst(v, width, height, 'wood');
      banner(v, '近道を開通！', 0x8dffda);
      break;
    case 'blocked':
      sound.playBump();
      burst(v, width, height, 'spark');
      banner(v, '縞の柵は C の突進で壊そう', PALE, 1.3);
      break;
    case 'turbo':
      sound.playBoost(value >= 2);
      if (value >= 2) ring(v, width, height, value >= 3 ? 0xc084fc : GOLD);
      break;
    case 'pad':
      sound.playBoost();
      break;
    case 'spin':
      sound.playSpinHit();
      burst(v, width, height, 'spark');
      flash(v, CORAL, 0.45);
      break;
    case 'box':
      sound.playBoxBreak();
      burst(v, width, height, 'box');
      break;
    case 'item':
      sound.playItemLock();
      v.itemPop = 1;
      break;
    case 'rainbow':
      sound.playBoost(true);
      ring(v, width, height, 0xf3baff);
      break;
    case 'trap':
      banner(v, 'バナナ設置');
      sound.playHop();
      break;
    case 'throw':
      banner(v, 'ヤシの実 発射！', 0x91f3b5);
      sound.playBoxBreak();
      break;
    case 'roar':
      sound.playElephantRoar();
      ring(v, width, height, 0xff8659);
      banner(v, value ? '衝撃波！　' + value + '頭に命中' : 'パオーン衝撃波！');
      break;
    case 'attack':
      banner(v, '命中！', PALE, 0.49);
      break;
    case 'lap':
      sound.playLapFanfare(value === TOTAL_LAPS);
      banner(v, value === TOTAL_LAPS ? 'ファイナルラップ！' : value + '周目！', GOLD, 1.45);
      break;
    case 'pass':
      sound.playRankUp();
      v.rankPop = 1;
      break;
  }
}
