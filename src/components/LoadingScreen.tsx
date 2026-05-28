import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { gameAudio } from '../utils/audio';

interface LoadingScreenProps {
  onLoadingComplete: () => void;
}

export default function LoadingScreen({ onLoadingComplete }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [activeMessage, setActiveMessage] = useState('Booting Engines...');

  useEffect(() => {
    // Incrementally load the track with message transitions
    const startTime = Date.now();
    const duration = 3500; // 3.5 seconds

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const currentProgress = Math.min((elapsed / duration) * 100, 100);
      setProgress(Math.floor(currentProgress));

      // Route through instructions smoothly
      if (currentProgress < 30) {
        setActiveMessage('Loading Track...');
      } else if (currentProgress < 65) {
        setActiveMessage('Preparing Cars...');
      } else if (currentProgress < 90) {
        setActiveMessage('Starting Race...');
      } else {
        setActiveMessage('ENGINES ENGAGED!');
      }

      if (elapsed >= duration) {
        clearInterval(interval);
        setTimeout(() => {
          onLoadingComplete();
        }, 300);
      }
    }, 40);

    return () => clearInterval(interval);
  }, [onLoadingComplete]);

  // Occasional trigger beep for loading sequence
  useEffect(() => {
    if (progress > 0 && progress % 30 === 0) {
      gameAudio.playCountdownBeep(false);
    }
  }, [progress]);

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen bg-slate-950 font-sans text-white overflow-hidden">
      {/* Cyberpunk lines background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b12_1px,transparent_1px),linear-gradient(to_bottom,#1e293b12_1px,transparent_1px)] bg-[size:3rem_3rem] opacity-30" />
      
      {/* Visual pulse glow */}
      <div className="absolute top-1/2 left-1/2 w-[400px] h-[400px] bg-cyan-500/15 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2 animate-pulse" />

      <div className="w-full max-w-md px-6 text-center space-y-8 z-10">
        {/* Animated Cyber HUD graphics */}
        <div className="flex justify-center space-x-1">
          {[1, 2, 3, 4, 5].map((i) => (
            <motion.div
              key={i}
              className="w-1.5 h-8 bg-cyan-400 rounded-full"
              animate={{ 
                scaleY: [1, 2, 1],
                backgroundColor: ['#22d3ee', '#ec4899', '#22d3ee']
              }}
              transition={{ 
                duration: 1, 
                repeat: Infinity, 
                delay: i * 0.15,
                ease: 'easeInOut' 
              }}
            />
          ))}
        </div>

        {/* Display Message */}
        <div className="space-y-2 h-16">
          <AnimatePresence mode="wait">
            <motion.p
              key={activeMessage}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              className="text-cyan-400 font-mono text-sm tracking-[0.2em] uppercase font-bold"
            >
              {activeMessage}
            </motion.p>
          </AnimatePresence>
          <p className="text-xs text-slate-500 font-mono tracking-widest uppercase">
            ESTABLISHING MATRIX SYNAPSES
          </p>
        </div>

        {/* Bar wrapper */}
        <div className="space-y-2">
          <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800 p-[1px]">
            <motion.div
              className="h-full bg-gradient-to-r from-cyan-500 via-blue-500 to-pink-500 rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between font-mono text-xs text-slate-400">
            <span className="tracking-widest">LOADING...</span>
            <span className="text-cyan-400 font-bold">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
