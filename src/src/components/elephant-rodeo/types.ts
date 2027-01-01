export type RacePhase = 'title' | 'countdown' | 'racing' | 'celebration' | 'finished';

export type CourseId = 'savanna' | 'sunset' | 'blizzard';

export type ItemKind = 'turbo' | 'banana' | 'roar' | 'coconut' | 'rainbow';

export interface ItemMeta {
  id: ItemKind;
  name: string;
  shortLabel: string;
  color: string;
  hex: number;
  desc: string;
}

export const ITEM_CATALOG: Record<ItemKind, ItemMeta> = {
  turbo: {
    id: 'turbo',
    name: 'ターボバナナ',
    shortLabel: 'ターボ',
    color: '#fbbc04',
    hex: 0xfbbc04,
    desc: '一気に加速。ぬかるみや深雪も走り抜ける。',
  },
  banana: {
    id: 'banana',
    name: 'バナナトラップ',
    shortLabel: 'バナナ',
    color: '#eab308',
    hex: 0xeab308,
    desc: '後ろに罠を落とし、約1秒間は攻撃も防ぐ。',
  },
  roar: {
    id: 'roar',
    name: 'パオーン衝撃波',
    shortLabel: '衝撃波',
    color: '#ea4335',
    hex: 0xea4335,
    desc: '近くの相手を弾き、飛んできた実も壊す。',
  },
  coconut: {
    id: 'coconut',
    name: '追尾ヤシの実',
    shortLabel: 'ヤシ弾',
    color: '#34a853',
    hex: 0x34a853,
    desc: '発射すると、前を走る相手を自動で追跡。',
  },
  rainbow: {
    id: 'rainbow',
    name: 'レインボー象',
    shortLabel: '無敵！',
    color: '#a855f7',
    hex: 0xa855f7,
    desc: '約4秒間、無敵で加速。柵も体当たりで壊せる。',
  },
};

export const ALL_ITEM_KINDS: ItemKind[] = ['turbo', 'banana', 'roar', 'coconut', 'rainbow'];

export interface CourseBiome {
  skyTop: number;
  skyBottom: number;
  fog: number;
  hillFar: number;
  hillNear: number;
  grassLight: number;
  grassDark: number;
  roadLight: number;
  roadDark: number;
  curbA: number;
  curbB: number;
  mapBg: number;
  celestial: number;
  celestialHalo: number;
  auroraAlpha: number;
  snowing: boolean;
}

export interface CoursePreset {
  id: CourseId;
  name: string;
  difficultyLabel: string;
  subtitle: string;
  accentColor: string;
  accentHex: number;
  isMammoth: boolean;
  gripMultiplier: number; // 氷雪コースは少し滑りやすい
  rivalSpeedOffset: number;
  biome: CourseBiome;
}

export const COURSE_PRESETS: CoursePreset[] = [
  {
    id: 'savanna',
    name: 'サバンナ・サーキット',
    difficultyLabel: 'NORMAL',
    subtitle: '間欠泉で飛び、草原の大橋を駆け抜けよう。',
    accentColor: '#34a853',
    accentHex: 0x34a853,
    isMammoth: false,
    gripMultiplier: 1.0,
    rivalSpeedOffset: 0,
    biome: {
      skyTop: 0x309ed6,
      skyBottom: 0xffedc4,
      fog: 0xfce5b8,
      hillFar: 0x86b6a6,
      hillNear: 0x528b69,
      grassLight: 0xbcd260,
      grassDark: 0xb5c859,
      roadLight: 0xf3c888,
      roadDark: 0xeec183,
      curbA: 0xea4335,
      curbB: 0xffffff,
      mapBg: 0xe8f5e9,
      celestial: 0xfbbc04,
      celestialHalo: 0xfef3c7,
      auroraAlpha: 0,
      snowing: false,
    },
  },
  {
    id: 'sunset',
    name: 'サンセット・キャニオン',
    difficultyLabel: 'HARD',
    subtitle: '転がる大岩をかわし、崖の分岐を攻めよう。',
    accentColor: '#ea4335',
    accentHex: 0xea4335,
    isMammoth: false,
    gripMultiplier: 0.94,
    rivalSpeedOffset: 0.9,
    biome: {
      skyTop: 0x6d2856,
      skyBottom: 0xff9f43,
      fog: 0xf09260,
      hillFar: 0x9e5258,
      hillNear: 0x733a44,
      grassLight: 0xc47849,
      grassDark: 0xbb6d43,
      roadLight: 0xd9a87c,
      roadDark: 0xd4a078,
      curbA: 0xfbbc04,
      curbB: 0xc5221f,
      mapBg: 0xfef3c7,
      celestial: 0xff6b35,
      celestialHalo: 0xffd166,
      auroraAlpha: 0,
      snowing: false,
    },
  },
  {
    id: 'blizzard',
    name: 'ブリザード・マンモス峰',
    difficultyLabel: 'EXTREME',
    subtitle: '横風の峠を滑空し、マンモスの突進で道を開こう。',
    accentColor: '#4285f4',
    accentHex: 0x4285f4,
    isMammoth: true,
    gripMultiplier: 0.84,
    rivalSpeedOffset: 1.7,
    biome: {
      skyTop: 0x0f1f3d,
      skyBottom: 0x5c85b8,
      fog: 0x8cb2d6,
      hillFar: 0x9bb7d4,
      hillNear: 0x7a9ec2,
      grassLight: 0xe6f0fa,
      grassDark: 0xd2e3f3,
      roadLight: 0xc4d8ec,
      roadDark: 0xb1c8e0,
      curbA: 0x4285f4,
      curbB: 0xffffff,
      mapBg: 0xe0f2fe,
      celestial: 0xe0f2fe,
      celestialHalo: 0x7dd3fc,
      auroraAlpha: 0.85,
      snowing: true,
    },
  },
];

export type RoadPropKind = 'acacia' | 'rock' | 'cactus' | 'pine';

export interface ItemBoxSpot {
  id: number;
  segIdx: number;
  x: number; // -0.65..0.65
  respawnTimer: number; // 0なら取得可能
}

export interface BananaHazard {
  id: number;
  z: number; // 0..length の周回座標
  x: number;
  ownerId: string;
  graceTimer: number;
  life: number;
}

export interface CoconutProjectile {
  targetId: string | null;
  id: number;
  ownerId: string;
  z: number;
  x: number;
  speed: number;
  life: number;
}

export interface BoulderHazard {
  id: number;
  z: number;
  x: number;
  speed: number;
  originZ: number;
  span: number;
  brokenUntil: number;
}

export interface ShockwaveFx {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: number;
  life: number;
  maxLife: number;
}

export interface ParticleFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'shard' | 'confetti';
  rot: number;
  vrot: number;
}

export interface SnowParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
}

export type Direction = -1 | 0 | 1;
export type Difficulty = 'easy' | 'normal' | 'expert';
export const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'expert'];
export const CPU_NAMES = { easy: 'ゆったり', normal: '標準', expert: '本気' };

export interface Shortcut {
  start: number;
  end: number;
  side: -1 | 1;
  openUntil: number;
}

export interface TrackFeature {
  kind: 'ramp' | 'water' | 'mud' | 'boost' | 'geyser';
  start: number;
  x: number;
  half: number;
  length: number;
}

export interface TrackSegment {
  curve: number;
  hill: number;
  elevation: number;
  terrain?: 'bridge' | 'tunnel' | 'ice';
  wind?: -1 | 1;
  feature?: TrackFeature;
  boxes?: ItemBoxSpot[];
  fork?: Shortcut;
  split: number;
  sign?: { kind: 'water' | 'ramp' | 'gate'; side: -1 | 1 };
  propLeft?: RoadPropKind;
  propRight?: RoadPropKind;
  chevronDir?: -1 | 1; // きついカーブ外側の反射シェブロン看板
}

export interface MinimapPoint {
  x: number;
  y: number;
  angle: number;
}

export interface CircuitData {
  preset: CoursePreset;
  length: number;
  segments: TrackSegment[];
  minimap: MinimapPoint[];
  shortcuts: Shortcut[];
  itemBoxes: ItemBoxSpot[];
}

export type Attack = 'banana' | 'coconut' | 'roar' | 'charge' | 'stomp' | 'boulder';

export interface RacerState {
  id: string;
  name: string;
  isPlayer: boolean;
  z: number;
  x: number;
  speed: number;
  steer: number;
  bodyColor: number;
  darkColor: number;
  saddleColor: number;
  baseTopSpeed: number;
  targetX: number;
  personality: 'attacker' | 'defender' | 'sprinter' | 'heavy' | 'trickster' | 'human';
  aiLaneTimer: number;
  decisionDelay: number;
  windup: number;
  intent: 'water' | 'roar' | null;
  hitBy: Attack | null;
  weight: number;
  lateralSpeed: number;
  stride: number;
  driftDir: Direction;
  driftCharge: number;
  driftHeld: boolean;
  jump: 'hop' | 'ramp' | null;
  altitude: number;
  lift: number;
  glideTime: number;
  gliding: boolean;
  stomping: boolean;
  landing: number;
  chargeTimer: number;
  chargeCooldown: number;
  water: number;
  sprayTimer: number;
  wetTimer: number;
  shieldTimer: number;
  rainbowTimer: number;
  hitProtection: number;
  bumpTimer: number;
  branch: Direction;
  item: ItemKind | null;
  roulette: number;
  itemAge: number;
  lastBoxRow: number;
  lastPad: number;
  inMud: boolean;
  inWater: boolean;
  draftTime: number;
  draftBoost: number;
  spinTimer: number;    // バナナ・ヤシの実・衝撃波でスピン中
  boostTimer: number;   // AI もダッシュ板で加速する
  finished: boolean;
  finishTime: number;
}

export interface RaceRenderState {
  phase: RacePhase;
  circuit: CircuitData;
  player: RacerState;
  rivals: RacerState[];
  raceTime: number;
  bananas: BananaHazard[];
  coconuts: CoconutProjectile[];
  boulders: BoulderHazard[];
  shockwaves: ShockwaveFx[];
  particles: ParticleFx[];
  snow: SnowParticle[];
  clock: number;
  screenFlash: number;
  flashColor: number;
  camera: {
    bank: number;
    pullback: number;
    lift: number;
    sway: number;
    shake: number;
    pitch: number;
  };
}

export const TOTAL_LAPS = 3;
export const TRACK_LENGTH = 600;
export const MAX_BASE_SPEED = 27.5;
export const MAX_BOOST_SPEED = 38.5;
export const MAX_RAINBOW_SPEED = 36.5;

const COURSE_WAYPOINTS: Record<CourseId, [number, number][]> = {
  savanna: [
    [0.16, 0.72],
    [0.16, 0.34],
    [0.24, 0.14],
    [0.52, 0.12],
    [0.78, 0.18],
    [0.86, 0.36],
    [0.64, 0.44],
    [0.58, 0.58],
    [0.82, 0.70],
    [0.74, 0.88],
    [0.36, 0.88],
    [0.20, 0.84],
  ],
  sunset: [
    [0.14, 0.78],
    [0.14, 0.38],
    [0.26, 0.16],
    [0.44, 0.30],
    [0.62, 0.12],
    [0.86, 0.22],
    [0.76, 0.48],
    [0.46, 0.50],
    [0.52, 0.70],
    [0.84, 0.76],
    [0.66, 0.90],
    [0.26, 0.88],
  ],
  blizzard: [
    [0.16, 0.68],
    [0.14, 0.24],
    [0.38, 0.10],
    [0.68, 0.14],
    [0.88, 0.30],
    [0.80, 0.52],
    [0.62, 0.44],
    [0.48, 0.60],
    [0.78, 0.78],
    [0.54, 0.90],
    [0.24, 0.86],
  ],
};

/**
 * 選択されたコースの閉ループスプライン・3Dカーブ・ダッシュ板・泥沼・アイテム箱を生成する。
 */
export function buildCircuit(preset: CoursePreset): CircuitData {
  const waypoints = COURSE_WAYPOINTS[preset.id];
  const denseCount = 2400;
  const dense: { x: number; y: number }[] = [];
  const n = waypoints.length;

  for (let i = 0; i < denseCount; i += 1) {
    const u = (i / denseCount) * n;
    const idx = Math.floor(u) % n;
    const t = u - Math.floor(u);
    const p0 = waypoints[(idx - 1 + n) % n];
    const p1 = waypoints[idx];
    const p2 = waypoints[(idx + 1) % n];
    const p3 = waypoints[(idx + 2) % n];
    dense.push({
      x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
      y: catmullRom(p0[1], p1[1], p2[1], p3[1], t),
    });
  }

  const cumLen: number[] = [0];
  let totalLen = 0;
  for (let i = 1; i <= denseCount; i += 1) {
    const a = dense[i - 1];
    const b = dense[i % denseCount];
    totalLen += Math.hypot(b.x - a.x, b.y - a.y);
    cumLen.push(totalLen);
  }

  const pts: { x: number; y: number }[] = [];
  let cursor = 0;
  for (let i = 0; i < TRACK_LENGTH; i += 1) {
    const target = (i / TRACK_LENGTH) * totalLen;
    while (cursor < denseCount - 1 && cumLen[cursor + 1] < target) {
      cursor += 1;
    }
    const segLen = Math.max(1e-6, cumLen[cursor + 1] - cumLen[cursor]);
    const localT = (target - cumLen[cursor]) / segLen;
    const a = dense[cursor];
    const b = dense[(cursor + 1) % denseCount];
    pts.push({
      x: a.x + (b.x - a.x) * localT,
      y: a.y + (b.y - a.y) * localT,
    });
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const span = Math.max(maxX - minX, maxY - minY, 1e-4);
  const padX = (span - (maxX - minX)) / 2;
  const padY = (span - (maxY - minY)) / 2;

  const normPts = pts.map(p => ({
    x: (p.x - minX + padX) / span,
    y: (p.y - minY + padY) / span,
  }));

  const angles: number[] = [];
  for (let i = 0; i < TRACK_LENGTH; i += 1) {
    const prev = normPts[(i - 1 + TRACK_LENGTH) % TRACK_LENGTH];
    const next = normPts[(i + 1) % TRACK_LENGTH];
    angles.push(Math.atan2(next.y - prev.y, next.x - prev.x));
  }

  const minimap: MinimapPoint[] = normPts.map((p, i) => ({
    x: p.x,
    y: p.y,
    angle: angles[i],
  }));

  const elevations: number[] = [];
  for (let i = 0; i < TRACK_LENGTH; i += 1) {
    elevations.push(courseElevation(preset.id, i, TRACK_LENGTH));
  }

  const segments: TrackSegment[] = [];
  const curveScale = preset.id === 'sunset' ? 16.5 : preset.id === 'blizzard' ? 16.0 : 15.0;
  for (let i = 0; i < TRACK_LENGTH; i += 1) {
    const aPrev = angles[(i - 2 + TRACK_LENGTH) % TRACK_LENGTH];
    const aNext = angles[(i + 2) % TRACK_LENGTH];
    let dAngle = aNext - aPrev;
    while (dAngle > Math.PI) dAngle -= Math.PI * 2;
    while (dAngle < -Math.PI) dAngle += Math.PI * 2;

    const curve = Math.max(-1.95, Math.min(1.95, dAngle * curveScale));
    const ePrev = elevations[(i - 1 + TRACK_LENGTH) % TRACK_LENGTH];
    const eNext = elevations[(i + 1) % TRACK_LENGTH];
    const hill = (eNext - ePrev) * 0.5;
    const elevation = elevations[i];

    const pickProp = (slot: number): RoadPropKind => {
      if (preset.id === 'blizzard') return slot % 3 === 0 ? 'rock' : 'pine';
      if (preset.id === 'sunset') return slot % 2 === 0 ? 'cactus' : 'rock';
      return slot % 2 === 0 ? 'acacia' : 'rock';
    };

    const propLeft = i % 13 === 0 ? pickProp(i) : undefined;
    const propRight = i % 15 === 7 ? pickProp(i + 1) : undefined;
    // きついカーブの外側に反射シェブロン看板を一定間隔で配置
    const chevronDir: -1 | 1 | undefined =
      Math.abs(curve) >= 0.72 && i % 7 === 0 ? (curve > 0 ? 1 : -1) : undefined;
    segments.push({ curve, hill, elevation, propLeft, propRight, chevronDir, split: 0 });
  }

  const itemBoxes: ItemBoxSpot[] = [];
  const shortcuts: Shortcut[] = [];
  const course = COURSE_LAYOUTS[preset.id];
  for (const [kind, start, x, half, length] of course.features) {
    const feature: TrackFeature = { kind, start, x, half, length };
    if (kind === 'water' || kind === 'ramp') {
      segments[start - 8].sign = { kind, side: x < 0 ? -1 : 1 };
    }
    for (let i = start; i < start + length; i++) segments[i].feature = feature;
  }
  for (const [terrain, start, end] of course.terrain) {
    for (let i = start; i <= end; i++) segments[i].terrain = terrain;
  }
  for (const [start, end, dir] of course.winds ?? []) {
    for (let i = start; i <= end; i++) segments[i].wind = dir;
  }
  for (const [start, end, side] of course.forks) {
    const fork: Shortcut = { start, end, side, openUntil: 0 };
    shortcuts.push(fork);
    segments[start - 14].sign = { kind: 'gate', side };
    for (let i = start; i <= end; i++) {
      segments[i].fork = fork;
      const progress = (i - start) / (end - start);
      segments[i].split = Math.sin(Math.PI * progress) ** 2;
    }
  }
  for (const row of course.boxes) {
    const boxes = [-0.62, 0, 0.62].map((x, i) => ({
      id: row * 3 + i, segIdx: row, x, respawnTimer: 0,
    }));
    segments[row].boxes = boxes;
    itemBoxes.push(...boxes);
  }
  return { preset, length: TRACK_LENGTH, segments, minimap, shortcuts, itemBoxes };
}

interface CourseLayout {
  features: [TrackFeature['kind'], number, number, number, number][];
  terrain: [NonNullable<TrackSegment['terrain']>, number, number][];
  winds?: [number, number, -1 | 1][];
  forks: [number, number, -1 | 1][];
  boxes: number[];
}

// 区間は路面・アイテム判定・CPUの先読み・描画で共通。各行は開始地点、横位置、半幅、長さ。
const COURSE_LAYOUTS: Record<CourseId, CourseLayout> = {
  savanna: {
    features: [
      ['boost', 40, 0, 0.33, 4], ['water', 81, -0.2, 0.72, 9],
      ['geyser', 94, 0.32, 0.38, 4],
      ['mud', 119, 0.52, 0.31, 7], ['ramp', 161, 0, 0.85, 6],
      ['water', 185, 0, 1, 8], ['boost', 216, 0.47, 0.3, 4],
      ['mud', 267, -0.45, 0.3, 7], ['boost', 293, 0.14, 0.33, 4],
      ['mud', 343, -0.54, 0.33, 7], ['water', 362, 0.15, 0.62, 8],
      ['geyser', 374, -0.28, 0.38, 4],
      ['boost', 429, 0.5, 0.33, 4], ['ramp', 477, -0.3, 0.52, 6],
      ['mud', 499, -0.45, 0.42, 7], ['boost', 539, 0.12, 0.33, 4],
    ],
    terrain: [['bridge', 171, 212], ['bridge', 466, 492]],
    forks: [[403, 459, 1]],
    boxes: [66, 204, 311, 382, 519],
  },
  sunset: {
    features: [
      ['boost', 35, -0.28, 0.3, 4], ['mud', 87, 0.49, 0.33, 9],
      ['water', 117, -0.35, 0.6, 7], ['mud', 157, -0.46, 0.35, 9],
      ['boost', 177, 0, 0.31, 4], ['boost', 221, 0.52, 0.3, 4],
      ['mud', 266, 0.43, 0.32, 7], ['ramp', 303, -0.32, 0.58, 6],
      ['mud', 322, -0.32, 0.51, 12], ['water', 349, 0.2, 0.58, 9],
      ['boost', 390, -0.52, 0.28, 4], ['mud', 437, 0.42, 0.36, 9],
      ['water', 463, -0.4, 0.52, 9], ['mud', 491, -0.39, 0.43, 10],
      ['ramp', 525, 0.18, 0.6, 6], ['boost', 564, -0.32, 0.35, 4],
    ],
    terrain: [['tunnel', 51, 82], ['bridge', 285, 321], ['tunnel', 467, 514]],
    forks: [[193, 244, 1], [365, 412, -1]],
    boxes: [45, 133, 258, 421, 554],
  },
  blizzard: {
    features: [
      ['boost', 31, 0.18, 0.37, 4], ['ramp', 64, 0, 0.83, 6],
      ['mud', 88, 0.16, 0.58, 12], ['water', 122, 0.38, 0.58, 7],
      ['boost', 151, 0.46, 0.29, 4], ['mud', 198, -0.46, 0.37, 10],
      ['boost', 253, 0.52, 0.31, 4], ['ramp', 282, -0.14, 0.62, 6],
      ['mud', 305, -0.22, 0.5, 12], ['water', 353, 0.3, 0.61, 8],
      ['boost', 382, -0.53, 0.34, 4], ['ramp', 405, 0, 0.92, 6],
      ['mud', 427, -0.17, 0.68, 11], ['boost', 472, 0.43, 0.28, 4],
      ['mud', 514, 0.47, 0.35, 9], ['boost', 543, -0.12, 0.31, 4],
    ],
    terrain: [['bridge', 58, 101], ['ice', 145, 184], ['tunnel', 193, 216],
      ['ice', 291, 336], ['bridge', 398, 441], ['ice', 485, 539]],
    winds: [[104, 142, 1], [340, 394, -1]],
    forks: [[227, 273, 1], [354, 394, -1]],
    boxes: [49, 143, 219, 341, 468, 532],
  },
};

// 橋・トンネル・ジャンプ台・分岐と噛み合う閉ループの絶対標高（各要素は [中心地点, 幅, 高さ]）。
const ELEVATION_PROFILES: Record<CourseId, [number, number, number][]> = {
  savanna: [
    [85, 28, -16],   // オアシスの低い水辺
    [164, 30, 34],   // 大橋手前の展望大丘＋頂上ジャンプ台
    [232, 26, -12],  // 橋を駆け下りた先の草原谷
    [296, 24, 24],   // 中盤の加速丘
    [360, 26, -14],  // 第2水辺の谷
    [438, 28, 22],   // 分岐尾根の上り
    [480, 22, 26],   // 第2大橋とジャンプ台の高台
    [544, 26, -10],  // ゴール前の下り加速ゾーン
  ],
  sunset: [
    [76, 26, 40],    // 鉱山トンネルを登り詰めた高台
    [122, 25, -20],  // トンネル出口からの大落差ダウンヒル
    [176, 22, 22],   // 急上昇の尾根
    [224, 26, -16],  // 分岐を駆け下りる渓谷底
    [304, 28, 42],   // 渓谷大橋の最高点＋ジャンプ台
    [352, 24, -18],  // 大橋の先の急降下オアシス
    [402, 26, 26],   // 第2分岐の崖上り
    [482, 28, -22],  // 深い第2トンネルの谷底
    [528, 22, 28],   // トンネル抜けの急上昇＋最終ジャンプ台
  ],
  blizzard: [
    [64, 28, 46],    // 序盤の大峠登坂＋大滑空ジャンプ台
    [118, 26, -20],  // 雪渓の谷底へ急降下
    [166, 24, 24],   // 氷結の登り返し
    [214, 24, 34],   // 氷河トンネル出口の断崖
    [256, 24, -16],  // 分岐の急降下
    [286, 22, 36],   // 第2峠のジャンプ台
    [338, 26, -20],  // 深い氷の谷
    [408, 28, 50],   // 最高峰のオーロラ大橋＋大ジャンプ
    [474, 26, -16],  // ゴール手前の氷上ダウンヒル
    [536, 24, 18],   // 最後の小さな起伏
  ],
};

function courseElevation(courseId: CourseId, index: number, length: number): number {
  let y = 0;
  for (const [center, width, amp] of ELEVATION_PROFILES[courseId]) {
    let d = index - center;
    if (d > length / 2) d -= length;
    if (d < -length / 2) d += length;
    y += amp * Math.exp(-((d / width) ** 2));
  }
  return y;
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

export function createInitialRacers(preset: CoursePreset): { player: RacerState; rivals: RacerState[] } {
  const initial = {
    lateralSpeed: 0, stride: 0, driftDir: 0 as Direction, driftCharge: 0, driftHeld: false,
    jump: null, altitude: 0, lift: 0, gliding: false, glideTime: 0, stomping: false,
    landing: 0, chargeTimer: 0, chargeCooldown: 0, sprayTimer: 0, water: 1,
    wetTimer: 0, shieldTimer: 0, hitProtection: 0, bumpTimer: 0, rainbowTimer: 0,
    item: null, roulette: 0, itemAge: 0, lastBoxRow: -1, lastPad: -1, branch: 0 as Direction,
    inMud: false, inWater: false, draftTime: 0, draftBoost: 0, decisionDelay: 0, windup: 0, intent: null, hitBy: null,
  };
  const player: RacerState = {
    ...initial,
    personality: 'human',
    weight: preset.isMammoth ? 1.38 : 1,
    id: 'player',
    name: 'あなた',
    isPlayer: true,
    z: 2,
    x: 0.25,
    speed: 0,
    steer: 0,
    bodyColor: preset.isMammoth ? 0x86604b : 0x7198b0,
    darkColor: preset.isMammoth ? 0x432e30 : 0x294760,
    saddleColor: 0x149e9b,
    baseTopSpeed: MAX_BASE_SPEED,
    targetX: 0,
    aiLaneTimer: 0,
    spinTimer: 0,
    boostTimer: 0,
    finished: false,
    finishTime: 0,
  };

  const sp = preset.rivalSpeedOffset;
  const rivalDefs = [
    { id: 'r1', name: 'レッド象', body: 0x7c5858, dark: 0x543838, saddle: 0xea4335, speed: 26.8 + sp, z: 14, x: -0.45 },
    { id: 'r2', name: 'ゴールド象', body: 0x8a7954, dark: 0x615338, saddle: 0xfbbc04, speed: 26.1 + sp, z: 11, x: 0.45 },
    { id: 'r3', name: 'グリーン象', body: 0x597362, dark: 0x3b4f42, saddle: 0x34a853, speed: 25.4 + sp, z: 8, x: -0.35 },
    { id: 'r4', name: 'マンモス号', body: 0x6d4c41, dark: 0x4a3129, saddle: 0xab47bc, speed: 24.7 + sp, z: 6, x: 0.4 },
    { id: 'r5', name: 'ブルースター', body: 0x596a7e, dark: 0x3a4756, saddle: 0x00acc1, speed: 24.0 + sp, z: 4, x: -0.4 },
  ];

  const personalities = ['attacker', 'defender', 'trickster', 'heavy', 'sprinter'] as const;
  const rivals: RacerState[] = rivalDefs.map((def, i) => ({
    ...initial,
    personality: personalities[i],
    weight: i === 3 ? 1.38 : 0.97 + i * 0.02,
    id: def.id,
    name: def.name,
    isPlayer: false,
    z: def.z,
    x: def.x,
    speed: 0,
    steer: 0,
    bodyColor: def.body,
    darkColor: def.dark,
    saddleColor: def.saddle,
    baseTopSpeed: def.speed,
    targetX: def.x,
    aiLaneTimer: 0,
    spinTimer: 0,
    boostTimer: 0,
    finished: false,
    finishTime: 0,
  }));

  return { player, rivals };
}

const BEST_TIME_PREFIX = 'elephant-gp-best-v2-';
const BEST_RANK_PREFIX = 'elephant-gp-rank-v1-';

export function loadBestRaceTime(courseId: CourseId): number {
  try {
    const raw = window.localStorage.getItem(`${BEST_TIME_PREFIX}${courseId}`);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestRaceTime(courseId: CourseId, seconds: number): void {
  try {
    window.localStorage.setItem(`${BEST_TIME_PREFIX}${courseId}`, String(seconds));
  } catch {
    // ストレージ不可環境では保存をスキップ
  }
}

export function loadBestRaceRank(courseId: CourseId): number {
  try {
    const raw = window.localStorage.getItem(`${BEST_RANK_PREFIX}${courseId}`);
    const parsed = raw ? Number(raw) : 0;
    return Number.isInteger(parsed) && parsed >= 1 && parsed <= 6 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestRaceRank(courseId: CourseId, rank: number): void {
  if (!Number.isInteger(rank) || rank < 1 || rank > 6) return;
  try {
    window.localStorage.setItem(`${BEST_RANK_PREFIX}${courseId}`, String(rank));
  } catch {
    // ストレージ不可環境では保存をスキップ
  }
}

export function formatRaceTime(seconds: number, digits: 2 | 3 = 2): string {
  const scale = 10 ** digits;
  const total = Math.round(seconds * scale);
  const mins = Math.floor(total / (60 * scale));
  const secs = Math.floor(total / scale) % 60;
  const fraction = String(total % scale).padStart(digits, '0');
  return String(mins) + ':' + String(secs).padStart(2, '0') + '.' + fraction;
}
