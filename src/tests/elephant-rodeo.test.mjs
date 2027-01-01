import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { FONT_GLYPHS } from '../src/components/old-testament-rpg/fontGlyphs.ts';
import {
  buildCircuit, COURSE_PRESETS, DIFFICULTIES, formatRaceTime, loadBestRaceRank, loadBestRaceTime,
  saveBestRaceRank, saveBestRaceTime, TOTAL_LAPS,
} from '../src/components/elephant-rodeo/types.ts';
import {
  attackWarning, closeFinish, createRace, DASH_COOLDOWN, distanceOnTrack, getLap, IDLE, isGeyserActive, rivalGap,
  STEP, underThreat, WATER_CAPACITY,
} from '../src/components/elephant-rodeo/raceModel.ts';
import { RaceKeys, commandFor } from '../src/components/elephant-rodeo/raceKeys.ts';
import { activateActions, advanceRacer, tickTimers } from '../src/components/elephant-rodeo/driving.ts';
import {
  collectBox, nextTarget, rollItemForRank, spin, spray, updateHazards, useItem,
} from '../src/components/elephant-rodeo/raceItems.ts';
import { createSession, resetSession, advanceSession, setOverlay } from '../src/components/elephant-rodeo/raceSession.ts';
import { advanceCamera, fogFactor, RoadProjection } from '../src/components/elephant-rodeo/projection.ts';
import { blendColor } from '../src/components/elephant-rodeo/scenery.ts';
import { RaceClock, stepRace } from '../src/components/elephant-rodeo/simulation.ts';

const gas = { ...IDLE, gas: true };
const raceAt = (index = 0, seed = 41) => createRace(COURSE_PRESETS[index], 'normal', seed);

function drive(race, controls, frames = 1) {
  for (let i = 0; i < frames; i++) {
    tickTimers(race, race.player);
    activateActions(race, race.player, controls);
    advanceRacer(race, race.player, controls);
    race.time += STEP;
  }
}

function position(racer, z, x, speed = 26) {
  Object.assign(racer, { z, x, speed });
}

test('3コースの仕掛けは周回内に収まり、コースごとに独立した状態を持つ', () => {
  assert.equal(COURSE_PRESETS.length, 3);
  for (const preset of COURSE_PRESETS) {
    const c = buildCircuit(preset);
    assert.equal(c.length, c.segments.length);
    assert.equal(c.length, c.minimap.length);
    assert.ok(c.shortcuts.length);
    for (const gate of c.shortcuts) {
      assert.equal(c.segments[gate.start].fork, gate);
      assert.equal(c.segments[gate.end].fork, gate);
      assert.ok(gate.start < gate.end);
    }
    for (const kind of ['boost', 'mud', 'water', 'ramp']) {
      assert.ok(c.segments.some(s => s.feature?.kind === kind));
    }
    for (const { feature } of c.segments) {
      if (!feature) continue;
      assert.ok(feature.half + Math.abs(feature.x) <= 1.001);
      for (let i = 0; i < feature.length; i++) assert.equal(c.segments[feature.start + i].feature, feature);
    }
    for (const box of c.itemBoxes) assert.ok(c.segments[box.segIdx].boxes.includes(box));
    c.itemBoxes[0].respawnTimer = 5;
    c.shortcuts[0].openUntil = 99;
    const retry = buildCircuit(preset);
    assert.equal(retry.itemBoxes[0].respawnTimer, 0);
    assert.equal(retry.shortcuts[0].openUntil, 0);
  }
});

test('PCではメニューから結果までマウスなしで移動できる', () => {
  assert.equal(commandFor('KeyD', 'title', null), 'next');
  assert.equal(commandFor('ArrowLeft', 'title', null), 'prev');
  assert.equal(commandFor('KeyT', 'title', null), 'difficulty');
  assert.equal(commandFor('Enter', 'title', null), 'start');
  assert.equal(commandFor('Space', 'racing', null), null);
  assert.equal(commandFor('Escape', 'countdown', null), 'pause');
  assert.equal(commandFor('KeyR', 'racing', 'pause'), 'retry');
  assert.equal(commandFor('ArrowLeft', 'racing', 'pause'), 'guidePage');
  assert.equal(commandFor('ArrowRight', 'title', 'help'), 'guidePage');
  assert.equal(commandFor('KeyQ', 'racing', 'pause'), 'title');
  assert.equal(commandFor('Escape', 'racing', 'pause'), 'resume');
  assert.equal(commandFor('KeyQ', 'finished', null), 'title');
  assert.equal(commandFor('KeyH', 'finished', null), 'home');
  assert.equal(commandFor('KeyR', 'finished', null), 'retry');
  assert.equal(commandFor('Enter', 'finished', null), 'retry');
});

test('一瞬の押下を拾い、アイテム・特技の長押しは連射しない。フォーカス喪失時に解除できる', () => {
  const keys = new RaceKeys();
  keys.down('KeyX', 0);
  keys.up('KeyX');
  keys.down('KeyC', 0);
  keys.down('KeyV', 0);
  keys.down('ArrowLeft', 0);
  assert.deepEqual(keys.read(true), { ...gas, steer: -1, useItem: true, special: true, spray: true });
  assert.deepEqual(keys.read(false), { ...IDLE, steer: -1 });
  keys.down('KeyS', 0);
  assert.deepEqual(keys.read(true), { ...IDLE, steer: -1, brake: true });
  keys.clear();
  assert.deepEqual(keys.read(false), IDLE);
});

test('発走前のアイテム操作は保留せず、最終信号で押した加速だけが急発進になる', () => {
  const keys = new RaceKeys();
  keys.down('ArrowUp', 2);
  keys.down('KeyX', 1.5);
  assert.equal(keys.rocketReady(), false);
  keys.up('ArrowUp');
  keys.down('KeyW', 0.8);
  assert.equal(keys.rocketReady(), true);
  assert.equal(keys.read(false).useItem, false);
  keys.up('KeyW');
  assert.equal(keys.rocketReady(), false);
});

test('3灯目の最初のステップで急発進を受け付け、発走前の長押しで跳ねない', () => {
  for (const hop of ['Space', 'KeyZ']) {
    const v = createSession();
    resetSession(v, 0, true, 123);
    advanceSession(v, 1);
    assert.equal(v.countdown, 2);
    v.keys.down(hop, v.countdown);
    advanceSession(v, 1);
    assert.equal(v.countdown, 1);
    v.keys.down('ArrowUp', v.countdown);
    advanceSession(v, 1);
    assert.equal(v.state.phase, 'racing');
    assert.ok(v.race.player.boostTimer > 0);
    advanceSession(v, STEP);
    assert.equal(v.race.player.jump, null);
    v.keys.up(hop);
    v.keys.down(hop, v.countdown);
    advanceSession(v, STEP);
    assert.equal(v.race.player.jump, 'hop');
  }
});

test('同じ速度で右コーナーを回ると内側の象が先に進む', () => {
  const a = raceAt();
  const b = raceAt();
  position(a.player, 111, 0.64);
  position(b.player, 111, -0.64);
  drive(a, gas);
  drive(b, gas);
  assert.ok(a.player.z > b.player.z);
  assert.equal(a.player.speed, b.player.speed);
});

test('操作を離しても横方向の慣性が残り、氷上では長く滑る', () => {
  const dry = raceAt(2);
  const ice = raceAt(2);
  for (const [r, terrain] of [[dry, undefined], [ice, 'ice']]) {
    position(r.player, 10, 0);
    r.player.lateralSpeed = 1.5;
    for (const seg of r.circuit.segments) {
      seg.terrain = terrain;
      seg.curve = 0;
    }
    drive(r, gas, 24);
    assert.ok(r.player.lateralSpeed > 0 && r.player.lateralSpeed < 1.5);
  }
  assert.ok(ice.player.x > dry.player.x);
});

test('直線ではターボを貯められず、正しい向きの旋回で3段階に達する', () => {
  for (const curve of [0, -1, 1.9]) {
    const race = raceAt();
    const p = race.player;
    position(p, 0, -0.18);
    for (const seg of race.circuit.segments) {
      seg.curve = curve;
      seg.feature = undefined;
    }
    drive(race, { ...gas, drift: true, steer: 0.25 }, 220);
    if (curve > 0) {
      assert.deepEqual(race.events.filter(e => e.kind === 'drift').map(e => e.value), [1, 2, 3]);
      assert.equal(p.driftCharge, 3);
    } else assert.equal(p.driftCharge, 0);
    drive(race, gas);
    assert.equal(p.driftDir, 0);
    assert.equal(p.boostTimer > 1.5, curve > 0);
  }
});

test('ジャンプ台の滑空は滞空時間を延ばし着地ボーナスを生む', () => {
  const airTimes = [];
  for (const glide of [false, true]) {
    const race = raceAt();
    position(race.player, 165.97, 0);
    drive(race, gas);
    assert.equal(race.player.jump, 'ramp');
    for (let i = 0; i < 350 && race.player.jump; i++) drive(race, { ...gas, drift: glide });
    airTimes.push(race.time);
    assert.equal(race.player.altitude, 0);
    assert.equal(race.player.jump, null);
    assert.equal(race.player.boostTimer >= 1, glide);
  }
  assert.ok(airTimes[1] > airTimes[0] + 0.3);
});

test('着地前に踏みつけると周囲に衝撃波が出て特技は再使用待ちになる', () => {
  const race = raceAt();
  position(race.player, 165.97, 0);
  drive(race, gas, 12);
  const target = race.rivals[0];
  position(target, race.player.z + 3, 0.45);
  drive(race, { ...gas, special: true });
  assert.equal(race.player.stomping, true);
  drive(race, gas, 26);
  assert.ok(target.spinTimer > 0);
  assert.ok(race.player.chargeCooldown > DASH_COOLDOWN - 0.5);
  assert.equal(race.player.stomping, false);
  drive(race, { ...gas, special: true });
  assert.equal(race.player.chargeTimer, 0);
});

test('柵を壊せば後続も近道に入れる。閉じた柵と通常ルートは区別する', () => {
  const race = raceAt();
  const gate = race.circuit.shortcuts[0];
  const [first, second, third] = race.rivals;
  position(first, gate.start - 0.1, 0.55);
  advanceRacer(race, first, gas);
  assert.equal(first.branch, -1);
  assert.ok(first.speed < 20);
  position(race.player, gate.start - 0.1, 0.55);
  drive(race, { ...gas, special: true });
  assert.equal(race.player.branch, 1);
  assert.ok(gate.openUntil > race.time);
  position(second, gate.start - 0.1, 0.55);
  advanceRacer(race, second, gas);
  assert.equal(second.branch, 1);
  position(third, gate.start - 0.1, -0.55);
  advanceRacer(race, third, gas);
  assert.equal(third.branch, -1);
  position(second, gate.start + 23, 0.5);
  position(third, gate.start + 23, -0.5);
  advanceRacer(race, second, gas);
  advanceRacer(race, third, gas);
  assert.ok(second.z > third.z);
  race.time = gate.openUntil + 1;
  position(first, gate.start - 0.1, 0.5);
  advanceRacer(race, first, gas);
  assert.equal(first.branch, -1);
});

test('マンモスは加速に時間を要する分、突進が長く泥にも強い', () => {
  const normal = raceAt();
  const heavy = raceAt(2);
  position(normal.player, 20, 0, 0);
  position(heavy.player, 20, 0, 0);
  drive(normal, gas, 22);
  drive(heavy, gas, 22);
  assert.ok(normal.player.speed > heavy.player.speed);
  for (const race of [normal, heavy]) {
    position(race.player, 100, 0);
    race.circuit.segments[100].feature = { kind: 'mud', x: 0, half: 1, start: 100, length: 1 };
    drive(race, gas);
  }
  assert.ok(normal.player.speed < heavy.player.speed);
  drive(normal, { ...gas, special: true });
  drive(heavy, { ...gas, special: true });
  assert.ok(heavy.player.chargeTimer > normal.player.chargeTimer);
});

test('コースの始点をまたいだ罠も、周回遅れの相手にも判定される', () => {
  const race = raceAt();
  const p = race.player;
  const rival = race.rivals[0];
  position(p, 0.5, -0.25);
  position(rival, race.circuit.length * 2 - 0.8, -0.25);
  assert.ok(Math.abs(distanceOnTrack(p.z, rival.z, race.circuit.length) - 1.3) < 0.0001);
  p.item = 'banana';
  useItem(race, p);
  updateHazards(race, STEP);
  assert.ok(rival.spinTimer > 0);
  assert.equal(p.spinTimer, 0);
  assert.equal(race.bananas.length, 0);
});

test('連続被弾の保護時間はスピンより長く、解除後は通常どおり被弾する', () => {
  const race = raceAt();
  const p = race.player;
  assert.ok(spin(race, p, 'r1', 0.6));
  for (let i = 0; i < 95; i++) tickTimers(race, p);
  assert.equal(p.spinTimer, 0);
  assert.equal(spin(race, p, 'r2', 0.8), false);
  for (let i = 0; i < 260; i++) tickTimers(race, p);
  assert.ok(spin(race, p, 'r2', 0.8));
});

test('アイテムは空き枠にだけ入り、抽選中は使用不可。下位で大差がつくと逆転アイテムが増える', () => {
  const race = raceAt();
  const p = race.player;
  const box = race.circuit.itemBoxes[0];
  position(p, box.segIdx, box.x);
  collectBox(race, p);
  const chosen = p.item;
  assert.ok(chosen);
  assert.ok(box.respawnTimer > 0);
  useItem(race, p);
  assert.equal(p.item, chosen);
  p.x = 0;
  collectBox(race, p);
  assert.equal(race.circuit.itemBoxes[1].respawnTimer, 0);
  for (let i = 0; i < 88; i++) tickTimers(race, p);
  useItem(race, p);
  assert.equal(p.item, null);
  collectBox(race, p);
  assert.equal(p.item, null);
  assert.equal(rollItemForRank(1, 0, 0.22), 'banana');
  assert.equal(rollItemForRank(6, 100, 0.22), 'rainbow');
  assert.equal(rollItemForRank(6, 0, 0.22), 'turbo');
});

test('追尾弾は周回線をまたいで先行車をロックし、発射直後には命中しない', () => {
  const race = raceAt();
  const p = race.player;
  const attacker = race.rivals[0];
  position(p, 600.1, 0, 0);
  position(attacker, 597.5, 0, 0);
  assert.equal(nextTarget(race, attacker, 50), p);
  attacker.item = 'coconut';
  useItem(race, attacker);
  assert.ok(underThreat(race, p));
  for (let i = 0; i < 52; i++) updateHazards(race, STEP);
  assert.equal(p.spinTimer, 0);
  for (let i = 0; i < 100; i++) updateHazards(race, STEP);
  assert.ok(!underThreat(race, p));
  assert.ok(p.spinTimer > 0);
});

test('放水は水場で補給でき、追尾弾・進路のバナナ・前方の相手に効果がある', () => {
  const race = raceAt();
  const p = race.player;
  const [attacker, ahead, far] = race.rivals;
  position(p, 82, 0);
  p.water = 0;
  drive(race, gas);
  assert.equal(p.water, WATER_CAPACITY);
  position(attacker, 72, -0.2);
  position(ahead, 97, 0.3);
  position(far, 130, 0);
  attacker.item = 'coconut';
  ahead.item = 'banana';
  useItem(race, attacker);
  useItem(race, ahead);
  ahead.shieldTimer = 0;
  assert.equal(race.coconuts.length, 1);
  assert.equal(race.bananas.length, 1);
  spray(race, p);
  assert.equal(race.coconuts.length, 0);
  assert.equal(race.bananas.length, 0);
  assert.ok(ahead.wetTimer > 0);
  assert.equal(attacker.wetTimer, 0);
  assert.equal(far.wetTimer, 0);
  assert.equal(p.water, WATER_CAPACITY - 1);
  spray(race, p);
  assert.equal(p.water, WATER_CAPACITY - 1);
});

test('シールドと無敵は被弾を防ぎ、衝撃波は別ルートに届かない', () => {
  const race = raceAt();
  const p = race.player;
  const [a, b, c] = race.rivals;
  p.branch = 1;
  a.branch = -1;
  c.item = 'rainbow';
  useItem(race, c);
  p.item = 'roar';
  useItem(race, p);
  assert.equal(a.spinTimer, 0);
  assert.ok(b.spinTimer > 0);
  assert.equal(c.spinTimer, 0);
  assert.equal(spin(race, p, a.id, 0.7), false);
});

test('1ステップ内の僅差は端数時刻で決着し、後続の走行中も確定順位は変わらない', () => {
  const race = raceAt();
  const p = race.player;
  const r = race.rivals[0];
  const goal = race.circuit.length * TOTAL_LAPS;
  race.time = 60;
  position(p, goal - 0.06, 0.35, 12);
  position(r, goal - 0.16, -0.35, 26);
  stepRace(race, gas);
  assert.equal(race.order[0], p);
  assert.equal(race.order[1], r);
  assert.ok(p.finishTime > 60 && p.finishTime < r.finishTime && r.finishTime < 60 + STEP);
  const firstTime = p.finishTime;
  const secondTime = r.finishTime;
  for (let i = 0; i < 120; i++) stepRace(race, gas);
  assert.equal(p.finishTime, firstTime);
  assert.equal(r.finishTime, secondTime);
  assert.equal(p.z, goal);
  assert.equal(r.z, goal);
  assert.equal(getLap(race), TOTAL_LAPS);
  assert.equal(race.events.filter(e => e.kind === 'goal').length, 2);
});

test('表示タイムの丸めで秒と分が正しく繰り上がる', () => {
  assert.equal(formatRaceTime(59.996), '1:00.00');
  assert.equal(formatRaceTime(59.996, 3), '0:59.996');
  assert.equal(formatRaceTime(59.9998, 3), '1:00.000');
  assert.equal(formatRaceTime(121.12), '2:01.12');
});

test('同じ乱数と入力は30、60、120、144 fpsのいずれでも同じ結果を返す', () => {
  let expected;
  for (const fps of [30, 60, 120, 144]) {
    const r = raceAt(0, 2027);
    const clock = new RaceClock();
    let steps = 0;
    const fixed = () => {
      stepRace(r, { ...gas, steer: steps % 240 < 145 ? 1 : -1, drift: steps % 300 > 100,
        useItem: steps % 159 === 0, special: steps % 684 === 8, spray: steps % 514 === 124 });
      steps++;
    };
    for (let i = 0; i < 16 * fps; i++) clock.advance(1 / fps, fixed);
    assert.equal(steps, 1920);
    const outcome = [r.racers, r.bananas, r.coconuts, r.lapTimes, r.events.map(e => [e.kind, e.racer.id, e.value])];
    if (expected) assert.deepEqual(outcome, expected);
    expected = outcome;
  }
});

test('一時停止や再挑戦で残りの時間を消去できる', () => {
  const clock = new RaceClock();
  let steps = 0;
  const advance = () => { steps++; };
  clock.advance(STEP * 0.9, advance);
  clock.reset();
  clock.advance(STEP * 0.9, advance);
  assert.equal(steps, 0);
  clock.advance(0.12, () => { steps++; clock.reset(); });
  assert.equal(steps, 1);
  clock.advance(STEP, advance);
  assert.equal(steps, 2);
});

for (const course of COURSE_PRESETS) {
  for (const difficulty of DIFFICULTIES) {
    test(course.name + ' / ' + difficulty + ' で6頭が3周を完走し、CPUがコースの仕掛けとアイテムを使う', () => {
      const race = createRace(course, difficulty, 831);
      const seen = new Set();
      const finishers = new Set();
      for (let i = 0; i < 160 / STEP && finishers.size < 6; i++) {
        const p = race.player;
        const steer = p.x > 0.13 ? -1 : p.x < -0.13 ? 1 : 0;
        stepRace(race, { ...gas, steer, useItem: i % 112 === 0 });
        for (const e of race.events) {
          if (e.kind === 'goal') {
            assert.ok(!finishers.has(e.racer));
            finishers.add(e.racer);
          }
          if (!e.racer.isPlayer) seen.add(e.kind);
        }
        race.events.length = 0;
        if (i % 60 === 0) {
          for (const r of race.racers) {
            assert.ok(Number.isFinite(r.x) && Math.abs(r.x) <= 1.46);
            assert.ok(Number.isFinite(r.z) && r.z <= race.circuit.length * TOTAL_LAPS);
            assert.ok(r.speed >= 0 && r.speed <= 42);
            assert.ok(r.water >= 0 && r.water <= WATER_CAPACITY);
          }
        }
      }
      assert.equal(finishers.size, 6);
      assert.equal(race.lapTimes.length, TOTAL_LAPS);
      assert.equal(race.lapTimes.at(-1), race.player.finishTime);
      assert.deepEqual(race.order, [...finishers].sort((a, b) => a.finishTime - b.finishTime));
      for (const kind of ['box', 'item', 'launch', 'land', 'pad', 'lap', 'goal']) assert.ok(seen.has(kind), kind);
      assert.ok(seen.has('throw') || seen.has('roar') || seen.has('trap'));
      if (difficulty !== 'easy') {
        for (const kind of ['drift', 'turbo', 'charge', 'glide']) assert.ok(seen.has(kind), kind);
      }
    });
  }
}

test('CPUの衝撃波には予告があり、その間に水を使うと防げる', () => {
  const race = raceAt();
  const p = race.player;
  const attacker = race.rivals[0];
  for (const r of race.rivals.slice(1)) r.z += 145;
  position(p, 80, 0.2);
  position(attacker, 75, -0.2);
  attacker.item = 'roar';
  attacker.itemAge = 1;
  stepRace(race, gas);
  assert.equal(attacker.intent, 'roar');
  assert.equal(attackWarning(race, p), 'roar');
  assert.equal(p.spinTimer, 0);
  for (let i = 0; i < 100; i++) stepRace(race, { ...gas, spray: i === 49 });
  assert.ok(race.events.some(e => e.kind === 'roar' && e.racer === attacker));
  assert.ok(race.events.some(e => e.kind === 'guard' && e.racer === p));
  assert.equal(p.spinTimer, 0);
});

test('予備動作中のCPUはスピンすると攻撃を中断する', () => {
  const race = raceAt();
  const p = race.player;
  const attacker = race.rivals[0];
  attacker.intent = 'water';
  attacker.windup = 0.57;
  position(p, 200, 0);
  position(attacker, 190, 0);
  assert.equal(attackWarning(race, p), 'water');
  spin(race, attacker, p.id, 0.73, 'banana');
  assert.equal(attacker.intent, null);
  assert.equal(attackWarning(race, p), null);
  assert.equal(attacker.hitBy, 'banana');
});

test('タイトルのカメラ移動はグリッドに反映されず、コース選択は端で循環する', () => {
  const v = createSession();
  const initial = v.race.player.z;
  advanceSession(v, 13);
  assert.equal(v.race.player.z, initial);
  assert.notEqual(v.state.player.z, initial);
  resetSession(v, -1, false);
  assert.equal(v.race.circuit.preset.id, 'blizzard');
  resetSession(v, 3, true);
  assert.equal(v.race.circuit.preset.id, 'savanna');
  assert.equal(v.state.phase, 'countdown');
  assert.equal(v.state.player.z, initial);
});

test('一時停止中は発走信号もレースも完全に停止し、再開時に入力を持ち越さない', () => {
  const v = createSession();
  resetSession(v, 0, true, 66);
  advanceSession(v, 2.25);
  const light = v.countdown;
  v.keys.down('KeyW', light);
  setOverlay(v, 'pause');
  advanceSession(v, 45);
  assert.equal(v.countdown, light);
  assert.equal(v.race.time, 0);
  setOverlay(v, null);
  advanceSession(v, 0.75);
  assert.equal(v.state.phase, 'racing');
  assert.equal(v.race.player.boostTimer, 0);
  v.keys.down('KeyA', 0);
  v.keys.down('KeyV', 0);
  advanceSession(v, 1);
  const { time, player } = v.race;
  const before = { ...player };
  setOverlay(v, 'pause');
  advanceSession(v, 180);
  assert.equal(v.race.time, time);
  assert.deepEqual(player, before);
  setOverlay(v, null);
  assert.deepEqual(v.keys.read(true), gas);
});

test('再挑戦時には入力・攻撃・仕掛け・途中経過を消去し、設定と記録は保持する', () => {
  const v = createSession([71.55, 75.23, 83.1]);
  v.autoAccel = false;
  v.race.difficulty = 'expert';
  resetSession(v, 1, true, 10);
  advanceSession(v, 2.4);
  v.keys.down('ArrowUp', v.countdown);
  advanceSession(v, 0.6);
  assert.ok(v.race.player.boostTimer >= 1);
  v.race.player.item = 'banana';
  useItem(v.race, v.race.player);
  v.race.circuit.shortcuts[0].openUntil = 11;
  v.race.circuit.itemBoxes[0].respawnTimer = 1;
  v.race.lapTimes.push(18.2);
  v.keys.down('KeyC', 0);
  resetSession(v, v.courseIndex, true);
  assert.equal(v.race.time, 0);
  assert.deepEqual(v.race.lapTimes, []);
  assert.equal(v.race.bananas.length, 0);
  assert.equal(v.race.player.item, null);
  assert.equal(v.race.circuit.itemBoxes[0].respawnTimer, 0);
  assert.equal(v.race.circuit.shortcuts[0].openUntil, 0);
  assert.equal(v.race.difficulty, 'expert');
  assert.equal(v.autoAccel, false);
  assert.equal(v.bestTimes[v.courseIndex], 75.23);
  assert.deepEqual(v.keys.read(false), IDLE);
});

test('表彰演出中に後続が完走するまで待ち、確定した自己ベストは別コースの記録を上書きしない', () => {
  const v = createSession([64.5, 62.1, 58.2]);
  resetSession(v, 1, true, 11);
  advanceSession(v, 3);
  const race = v.race;
  const goal = race.circuit.length * TOTAL_LAPS;
  race.time = 54;
  position(race.player, goal - 0.03, 0);
  for (const [i, r] of race.rivals.entries()) position(r, goal - 270 - i * 12, 0.65);
  advanceSession(v, 1 / 60);
  assert.equal(v.state.phase, 'celebration');
  assert.ok(v.isNewBest);
  const personal = v.race.player.finishTime;
  assert.deepEqual(v.bestTimes, [64.5, personal, 58.2]);
  for (let i = 0; i < 240; i++) advanceSession(v, 1 / 60);
  assert.equal(v.state.phase, 'finished');
  assert.ok(v.race.racers.every(r => r.finished));
  assert.equal(v.race.order[0], v.race.player);
  assert.equal(v.race.player.z, goal);
  assert.equal(v.race.player.finishTime, personal);
  assert.ok(v.state.player.z > goal);
  resetSession(v, 1, true, 24);
  advanceSession(v, 3);
  v.race.time = 80;
  position(v.race.player, goal - 0.03, 0);
  advanceSession(v, STEP);
  assert.ok(!v.isNewBest);
  assert.deepEqual(v.bestTimes, [64.5, personal, 58.2]);
});

test('加速板や特技による加速中もブレーキが効き、無敵は途中で解除されない', () => {
  const race = raceAt();
  const p = race.player;
  position(p, 39.91, 0, 36);
  p.boostTimer = p.chargeTimer = 1;
  p.rainbowTimer = 2;
  drive(race, { ...IDLE, brake: true }, 12);
  assert.equal(p.boostTimer, 0);
  assert.equal(p.chargeTimer, 0);
  assert.ok(p.rainbowTimer > 1.89);
  assert.equal(p.speed, 33);
  drive(race, gas, 10);
  assert.ok(p.speed > 33);
});

test('手動アクセルでは入力なしで発進せず、Wで発進してSで停止できる', () => {
  const v = createSession();
  v.autoAccel = false;
  resetSession(v, 0, true, 11);
  advanceSession(v, 4.5);
  assert.equal(v.race.player.speed, 0);
  v.keys.down('KeyW', 0);
  advanceSession(v, 1);
  assert.ok(v.race.player.speed > 10);
  v.keys.down('KeyS', 0);
  advanceSession(v, 1.2);
  assert.equal(v.race.player.speed, 0);
});

test('分岐入口の中央付近では進路決定と同じステップ内に横位置も正しい側に収める', () => {
  const race = raceAt(2);
  const r = race.rivals[4];
  for (const gate of race.circuit.shortcuts) {
    position(r, 2 * race.circuit.length + gate.start - 0.03, 0.073 * gate.side);
    r.branch = 0;
    advanceRacer(race, r, gas);
    assert.equal(r.branch, -gate.side);
    assert.ok(r.x * r.branch >= 0.085);
    assert.equal(r.bumpTimer, 0);
  }
});

test('ジャンプ台の直前で滑空キーを押しても小ホップに邪魔されず、助走の高さは二重加算されない', () => {
  for (const dz of [0.04, 0.51, 1, 3, 5, 7, 9, 10.5, 12]) {
    const race = raceAt();
    const r = race.player;
    position(r, 166 - dz, 0, 38.5);
    r.boostTimer = 1.2;
    let apex = 0;
    for (let frame = 0; frame < 270; frame++) {
      drive(race, { ...gas, drift: true });
      apex = Math.max(apex, r.altitude);
    }
    assert.equal(race.events.filter(e => e.kind === 'launch').length, 1, '手前 ' + dz);
    assert.ok(race.events.some(e => e.kind === 'glide'));
    assert.ok(apex > 126 && apex < 150, '頂点 ' + apex);
  }
});

test('加速板は途中から横切っても反応し、同じ板の上では1周につき1回だけ加速する', () => {
  const r = raceAt();
  const p = r.player;
  position(p, 41, -0.61);
  drive(r, gas);
  assert.equal(p.boostTimer, 0);
  p.x = -0.18;
  drive(r, gas);
  assert.ok(p.boostTimer > 0);
  const first = p.boostTimer;
  drive(r, gas, 4);
  assert.ok(p.boostTimer < first);
  assert.equal(r.events.filter(e => e.kind === 'pad').length, 1);
  position(p, 641.2, 0);
  drive(r, gas);
  assert.equal(r.events.filter(e => e.kind === 'pad').length, 2);
});

test('写真判定では確定済みの着順だけから最も僅差の相手を選ぶ', () => {
  const race = raceAt();
  assert.equal(closeFinish(race), null);
  const [a, b, c] = race.rivals;
  race.player.finished = a.finished = b.finished = true;
  race.player.finishTime = 55;
  a.finishTime = 54.74;
  b.finishTime = 55.6;
  c.finishTime = 55.001;
  assert.equal(closeFinish(race), null);
  b.finishTime = 55.125;
  assert.deepEqual(closeFinish(race), { rival: b, gap: 0.125 });
  a.finishTime = 54.9375;
  assert.deepEqual(closeFinish(race), { rival: a, gap: -0.0625 });
});

test('自己ベストの精度を保ち、保存を拒否するブラウザーや不正な記録でも続行できる', () => {
  const storage = new Map();
  const previous = globalThis.window;
  try {
    globalThis.window = { localStorage: {
      getItem: key => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
    } };
    const seconds = 53.1289452402;
    saveBestRaceTime('savanna', seconds);
    assert.equal(loadBestRaceTime('savanna'), seconds);
    assert.equal(loadBestRaceTime('sunset'), 0);
    const key = storage.keys().next().value;
    for (const invalid of ['??', '-1', 'Infinity', 'NaN', '']) {
      storage.set(key, invalid);
      assert.equal(loadBestRaceTime('savanna'), 0);
    }
    globalThis.window = { get localStorage() { throw new Error('保存不可'); } };
    assert.doesNotThrow(() => saveBestRaceTime('savanna', 55));
    assert.equal(loadBestRaceTime('savanna'), 0);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test('レース内の日本語ラベルを共通フォントの読み込み対象に含める', () => {
  const directory = new URL('../src/components/elephant-rodeo/', import.meta.url);
  const missing = new Set();
  for (const file of readdirSync(directory).filter(name => name.endsWith('.ts'))) {
    const code = readFileSync(new URL(file, directory), 'utf8').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');
    for (const match of code.matchAll(/'([^'\n]*)'|"([^"\n]*)"|\x60([^\x60]*)\x60/g)) {
      const text = match[1] ?? match[2] ?? match[3];
      for (const char of text) {
        if (char.codePointAt(0) > 127 && !FONT_GLYPHS.includes(char)) missing.add(char);
      }
    }
  }
  assert.deepEqual([...missing], []);
});

test('追尾弾は予告と迎撃の合図を分け、放水が届く距離になってから防御を促す', () => {
  const race = raceAt();
  const p = race.player;
  const attacker = race.rivals[0];
  position(attacker, 575, 0);
  position(p, 609, 0);
  for (const r of race.rivals.slice(1)) r.z = 250;
  attacker.item = 'coconut';
  useItem(race, attacker);
  assert.equal(attackWarning(race, p), 'approach');
  race.coconuts[0].z = 599;
  assert.equal(attackWarning(race, p), 'coconut');
  spray(race, p);
  assert.equal(attackWarning(race, p), null);
  assert.equal(race.coconuts.length, 0);
});

test('先行車の背後を同一レーンで追走するとスリップストリームが発動し、別レーンでは発動しない', () => {
  const race = raceAt();
  const p = race.player;
  const leader = race.rivals[0];
  const gate = race.circuit.shortcuts[0];
  for (const seg of race.circuit.segments) {
    seg.curve = 0;
    seg.feature = undefined;
  }
  position(p, gate.start + 4, 0.5, 25);
  position(leader, gate.start + 12, -0.5, 25);
  p.branch = 1;
  leader.branch = -1;
  for (let i = 0; i < 150; i++) {
    drive(race, gas);
    p.z = gate.start + 4 + (i % 8) * 0.1;
    leader.z = p.z + 8;
  }
  assert.equal(p.draftTime, 0);
  assert.equal(race.stats.drafts, 0);

  position(p, 20, 0, 25);
  position(leader, 28, 0, 25);
  p.branch = leader.branch = 0;
  for (let i = 0; i < 150; i++) {
    drive(race, gas);
    leader.z = p.z + 8;
  }
  assert.ok(p.boostTimer > 0);
  assert.equal(race.stats.drafts, 1);
  assert.ok(race.events.some(e => e.kind === 'draft' && e.racer === p));
});

test('最高着順トロフィーの保存とセッション更新はコース別に独立し、不正値でも安全に扱う', () => {
  const storage = new Map();
  const previous = globalThis.window;
  try {
    globalThis.window = { localStorage: {
      getItem: key => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
    } };
    saveBestRaceRank('savanna', 2);
    assert.equal(loadBestRaceRank('savanna'), 2);
    assert.equal(loadBestRaceRank('blizzard'), 0);
    saveBestRaceRank('sunset', 0);
    saveBestRaceRank('sunset', 7);
    assert.equal(loadBestRaceRank('sunset'), 0);
    const key = storage.keys().next().value;
    for (const invalid of ['0', '7', '1.5', 'NaN', '']) {
      storage.set(key, invalid);
      assert.equal(loadBestRaceRank('savanna'), 0);
    }
    globalThis.window = { get localStorage() { throw new Error('保存不可'); } };
    assert.doesNotThrow(() => saveBestRaceRank('savanna', 1));
    assert.equal(loadBestRaceRank('savanna'), 0);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }

  const v = createSession([0, 0, 0], [3, 0, 2]);
  resetSession(v, 0, true, 17);
  advanceSession(v, 3);
  const goal = v.race.circuit.length * TOTAL_LAPS;
  v.race.time = 52;
  position(v.race.player, goal - 0.03, 0);
  for (const [i, r] of v.race.rivals.entries()) position(r, goal - 80 - i * 10, 0.4);
  advanceSession(v, 1 / 60);
  assert.equal(v.isNewRank, true);
  assert.deepEqual(v.bestRanks, [1, 0, 2]);
});

test('前後ギャップとレースハイライト統計が走行中に正しく集計される', () => {
  const race = raceAt();
  const p = race.player;
  const r = race.rivals[0];
  position(p, 100, 0, 26);
  position(r, 126, 0, 26);
  for (const other of race.rivals.slice(1)) position(other, 40, 0, 20);
  race.order.sort((a, b) => b.z - a.z);
  const behindLeader = rivalGap(race);
  assert.ok(behindLeader && behindLeader.ahead && behindLeader.label.startsWith('前まで '));
  position(p, 160, 0, 26);
  race.order.sort((a, b) => b.z - a.z);
  const leading = rivalGap(race);
  assert.ok(leading && !leading.ahead && leading.label.startsWith('後ろ差 '));

  drive(race, gas, 10);
  assert.ok(race.stats.topSpeed >= 25);
});

test('大気遠近法の色補間とフォグ係数、丘の隠面クリップが正しく計算される', () => {
  assert.equal(blendColor(0x000000, 0xffffff, 0), 0x000000);
  assert.equal(blendColor(0x000000, 0xffffff, 1), 0xffffff);
  assert.equal(blendColor(0x102030, 0x304050, 0.5), 0x203040);
  assert.equal(fogFactor(0), 0);
  assert.equal(fogFactor(15), 0);
  assert.ok(fogFactor(30) > 0 && fogFactor(56) > fogFactor(30) && fogFactor(56) <= 0.9);

  const v = createSession();
  resetSession(v, 2, true, 99);
  const road = new RoadProjection();
  road.project(1280, 720, v.state);
  assert.equal(road.slices[0].fog, 0);
  assert.ok(road.slices.at(-1).fog > 0.7);
  for (let i = 1; i < road.slices.length; i++) {
    assert.ok(road.slices[i].clipY <= road.slices[i - 1].clipY + 1e-6);
  }
});

test('3コースの絶対標高は周回境界で連続し、急坂でカメラピッチと水平線・せり上がりが連動する', () => {
  for (const preset of COURSE_PRESETS) {
    const c = buildCircuit(preset);
    const elevations = c.segments.map(s => s.elevation);
    const span = Math.max(...elevations) - Math.min(...elevations);
    assert.ok(span >= 45, preset.name + ' の高低差スパン不足: ' + span);
    assert.ok(Math.abs(c.segments[0].elevation - c.segments.at(-1).elevation) < 2.5);
  }

  const v = createSession();
  resetSession(v, 2, true, 77); // ブリザード：z=40付近は急登坂、z=80付近は急降下
  const road = new RoadProjection();
  position(v.state.player, 40, 0, 26);
  v.state.camera.pitch = 0;
  road.project(1280, 720, v.state);
  const peakY = Math.min(...road.slices.slice(2, 35).map(s => s.y));
  assert.ok(peakY < road.horizon, '上り坂の丘が水平線より上へせり上がること');

  for (let i = 0; i < 40; i++) advanceCamera(v.state, 1 / 60, false);
  const climbPitch = v.state.camera.pitch;
  assert.ok(climbPitch > 0.4, '登坂中にカメラピッチが上向きに追従すること');
  road.project(1280, 720, v.state);
  const climbHorizon = road.horizon;

  position(v.state.player, 82, 0, 26);
  for (let i = 0; i < 80; i++) advanceCamera(v.state, 1 / 60, false);
  const dropPitch = v.state.camera.pitch;
  assert.ok(dropPitch < -0.4, '急降下中にカメラピッチが下向きに追従すること');
  road.project(1280, 720, v.state);
  assert.ok(road.horizon < climbHorizon - 80, '急降下時は水平線が上がって見晴らしが広がること');
});

test('サバンナ間欠泉・サンセット大岩・ブリザード横風の3コース固有ギミックが仕様通り動作する', () => {
  // サバンナ間欠泉：噴出中のみ大ジャンプ＋水満タン補給
  const savanna = raceAt(0);
  const geyserSeg = savanna.circuit.segments.find(s => s.feature?.kind === 'geyser');
  assert.ok(geyserSeg?.feature);
  const gf = geyserSeg.feature;
  savanna.time = 0;
  while (isGeyserActive(savanna.time, gf.start)) savanna.time += 0.1;
  savanna.player.water = 0;
  position(savanna.player, gf.start + 1, gf.x, 22);
  drive(savanna, gas);
  assert.equal(savanna.player.jump, null);
  while (!isGeyserActive(savanna.time, gf.start)) savanna.time += 0.1;
  position(savanna.player, gf.start + 1, gf.x, 22);
  drive(savanna, gas);
  assert.equal(savanna.player.jump, 'ramp');
  assert.equal(savanna.player.water, WATER_CAPACITY);
  assert.ok(savanna.events.some(e => e.kind === 'geyser' && e.racer === savanna.player));

  // サンセット大岩：通常接触でスピン、高高度ホップで回避、突進で粉砕＋加速ボーナス
  const sunset = raceAt(1);
  assert.ok(sunset.boulders.length >= 3);
  const boulder = sunset.boulders[0];
  sunset.time = 1;
  boulder.x = Math.sin(sunset.time * 1.25 + boulder.id * 2.1) * 0.6;
  position(sunset.player, boulder.z, boulder.x, 24);
  sunset.player.altitude = 36;
  updateHazards(sunset, STEP);
  assert.equal(sunset.player.spinTimer, 0);

  sunset.player.altitude = 0;
  position(sunset.player, boulder.z, boulder.x, 24);
  updateHazards(sunset, STEP);
  assert.ok(sunset.player.spinTimer > 0);
  assert.equal(sunset.player.hitBy, 'boulder');

  sunset.player.spinTimer = 0;
  sunset.player.hitProtection = 0;
  sunset.player.chargeTimer = 0.8;
  position(sunset.player, boulder.z, boulder.x, 28);
  updateHazards(sunset, STEP);
  assert.ok(boulder.brokenUntil > sunset.time);
  assert.ok(sunset.player.boostTimer > 0.8);
  assert.ok(sunset.events.some(e => e.kind === 'smash' && e.racer === sunset.player));

  // ブリザード横風：風の向きに流され、重量マンモスは通常象より流されにくい
  const blizzard = raceAt(2);
  const windIdx = blizzard.circuit.segments.findIndex(s => s.wind === 1);
  assert.ok(windIdx >= 0);
  for (const seg of blizzard.circuit.segments) seg.curve = 0;
  const light = blizzard.rivals[0];
  const heavy = blizzard.player;
  position(light, windIdx + 2, 0, 24);
  position(heavy, windIdx + 2, 0, 24);
  for (let i = 0; i < 40; i++) {
    advanceRacer(blizzard, light, gas);
    advanceRacer(blizzard, heavy, gas);
  }
  assert.ok(light.x > 0 && heavy.x > 0);
  assert.ok(light.x > heavy.x, '軽量象の方が横風で大きく流されること');
});

test('不規則な入力とフレーム間隔で連戦しても、分岐・橋・トンネルの境界を守って完走する', () => {
  const runs = Number(process.env.RODEO_STRESS_RUNS ?? 9);
  assert.ok(Number.isSafeInteger(runs) && runs > 0);
  let seed = 2538937;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const intervals = [1 / 120, 1 / 30, 1 / 60, 1 / 24, 1 / 144, 1 / 40, 1 / 90, 1 / 50, 1 / 20, 0.075, 0.175];
  const controls = ['KeyC', 'Space', 'KeyX', 'KeyV', 'ArrowLeft', 'ArrowRight', 'KeyS'];
  const v = createSession();
  for (let i = 0; i < runs; i++) {
    v.race.difficulty = DIFFICULTIES[i % DIFFICULTIES.length];
    v.autoAccel = i % 2 === 1;
    resetSession(v, Math.floor(i / DIFFICULTIES.length), true, i * 7855);
    const { keys, race } = v;
    let nextCommand = 0;
    let remaining = 220;
    try {
      while (remaining > 0 && v.state.phase !== 'finished') {
        const dt = intervals[Math.floor(random() * intervals.length)];
        remaining -= dt;
        nextCommand -= dt;
        if (nextCommand <= 0) {
          nextCommand = 0.032 + random() * 0.24;
          const direction = random();
          if (random() < 0.007) {
            const time = race.time;
            setOverlay(v, 'pause');
            advanceSession(v, 5);
            assert.equal(race.time, time);
            setOverlay(v, null);
          }
          keys.down('KeyW', v.countdown);
          const likelihoods = [0.14, 0.36, 0.28, 0.13, direction < 0.4 ? 0.99 : 0, direction > 0.56 ? 0.99 : 0, 0.06];
          for (const [j, code] of controls.entries()) {
            if (random() < likelihoods[j]) keys.down(code, v.countdown);
            else keys.up(code);
          }
        }
        advanceSession(v, dt);
        for (const r of race.racers) {
          const seg = race.circuit.segments[Math.floor(r.z) % race.circuit.length];
          assert.ok(Number.isFinite(r.z + r.x + r.speed + r.lateralSpeed + r.altitude));
          assert.ok(Math.abs(r.x) <= 1.46 && r.speed >= 0 && r.speed < 42);
          assert.ok(r.altitude >= 0 && r.altitude < 150 && r.driftCharge <= 3);
          if (r.branch) {
            assert.ok(seg.fork);
            assert.ok(r.x * r.branch + 1e-10 >= 0.085 + seg.split * 0.06);
          }
          if (r.branch || seg.terrain === 'bridge' || seg.terrain === 'tunnel') assert.ok(Math.abs(r.x) <= 1.02);
          if (!r.jump) assert.ok(!r.gliding && !r.stomping && r.altitude === 0);
          assert.ok(Number.isInteger(r.water) && r.water >= 0 && r.water <= WATER_CAPACITY);
          assert.ok(r.spinTimer >= 0 && r.boostTimer >= 0 && r.wetTimer >= 0 && r.chargeCooldown >= 0);
        }
      }
      assert.equal(v.state.phase, 'finished');
      assert.equal(race.lapTimes.length, TOTAL_LAPS);
      assert.ok(race.order.every((r, j) => r.finished && (!j || race.order[j - 1].finishTime <= r.finishTime)));
    } catch (error) {
      throw new Error('第' + (i + 1) + '戦 ' + race.circuit.preset.name + ' 経過秒数 ' + race.time, { cause: error });
    }
  }
});
