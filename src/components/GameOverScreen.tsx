import { motion } from 'motion/react';
import { AlertCircle, RotateCcw, Home, LogOut, ShieldAlert, Timer } from 'lucide-react';
import { PlayerStats } from '../types';
import { gameAudio } from '../utils/audio';
import { useState } from 'react';

interface GameOverScreenProps {
  stats: PlayerStats;
  reason: 'CRASH' | 'TIMEOUT' | 'UNKNOWN';
  onRestart: () => void;
  onHome: () => void;
}

export default function GameOverScreen({ stats, reason, onRestart, onHome }: GameOverScreenProps) {
  const [exited, setExited] = useState(false);

  const formatTimer = (ms: number) => {
    const min = Math.floor(ms / 60000);
    const sec = Math.floor((ms % 60000) / 1000);
    const centi = Math.floor((ms % 1000) / 10);
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}.${centi.toString().padStart(2, '0')}`;
  };

  const handleRestartClick = () => {
    gameAudio.playCountdownBeep(true);
    onRestart();
  };

  const handleHomeClick = () => {
    gameAudio.playCountdownBeep(true);
    onHome();
  };

  const handleExitClick = () => {
    gameAudio.playCountdownBeep(false);
    setExited(true);
  };

  if (exited) {
    return (
      <div className="relative flex flex-col items-center justify-center min-h-screen text-slate-400 bg-slate-950 px-4 py-8 font-sans overflow-hidden">
        <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center z-50">
          <div className="max-w-md text-center space-y-4">
            <h1 className="font-mono text-sm tracking-[0.3em] text-cyan-400 font-bold animate-pulse">
              SYSTEM STANDBY // SIMULATION ABORTED
            </h1>
            <p className="font-mono text-xs text-slate-500">
              The neural cyberspace driver link was terminated gracefully. Power down complete.
            </p>
            <button
              onClick={() => setExited(false)}
              className="mt-6 px-5 py-2.5 rounded-xl border border-slate-800 bg-slate-900 text-xs font-mono tracking-widest text-slate-300 hover:text-white transition-colors uppercase"
            >
              Restart Cyber Shell
            </button>
          </div>
        </div>
      </div>
    );
  }

  const reasonTitle = reason === 'CRASH' ? 'SYSTEM CRITICAL DAMAGED' : 'RACE SEQUENCE TIMED OUT';
  const reasonDesc = reason === 'CRASH' 
    ? 'Severe chassis structural integrity depletion detected. Vehicle shield systems collapsed completely.' 
    : 'Failed to cross the scheduled terminal check boundary in time.';

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen text-white bg-slate-950/95 px-4 py-8 font-sans overflow-hidden">
      {/* Cyber Grid backdrop layout */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b12_1px,transparent_1px),linear-gradient(to_bottom,#1e293b12_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-35" />
      
      {/* Visual neon ambient lamps */}
      <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-rose-500/10 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-red-500/10 rounded-full blur-[130px] pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-md bg-slate-900/90 backdrop-blur-md rounded-3xl border border-rose-950/80 p-8 shadow-[0_30px_60px_rgba(244,63,94,0.18)] z-10 space-y-8 relative"
      >
        {/* Hazard strip banner at top of box */}
        <div className="absolute top-0 inset-x-0 h-1.5 rounded-t-3xl bg-[repeating-linear-gradient(45deg,#f43f5e,#f43f5e_10px,#0f172a_10px,#0f172a_20px)]" />

        {/* Header Title Accent */}
        <div className="flex flex-col items-center justify-center text-center space-y-3 pt-4">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', damping: 10, stiffness: 100 }}
            className="h-16 w-16 rounded-full bg-gradient-to-tr from-rose-500 to-red-600 flex items-center justify-center border-4 border-rose-400 shadow-[0_0_25px_rgba(244,63,94,0.5)] mb-1"
          >
            <ShieldAlert className="h-8 w-8 text-white drop-shadow-md animate-pulse" />
          </motion.div>
          
          <h2 className="text-4xl md:text-5xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-rose-500 via-white to-pink-500 filter drop-shadow-[0_0_15px_rgba(244,63,94,0.4)]">
            GAME OVER
          </h2>
        </div>

        {/* Statistics bento layout metrics grid */}
        <div className="grid grid-cols-2 gap-4">
          
          {/* Total duration */}
          <div className="bg-slate-950/70 p-4 rounded-xl border border-slate-800 flex flex-col justify-between">
            <span className="text-[9px] text-slate-500 tracking-widest font-mono">RACE TIME</span>
            <span className="text-lg font-mono font-bold text-slate-200 mt-1">
              {formatTimer(stats.time)}
            </span>
          </div>

          {/* Max Velocity achieved */}
          <div className="bg-slate-950/70 p-4 rounded-xl border border-slate-800 flex flex-col justify-between">
            <span className="text-[9px] text-slate-500 tracking-widest font-mono">PEAK VELOCITY</span>
            <span className="text-lg font-mono font-bold text-slate-200 mt-1">
              {stats.maxSpeed} <span className="text-[10px] text-slate-400">KM/H</span>
            </span>
          </div>

          {/* Actual Distance driven */}
          <div className="bg-slate-950/70 p-4 rounded-xl border border-slate-800 flex flex-col justify-between">
            <span className="text-[9px] text-slate-500 tracking-widest font-mono">DISTANCE COVERED</span>
            <span className="text-lg font-mono font-bold text-slate-200 mt-1">
              {stats.distance.toLocaleString()} <span className="text-[10px] text-slate-400">M</span>
            </span>
          </div>

          {/* Complete scorecard */}
          <div className="bg-slate-950/70 p-4 rounded-xl border border-slate-800 flex flex-col justify-between">
            <span className="text-[9px] text-slate-500 tracking-widest font-mono">LAPS COMPLETED</span>
            <span className="text-lg font-mono font-bold text-pink-400 mt-1">
              {stats.lap} <span className="text-[10px] text-slate-500 font-normal">/ {stats.totalLaps}</span>
            </span>
          </div>
        </div>

        <div className="h-px bg-slate-800" />

        {/* Button selection layout */}
        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={handleRestartClick}
            id="btn-gameover-restart"
            className="py-3.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 text-white font-mono font-bold text-xs tracking-widest uppercase hover:scale-[1.03] active:scale-95 transition-all duration-300 flex items-center justify-center gap-1.5 shadow-lg shadow-rose-950/20 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            RETRY
          </button>
          <button
            onClick={handleHomeClick}
            id="btn-gameover-home"
            className="py-3.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-750 font-mono text-xs tracking-widest text-slate-300 hover:text-white transition-all hover:scale-[1.03] active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Home className="h-3.5 w-3.5 text-cyan-400" />
            HOME
          </button>
        </div>
      </motion.div>
    </div>
  );
}
