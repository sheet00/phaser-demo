import { ALL_ITEM_KINDS, buildCircuit, COURSE_PRESETS, CPU_NAMES, formatRaceTime, ITEM_CATALOG } from './types';
import { closeFinish } from './raceModel';
import { drawCircuit } from './courseMap';
import { renderLargeItemSlot } from './elephantRenderer';
import { drawMascot } from './mascot';
import { quad } from './scenery';
import { DARK, GOLD, INK, LIGHT, PALE, TEAL, UiCanvas, YELLOW } from './uiCanvas';
import type { RaceView } from './uiCanvas';

let previews: ReturnType<typeof buildCircuit>[] | undefined;
const terrain = ['草原と大橋', '渓谷の分岐', '氷上と滑空'];
const left = { align: 'left' } as const;
const right = { align: 'right' } as const;

function checks(ui: UiCanvas, x: number, y: number, unit: number, color: number): void {
  ui.g.fillStyle(color);
  for (let row = 0; row < 3; row++) {
    for (let column = row % 2; column < 7; column += 2) {
      ui.g.fillRect(x + unit * column, y + unit * row, unit + 0.2, unit + 0.2);
    }
  }
}

function drawTrophy(g: UiCanvas['g'], cx: number, cy: number, rank: number): void {
  const fill = rank === 1 ? GOLD : rank === 2 ? 0xd4e5ec : 0xe4975c;
  const trim = rank === 1 ? 0xfff2b2 : 0xffffff;
  g.fillStyle(0x102e42, 0.32).fillCircle(cx, cy + 1, 14);
  g.lineStyle(2.4, fill).strokeCircle(cx - 8, cy - 3, 4.2).strokeCircle(cx + 8, cy - 3, 4.2);
  g.fillStyle(fill).fillRoundedRect(cx - 7, cy - 9, 14, 11, 4);
  g.fillRect(cx - 2.2, cy + 2, 4.4, 5);
  g.fillRoundedRect(cx - 6.5, cy + 6.5, 13, 3.2, 1.5);
  g.fillStyle(trim, 0.85).fillRect(cx - 4.5, cy - 7, 3, 6);
}

function settings(ui: UiCanvas, v: RaceView): void {
  const { g, width, height } = ui;
  const x = width / 2;
  const y = height - 36;
  g.fillStyle(INK, 0.97).fillRect(0, height - 72, width, 72);
  ui.button('auto', 'B　オートアクセル ' + (v.autoAccel ? 'ON' : 'OFF'), x - 432, y, 253, 40, false, 16);
  ui.button('mute', 'M　音 ' + (v.muted ? 'OFF' : 'ON'), x - 211, y, 155, 40, false, 16);
  ui.button('fullscreen', v.fullscreen ? 'F　ウィンドウ表示' : 'F　全画面', x - 25, y, 179, 40, false, 16);
  ui.text('footer-keys', v.overlay ? 'Esc で戻る' : '← →　コース選択　　　　Enter　決定', x + 340, y, 17, { max: 425 });
}

export function renderTitle(ui: UiCanvas, v: RaceView): void {
  const { width: w, height: h, g } = ui;
  const panel = w * 0.48;
  const x = panel - 519;
  const y = (h - 680) / 2;
  const heroX = panel + (w - panel) * 0.51;
  const heroY = h * 0.466;
  const clock = v.reducedMotion ? 0 : v.state.clock;
  const size = Math.min(1.38, (w - panel) / 517, (h - 136) / 459);
  g.fillStyle(PALE, 0.19).fillCircle(heroX, heroY - 24, size * 216);
  g.lineStyle(5, PALE, 0.5).strokeCircle(heroX, heroY - 24, size * 221);
  drawMascot(g, heroX, heroY, size, v.race.player, clock, true);

  g.fillStyle(INK, 0.95);
  quad(g, 0, 0, panel + 62, 0, panel - 34, h, 0, h);
  g.fillStyle(TEAL);
  quad(g, panel + 48, 0, panel + 61, 0, panel - 35, h, panel - 48, h);
  g.fillStyle(GOLD);
  quad(g, panel + 36, 0, panel + 43, 0, panel - 53, h, panel - 60, h);
  g.fillStyle(0x195066, 0.71);
  quad(g, 0, y + 63, panel + 43, y - 21, panel + 26, y + 93, 0, y + 177);

  ui.text('logo-a', 'ELEPHANT', x - 2, y + 64, 55, { ...left, angle: -4, max: 405 });
  ui.text('logo-b', 'GRAND PRIX', x - 3, y + 125, 67, { ...left, angle: -4, color: YELLOW, max: 488 });
  checks(ui, x + 341, y + 24, 10, PALE);
  ui.text('title-prompt', 'コース選択', x, y + 185, 19, left);
  ui.text('title-format', '6頭のレース　／　3周', x + 454, y + 185, 16, { ...right, color: '#abd8dd' });

  previews ??= COURSE_PRESETS.map(buildCircuit);
  for (let i = 0; i < previews.length; i++) {
    const c = previews[i];
    const cy = y + 244 + i * 83;
    const selected = i === v.courseIndex;
    const hover = ui.region('select', x, cy - 35, 465, 72, i);
    const off = selected ? 10 : 0;
    g.fillStyle(selected ? PALE : hover ? 0x2b6876 : 0x20485b);
    quad(g, x + off, cy - 35, x + 471 + off, cy - 35, x + 461 + off, cy + 35, x - 10 + off, cy + 35);
    g.fillStyle(selected ? GOLD : c.preset.accentHex);
    quad(g, x + off, cy - 35, x + off + 7, cy - 35, x + off - 3, cy + 35, x + off - 10, cy + 35);
    drawCircuit(g, c, x + off + 20, cy - 25, 49, selected ? TEAL : PALE, 4);
    const color = selected ? DARK : LIGHT;
    const rank = v.bestRanks[i];
    const hasTrophy = rank >= 1 && rank <= 3;
    ui.text('course-' + i, c.preset.name, x + off + 77, cy - 11, 21, { ...left, color, max: hasTrophy ? 320 : 365 });
    if (hasTrophy) drawTrophy(g, x + off + 432, cy - 12, rank);
    ui.text('course-theme-' + i, terrain[i], x + off + 78, cy + 16, 15,
      { ...left, color: selected ? '#225f61' : '#badde3', normal: true });
    const best = v.bestTimes[i];
    ui.text('best-' + i, best > 0 ? '記録　' + formatRaceTime(best) : '未走行', x + off + 437, cy + 14, 15, { ...right, color });
  }
  ui.text('title-feature', v.race.circuit.preset.subtitle, x + 224, y + 476, 16, { max: 462, normal: true });
  ui.button('start', 'レース開始　 Enter', x + 222, y + 538, 451, 64, true, 24);
  ui.button('home', 'Q　メニュー', w - 101, 44, 159, 43, false, 16);
  ui.button('difficulty', 'T　CPU　' + CPU_NAMES[v.race.difficulty], heroX - 104, y + 545, 212, 51);
  ui.button('help', 'H　遊び方', heroX + 114, y + 545, 184, 51);
  settings(ui, v);
}

const instructions = [
  ['← → ／ A D', '左右に曲がる'],
  ['↑ ↓ ／ W S', 'アクセル・ブレーキ'],
  ['Space ／ Z', 'ホップ・長押しでドリフト'],
  ['X ／ Shift', 'アイテムを使う'],
  ['C', '突進・空中で踏みつけ'],
  ['V', '放水・追尾弾を防ぐ'],
];

function drawControls(ui: UiCanvas, x: number, y: number): void {
  const { g } = ui;
  for (let i = 0; i < instructions.length; i++) {
    const [key, meaning] = instructions[i];
    const cy = y + 162 + i * 53;
    g.fillStyle(0x235169).fillRoundedRect(x - 484, cy - 20, 148, 42, 8);
    ui.text('guide-key-' + i, key, x - 410, cy, 17, { color: YELLOW, max: 137 });
    ui.text('guide-meaning-' + i, meaning, x - 317, cy, 18, { ...left, max: 300 });
  }
  const tips = [
    ['ロケットスタート', '信号の3灯目で ↑ を押し、スタートまでキープ。'],
    ['ドリフト・滑空・気流', 'カーブで火花をため、離して加速。ジャンプ台では Space\n長押しで滑空。前の象の背後を走ると気流で加速できる。'],
    ['近道と防御', '縞の柵は C の突進で壊す。水色の路面で給水し、\nV で追尾弾を防ごう。バナナも発動直後は盾になる。'],
  ];
  drawTips(ui, x, y, tips);
}

function drawItems(ui: UiCanvas, x: number, y: number): void {
  for (let i = 0; i < ALL_ITEM_KINDS.length; i++) {
    const kind = ALL_ITEM_KINDS[i];
    const item = ITEM_CATALOG[kind];
    const cy = y + 160 + i * 65;
    renderLargeItemSlot(ui.g, x - 448, cy, 54, kind, false, 1, 0);
    ui.text('help-item-name-' + i, item.name, x - 399, cy - 13, 18, { ...left, color: YELLOW });
    ui.text('help-item-desc-' + i, item.desc, x - 399, cy + 13, 16, { ...left, normal: true, max: 398 });
  }
  drawTips(ui, x, y, [
    ['C　突進と踏みつけ', '地上では体当たり、空中では踏みつけ。\nマンモスは突進が長く、踏みつけの範囲も広い。'],
    ['V　放水と防御', '前方の相手を減速させ、罠と追尾弾を消せる。\n水は最大2回分。水色の路面で補給しよう。'],
    ['攻撃を見抜こう', '背後の三角は接近中の相手。頭上の印は攻撃の合図。\n追尾弾が来たら防御、またはジャンプ台で回避。'],
  ]);
}

function drawTips(ui: UiCanvas, x: number, y: number, tips: string[][]): void {
  for (let i = 0; i < tips.length; i++) {
    const cy = y + 152 + i * 103;
    ui.text('guide-topic-' + i, tips[i][0], x + 31, cy, 20, { ...left, color: YELLOW });
    const lines = tips[i][1].split('\n');
    for (let j = 0; j < lines.length; j++) {
      ui.text('guide-tip-' + i + '-' + j, lines[j], x + 31, cy + 35 + j * 28, 17,
        { ...left, normal: true, max: 455 });
    }
  }
}

export function renderGuide(ui: UiCanvas, v: RaceView): void {
  const { width, height, g } = ui;
  const pause = v.overlay === 'pause';
  const x = width / 2;
  const y = (height - 678) / 2;
  g.fillStyle(INK, 0.62).fillRect(0, 0, width, height);
  g.fillStyle(INK, 0.98).fillRoundedRect(x - 536, y + 21, 1072, 555, 22);
  checks(ui, x - 477, y + 64, 9, GOLD);
  ui.text('guide-heading', pause ? '一時停止' : '遊び方', x - 390, y + 76, 34, left);
  ui.text('guide-course', v.itemGuide ? 'アイテムと特技' : '基本操作', x - 58, y + 77, 20,
    { color: '#b8e3ed', max: 265 });
  ui.button('guidePage', v.itemGuide ? '← →　基本操作へ' : '← →　アイテムと特技へ', x + 336, y + 75, 286, 47, false, 17);
  g.fillStyle(0x5c8a98, 0.62).fillRect(x - 480, y + 118, 960, 2);
  if (v.itemGuide) drawItems(ui, x, y);
  else drawControls(ui, x, y);
  if (pause) {
    ui.button('resume', 'Enter　レースに戻る', x - 321, y + 512, 301, 56, true, 20);
    ui.button('retry', 'R　やり直す', x + 13, y + 512, 288, 56);
    ui.button('title', 'Q　コース選択', x + 332, y + 512, 288, 56);
  } else ui.button('resume', 'Enter　コース選択に戻る', x, y + 512, 380, 56, true, 20);
  settings(ui, v);
}

export function renderFinishCamera(ui: UiCanvas, v: RaceView): void {
  const { width, height, g } = ui;
  const { player, order } = v.race;
  const place = order.indexOf(player) + 1;
  const t = v.reducedMotion ? 1 : Math.min(v.phaseTime / 1.3, 1);
  const ease = 1 - (1 - t) ** 3;
  const center = width * 0.5;
  const angle = -3 * (1 - ease);
  drawMascot(g, center + (1 - ease) * width * 0.17, height * 0.59, 0.55 + ease * 0.67, player,
    v.reducedMotion ? 0 : v.state.clock, true);
  const y = height * 0.172;
  g.fillStyle(INK, 0.95);
  quad(g, center - 291, y - 44, center + 325, y - 44, center + 291, y + 44, center - 325, y + 44);
  checks(ui, center - 267, y - 18, 11, PALE);
  checks(ui, center + 185, y - 18, 11, PALE);
  ui.text('photo-rank', 'ゴール！　' + place + '位', center, y, 48, { color: place === 1 ? YELLOW : LIGHT, angle });
  g.fillStyle(PALE, 0.97).fillRoundedRect(center - 127, y + 50, 254, 48, 10);
  ui.text('photo-time', formatRaceTime(player.finishTime, 3), center, y + 73, 27, { color: DARK });
}

export function renderResults(ui: UiCanvas, v: RaceView): void {
  const { width, height, g } = ui;
  const { player, order, lapTimes } = v.race;
  const place = order.indexOf(player) + 1;
  const x = width / 2;
  const y = (height - 680) / 2;
  const clock = v.reducedMotion ? 0 : v.state.clock;
  g.fillStyle(INK, 0.32).fillRect(0, 0, width, height);
  g.fillStyle(INK, 0.95).fillRoundedRect(x + 99, y + 39, 460, 507, 19);
  ui.text('result-title', 'レース結果', x + 133, y + 80, 26, left);
  ui.text('result-course', v.race.circuit.preset.name, x + 528, y + 81, 16,
    { ...right, color: '#a6deda', max: 234 });
  for (let i = 0; i < order.length; i++) {
    const racer = order[i];
    const cy = y + 136 + 44 * i;
    const color = racer.isPlayer ? DARK : LIGHT;
    if (racer.isPlayer) g.fillStyle(GOLD).fillRoundedRect(x + 114, cy - 21, 429, 43, 8);
    ui.text('pos-' + i, String(i + 1), x + 145, cy, 20, { color });
    g.fillStyle(racer.saddleColor).fillCircle(x + 179, cy, 8);
    ui.text('name-' + i, racer.name, x + 196, cy, 18, { ...left, color, max: 167 });
    const finish = racer.finished ? formatRaceTime(racer.finishTime, 3) : '走行中';
    ui.text('time-' + i, finish, x + 520, cy, 19, { ...right, color });
  }
  g.fillStyle(0x4f7888).fillRect(x + 130, y + 394, 398, 2);
  const laps = lapTimes.map((t, i) => t - (lapTimes[i - 1] || 0));
  const fastest = laps.indexOf(Math.min(...laps));
  for (let i = 0; i < laps.length; i++) {
    const cx = x + 190 + 138 * i;
    const label = (i + 1) + '周目' + (i === fastest ? '・最速' : '');
    ui.text('split-label-' + i, label, cx, y + 414, 15, { color: i === fastest ? YELLOW : '#addde3', max: 121 });
    ui.text('split-' + i, formatRaceTime(laps[i], 3), cx, y + 440, 17, { max: 125 });
  }
  const s = v.race.stats;
  const highlights = ['最高 ' + Math.round(s.topSpeed * 5) + ' km/h'];
  if (s.driftTurbos > 0) highlights.push('ターボ ' + s.driftTurbos + '回');
  if (s.guards > 0) highlights.push('防御 ' + s.guards + '回');
  else if (s.hits > 0) highlights.push('命中 ' + s.hits + '回');
  if (s.shortcuts > 0) highlights.push('近道 ' + s.shortcuts + '回');
  else if (s.drafts > 0) highlights.push('気流 ' + s.drafts + '回');
  ui.text('stats', highlights.slice(0, 3).join('　'), x + 329, y + 477, 15, { color: '#b8e3ed', max: 416, normal: true });
  ui.text('record', (v.isNewBest ? '自己ベスト更新！　' : '自己ベスト　') + formatRaceTime(v.bestTimes[v.courseIndex], 3),
    x + 329, y + 514, 21, { color: YELLOW, max: 401 });

  const cx = x - 248;
  g.fillStyle(INK, 0.92);
  quad(g, cx - 223, y + 40, cx + 240, y + 40, cx + 223, y + 120, cx - 240, y + 120);
  const photo = closeFinish(v.race);
  const victory = place === 1 ? '優勝！' : place + '位　フィニッシュ';
  ui.text('result-medal', victory, cx, y + (photo ? 61 : 77), photo ? 30 : 41, { color: YELLOW });
  if (photo) {
    const seconds = Math.abs(photo.gap);
    const margin = seconds < 0.001 ? '0.001秒未満' : seconds.toFixed(3) + '秒';
    const caption = photo.gap === 0 ? 'と同タイム' : (photo.gap > 0 ? 'に' + margin + '先着' : 'まで' + margin);
    ui.text('result-gap', '写真判定　' + photo.rival.name + caption, cx, y + 99, 16, { max: 406 });
  }
  const colors = [GOLD, 0xc9dee4, 0xe4975c];
  for (const i of [1, 2, 0]) {
    const r = order[i];
    const px = cx + [0, -207, 207][i];
    const py = y + [385, 426, 450][i];
    const w = i === 0 ? 216 : 194;
    const h = y + 542 - py;
    g.fillStyle(INK, 0.96).fillRoundedRect(px - w / 2, py, w, h, 7);
    g.fillStyle(colors[i]).fillRoundedRect(px - w / 2, py, w, 12, 5);
    const size = i === 0 ? 0.64 : 0.47;
    drawMascot(g, px, py - 169 * size, size, r, clock + i * 0.71, false);
    ui.text('podium-pos-' + i, (i + 1) + '位', px, py + h * 0.41, i === 0 ? 33 : 22, { color: YELLOW });
    ui.text('podium-name-' + i, r.name, px, py + h * 0.74, 17, { max: w - 26 });
  }
  ui.button('retry', 'Enter　もう一度レース', x - 308, y + 613, 390, 62, true, 22);
  ui.button('title', 'Q　コース変更', x + 70, y + 613, 310, 62, false, 20);
  ui.button('home', 'H　メニュー', x + 392, y + 613, 276, 62);
}
