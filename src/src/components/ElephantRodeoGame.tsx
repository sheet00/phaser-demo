import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import {
  CRISP_RENDERING,
  FONT_FAMILY,
  afterFontsReady,
} from './old-testament-rpg/typography';
import { ElephantRodeoScene } from './elephant-rodeo/ElephantRodeoScene';

const RODEO_GLYPHS =
  '象を操作してライバル5頭と3周レース！カーブでドリフトミニターボ決めよう自己ベストタイム新記録開始もう一度オートアクセル左右ハンドル離すとブレーキ準備中チャージホップ高速音アイテム使用コース選んでグランプリ挑もう1位目指せ変更未走行サバンナサーキット青空草原ダッシュ板多い爽快サンセットキャニオン燃える夕焼け連続字泥沼テクニカルブリザードマンモス峰吹雪オーロラ超氷雪バナナトラップパオーン衝撃波追尾ヤシの実弾レインボー無敵設置頭ヒット発射スピン命中減速中レッドゴールドグリーン号ブルースターあなた★【】2346';

export default function ElephantRodeoGame() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    return afterFontsReady(() => {
      const game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: container,
        backgroundColor: '#dbeafe',
        scale: {
          mode: Phaser.Scale.RESIZE,
          width: container.clientWidth || window.innerWidth,
          height: container.clientHeight || window.innerHeight,
        },
        ...CRISP_RENDERING,
        scene: [ElephantRodeoScene],
      });

      return () => {
        game.destroy(true);
      };
    }, RODEO_GLYPHS);
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        fontFamily: FONT_FAMILY,
      }}
    />
  );
}
