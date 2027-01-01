import { useNavigate } from 'react-router-dom';

type GameEntry = {
  id: string;
  title: string;
  description: string;
  path: string;
  accent: string;
  surface: string;
  glyph: string;
};

const GAMES: GameEntry[] = [
  { id: 'shooting', title: 'Space Shooter', description: '敵機を撃破してハイスコアを目指せ！', path: '/shooting', accent: '#4285F4', surface: '#E8F0FE', glyph: 'S' },
  { id: 'ufo-popper', title: 'UFO Popper', description: '次々と現れるUFOを素早くクリックして撃退せよ！', path: '/ufo-popper', accent: '#EA4335', surface: '#FCE8E6', glyph: 'U' },
  { id: 'endless-run', title: 'Endless Run', description: '障害物をジャンプで避けて進め！', path: '/endless-run', accent: '#34A853', surface: '#E6F4EA', glyph: 'E' },
  { id: 'falling', title: 'Falling Game', description: '空から降る宝を集めよう！', path: '/falling', accent: '#F29900', surface: '#FEF7E0', glyph: 'F' },
  { id: 'rpg', title: 'RPG Adventure', description: '広大な世界を冒険しよう', path: '/rpg', accent: '#4285F4', surface: '#E8F0FE', glyph: 'R' },
  { id: 'old-testament-rpg', title: 'Old Testament RPG', description: '天地創造、出エジプト… 聖なる物語の冒険へ', path: '/old-testament-rpg', accent: '#34A853', surface: '#E6F4EA', glyph: 'O' },
  { id: 'aws-card-game', title: 'AWS Builder Cards', description: 'AWSサービスを組み合わせて最強のアーキテクチャを構築せよ！', path: '/aws-card-game', accent: '#EA4335', surface: '#FCE8E6', glyph: 'A' },
  { id: 'dominion', title: 'Dominion', description: 'カードで王国を育てよう。CPUと対戦するデッキ構築ゲーム', path: '/dominion', accent: '#F29900', surface: '#FEF7E0', glyph: 'D' },
  { id: 'elephant-rodeo', title: 'Elephant Grand Prix', description: 'PCのキーボードで象を操作。ドリフト、突進、滑空で3つのコースを駆け抜けよう！', path: '/elephant-rodeo', accent: '#4285F4', surface: '#E8F0FE', glyph: 'E' },
];

const LOGO_COLORS = ['#4285F4', '#EA4335', '#FBBC04', '#4285F4', '#34A853', '#EA4335'];

export default function TopPage() {
  const navigate = useNavigate();

  return (
    <main
      style={{
        width: '100vw',
        minHeight: '100vh',
        height: '100%',
        overflowY: 'auto',
        boxSizing: 'border-box',
        padding: '48px 24px 64px',
        backgroundColor: '#f8f9fa',
        color: '#202124',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'safe center',
        fontFamily: "'Noto Sans JP', system-ui, -apple-system, sans-serif",
      }}
    >
      <header
        style={{
          width: '100%',
          maxWidth: '960px',
          textAlign: 'center',
          marginBottom: '40px',
          flexShrink: 0,
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: 'clamp(2.25rem, 5vw, 3.25rem)',
            fontWeight: 500,
            letterSpacing: '-0.02em',
            lineHeight: 1.2,
          }}
        >
          {'Phaser'.split('').map((char, index) => (
            <span key={index} style={{ color: LOGO_COLORS[index % LOGO_COLORS.length] }}>
              {char}
            </span>
          ))}
          <span style={{ color: '#5f6368', fontWeight: 400 }}> Demo</span>
        </h1>
        <p
          style={{
            margin: '12px 0 0',
            fontSize: '15px',
            color: '#5f6368',
          }}
        >
          遊べるゲームを選んで開始できます
        </p>
      </header>

      <div
        style={{
          display: 'grid',
          gap: '16px',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))',
          width: '100%',
          maxWidth: '960px',
          flexShrink: 0,
        }}
      >
        {GAMES.map((game) => (
          <button
            key={game.id}
            type="button"
            onClick={() => navigate(game.path)}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '14px',
              padding: '20px',
              borderRadius: '16px',
              backgroundColor: '#ffffff',
              border: '1px solid #dadce0',
              color: '#202124',
              cursor: 'pointer',
              textAlign: 'left',
              fontFamily: 'inherit',
              transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.borderColor = '#bdc1c6';
              e.currentTarget.style.boxShadow = '0 1px 3px rgba(60, 64, 67, 0.16), 0 4px 12px rgba(60, 64, 67, 0.08)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.borderColor = '#dadce0';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            <span
              aria-hidden="true"
              style={{
                flexShrink: 0,
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                backgroundColor: game.surface,
                color: game.accent,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
                fontWeight: 700,
              }}
            >
              {game.glyph}
            </span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
              <span style={{ fontSize: '16px', fontWeight: 500, color: '#202124', lineHeight: 1.4 }}>
                {game.title}
              </span>
              <span style={{ fontSize: '13px', color: '#5f6368', lineHeight: 1.5 }}>
                {game.description}
              </span>
            </span>
          </button>
        ))}
      </div>
    </main>
  );
}
