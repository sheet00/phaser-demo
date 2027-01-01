export type RacePhase = 'title' | 'countdown' | 'racing' | 'finished';

export interface TrackSegment {
  curve: number; // -1.8..1.8 (正=右カーブ, 負=左カーブ)
  hill: number;  // 起伏の傾き
  propLeft?: 'acacia' | 'rock';
  propRight?: 'acacia' | 'rock';
}

export interface MinimapPoint {
  x: number; // 0..1 正規化座標
  y: number; // 0..1 正規化座標
}

export interface CircuitData {
  name: string;
  length: number;
  segments: TrackSegment[];
  minimap: MinimapPoint[];
}

export interface RacerState {
  id: string;
  name: string;
  isPlayer: boolean;
  z: number;         // トータル進行距離（0..length * TOTAL_LAPS）
  x: number;         // 路面横位置（-1..1 が舗装路、絶対値 > 1 はオフロード）
  speed: number;     // 現在速度（単位: seg/sec）
  steer: number;     // -1..1 見た目の傾き
  bodyColor: number;
  darkColor: number;
  saddleColor: number;
  // AI 用パラメータ
  baseTopSpeed: number;
  targetX: number;
  aiLaneTimer: number;
  // ゴール管理
  finished: boolean;
  finishTime: number;
}

export interface RaceRenderState {
  phase: RacePhase;
  circuit: CircuitData;
  player: RacerState;
  rivals: RacerState[];
  allRacers: RacerState[];
  playerRank: number; // 1..6
  lap: number;        // 1..3
  totalLaps: number;
  raceTime: number;
  countdownValue: number; // 3, 2, 1, 0(GO!)
  driftDir: -1 | 0 | 1;
  driftCharge: number;    // 0..3 (1=青, 2=オレンジ, 3=紫)
  boostTimer: number;     // ミニターボ・ロケットスタート残り時間
  bumpTimer: number;      // 接触揺れ
  clock: number;
  bestTime: number;
}

export const TOTAL_LAPS = 3;
export const TRACK_LENGTH = 600; // 1周600セグメント（約22〜28秒/周）
export const MAX_BASE_SPEED = 27.5; // 約137 km/h 表示相当
export const MAX_BOOST_SPEED = 37.0; // ターボ時 約185 km/h

/**
 * 始点と終点が滑らかにつながる周回サバンナ・サーキットを生成する。
 * カーブの合計角が 2π になるように構成し、ミニマップも綺麗に閉じる。
 */
export function buildSavannaCircuit(): CircuitData {
  const segments: TrackSegment[] = [];

  // セクション定義：[長さ, カーブ強さ, 起伏]
  // カーブ総和がちょうど 360度（右回り周回）になるように設計
  const sections: [number, number, number][] = [
    [60, 0.0, 0.0],     // ホームストレート
    [70, 1.05, 0.45],   // 第1右高速コーナー（上り）
    [45, 0.0, -0.35],   // 短いストレート（下り）
    [65, 1.35, 0.2],    // 第2右タイトコーナー
    [55, -0.95, 0.5],   // S字・左切り返し（丘）
    [60, 1.25, -0.45],  // S字・右（下り）
    [55, 0.0, 0.0],     // バックストレート
    [75, 1.15, 0.35],   // 大回り右コーナー
    [45, -0.55, -0.3],  // シケイン左
    [70, 1.08, 0.0],    // 最終右コーナー → ホームへ
  ];

  // 総セグメント数を TRACK_LENGTH(600) に合わせる
  let idx = 0;
  for (const [len, curve, hill] of sections) {
    for (let i = 0; i < len && idx < TRACK_LENGTH; i += 1) {
      // セクションの端を滑らかにフェードしてガクつきを防ぐ
      const edge = Math.min(i / 8, (len - 1 - i) / 8, 1);
      const smooth = edge * edge * (3 - 2 * edge);
      const propLeft = idx % 13 === 0 ? (idx % 26 === 0 ? 'acacia' : 'rock') : undefined;
      const propRight = idx % 15 === 7 ? (idx % 30 === 7 ? 'acacia' : 'rock') : undefined;
      segments.push({
        curve: curve * smooth,
        hill: hill * smooth,
        propLeft,
        propRight,
      });
      idx += 1;
    }
  }
  while (segments.length < TRACK_LENGTH) {
    segments.push({ curve: 0, hill: 0 });
  }

  // ミニマップ用の閉ループ2D座標を計算
  const totalCurveSum = segments.reduce((acc, s) => acc + s.curve, 0) || 1;
  const rawPts: { x: number; y: number }[] = [];
  let px = 0;
  let py = 0;
  let angle = -Math.PI / 2;
  for (let i = 0; i < TRACK_LENGTH; i += 1) {
    rawPts.push({ x: px, y: py });
    angle += (segments[i].curve / totalCurveSum) * Math.PI * 2;
    px += Math.cos(angle);
    py += Math.sin(angle);
  }
  // わずかな閉合誤差を線形補正して完全に閉じる
  const errX = px - rawPts[0].x;
  const errY = py - rawPts[0].y;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const closed = rawPts.map((pt, i) => {
    const t = i / TRACK_LENGTH;
    const x = pt.x - errX * t;
    const y = pt.y - errY * t;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    return { x, y };
  });

  const span = Math.max(maxX - minX, maxY - minY, 1);
  const padX = (span - (maxX - minX)) / 2;
  const padY = (span - (maxY - minY)) / 2;
  const minimap: MinimapPoint[] = closed.map(pt => ({
    x: (pt.x - minX + padX) / span,
    y: (pt.y - minY + padY) / span,
  }));

  return {
    name: 'サバンナ・サーキット',
    length: TRACK_LENGTH,
    segments,
    minimap,
  };
}

export function createInitialRacers(): { player: RacerState; rivals: RacerState[] } {
  const player: RacerState = {
    id: 'player',
    name: 'あなた',
    isPlayer: true,
    z: 2,
    x: 0.25,
    speed: 0,
    steer: 0,
    bodyColor: 0x6c737a,
    darkColor: 0x454a4f,
    saddleColor: 0x4285f4,
    baseTopSpeed: MAX_BASE_SPEED,
    targetX: 0,
    aiLaneTimer: 0,
    finished: false,
    finishTime: 0,
  };

  const rivalDefs = [
    { id: 'r1', name: 'レッド象', body: 0x7c5858, dark: 0x543838, saddle: 0xea4335, speed: 26.8, z: 14, x: -0.45 },
    { id: 'r2', name: 'ゴールド象', body: 0x8a7954, dark: 0x615338, saddle: 0xfbbc04, speed: 26.1, z: 11, x: 0.45 },
    { id: 'r3', name: 'グリーン象', body: 0x597362, dark: 0x3b4f42, saddle: 0x34a853, speed: 25.4, z: 8, x: -0.35 },
    { id: 'r4', name: 'マンモス号', body: 0x6d4c41, dark: 0x4a3129, saddle: 0xab47bc, speed: 24.7, z: 6, x: 0.4 },
    { id: 'r5', name: 'ブルースター', body: 0x596a7e, dark: 0x3a4756, saddle: 0x00acc1, speed: 24.0, z: 4, x: -0.4 },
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
    finished: false,
    finishTime: 0,
  }));

  return { player, rivals };
}

const BEST_TIME_KEY = 'elephant-gp-best-time-v1';

export function loadBestRaceTime(): number {
  try {
    const raw = window.localStorage.getItem(BEST_TIME_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestRaceTime(seconds: number): void {
  try {
    window.localStorage.setItem(BEST_TIME_KEY, seconds.toFixed(2));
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
