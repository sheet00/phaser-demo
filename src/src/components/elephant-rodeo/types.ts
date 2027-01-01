export type RacePhase = 'title' | 'countdown' | 'racing' | 'finished';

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
    desc: '一気に超加速！',
  },
  banana: {
    id: 'banana',
    name: 'バナナトラップ',
    shortLabel: 'バナナ',
    color: '#eab308',
    hex: 0xeab308,
    desc: '後ろに落としてスピン！',
  },
  roar: {
    id: 'roar',
    name: 'パオーン衝撃波',
    shortLabel: '衝撃波',
    color: '#ea4335',
    hex: 0xea4335,
    desc: '周囲のライバルを弾き飛ばす！',
  },
  coconut: {
    id: 'coconut',
    name: '追尾ヤシの実',
    shortLabel: 'ヤシ弾',
    color: '#34a853',
    hex: 0x34a853,
    desc: '前方のライバルを自動追尾！',
  },
  rainbow: {
    id: 'rainbow',
    name: 'レインボー象',
    shortLabel: '無敵！',
    color: '#a855f7',
    hex: 0xa855f7,
    desc: '無敵＆超高速でライバルを吹っ飛ばす！',
  },
};

export const ALL_ITEM_KINDS: ItemKind[] = ['turbo', 'banana', 'roar', 'coconut', 'rainbow'];

export interface CourseBiome {
  skyTop: number;
  skyBottom: number;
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
    subtitle: '青空と草原、ダッシュ板が多い爽快コース',
    accentColor: '#34a853',
    accentHex: 0x34a853,
    isMammoth: false,
    gripMultiplier: 1.0,
    rivalSpeedOffset: 0,
    biome: {
      skyTop: 0x3b82f6,
      skyBottom: 0xdbeafe,
      hillFar: 0x86c5a3,
      hillNear: 0x5cad7a,
      grassLight: 0x8fd182,
      grassDark: 0x7ac06e,
      roadLight: 0xeadac0,
      roadDark: 0xdec9a8,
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
    subtitle: '燃える夕焼け、連続S字と泥沼のテクニカルコース',
    accentColor: '#ea4335',
    accentHex: 0xea4335,
    isMammoth: false,
    gripMultiplier: 0.94,
    rivalSpeedOffset: 0.9,
    biome: {
      skyTop: 0x6d2856,
      skyBottom: 0xff9f43,
      hillFar: 0x9e5258,
      hillNear: 0x733a44,
      grassLight: 0xc9964c,
      grassDark: 0xb3813d,
      roadLight: 0xd9a87c,
      roadDark: 0xc49166,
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
    subtitle: '吹雪とオーロラ、マンモスで挑む超高速氷雪コース',
    accentColor: '#4285f4',
    accentHex: 0x4285f4,
    isMammoth: true,
    gripMultiplier: 0.84,
    rivalSpeedOffset: 1.7,
    biome: {
      skyTop: 0x0f1f3d,
      skyBottom: 0x5c85b8,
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

export interface BoostPad {
  segIdx: number;
  x: number; // -0.65..0.65
}

export interface MudPatch {
  segIdx: number;
  x: number; // -0.7..0.7
  radiusX: number;
}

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
  graceTimer: number; // 設置直後に自分が踏まない猶予
}

export interface CoconutProjectile {
  id: number;
  ownerId: string;
  z: number;
  x: number;
  speed: number;
  life: number;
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

export interface TrackSegment {
  curve: number;
  hill: number;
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
  boostPads: BoostPad[];
  mudPatches: MudPatch[];
  itemBoxes: ItemBoxSpot[];
}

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
  aiLaneTimer: number;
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
  allRacers: RacerState[];
  playerRank: number;
  lap: number;
  totalLaps: number;
  raceTime: number;
  countdownValue: number;
  hopHeight: number;
  squashX: number;       // 任天堂流スクワッシュ＆ストレッチ
  squashY: number;
  driftDir: -1 | 0 | 1;
  driftCharge: number;
  upcomingCurve: number;
  canDriftNow: boolean;
  boostTimer: number;
  rainbowTimer: number;
  bumpTimer: number;
  heldItem: ItemKind | null;
  rouletteTimer: number;
  rouletteDisplayItem: ItemKind | null;
  itemPopScale: number;  // アイテム確定時のバウンス拡大
  bananas: BananaHazard[];
  coconuts: CoconutProjectile[];
  shockwaves: ShockwaveFx[];
  particles: ParticleFx[];
  snow: SnowParticle[];
  clock: number;
  bestTime: number;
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

  const segments: TrackSegment[] = [];
  const curveScale = preset.id === 'sunset' ? 16.5 : preset.id === 'blizzard' ? 16.0 : 15.0;
  for (let i = 0; i < TRACK_LENGTH; i += 1) {
    const aPrev = angles[(i - 2 + TRACK_LENGTH) % TRACK_LENGTH];
    const aNext = angles[(i + 2) % TRACK_LENGTH];
    let dAngle = aNext - aPrev;
    while (dAngle > Math.PI) dAngle -= Math.PI * 2;
    while (dAngle < -Math.PI) dAngle += Math.PI * 2;

    const curve = Math.max(-1.95, Math.min(1.95, dAngle * curveScale));
    const hillFreq = preset.id === 'blizzard' ? 8 : 6;
    const hill = Math.sin((i / TRACK_LENGTH) * Math.PI * hillFreq) * (preset.id === 'sunset' ? 0.55 : 0.42);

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
    segments.push({ curve, hill, propLeft, propRight, chevronDir });
  }

  // ダッシュパネル配置
  const boostSegs =
    preset.id === 'savanna'
      ? [44, 155, 290, 415, 535]
      : preset.id === 'sunset'
        ? [52, 210, 370, 520]
        : [38, 130, 245, 360, 465, 550];
  const boostPads: BoostPad[] = boostSegs.map((segIdx, i) => ({
    segIdx,
    x: i % 3 === 0 ? 0 : i % 3 === 1 ? -0.42 : 0.42,
  }));

  // 泥沼（または凍結水たまり）配置
  const mudSegs =
    preset.id === 'savanna'
      ? [118, 345, 485]
      : preset.id === 'sunset'
        ? [95, 175, 268, 340, 430, 505]
        : [105, 295, 420, 515];
  const mudPatches: MudPatch[] = mudSegs.map((segIdx, i) => ({
    segIdx,
    x: i % 2 === 0 ? 0.46 : -0.46,
    radiusX: 0.34,
  }));

  // アイテムボックス列（1周あたり4箇所 × 3個並び = 12箱）
  const boxRows = [75, 225, 385, 505];
  const itemBoxes: ItemBoxSpot[] = [];
  let boxId = 1;
  for (const segIdx of boxRows) {
    for (const laneX of [-0.55, 0, 0.55]) {
      itemBoxes.push({ id: boxId, segIdx, x: laneX, respawnTimer: 0 });
      boxId += 1;
    }
  }

  return {
    preset,
    length: TRACK_LENGTH,
    segments,
    minimap,
    boostPads,
    mudPatches,
    itemBoxes,
  };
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

/**
 * 順位に応じたマリカー式アイテム抽選（下位ほど強いアイテムが出やすい）。
 */
export function rollItemForRank(rank: number): ItemKind {
  const r = Math.random();
  if (rank === 1) {
    // 1位は防御・トラップ系中心
    if (r < 0.48) return 'banana';
    if (r < 0.78) return 'roar';
    return 'turbo';
  }
  if (rank <= 3) {
    // 中位上位はバランス型
    if (r < 0.28) return 'turbo';
    if (r < 0.54) return 'coconut';
    if (r < 0.76) return 'roar';
    if (r < 0.90) return 'banana';
    return 'rainbow';
  }
  // 下位（4〜6位）は逆転用の強力アイテムが出やすい！
  if (r < 0.34) return 'rainbow';
  if (r < 0.66) return 'turbo';
  if (r < 0.90) return 'coconut';
  return 'roar';
}

export function createInitialRacers(preset: CoursePreset): { player: RacerState; rivals: RacerState[] } {
  const player: RacerState = {
    id: 'player',
    name: 'あなた',
    isPlayer: true,
    z: 2,
    x: 0.25,
    speed: 0,
    steer: 0,
    bodyColor: preset.isMammoth ? 0x5d4037 : 0x6c737a,
    darkColor: preset.isMammoth ? 0x3e2723 : 0x454a4f,
    saddleColor: 0x4285f4,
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

  const rivals: RacerState[] = rivalDefs.map(def => ({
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
    aiLaneTimer: 1 + Math.random() * 2,
    spinTimer: 0,
    boostTimer: 0,
    finished: false,
    finishTime: 0,
  }));

  return { player, rivals };
}

const BEST_TIME_PREFIX = 'elephant-gp-best-v2-';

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
    window.localStorage.setItem(`${BEST_TIME_PREFIX}${courseId}`, seconds.toFixed(2));
  } catch {
    // ストレージ不可環境では保存をスキップ
  }
}

export function formatRaceTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hundredths = Math.floor((seconds - Math.floor(seconds)) * 100);
  return `${mins}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}
