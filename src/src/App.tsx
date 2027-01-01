import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import PhaserGame from './components/PhaserGame';
import TopPage from './components/TopPage';
import UfoPopperGame from './components/UfoPopperGame';
import EndlessRunGame from './components/EndlessRunGame';
import RpgGame from './components/RpgGame';
import FallingGame from './components/FallingGame';
import OldTestamentRpgGame from './components/old-testament-rpg/OldTestamentRpgGame';
import AwsCardGame from './components/aws-card-game/AwsCardGame';
import DominionGame from './components/dominion/DominionGame';
import DominionCardsPage from './components/dominion/DominionCardsPage';
import ElephantRodeoGame from './components/ElephantRodeoGame';
import { CHAPTERS, getChapterPath } from './components/old-testament-rpg/chapters';
import './App.css';

/**
 * ゲーム画面共通のレイアウト（戻るボタン付き）
 */
function GameLayout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      {children}
      <button
        onClick={() => navigate('/')}
        style={{
          position: 'absolute',
          top: '16px',
          right: '16px',
          padding: '8px 18px',
          backgroundColor: 'rgba(255, 255, 255, 0.94)',
          color: '#202124',
          border: '1px solid #dadce0',
          borderRadius: '9999px',
          boxShadow: '0 1px 3px rgba(60, 64, 67, 0.16), 0 4px 8px rgba(60, 64, 67, 0.08)',
          cursor: 'pointer',
          zIndex: 1000,
          fontSize: '14px',
          fontWeight: 500,
          fontFamily: "'Noto Sans JP', system-ui, sans-serif",
          transition: 'background-color 0.15s ease, box-shadow 0.15s ease',
        }}
        onMouseOver={(e) => {
          e.currentTarget.style.backgroundColor = '#f1f3f4';
          e.currentTarget.style.boxShadow = '0 2px 6px rgba(60, 64, 67, 0.2)';
        }}
        onMouseOut={(e) => {
          e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.94)';
          e.currentTarget.style.boxShadow = '0 1px 3px rgba(60, 64, 67, 0.16), 0 4px 8px rgba(60, 64, 67, 0.08)';
        }}
      >
        メニュー
      </button>
    </div>
  );
}

/**
 * タイトル管理コンポーネント
 */
function TitleUpdater() {
  const location = useLocation();

  useEffect(() => {
    const chapter = CHAPTERS.find(entry => location.pathname === getChapterPath(entry.number));
    if (chapter?.available) {
      document.title = `PHASER DEMO - 第${chapter.number}章 ${chapter.title}`;
      return;
    }
    switch (location.pathname) {
      case '/shooting':
        document.title = 'PHASER DEMO - SPACE SHOOTER';
        break;
      case '/rpg':
        document.title = 'PHASER DEMO - RPG ADVENTURE';
        break;
      case '/ufo-popper':
        document.title = 'PHASER DEMO - UFO POPPER';
        break;
      case '/endless-run':
        document.title = 'PHASER DEMO - ENDLESS RUN';
        break;
      case '/falling':
        document.title = 'PHASER DEMO - FALLING GAME';
        break;
      case '/old-testament-rpg':
        document.title = 'PHASER DEMO - OLD TESTAMENT RPG';
        break;
      case '/aws-card-game':
        document.title = 'PHASER DEMO - AWS BUILDER CARDS';
        break;
      case '/dominion':
        document.title = 'PHASER DEMO - DOMINION';
        break;
      case '/dominion/cards':
        document.title = 'PHASER DEMO - DOMINION CARDS';
        break;
      case '/elephant-rodeo':
        document.title = 'PHASER DEMO - ELEPHANT RODEO';
        break;
      default:
        document.title = 'PHASER DEMO';
    }
  }, [location]);

  return null;
}

function App() {
  return (
    <Router>
      <TitleUpdater />
      <Routes>
        <Route path="/" element={<TopPage />} />
        <Route path="/shooting" element={<GameLayout><PhaserGame /></GameLayout>} />
        <Route path="/rpg" element={<GameLayout><RpgGame /></GameLayout>} />
        <Route path="/ufo-popper" element={<GameLayout><UfoPopperGame /></GameLayout>} />
        <Route path="/endless-run" element={<GameLayout><EndlessRunGame /></GameLayout>} />
        <Route path="/falling" element={<GameLayout><FallingGame /></GameLayout>} />
        <Route path="/old-testament-rpg" element={<Navigate to={getChapterPath(1)} replace />} />
        <Route path="/old-testament-rpg/:chapterId" element={<GameLayout><OldTestamentRpgGame /></GameLayout>} />
        <Route path="/aws-card-game" element={<GameLayout><AwsCardGame /></GameLayout>} />
        <Route path="/dominion" element={<DominionGame />} />
        <Route path="/dominion/cards" element={<DominionCardsPage />} />
        <Route path="/elephant-rodeo" element={<GameLayout><ElephantRodeoGame /></GameLayout>} />
      </Routes>
    </Router>
  );
}

export default App;
