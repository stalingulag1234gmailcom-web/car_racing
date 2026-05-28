import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Trophy, Keyboard, Zap, ChevronRight, Lock, MapPin, Gauge } from 'lucide-react';
// @ts-ignore
import heroBg from '../assets/images/racing_car_hero_1779955041905.png';
import { gameAudio } from '../utils/audio';
import { LEVELS, LevelConfig } from '../types';

interface WelcomeScreenProps {
  onStartGame: (selectedLaps: number, levelId: number) => void;
  maxUnlockedLevel: number;
}

export default function WelcomeScreen({ onStartGame, maxUnlockedLevel }: WelcomeScreenProps) {
  const [selectedLaps, setSelectedLaps] = useState<number>(3);
  const [selectedLevelId, setSelectedLevelId] = useState<number>(1);
  const [glitchActive, setGlitchActive] = useState(false);

  // Trigger occasional futuristic HUD glitch effect
  useEffect(() => {
    const interval = setInterval(() => {
      setGlitchActive(true);
      setTimeout(() => setGlitchActive(false), 250);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const handleLevelSelect = (levelId: number) => {
    if (levelId <= maxUnlockedLevel) {
      setSelectedLevelId(levelId);
      gameAudio.playCountdownBeep(false);
    }
  };

  const handleStart = () => {
    gameAudio.playCountdownBeep(true);
    onStartGame(selectedLaps, selectedLevelId);
  };

  // Check if a level is locked
  const isLevelLocked = (levelId: number) => levelId > maxUnlockedLevel;

  return (
    <div 
      className="relative flex flex-col items-center justify-between min-h-screen text-white bg-slate-950 overflow-y-auto font-sans p-4"
      style={{
        backgroundImage: `radial-gradient(circle at center, rgba(13, 15, 30, 0.45) 0%, rgba(2, 4, 10, 0.98) 100%), url(${heroBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {/* Dynamic Cyber Grid Overlay & Light Lines */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b12_1px,transparent_1px),linear-gradient(to_bottom,#1e293b12_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none" />
      
      {/* Cyberpunk speed lights zooming in standard backdrop */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-45">
        <div className="absolute top-1/2 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-500 to-transparent blur-md transform -translate-y-1/2 animate-pulse" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-[120px] animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-pink-500/10 rounded-full blur-[120px] animate-pulse" />
      </div>

      {/* Top Bar Logo / Version */}
      <div className="w-full max-w-6xl mx-auto pt-4 flex justify-between items-center z-10">
        <div className="flex items-center space-x-2">
          <Zap className="h-6 w-6 text-cyan-400 animate-pulse animate-bounce" />
          <span className="font-mono text-[10px] tracking-[0.3em] text-cyan-400 font-bold">SYSTEM ACTIVE // COGNITIVE SPEEDWAY</span>
        </div>
        <div className="flex items-center space-x-2 font-mono text-[10px] text-slate-400 bg-slate-950/80 px-3 py-1.5 rounded-full border border-slate-800">
          <Trophy className="h-3.5 w-3.5 text-amber-400" />
          <span className="tracking-widest">DRIFT RECORD CLEAR // HYPER SPEED v3</span>
        </div>
      </div>

      {/* Main Title Section */}
      <div className="flex flex-col items-center justify-center text-center px-4 max-w-4xl pt-8 pb-3 z-10 select-none">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="relative"
        >
          {/* Neon Glow reflection */}
          <h1 className="absolute -top-1 left-0 right-0 text-5xl md:text-7xl font-black tracking-tighter text-cyan-500/20 blur-lg select-none">
            NEON SPEEDWAY
          </h1>

          <h1 className={`text-5xl md:text-7xl font-black tracking-tighter uppercase relative ${glitchActive ? 'skew-x-6 scale-x-105 text-pink-400' : 'text-transparent bg-clip-text bg-gradient-to-b from-white via-slate-100 to-cyan-300'}`}>
            NEON SPEEDWAY
            <span className="absolute -right-3 -top-3 text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500 text-slate-950 tracking-widest leading-none font-bold shadow-[0_0_10px_rgba(6,182,212,0.5)]">
              MULTI-STAGE
            </span>
          </h1>
        </motion.div>

        <p className="text-slate-400 font-mono tracking-widest text-xs mt-3 uppercase">
          Dynamic weather, shifting road environments & interactive road hazards
        </p>
      </div>

      {/* Level Selection Section */}
      <div className="w-full max-w-6xl px-4 py-4 z-10 space-y-3">
        <div className="flex items-center justify-between px-2">
          <span className="font-mono text-xs uppercase tracking-widest text-slate-400 font-semibold">// SELECT ENVIRONMENT</span>
          <span className="font-mono text-[10px] text-cyan-400 bg-cyan-950/30 px-3 py-1 rounded border border-cyan-900/50">LEVELS CONFIGURED: 3</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {LEVELS.map((level) => {
            const locked = isLevelLocked(level.id);
            const active = selectedLevelId === level.id;
            
            // Difficulty badges coloring
            const diffColors = {
              Easy: 'text-green-400 border-green-950 bg-green-950/20',
              Medium: 'text-amber-400 border-amber-950 bg-amber-950/20',
              Hard: 'text-red-400 border-red-950 bg-red-950/20',
            };

            const borderGlow = active 
              ? 'border-cyan-400 shadow-[0_0_25px_rgba(6,182,212,0.25)] bg-slate-900/90' 
              : locked 
                ? 'border-slate-900 bg-slate-950/40 opacity-50 cursor-not-allowed' 
                : 'border-slate-800/80 bg-slate-900/60 hover:border-slate-700/80 hover:bg-slate-900/70 cursor-pointer';

            return (
              <motion.div
                key={level.id}
                onClick={() => !locked && handleLevelSelect(level.id)}
                whileHover={locked ? {} : { scale: 1.02 }}
                transition={{ duration: 0.2 }}
                className={`flex flex-col justify-between p-5 rounded-2xl border transition-all relative ${borderGlow}`}
              >
                {/* Active Glowing Indicators */}
                {active && (
                  <div className="absolute top-0 right-12 translate-y-[-50%] bg-cyan-500 text-slate-950 font-mono text-[8.5px] font-bold px-3 py-0.5 rounded-full uppercase tracking-wider shadow-[0_0_10px_rgba(6,182,212,0.6)]">
                    SELECTED STAGE
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-[10px] bg-slate-950/80 text-slate-400 px-2.5 py-1 rounded-md border border-slate-800">
                      STAGE 0{level.id}
                    </span>
                    <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${diffColors[level.difficulty]}`}>
                      {level.difficulty}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-black text-white tracking-wide uppercase group-hover:text-cyan-400">
                      {level.name}
                    </h3>
                    <p className="font-mono text-[11px] text-pink-400 flex items-center gap-1 mt-0.5 uppercase tracking-wider">
                      <MapPin className="h-3 w-3" />
                      {level.theme}
                    </p>
                  </div>

                  <p className="text-xs text-slate-400 font-mono leading-relaxed bg-slate-950/40 p-3 rounded-lg border border-slate-900">
                    {level.description}
                  </p>
                </div>

                <div className="pt-4 mt-1 border-t border-slate-900 flex justify-between items-center text-[10px] font-mono tracking-wider text-slate-500">
                  <span className="uppercase flex items-center gap-1">
                    <Gauge className="h-3.5 w-3.5 text-slate-400" />
                    Grid width: {level.roadWidth}m
                  </span>
                  {locked ? (
                    <span className="text-pink-500 font-bold flex items-center gap-1 bg-pink-950/20 border border-pink-900/50 px-2 py-0.5 rounded uppercase">
                      <Lock className="h-3 w-3" /> Locked
                    </span>
                  ) : (
                    <span className="text-cyan-400 font-bold group-hover:underline">
                      {active ? 'READY TO DRIVE' : 'CLICK TO SELECT'}
                    </span>
                  )}
                </div>

                {/* Shading/glare element if locked */}
                {locked && (
                  <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-[1px] rounded-2xl flex flex-col items-center justify-center space-y-2 text-center p-4">
                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-full text-pink-500 shadow-md">
                      <Lock className="h-6 w-6" />
                    </div>
                    <p className="font-mono text-xs font-black text-rose-400 uppercase tracking-widest">STAGE LOCKED</p>
                    <p className="font-mono text-[9px] text-slate-500 uppercase max-w-[200px]">Complete Stage 0{level.id - 1} to break active matrix locking protocols.</p>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Configuration, Controls & Play Block */}
      <div className="w-full max-w-6xl px-4 pt-2 pb-6 z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Left Side: Game settings & details */}
        <div className="md:col-span-4 space-y-4 bg-slate-900/80 backdrop-blur-md p-5 rounded-2xl border border-slate-800/80 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
          <h3 className="font-mono text-xs tracking-wider text-cyan-400 uppercase font-semibold flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-ping" />
            Race Configuration
          </h3>

          {/* Laps Selector */}
          <div>
            <label className="block text-xs font-mono text-slate-400 mb-2 uppercase tracking-widest">
              Set Lap Limit
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[1, 3, 5].map((lapOption) => (
                <button
                  key={lapOption}
                  onClick={() => {
                    setSelectedLaps(lapOption);
                    gameAudio.playCountdownBeep(false);
                  }}
                  className={`py-2 rounded-xl font-mono text-xs font-bold border transition-all ${
                    selectedLaps === lapOption
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-500 border-cyan-400 text-white shadow-[0_0_12px_rgba(6,182,212,0.4)] scale-105'
                      : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                  }`}
                >
                  {lapOption} {lapOption === 1 ? 'LAP' : 'LAPS'}
                </button>
              ))}
            </div>
          </div>

          <div className="h-px bg-slate-800" />

          {/* Tips inside container */}
          <div className="text-[10px] font-mono text-slate-400 space-y-1">
            <p className="text-cyan-400 font-medium">// DRIFT STRATEGY:</p>
            <p>Steer sharply at speed to slide and generate visual tire smoke. Stay in the center lanes to secure maximum velocity!</p>
          </div>
        </div>

        {/* Center: Hero start trigger action! */}
        <div className="md:col-span-4 flex flex-col items-center justify-center p-2">
          <motion.button
            whileHover={{ scale: 1.05, shadow: '0 0 30px rgba(6,182,212,0.6)' }}
            whileTap={{ scale: 0.95 }}
            onClick={handleStart}
            className="group relative w-full aspect-square md:w-36 md:h-36 rounded-full bg-gradient-to-tr from-cyan-600 via-blue-600 to-indigo-600 flex flex-col items-center justify-center cursor-pointer shadow-[0_0_40px_rgba(37,99,235,0.4)] border-4 border-cyan-300/40 outline-none select-none overflow-hidden"
          >
            {/* Spinning background effect */}
            <div className="absolute inset-x-0 bottom-0 top-0 bg-radial-gradient(ellipse_at_center,_var(--tw-gradient-stops)) from-cyan-400/20 via-transparent to-transparent opacity-60 group-hover:rotate-180 transition-transform duration-1000" />
            
            {/* Play triangle */}
            <Play className="h-10 w-10 fill-white text-white translate-x-0.5 drop-shadow-lg group-hover:scale-110 transition-transform duration-300" />
            <span className="font-mono text-[10px] font-black tracking-widest text-[#93c5fd] mt-1.5 group-hover:text-white transition-colors">
              START RACE
            </span>
            <ChevronRight className="h-3 w-3 text-cyan-300 animate-pulse mt-0.5" />
          </motion.button>
        </div>

        {/* Right Side: Keyboard controls presentation */}
        <div className="md:col-span-4 space-y-4 bg-slate-900/80 backdrop-blur-md p-5 rounded-2xl border border-slate-800/80 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
          <h3 className="font-mono text-xs tracking-wider text-pink-500 uppercase font-semibold flex items-center gap-2">
            <Keyboard className="h-4 w-4" />
            Hologram Controls
          </h3>

          <div className="space-y-2">
            {/* Controls items */}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-mono text-[11px]">Accelerate</span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-cyan-400 font-mono text-[10px] font-bold shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                SPACE BAR
              </kbd>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-mono text-[11px]">Decelerate / Brake</span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-pink-400 font-mono text-[10px] font-bold shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                ▼ DOWN ARROW
              </kbd>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-mono text-[11px]">Steer Left</span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-white font-mono text-[10px] font-bold shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                ◀ LEFT ARROW
              </kbd>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-mono text-[11px]">Steer Right</span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-white font-mono text-[10px] font-bold shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                ▶ RIGHT ARROW
              </kbd>
            </div>
          </div>
        </div>
      </div>

      {/* Futuristic footer metadata */}
      <div className="pb-2 font-mono text-[9px] text-slate-600 uppercase tracking-[0.2em] relative z-10 w-full text-center">
        READY TO LAUNCH COGNITIVE MATRIX RENDER / ENGINES ONLINE
      </div>
    </div>
  );
}
