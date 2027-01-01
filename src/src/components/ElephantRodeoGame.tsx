import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Phaser from 'phaser';
import { CRISP_RENDERING, FONT_FAMILY, afterFontsReady } from './old-testament-rpg/typography';
import { ElephantRodeoScene, EXIT_RODEO } from './elephant-rodeo/ElephantRodeoScene';

export default function ElephantRodeoGame() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    return afterFontsReady(() => {
      const game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: container,
        backgroundColor: '#102e42',
        // キーは押下エッジを保持する RaceKeys、音は RaceSoundEngine が管理する。
        input: { keyboard: false, touch: false, mouse: true },
        audio: { noAudio: true },
        scale: {
          mode: Phaser.Scale.RESIZE,
          width: container.clientWidth || window.innerWidth,
          height: container.clientHeight || window.innerHeight,
          fullscreenTarget: container,
        },
        ...CRISP_RENDERING,
        scene: [ElephantRodeoScene],
      });
      gameRef.current = game;
      const home = () => {
        if (document.fullscreenElement === container) void document.exitFullscreen().catch(() => undefined);
        navigate('/');
      };
      game.events.on(EXIT_RODEO, home);
      return () => {
        game.events.off(EXIT_RODEO, home);
        game.destroy(true);
        if (gameRef.current === game) gameRef.current = null;
      };
    });
  }, [navigate]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        fontFamily: FONT_FAMILY,
        imageRendering: 'auto',
        backgroundColor: '#102e42',
      }}
    />
  );
}
