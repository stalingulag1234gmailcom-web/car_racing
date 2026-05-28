import { motion } from 'motion/react';
import { Trophy, Clock, Zap, Gauge, ArrowRight, RotateCcw, Award, Sparkles } from 'lucide-react';
import { PlayerStats, LEVELS } from '../types';
import { gameAudio } from '../utils/audio';

interface FinishedScreenProps {
  stats: PlayerStats;
  levelId: number;
  onRestart: () => void;
  onNextLevel: () => void;
}

export default function FinishedScreen({ stats, levelId, onRestart, onNextLevel }: FinishedScreenProps) {
  const currentLevelConfig = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
  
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

  const handleNextClick = () => {
    gameAudio.playCountdownBeep(true);
    onNextLevel();
  };

  // Score badge descriptor
  const getBadgeRank = (score: number) => {
    if (score < 4000) return { rank: 'GRANDMASTER S++', label: 'GOD-SPEED RIDER', color: 'from-pink-500 to-rose-500' };
    if (score < 6000) return { rank: 'MASTER S', label: 'NEON CHAMPION', color: 'from-amber-400 to-orange-500' };
    if (score < 9500) return { rank: 'EXPERT A', label: 'HIGH SPEED NOMAD', color: 'from-cyan-400 to-blue-500' };
    return { rank: 'COMMUTER B', label: 'STEADY CRUISER', color: 'from-slate-400 to-slate-500' };
  };

  const scoreRank = getBadgeRank(stats.score);
  const isFinalLevel = levelId === 3;

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen text-white bg-slate-950 px-4 py-8 font-sans overflow-hidden">
      {/* Cyberpunk lines backdrop layout grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b12_1px,transparent_1px),linear-gradient(to_bottom,#1e293b12_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-35" />
      
      {/* Visual neon ambient lamps */}
      <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-indigo-500/10 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-cyan-500/10 rounded-full blur-[130px] pointer-events-none" />

      <div className="w-full max-w-2xl bg-slate-900/85 backdrop-blur-md rounded-3xl border border-slate-800 p-8 shadow-[0_30px_60px_rgba(0,0,0,0.6)] z-10 space-y-8 relative">
        
        {/* Decorative corner lasers */}
        <div className="absolute top-4 left-4 font-mono text-[8px] text-slate-500 tracking-widest">// LEVEL_{levelId}_STAGE_CLEAR</div>
        <div className="absolute top-4 right-4 font-mono text-[8.5px] text-cyan-400 tracking-widest animate-pulse">PROG // STABLE</div>

        {/* Header Ribbon Cup Icons */}
        <div className="flex flex-col items-center justify-center text-center space-y-2">
          {isFinalLevel ? (
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', damping: 8, stiffness: 80 }}
              className="h-20 w-20 rounded-full bg-gradient-to-tr from-yellow-500 via-amber-500 to-orange-500 flex items-center justify-center border-4 border-yellow-300 shadow-[0_0_35px_rgba(234,179,8,0.6)]"
            >
              <Sparkles className="h-10 w-10 text-white drop-shadow-md animate-pulse" />
            </motion.div>
          ) : (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', damping: 10, stiffness: 100 }}
              className="h-16 w-16 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-500 flex items-center justify-center border-4 border-cyan-300 shadow-[0_0_25px_rgba(6,182,212,0.4)]"
            >
              <Trophy className="h-8 w-8 text-white drop-shadow-md" />
            </motion.div>
          )}
          
          <h2 className="text-3xl md:text-4xl font-black tracking-tight uppercase tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-white to-pink-400 mt-3">
            {isFinalLevel ? 'ALL LEVELS CLEARED!' : 'LEVEL COMPLETED!'}
          </h2>
          <p className="font-mono text-xs text-cyan-400 font-bold uppercase tracking-widest bg-slate-950/80 px-4 py-1.5 rounded-full border border-slate-800">
            Level {levelId}: {currentLevelConfig.name}
          </p>
          <p className="font-mono text-[11px] text-slate-400 max-w-md mt-1">
            {isFinalLevel 
              ? 'You have conquered the extreme sands, evaded every roadblock, and written your name into the Neon Speed legend!' 
              : `You navigated the challenges of ${currentLevelConfig.name}! Unlock criteria met for the next stage.`}
          </p>
        </div>

        {/* Master Performance Badge Rank Callout Box */}
        <div className={`p-[2px] bg-gradient-to-r ${scoreRank.color} rounded-2xl shadow-xl overflow-hidden`}>
          <div className="bg-slate-950/95 px-6 py-4 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <div className="p-3 rounded-xl bg-slate-900 text-cyan-400 border border-slate-800">
                <Award className="h-6 w-6 text-pink-500" />
              </div>
              <div className="text-left">
                <p className="text-[10px] font-mono text-slate-400 tracking-widest">DRIVING PROFILE EVALUATION</p>
                <h4 className="text-lg font-black tracking-wider text-white">{scoreRank.rank}</h4>
              </div>
            </div>
            <div className="px-4 py-1.5 rounded-xl bg-slate-900 border border-slate-800 font-mono text-xs tracking-widest text-cyan-400 font-bold">
              {scoreRank.label}
            </div>
          </div>
        </div>

        {/* Statistics bento layout metrics grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          
          {/* Total duration */}
          <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-800/80 flex items-center space-x-4">
            <div className="p-3.5 rounded-xl bg-pink-500/10 text-pink-400">
              <Clock className="h-5 w-5" />
            </div>
            <div className="text-left">
              <span className="text-[10px] text-slate-400 tracking-widest block font-mono">TOTAL TIME</span>
              <span className="text-xl font-mono font-bold text-white">
                {formatTimer(stats.time)}
              </span>
            </div>
          </div>

          {/* Max Velocity achieved */}
          <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-800/80 flex items-center space-x-4">
            <div className="p-3.5 rounded-xl bg-cyan-500/10 text-cyan-400">
              <Gauge className="h-5 w-5" />
            </div>
            <div className="text-left">
              <span className="text-[10px] text-slate-400 tracking-widest block font-mono">PEAK VELOCITY</span>
              <span className="text-xl font-mono font-bold text-white">
                {stats.maxSpeed} <span className="text-xs text-slate-400 font-normal">KM/H</span>
              </span>
            </div>
          </div>

          {/* Actual Distance driven */}
          <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-800/80 flex items-center space-x-4">
            <div className="p-3.5 rounded-xl bg-blue-500/10 text-blue-400">
              <Zap className="h-5 w-5" />
            </div>
            <div className="text-left">
              <span className="text-[10px] text-slate-400 tracking-widest block font-mono">TOTAL DISTANCE</span>
              <span className="text-xl font-mono font-bold text-white">
                {stats.distance.toLocaleString()} <span className="text-xs text-slate-400 font-normal">M</span>
              </span>
            </div>
          </div>

          {/* Complete scorecard */}
          <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-800/80 flex items-center space-x-4">
            <div className="p-3.5 rounded-xl bg-amber-500/10 text-amber-400">
              <Trophy className="h-5 w-5" />
            </div>
            <div className="text-left">
              <span className="text-[10px] text-slate-400 tracking-widest block font-mono">COGNITIVE INDEX</span>
              <span className="text-xl font-mono font-bold text-amber-400">
                {stats.score.toLocaleString()} <span className="text-xs text-slate-400 font-normal">PTS</span>
              </span>
            </div>
          </div>
        </div>

        <div className="h-px bg-slate-800" />

        {/* Trigger Retry action wrapper */}
        <div className="flex flex-col md:flex-row gap-4">
          <button
            onClick={handleRestartClick}
            className="flex-1 py-4 rounded-2xl border border-slate-700 bg-slate-950 text-slate-300 font-mono font-bold tracking-widest uppercase hover:bg-slate-900 transition-colors duration-300 flex items-center justify-center gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            BACK TO MAIN MENU
          </button>
          
          {!isFinalLevel && (
            <button
              onClick={handleNextClick}
              className="flex-1 py-4 rounded-2xl bg-gradient-to-r from-cyan-500 via-blue-500 to-pink-500 text-white font-mono font-bold tracking-widest uppercase shadow-[0_15px_30px_rgba(37,99,235,0.3)] hover:scale-[1.03] transition-transform duration-300 flex items-center justify-center gap-2 group"
            >
              <span>NEXT LEVEL</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
