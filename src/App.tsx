import { useState, useEffect } from 'react';
import WelcomeScreen from './components/WelcomeScreen';
import LoadingScreen from './components/LoadingScreen';
import GameCanvas from './components/GameCanvas';
import FinishedScreen from './components/FinishedScreen';
import GameOverScreen from './components/GameOverScreen';
import { GameState, GameSettings, PlayerStats } from './types';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [gameState, setGameState] = useState<GameState>('WELCOME');
  const [settings, setSettings] = useState<GameSettings>({ laps: 3, levelId: 1 });
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [gameOverReason, setGameOverReason] = useState<'CRASH' | 'TIMEOUT'>('CRASH');
  const [maxUnlockedLevel, setMaxUnlockedLevel] = useState<number>(1);

  // Synchronous page entry animations
  const pageVariants = {
    initial: { opacity: 0, scale: 0.98 },
    enter: { opacity: 1, scale: 1, transition: { duration: 0.5, ease: 'easeOut' } },
    exit: { opacity: 0, scale: 1.02, transition: { duration: 0.35, ease: 'easeIn' } },
  };

  const handleStartGame = (selectedLaps: number, levelId: number) => {
    setSettings({ laps: selectedLaps, levelId: levelId });
    setGameState('LOADING');
  };

  const handleLoadingComplete = () => {
    setGameState('PLAYING');
  };

  const handleGameEnd = (finalStats: PlayerStats) => {
    setStats(finalStats);
    setGameState('FINISHED');
    // Progressively unlock next level if we just beat current max
    if (settings.levelId === maxUnlockedLevel && maxUnlockedLevel < 3) {
      const nextMax = maxUnlockedLevel + 1;
      setMaxUnlockedLevel(nextMax);
      localStorage.setItem('neon_speedway_max_unlocked_level', nextMax.toString());
    }
  };

  const handleGameOver = (finalStats: PlayerStats, reason: 'CRASH' | 'TIMEOUT') => {
    setStats(finalStats);
    setGameOverReason(reason);
    setGameState('GAMEOVER');
  };

  const handleRestart = () => {
    setStats(null);
    setMaxUnlockedLevel(1);
    localStorage.setItem('neon_speedway_max_unlocked_level', '1');
    setGameState('WELCOME');
  };

  return (
    <div className="bg-slate-950 min-h-screen text-slate-100 selection:bg-cyan-500 selection:text-slate-950 font-sans antialiased overflow-x-hidden">
      <AnimatePresence mode="wait">
        {gameState === 'WELCOME' && (
          <motion.div
            key="welcome"
            variants={pageVariants}
            initial="initial"
            animate="enter"
            exit="exit"
            className="w-full"
          >
            <WelcomeScreen 
              onStartGame={handleStartGame} 
              maxUnlockedLevel={maxUnlockedLevel}
            />
          </motion.div>
        )}

        {gameState === 'LOADING' && (
          <motion.div
            key="loading"
            variants={pageVariants}
            initial="initial"
            animate="enter"
            exit="exit"
            className="w-full"
          >
            <LoadingScreen onLoadingComplete={handleLoadingComplete} />
          </motion.div>
        )}

        {gameState === 'PLAYING' && (
          <motion.div
            key="playing"
            variants={pageVariants}
            initial="initial"
            animate="enter"
            exit="exit"
            className="w-full max-w-7xl mx-auto px-4 py-8 flex items-center justify-center min-h-screen"
          >
            <div className="w-full flex flex-col items-center">
              {/* Header telemetry subtitle overlay */}
              <div className="flex justify-between items-center w-full max-w-5xl mb-4 px-2">
                <span className="font-mono text-[9px] text-cyan-400 tracking-[0.25em] uppercase font-bold animate-pulse">
                  NEON STREAM MATRIX READY
                </span>
                <span className="font-mono text-[9px] text-pink-400 tracking-[0.25em] uppercase font-bold">
                  AUTONOMIC SIMULATOR // ONLINE
                </span>
              </div>
              <GameCanvas 
                settings={settings} 
                onGameEnd={handleGameEnd} 
                onGameOver={handleGameOver}
                onBackToMenu={handleRestart}
              />
            </div>
          </motion.div>
        )}

        {gameState === 'FINISHED' && stats && (
          <motion.div
            key="finished"
            variants={pageVariants}
            initial="initial"
            animate="enter"
            exit="exit"
            className="w-full"
          >
            <FinishedScreen 
              stats={stats} 
              levelId={settings.levelId}
              onRestart={handleRestart} 
              onNextLevel={() => {
                const nextId = settings.levelId + 1;
                setSettings({ laps: settings.laps, levelId: nextId });
                setGameState('PLAYING');
              }}
            />
          </motion.div>
        )}

        {gameState === 'GAMEOVER' && stats && (
          <motion.div
            key="gameover"
            variants={pageVariants}
            initial="initial"
            animate="enter"
            exit="exit"
            className="w-full"
          >
            <GameOverScreen 
              stats={stats} 
              reason={gameOverReason} 
              onRestart={() => handleStartGame(settings.laps, settings.levelId)} 
              onHome={handleRestart} 
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
