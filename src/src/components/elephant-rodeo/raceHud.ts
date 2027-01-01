import { renderMinimap } from './courseMap';
import { renderLargeItemSlot, renderStartSignal } from './elephantRenderer';
import { attackWarning, DASH_COOLDOWN, distanceOnTrack, getLap, meanCurve, rivalGap, segmentAt, upcomingGate } from './raceModel';
import { quad } from './scenery';
import { ALL_ITEM_KINDS, formatRaceTime, ITEM_CATALOG, TOTAL_LAPS } from './types';
import { CORAL, DARK, GOLD, INK, LIGHT, PALE, UiCanvas, YELLOW } from './uiCanvas';
import type { RaceView } from './uiCanvas';

const attackNames = {
  banana: 'バナナ', coconut: '追尾弾', roar: '衝撃波', charge: '突進', stomp: '踏みつけ', water: '放水', boulder: '大岩',
};

function status(v: RaceView): [string, number] | null {
  const { race } = v;
  const p = race.player;
  const seg = segmentAt(race.circuit, p.z);
  if (p.spinTimer) return [(p.hitBy ? attackNames[p.hitBy] + 'で' : '') + 'スピン！', CORAL];
  const attack = attackWarning(race, p);
  if (attack === 'approach') return ['追尾弾が接近　防御の準備', GOLD];
  if (attack) {
    const warning = attackNames[attack] + (attack === 'coconut' ? 'が接近' : 'に注意');
    if (p.water && !p.sprayTimer) return [warning + '　 V で防御', CORAL];
    if (!p.roulette && (p.item === 'banana' || p.item === 'roar' || p.item === 'rainbow')) return [warning + '　 X で防御', CORAL];
    return [p.chargeCooldown || p.jump ? warning + '！' : warning + '　 C で突進', CORAL];
  }
  if (!v.autoAccel && p.speed < 2 && v.race.time > 0.8) return ['↑ または W を押して加速', PALE];
  if (p.stomping) return ['踏みつけ！', GOLD];
  if (p.jump === 'ramp') {
    if (!p.gliding) return ['Space 長押しで滑空', 0x7cecff];
    return [p.chargeCooldown ? '滑空中' : '滑空中　 C で踏みつけ', 0x7cecff];
  }
  const gate = upcomingGate(race, p, 39);
  if (gate) {
    const arrow = gate.side > 0 ? '右 →' : '← 左';
    const open = gate.openUntil > race.time || p.rainbowTimer || p.chargeTimer;
    if (open) return [arrow + '　近道', 0x8df7d8];
    if (p.chargeCooldown) return ['柵を避けて ' + (gate.side > 0 ? '← 左へ' : '右へ →'), GOLD];
    const distance = distanceOnTrack(gate.start, p.z, race.circuit.length);
    return [arrow + (distance > 24 ? '　縞の柵が目印' : '　C の突進で近道'), GOLD];
  }
  for (const b of race.boulders) {
    if (b.brokenUntil > race.time) continue;
    const dz = distanceOnTrack(b.z, p.z, race.circuit.length);
    if (dz > 0 && dz < 28 && Math.abs(b.x - p.x) < 0.6) {
      if (p.chargeTimer || p.rainbowTimer) return ['大岩に体当たりで粉砕！', GOLD];
      return [p.chargeCooldown ? '転がる大岩に注意' : '大岩に注意　かわすか C で粉砕', GOLD];
    }
  }
  if (getLap(race) === 1 && !p.jump) {
    for (let i = 0; i <= 26; i++) {
      const feature = segmentAt(race.circuit, p.z + i).feature;
      if (!feature) continue;
      if (feature.kind === 'geyser' && Math.abs(feature.x - p.x) < feature.half + 0.25) {
        return ['間欠泉　水柱で大ジャンプ＆給水', 0x7cecff];
      }
      if (feature.kind === 'ramp' && Math.abs(feature.x - p.x) < feature.half + 0.28) {
        return ['ジャンプ台　Space 長押しで滑空', 0x7cecff];
      }
      if (feature.kind === 'water' && !p.water && !p.inWater) return ['水色の路面で給水', 0x7cecff];
    }
  }
  if (v.bannerTime > 0) return [v.banner, v.bannerColor];
  if (p.rainbowTimer) return ['無敵　' + p.rainbowTimer.toFixed(1) + ' 秒', 0xe1baff];
  if (p.wetTimer) return ['放水で減速中', 0x7ee9ff];
  if (p.inMud && !p.boostTimer && !p.chargeTimer) return [race.circuit.preset.isMammoth ? '深雪で減速中' : '泥で減速中', GOLD];
  if (seg.wind) return [seg.wind > 0 ? '横風 →　左へ踏ん張ろう' : '← 横風　右へ踏ん張ろう', 0xb7ebff];
  if (seg.terrain === 'ice' && !p.driftDir) return ['氷の路面　早めにハンドルを切ろう', 0xb7ebff];
  if (p.branch && p.branch === seg.fork?.side) return ['近道を走行中', 0x8df7d8];
  if (p.driftCharge >= 1) return ['離すとターボ　' + Math.floor(p.driftCharge) + ' / 3', GOLD];
  if (p.draftTime > 0.35) return ['気流に乗って加速中', 0xbef8ff];
  const curve = meanCurve(race.circuit, p.z + 8, 12);
  if (getLap(race) === 1 && !p.driftDir && Math.abs(curve) > 0.86 && p.speed > 14) {
    return [curve > 0 ? 'Space ＋ →　右ドリフト' : '← ＋ Space　左ドリフト', PALE];
  }
  return null;
}

function raceMeter(ui: UiCanvas, v: RaceView): void {
  const { g, height } = ui;
  const p = v.race.player;
  const y = height - 40;
  const powered = p.rainbowTimer || p.boostTimer || p.chargeTimer;
  g.fillStyle(INK, 0.93);
  quad(g, 0, y - 104, 288, y - 104, 261, height, 0, height);
  for (let i = 0; i < 25; i++) {
    const active = p.speed / 40 * 25 > i;
    const x = 26 + 9.25 * i;
    g.fillStyle(active ? (i >= 18 ? CORAL : GOLD) : 0x375b6e);
    quad(g, x, y - 84, x + 7, y - 84, x + 5, y - 75, x - 2, y - 75);
  }
  ui.text('speed', String(Math.round(p.speed * 5)), 113, y - 48, 38, { align: 'right', color: powered ? YELLOW : LIGHT });
  ui.text('speed-unit', 'km/h', 124, y - 43, 17, { align: 'left', color: '#bbd9e3' });
  if (powered) ui.text('turbo', '加速', 223, y - 47, 17, { color: YELLOW });

  const cooldown = p.chargeCooldown;
  const ready = !cooldown;
  const key = ready ? GOLD : 0x899fac;
  g.fillStyle(key).fillRoundedRect(20, y - 15, 31, 30, 6);
  ui.text('charge-key', 'C', 35.5, y - 1, 18, { color: DARK });
  const caption = ready ? (p.jump ? '踏みつけ' : '突進') : cooldown.toFixed(1) + ' 秒';
  ui.text('charge', caption, 58, y - 1, 16, { align: 'left', max: 77 });
  g.fillStyle(key).fillRoundedRect(23, y + 21, Math.max(1, (1 - cooldown / DASH_COOLDOWN) * 108), 4, 0.5);
  g.fillStyle(p.water ? 0x7cecff : 0x899fac).fillRoundedRect(146, y - 15, 31, 30, 6);
  ui.text('water-key', 'V', 161, y - 1, 18, { color: DARK });
  ui.text('water', '放水', 211, y, 16);
  for (let i = 0; i < 2; i++) g.fillStyle(p.water > i ? 0x7cecff : 0x416175).fillRoundedRect(147 + i * 43, y + 21, 40, 4, 2);
}

export function renderHud(ui: UiCanvas, v: RaceView): void {
  const { g, width, height } = ui;
  const { race, state } = v;
  const p = race.player;
  const rank = race.order.indexOf(p) + 1;
  const countdown = state.phase === 'countdown';
  const cx = width / 2;

  g.fillStyle(INK, 0.94);
  quad(g, 0, 20, 302, 20, 280, 110, 0, 110);
  g.fillStyle(rank === 1 ? GOLD : PALE);
  quad(g, 0, 20, 111, 20, 89, 110, 0, 110);
  ui.text('rank', String(rank), 43, 61, 55 + v.rankPop * 7, { color: DARK });
  ui.text('rank-unit', '位', 75, 74, 18, { color: DARK });
  ui.text('lap', getLap(race) + ' / ' + TOTAL_LAPS + ' 周', 124, 44, 19, { align: 'left', color: YELLOW });
  ui.text('timer', formatRaceTime(Math.floor(race.time * 20) / 20), 121, 79, 24, { align: 'left', max: 155 });
  ui.button('pause', v.fullscreen ? 'P　一時停止' : 'Esc　一時停止', 92, 142, 149, 39, false, 15);
  if (!countdown && race.time > 1.2) {
    const gap = rivalGap(race);
    if (gap) {
      g.fillStyle(INK, 0.86).fillRoundedRect(174, 124, 118, 36, 8);
      ui.text('gap', gap.label, 233, 142, 15, { color: gap.ahead ? '#ffe082' : '#9fe7dd', max: 108 });
    }
  }
  const rate = v.reducedMotion ? 3 : 10;
  const held = p.roulette ? ALL_ITEM_KINDS[Math.floor(state.clock * rate) % ALL_ITEM_KINDS.length] : p.item;
  const meta = held && ITEM_CATALOG[held];
  const slotX = width - 79;
  const caption = p.roulette ? '抽選中' : meta ? 'X　' + meta.name : 'アイテム';
  g.fillStyle(INK, 0.91).fillRoundedRect(width - 323, 32, 276, 72, 11);
  ui.text('slot-label', caption, width - 224, 67, 17, { max: 182, color: p.item ? YELLOW : LIGHT });
  renderLargeItemSlot(g, slotX, 68, 91, held, !!p.roulette, 1 + v.itemPop * 0.12, v.reducedMotion ? 0 : state.clock);

  for (const rival of race.rivals) {
    const behind = distanceOnTrack(p.z, rival.z, race.circuit.length);
    if (rival.finished || behind <= 1.5 || behind > 12) continue;
    const dx = Math.max(-1, Math.min(1, rival.x - p.x));
    const x = cx + dx * 230;
    const y = height - 13 - (12 - behind) * 1.35;
    g.fillStyle(INK, 0.85).fillTriangle(x - 17, y - 14, x + 17, y - 14, x, y + 5);
    g.fillStyle(rival.saddleColor).fillTriangle(x - 11, y - 12, x + 11, y - 12, x, y);
  }
  raceMeter(ui, v);
  const mapSize = 161;
  const mx = width - 210;
  const my = height - 210;
  g.fillStyle(INK, 0.58).fillCircle(mx + mapSize / 2, my + mapSize / 2, 109);
  renderMinimap(g, race, mx, my, mapSize);

  if (countdown || v.phaseTime < 0.68) {
    renderStartSignal(g, cx, height * 0.195, Math.ceil(v.countdown), !countdown);
    const text = countdown ? (v.countdown <= 1 ? '↑ を押してキープ！' : '3灯目で ↑ を押すと急発進') :
      (race.player.boostTimer > 0 ? 'ロケットスタート！' : 'スタート！');
    g.fillStyle(INK, 0.93).fillRoundedRect(cx - 190, height * 0.195 + 50, 380, 53, 12);
    ui.text('signal', text, cx, height * 0.195 + 76, 23, { color: YELLOW, max: 352 });
    if (countdown) {
      g.fillStyle(INK, 0.9).fillRoundedRect(cx - 322, height - 72, 644, 51, 9);
      const hint = v.autoAccel ? '← →　ハンドル　　 Space　ドリフト　　 X　アイテム' : '↑　アクセル　　 ↓　ブレーキ　　 ← →　ハンドル';
      ui.text('steer-hint', hint, cx, height - 47, 18, { max: 610 });
    }
  } else {
    const message = status(v);
    if (message) {
      const [content, color] = message;
      const label = ui.text('alert', content, cx, 69, 21, { color: color === CORAL ? LIGHT : DARK, max: 467 });
      const w = label.displayWidth / ui.unit + 48;
      const h = Math.max(52, label.displayHeight / ui.unit + 8);
      g.fillStyle(INK, 0.43).fillRoundedRect(cx - w / 2, 73 - h / 2, w, h, 12);
      g.fillStyle(color, 0.97).fillRoundedRect(cx - w / 2, 69 - h / 2, w, h, 12);
    }
  }
}
