import React, { useEffect, useRef, useState } from 'react';
import { gameAudio } from '../utils/audio';
import { GameSettings, PlayerStats, LEVELS } from '../types';
import { Gauge, Flag, Clock, Activity, AlertTriangle, RefreshCw, Shield, Home, Heart, ChevronLeft, ChevronRight, Zap } from 'lucide-react';

interface GameCanvasProps {
  settings: GameSettings;
  onGameEnd: (stats: PlayerStats) => void;
  onGameOver?: (stats: PlayerStats, reason: 'CRASH' | 'TIMEOUT') => void;
  onBackToMenu?: () => void;
}

// Particle class for tire smoke and sparkles on crashes
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  type: 'smoke' | 'spark';
}

// Simple computer opponent model
interface Opponent {
  segmentIndex: number;
  lane: number; // -1 to 1 representing position on road width
  speed: number;
  width: number;
  color: string;
  type: number; // visual index
}

interface RoadObstacle {
  type: 'cone' | 'barrier' | 'oil_spill' | 'broken_car' | 'rock' | 'roadblock';
  lane: number;
  width: number;
  color: string;
  hit: boolean;
}

interface SupportItem {
  type: 'petrol' | 'first_aid' | 'mechanic';
  lane: number;
  width: number;
  color: string;
  collected: boolean;
  pickupAnim?: number; // 0 to 1 smooth pickup transition
}

interface Segment {
  index: number;
  world: { x: number; y: number; z: number };
  curve: number; // lateral curving factor
  scenery: {
    type: 'lamp' | 'cube' | 'cone' | 'none';
    xOffset: number;
    color: string;
  } | null;
  obstacles?: RoadObstacle[];
  supportItems?: SupportItem[];
}

export default function GameCanvas({ settings, onGameEnd, onGameOver, onBackToMenu }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Keyboard controls state
  const keysPressed = useRef<{ [key: string]: boolean }>({});

  // Playback parameters
  const playerX = useRef<number>(0); // player side offset (-1.2 to 1.2)
  const trackPosition = useRef<number>(0); // camera depth along the track
  const speed = useRef<number>(0); // current car speed in units
  const maxVelocity = 1000; // realistic maximum velocity limit in KM/H (extended for high-octane racing)
  const accelerationRate = 2.2; // gradual and smooth throttle feedback for realistic movement feel
  const brakingRate = 6.2;
  const dragRate = 0.65; // realistic baseline friction rate for organic decleration response
  const offRoadDecel = 8.0;

  // Level configuration systems
  const levelId = settings.levelId || 1;
  const levelConfig = LEVELS.find(l => l.id === levelId) || LEVELS[0];
  const roadWidth = levelConfig.roadWidth;
  const [showIntro, setShowIntro] = useState(true);

  // Track the peak speed achieved during the specific run
  const maxSpeedAchieved = useRef<number>(0);

  // Space Bar pressure-based speed tracking
  const spaceBarHoldTime = useRef<number>(0);

  // Crash lives (3 max accidents) and progressive lap percentage
  const shieldRef = useRef<number>(3); // 3 lives total (accident counter)
  const [shieldState, setShieldState] = useState(3);
  const [lapProgress, setLapProgress] = useState(0);

  // Ref to hold the starting countdown interval so it can be cleared/rebuilt safely
  const countdownIntervalRef = useRef<any>(null);

  // Laps tracker
  const [currentSpeedKmh, setCurrentSpeedKmh] = useState(0);
  const [currentDistance, setCurrentDistance] = useState(0);
  const [currentLap, setCurrentLap] = useState(1);
  const [raceTime, setRaceTime] = useState(0);
  const [isCrashed, setIsCrashed] = useState(false);
  const [raceCompleted, setRaceCompleted] = useState(false);
  const isCompletedRef = useRef<boolean>(false);
  const [hudMessage, setHudMessage] = useState<string | null>('GET READY... GO!');

  // Active control states for virtual UI buttons
  const [isLeftAct, setIsLeftAct] = useState(false);
  const [isRightAct, setIsRightAct] = useState(false);
  const [isAccelAct, setIsAccelAct] = useState(false);
  const [isBrakeAct, setIsBrakeAct] = useState(false);

  const bindControl = (key: string, setActive: (val: boolean) => void) => {
    const handlePress = () => {
      gameAudio.playClickSound();
      if (key === ' ') {
        keysPressed.current[' '] = true;
        keysPressed.current['Spacebar'] = true;
      } else if (key === 'ArrowDown') {
        keysPressed.current['ArrowDown'] = true;
        keysPressed.current['s'] = true;
        keysPressed.current['S'] = true;
      } else {
        keysPressed.current[key] = true;
      }
      setActive(true);
    };
    const handleRelease = () => {
      if (key === ' ') {
        keysPressed.current[' '] = false;
        keysPressed.current['Spacebar'] = false;
      } else if (key === 'ArrowDown') {
        keysPressed.current['ArrowDown'] = false;
        keysPressed.current['s'] = false;
        keysPressed.current['S'] = false;
      } else {
        keysPressed.current[key] = false;
      }
      setActive(false);
    };

    return {
      onMouseDown: (e: React.MouseEvent) => {
        e.preventDefault();
        handlePress();
      },
      onMouseUp: (e: React.MouseEvent) => {
        e.preventDefault();
        handleRelease();
      },
      onMouseLeave: (e: React.MouseEvent) => {
        e.preventDefault();
        handleRelease();
      },
      onTouchStart: (e: React.TouchEvent) => {
        e.preventDefault();
        handlePress();
      },
      onTouchEnd: (e: React.TouchEvent) => {
        e.preventDefault();
        handleRelease();
      },
      onTouchCancel: (e: React.TouchEvent) => {
        e.preventDefault();
        handleRelease();
      }
    };
  };

  // Opponents list
  const opponents = useRef<Opponent[]>([]);
  // Particle system
  const particles = useRef<Particle[]>([]);
  // Screen Jitter for hits
  const screenShake = useRef<number>(0);

  // Time tracker for timer
  const startTime = useRef<number>(Date.now());
  const elapsedOffset = useRef<number>(0);
  const activeTime = useRef<number>(0);

  // Road constants
  const segmentLength = 200;
  const numSegments = 600; // Total segments per lap
  const trackLength = numSegments * segmentLength;
  const cameraDepth = 0.85; // Camera focal depth
  const cameraHeight = 1000;
  // const roadWidth = 2000; (dynamically declared at top from levelConfig)

  // Render variables
  const roadSegments = useRef<Segment[]>([]);

  // Periodical console logger parameters
  const lastConsoleLogTime = useRef<number>(0);

  // Initialize the road segments
  const initializeTrack = () => {
    const segments: Segment[] = [];
    let lastObstacleSegment = -100;
    let lastSupportSegment = -100;
    for (let i = 0; i < numSegments; i++) {
      // Create curves dynamic based on curveDifficulty of level!
      let curve = 0;
      const curveMult = levelConfig.curveDifficulty || 1.0;
      if (i > 100 && i < 200) curve = 2.5 * curveMult; // right curve
      if (i > 250 && i < 350) curve = -2.8 * curveMult; // Left loop
      if (i > 400 && i < 500) curve = 1.8 * curveMult; // gradual curve right

      let sceneryType: 'lamp' | 'cube' | 'cone' | 'none' = 'none';
      let xOffset = 0;
      let col = levelConfig.colors.sceneryLamp;

      if (i % 12 === 0) {
        sceneryType = 'lamp';
        xOffset = i % 24 === 0 ? -1.4 : 1.4;
        col = i % 24 === 0 ? levelConfig.colors.sceneryLamp : levelConfig.colors.sceneryLampAlt;
      }

      // Generate Level-specific road obstacles!
      const segmentObstacles: RoadObstacle[] = [];
      
      // Only start generating after segment 80 (to let player accelerate freely at first)
      if (i > 80 && i < numSegments - 25) {
        const freq = levelConfig.obstacleFrequency || 0;
        // Repeatable pseudorandom cheek based on segment index i
        const seedValue = Math.sin(i) * 1000;
        const randomFraction = seedValue - Math.floor(seedValue);
        
        // Enforce a minimum spacing of 12 segments between obstacles for balanced, smooth racing flow!
        if (randomFraction < freq / 100 && (i - lastObstacleSegment >= 12)) {
          lastObstacleSegment = i;
          // Determine obstacle type based on level
          let type: 'cone' | 'barrier' | 'oil_spill' | 'broken_car' | 'rock' | 'roadblock' = 'cone';
          let obsColor = '#f59e0b'; // orange cone default
          let obsWidth = 0.18;
          
          if (levelId === 1) {
            type = 'cone';
          } else if (levelId === 2) {
            const roll = Math.floor(randomFraction * 300) % 3;
            if (roll === 0) {
              type = 'cone';
            } else if (roll === 1) {
              type = 'barrier';
              obsColor = '#ec4899'; // magenta glowing barrier
              obsWidth = 0.35;
            } else {
              type = 'oil_spill';
              obsColor = '#06b6d4'; // slick glowing cyan puddle
              obsWidth = 0.5;
            }
          } else {
            // Level 3 (Extreme Desert)
            const roll = Math.floor(randomFraction * 400) % 4;
            if (roll === 0) {
              type = 'broken_car';
              obsColor = '#f43f5e'; // red hazard car
              obsWidth = 0.45;
            } else if (roll === 1) {
              type = 'barrier';
              obsColor = '#f59e0b'; // amber construction zone barrier
              obsWidth = 0.35;
            } else if (roll === 2) {
              type = 'roadblock';
              obsColor = '#ea580c'; // glowing orange sand roadblock
              obsWidth = 0.6;
            } else {
              type = 'barrier';
              obsColor = '#eab308'; // dusty caution hurdle
              obsWidth = 0.35;
            }
          }
          
          // Distribution across lanes
          const laneRoll = (Math.floor(randomFraction * 1000) % 5);
          let lane = 0;
          if (laneRoll === 0) lane = -0.5;
          else if (laneRoll === 1) lane = 0.5;
          else if (laneRoll === 2) lane = -0.15;
          else if (laneRoll === 3) lane = 0.15;
          else lane = 0.0; // center
          
          segmentObstacles.push({
            type,
            lane,
            width: obsWidth,
            color: obsColor,
            hit: false
          });
        }
      }

      // Generate Level-specific support recovery items!
      const segmentSupportItems: SupportItem[] = [];
      if (segmentObstacles.length === 0 && i > 60 && i < numSegments - 45) {
        const supportSeed = Math.cos(i * 3) * 500;
        const supportFraction = supportSeed - Math.floor(supportSeed);
        // Spawns periodically with balanced spacing (at least 32 segments separate adjacent support boxes)
        if (i % 40 === 0 && supportFraction < 0.45 && (i - lastSupportSegment >= 32)) {
          lastSupportSegment = i;
          let supportType: 'petrol' | 'first_aid' | 'mechanic' = 'first_aid';
          let itemColor = '#10b981';
          
          if (supportFraction < 0.15) {
            supportType = 'mechanic';
            itemColor = '#ec4899'; // glowing hot magenta mechanic tool kit
          } else if (supportFraction < 0.5) {
            supportType = 'petrol';
            itemColor = '#06b6d4'; // neon cyan fuel cell
          } else {
            supportType = 'first_aid';
            itemColor = '#10b981'; // bright green cross aid box
          }
          
          const sLaneRoll = Math.floor(supportFraction * 1000) % 5;
          let sLane = 0;
          if (sLaneRoll === 0) sLane = -0.55;
          else if (sLaneRoll === 1) sLane = 0.55;
          else if (sLaneRoll === 2) sLane = -0.25;
          else if (sLaneRoll === 3) sLane = 0.25;
          else sLane = 0.0;
          
          segmentSupportItems.push({
            type: supportType,
            lane: sLane,
            width: 0.22,
            color: itemColor,
            collected: false
          });
        }
      }

      segments.push({
        index: i,
        world: {
          x: 0,
          y: Math.sin(i / 15) * 120, // gentle rolling waves
          z: i * segmentLength,
        },
        curve,
        scenery: sceneryType !== 'none' ? { type: sceneryType, xOffset, color: col } : null,
        obstacles: segmentObstacles,
        supportItems: segmentSupportItems,
      });
    }
    roadSegments.current = segments;
  };

  // Initialize opponents based on level configs speeds
  const initializeOpponents = () => {
    const list: Opponent[] = [];
    const colors = ['#f43f5e', '#a855f7', '#fbbf24', '#10b981', '#ffffff', '#ec4899', '#06b6d4'];
    const count = levelConfig.opponentCount || 7;
    for (let i = 0; i < count; i++) {
      const baseSpeed = levelConfig.opponentBaseSpeed || 135;
      const maxSpeed = levelConfig.opponentMaxSpeed || 220;
      const calculatedSpeed = baseSpeed + Math.random() * (maxSpeed - baseSpeed);
      list.push({
        segmentIndex: 120 + i * 65 + Math.floor(Math.random() * 20),
        lane: (Math.random() * 1.6) - 0.8, // distributed between -0.8 and 0.8
        speed: calculatedSpeed, 
        width: 450,
        color: colors[i % colors.length],
        type: i % 3,
      });
    }
    opponents.current = list;
  };

  // Complete restart function that fully resets all positions, keys, particles, laps, timer, shield, and countdown beep sequence
  const restartRace = () => {
    // Play transition sound / countdown beep
    gameAudio.playCountdownBeep(true);

    // Reset physics positions and steering factors
    playerX.current = 0;
    trackPosition.current = 0;
    speed.current = 0;
    maxSpeedAchieved.current = 0;
    spaceBarHoldTime.current = 0;
    setCurrentSpeedKmh(0);
    setCurrentDistance(0);
    setCurrentLap(1);
    setIsCrashed(false);
    setRaceCompleted(false);
    isCompletedRef.current = false;

    // Reset structural integrity and progress metrics
    shieldRef.current = 3;
    setShieldState(3);
    setLapProgress(0);

    // Reset Stopwatch durations
    elapsedOffset.current = 0;
    activeTime.current = 0;
    setRaceTime(0);
    startTime.current = Date.now();

    // Reset systems
    initializeTrack();
    initializeOpponents();
    particles.current = [];
    screenShake.current = 0;

    // Trigger HUD splash beep countdown ticker again
    setShowIntro(false); // skip stage intro Briefing on retry to preserve high-pacing retries
    setHudMessage('GET READY... GO!');
    let startBeepCount = 0;

    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
    }

    countdownIntervalRef.current = setInterval(() => {
      startBeepCount++;
      if (startBeepCount < 4) {
        gameAudio.playCountdownBeep(false);
        setHudMessage(`${4 - startBeepCount}...`);
      } else if (startBeepCount === 4) {
        gameAudio.playCountdownBeep(true);
        setHudMessage('GO!');
        startTime.current = Date.now();
        gameAudio.startBgm(levelConfig.id);
      } else {
        setHudMessage(null);
        if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      }
    }, 900);
    
    console.log('[RESTART] Game statistics and telemetry successfully reset to pristine 0 state!');
  };

  // Synchronized keyboard triggers to dismiss stage briefing card
  useEffect(() => {
    const handleIntroKey = (e: KeyboardEvent) => {
      if (showIntro && (e.key === 'Enter' || e.key === ' ')) {
        setShowIntro(false);
        gameAudio.playClickSound();
      }
    };
    window.addEventListener('keydown', handleIntroKey);
    return () => window.removeEventListener('keydown', handleIntroKey);
  }, [showIntro]);

  // Trigger countdown splash ONLY after Stage briefing card is dismissed by player
  useEffect(() => {
    if (showIntro) return;

    gameAudio.startEngine();
    
    // Quick starter visual message
    let startBeepCount = 0;
    countdownIntervalRef.current = setInterval(() => {
      startBeepCount++;
      if (startBeepCount < 4) {
        gameAudio.playCountdownBeep(false);
        setHudMessage(`${4 - startBeepCount}...`);
      } else if (startBeepCount === 4) {
        gameAudio.playCountdownBeep(true);
        setHudMessage('GO!');
        startTime.current = Date.now();
        gameAudio.startBgm(levelConfig.id);
      } else {
        setHudMessage(null);
        if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      }
    }, 900);

    return () => {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      gameAudio.stopEngine();
      gameAudio.stopBgm();
    };
  }, [showIntro]);

  // Set up listeners and setup simulation loops
  useEffect(() => {
    initializeTrack();
    initializeOpponents();

    const handleKeyDown = (e: KeyboardEvent) => {
      if ([' ', 'Spacebar', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }
      keysPressed.current[e.key] = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if ([' ', 'Spacebar', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }
      keysPressed.current[e.key] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    // Dynamic resize
    const handleResize = () => {
      if (!canvasRef.current || !containerRef.current) return;
      canvasRef.current.width = containerRef.current.clientWidth;
      canvasRef.current.height = containerRef.current.clientHeight || 500;
    };
    handleResize();
    const resizeObserver = new ResizeObserver(handleResize);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    let isRunning = true;
    let lastFrameTime = Date.now();

    const gameLoop = () => {
      if (!isRunning) return;

      const now = Date.now();
      const dt = Math.min((now - lastFrameTime) / 1000, 0.1); // cap simulation frame steps
      lastFrameTime = now;

      // Update timer and lap progress if race active
      if ((!hudMessage || !hudMessage.includes('...')) && !isCompletedRef.current) {
        activeTime.current += dt * 1000;
        setRaceTime(activeTime.current);

        // Real-time progressive lap tracking (0% to 100%)
        const currentProgress = Math.min(100, Math.floor((trackPosition.current / trackLength) * 100));
        setLapProgress(currentProgress);
      }

      // Check if vehicle shield integrity is depleted to exit loop immediately
      if (shieldRef.current <= 0) {
        isRunning = false;
        return;
      }

      updatePhysics(dt);
      updateParticles(dt);
      renderGame();

      // Periodical Logging of critical metrics to console without flooding
      if (now - lastConsoleLogTime.current > 1500) {
        lastConsoleLogTime.current = now;
        console.log(`[RACE HUD] Speed: ${Math.floor(speed.current)} KM/H | Distance: ${Math.floor(trackPosition.current / 10)}m | Lap: ${currentLap}/${settings.laps}`);
      }

      requestAnimationFrame(gameLoop);
    };

    requestAnimationFrame(gameLoop);

    return () => {
      isRunning = false;
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      resizeObserver.disconnect();
    };
  }, [currentLap, settings.laps, hudMessage]);

  const updatePhysics = (dt: number) => {
    const keys = keysPressed.current;

    // Is the player turning / steering
    let isSteering = false;
    let turningOffset = 0;

    // Accelerating or deceleration
    const isAccelerating = !!(keys[' '] || keys['Spacebar']) && !isCompletedRef.current;
    const isBraking = !!(keys['ArrowDown'] || keys['s'] || keys['S']) && !isCompletedRef.current;

    if (isCompletedRef.current) {
      // Smooth deceleration after victory
      speed.current -= (dragRate + 1.2) * 60 * dt;
      if (speed.current < 0) speed.current = 0;
    } else if (isAccelerating) {
      // Space Bar pressure-based acceleration duration tracking
      spaceBarHoldTime.current += dt;
      const holdDuration = spaceBarHoldTime.current;

      // Responsive sports car acceleration:
      // Short press (taps) starts responsive (0.6 initial throttle) to build up speed, 
      // while continuous deep press smoothly climbs (up to 2.5 multiplier) to provide high-octane forward momentum.
      let throttle = 0.6; 
      if (holdDuration >= 0.1) {
        // Boost factor climbs continuously, rewarding continuous hold with stronger momentum towards 800 KM/H
        throttle = 0.6 + Math.min(1.9, (holdDuration - 0.1) * 0.95);
      }

      // Air resistance and torque drop-off at higher speed (enhanced torque curve for a responsive dynamic feel up to 800 KM/H)
      const speedRatio = speed.current / maxVelocity;
      const engineTorque = Math.max(0.38, 1.05 - Math.pow(speedRatio, 1.2) * 0.65);

      // Calibrated base acceleration Rate for highly responsive 0-100, 0-350, and 0-800 KM/H build-up.
      // Slightly reduced on second accident (shieldRef.current <= 1)
      const baseAccel = shieldRef.current <= 1 ? 3.0 : 4.2;
      const effectiveAccel = baseAccel * throttle * engineTorque;

      speed.current += effectiveAccel * 60 * dt;

      // Target cap speed based on hold time to facilitate speed tiers (short tap limits vs long push limits)
      let currentAllowedMax = maxVelocity;
      if (holdDuration < 0.4) {
        currentAllowedMax = 200; // short taps cap at normal driving range (80-200 KM/H)
      } else if (holdDuration < 1.0) {
        currentAllowedMax = 440; // medium taps cap at fast racing speed (200-440 KM/H)
      }

      if (speed.current > currentAllowedMax) {
        // Smooth deceleration / coasting back down to targeted speed tier
        speed.current = Math.max(currentAllowedMax, speed.current - (dragRate + 1.2) * 60 * dt);
      }

      // Hard clamp under any condition to 800 KM/H
      if (speed.current > maxVelocity) {
        speed.current = maxVelocity;
      }
    } else {
      spaceBarHoldTime.current = 0;
      if (isBraking) {
        // Brake/reverse lights glow automatically triggered
        speed.current -= brakingRate * 60 * dt;
        if (speed.current < 0) speed.current = 0;
        if (speed.current > 15) {
          // Emit visual tire friction screech
          if (Math.random() < 0.1) gameAudio.playScreech();
        }
      } else {
        // Apply environment road resistance/drag with added aerodynamic drag
        // Drag factor becomes larger at higher speeds to slow down naturally, giving a realistic driving physics feel
        const aeroDrag = (speed.current / maxVelocity) * 0.85; // beautifully tuned drag curve for realistic feel
        const totalDecel = dragRate + aeroDrag;
        speed.current -= totalDecel * 60 * dt;
        if (speed.current < 0) speed.current = 0;
      }
    }

    // Check if player is off road (lateral coordinates exceeds road outer lanes)
    const isOffRoad = Math.abs(playerX.current) > 1.0;
    if (isOffRoad && speed.current > 40) {
      speed.current -= offRoadDecel * 60 * dt;
      // Kick up random grass tire-smoke elements
      if (Math.random() < 0.3) {
        createSmokeParticles(playerX.current < 0 ? '#10b981' : '#10b981', playerX.current);
      }
    }

    // Spawn ambient sand grains if sandstorm is blowing (Level 3)
    if (levelId === 3 && Math.random() < 0.45 && !showIntro) {
      const canvas = canvasRef.current;
      const cvWidth = canvas ? canvas.width : 800;
      const cvHeight = canvas ? canvas.height : 600;
      particles.current.push({
        x: (Math.random() * cvWidth) - (cvWidth / 2),
        y: Math.random() * (cvHeight * 0.45),
        vx: -8 - Math.random() * 12, // Blow hard to left
        vy: 1.2 + Math.random() * 2.5,
        color: Math.random() < 0.5 ? 'rgba(234, 179, 8, 0.45)' : 'rgba(202, 138, 4, 0.35)',
        size: 1.2 + Math.random() * 2.2,
        life: 0,
        maxLife: 2.0,
        type: 'smoke'
      });
    }

    // Let's do Level Road Obstacles Hit Testing!
    const playerSegIndex = Math.floor(trackPosition.current / segmentLength) % numSegments;
    for (let offset = 0; offset <= 2; offset++) {
      const checkIdx = (playerSegIndex + offset) % numSegments;
      const seg = roadSegments.current[checkIdx];
      if (seg && seg.obstacles) {
        seg.obstacles.forEach((obs) => {
          if (obs.hit) return;
          
          const lateralDistance = Math.abs(obs.lane - playerX.current);
          if (lateralDistance < 0.28) {
            obs.hit = true;
            
            if (obs.type === 'oil_spill') {
              // Traction slip: speed loss, steering flutter, no damage index
              speed.current = Math.max(50, speed.current - 50);
              playerX.current += (Math.random() - 0.5) * 0.35;
              gameAudio.playScreech();
              
              // Spawn oil slick particles
              for (let i = 0; i < 15; i++) {
                particles.current.push({
                  x: (obs.lane * 120) + (Math.random() * 32 - 16),
                  y: 100 + Math.random() * 10,
                  vx: (Math.random() * 120 - 60),
                  vy: -(Math.random() * 80 + 40),
                  color: Math.random() < 0.5 ? '#06b6d4' : '#ec4899',
                  size: Math.random() * 5 + 3,
                  life: 0,
                  maxLife: 0.5,
                  type: 'smoke'
                });
              }
            } else if (obs.type === 'cone') {
              // Cone tap: speed slowdown
              speed.current = Math.max(30, speed.current - 70);
              gameAudio.playClickSound();
              
              // Spawn cone orange split particles
              for (let i = 0; i < 10; i++) {
                particles.current.push({
                  x: (obs.lane * 120) + (Math.random() * 24 - 12),
                  y: 110 + Math.random() * 8,
                  vx: (Math.random() * 160 - 80),
                  vy: -(Math.random() * 120 + 60),
                  color: '#f59e0b',
                  size: Math.random() * 3.5 + 1.5,
                  life: 0,
                  maxLife: 0.4,
                  type: 'spark'
                });
              }
            } else {
              // Heavy hazard impact: triggers standard crash collision engine directly!
              triggerCrashCollision();
            }
          }
        });
      }
    }

    // Let's do Support Items Hit Testing and Animation decay!
    for (let offset = -5; offset <= 15; offset++) {
      const checkIdx = (playerSegIndex + offset + numSegments) % numSegments;
      const seg = roadSegments.current[checkIdx];
      if (seg && seg.supportItems) {
        seg.supportItems.forEach((item) => {
          // 1. Decay pickup animation if active
          if (item.collected && item.pickupAnim !== undefined && item.pickupAnim > 0) {
            item.pickupAnim -= 4.2 * dt;
            if (item.pickupAnim < 0) {
              item.pickupAnim = 0;
            }
          }
          
          if (item.collected) return;
          
          // 2. Collision detection
          if (offset >= 0 && offset <= 2) {
            const lateralDistance = Math.abs(item.lane - playerX.current);
            if (lateralDistance < 0.32) {
              item.collected = true;
              item.pickupAnim = 1.0; // Start pickup animation!
              
              if (item.type === 'petrol') {
                // Restore shield (+1)
                shieldRef.current = Math.min(3, shieldRef.current + 1);
                setShieldState(shieldRef.current);
                
                // Boost speed slightly
                speed.current = Math.min(maxVelocity, speed.current + 90);
                setHudMessage('Fuel Boost Activated!');
                
                // Play sound
                gameAudio.playPickupSound('petrol');
                
                setTimeout(() => {
                  setHudMessage((prev) => prev === 'Fuel Boost Activated!' ? null : prev);
                }, 2000);
              } else if (item.type === 'first_aid') {
                // Restore shield (+1)
                shieldRef.current = Math.min(3, shieldRef.current + 1);
                setShieldState(shieldRef.current);
                setHudMessage('Shield Restored!');
                
                // Play sound
                gameAudio.playPickupSound('first_aid');
                
                setTimeout(() => {
                  setHudMessage((prev) => prev === 'Shield Restored!' ? null : prev);
                }, 2000);
              } else if (item.type === 'mechanic') {
                // Restore shield (+2)
                shieldRef.current = Math.min(3, shieldRef.current + 2);
                setShieldState(shieldRef.current);
                setHudMessage('Repair Applied!');
                
                // Play sound
                gameAudio.playPickupSound('mechanic');
                
                setTimeout(() => {
                  setHudMessage((prev) => prev === 'Repair Applied!' ? null : prev);
                }, 2000);
              }
              
              // Spawn shiny pickup reward particles!
              for (let i = 0; i < 18; i++) {
                particles.current.push({
                  x: (item.lane * 120) + (Math.random() * 20 - 10),
                  y: 90 - Math.random() * 30,
                  vx: (Math.random() * 180 - 90),
                  vy: -(Math.random() * 120 + 80),
                  color: item.color,
                  size: Math.random() * 4 + 2,
                  life: 0,
                  maxLife: 0.6,
                  type: 'spark'
                });
              }
            }
          }
        });
      }
    }

    // Adapt active engine sound based on dynamic velocity index
    const speedRatio = speed.current / maxVelocity;
    gameAudio.updateEnginePitch(speedRatio, isAccelerating, isBraking, isSteering);

    // Update position along track based on current speed
    trackPosition.current += speed.current * 4.5 * dt;

    // Track peak speed
    maxSpeedAchieved.current = Math.max(maxSpeedAchieved.current, Math.floor(speed.current));

    // Detect lap completions
    if (trackPosition.current >= trackLength) {
      trackPosition.current -= trackLength;
      
      // Lap trigger splash mechanics
      const nextLap = currentLap + 1;
      gameAudio.playLapChime();
      
      if (nextLap > settings.laps) {
        // Race Completed smoothly!
        if (!isCompletedRef.current) {
          isCompletedRef.current = true;
          setRaceCompleted(true);
          setHudMessage('RACE COMPLETED');
          gameAudio.playVictorySound();
          gameAudio.stopEngine();
          gameAudio.stopBgm();

          // Let the user car coast to a smooth stop for 3.5 seconds before transitioning to summary
          setTimeout(() => {
            console.log(`[RACE FINISHED] Total Time: ${(activeTime.current / 1000).toFixed(2)}s`);
            onGameEnd({
              speed: 0, // car has slowed down smoothly to a complete stop
              maxSpeed: maxSpeedAchieved.current || maxVelocity,
              distance: settings.laps * 2000, // 2.0 KM per lap in meters (e.g. 6000M for 3 Laps)
              lap: settings.laps,
              totalLaps: settings.laps,
              time: activeTime.current,
              isGameOver: false,
              score: Math.max(1000, Math.floor((settings.laps * 120000) / Math.max(1, activeTime.current / 10))),
            });
          }, 3500);
        }
      } else {
        setCurrentLap(nextLap);
        setHudMessage(`LAP ${nextLap}! KEEP GOING!`);
        console.log(`[LAP OVER] Completed Lap ${currentLap}. Next Lap: ${nextLap}`);
        setTimeout(() => setHudMessage(null), 2500);
      }
    }

    setCurrentSpeedKmh(Math.floor(speed.current));
    // 120,000 units trackLength / 60 = 2000 meters = 2.0 KM lap distance calibration
    setCurrentDistance(Math.floor((trackPosition.current + (currentLap - 1) * trackLength) / 60));

    // Handle turning lateral steering with smooth, responsive, and stable physics (prevents shaky or unstable steering)
    const normalizedSpeed = Math.min(speed.current / maxVelocity, 1.0);
    const turnStrength = 0.035 + 0.03 * normalizedSpeed; 

    if (keys['ArrowLeft'] || keys['a'] || keys['A']) {
      playerX.current -= turnStrength * 60 * dt;
      isSteering = true;
      turningOffset = -1;
      // Emit sports tire smoke particles if drifting fast
      if (speed.current > 120 && Math.random() < 0.4) {
        createSmokeParticles('#a855f7', playerX.current);
        if (Math.random() < 0.1) gameAudio.playScreech();
      } else if (speed.current > 70 && Math.random() < 0.04) {
        // Subtle tire screech on normal speed turns
        gameAudio.playScreech();
      }
    } else if (keys['ArrowRight'] || keys['d'] || keys['D']) {
      playerX.current += turnStrength * 60 * dt;
      isSteering = true;
      turningOffset = 1;
      if (speed.current > 120 && Math.random() < 0.4) {
        createSmokeParticles('#06b6d4', playerX.current);
        if (Math.random() < 0.1) gameAudio.playScreech();
      } else if (speed.current > 70 && Math.random() < 0.04) {
        // Subtle tire screech on normal speed turns
        gameAudio.playScreech();
      }
    }

    // Keep player offset within road bounds (invisible borders stop lateral movement at active tarmac edges)
    playerX.current = Math.min(Math.max(playerX.current, -0.96), 0.96);

    // Apply curve centrifugal force sways on steering based on current segment
    // (DISABLED to maintain a perfectly straight path without automatic drifted offset to left/right on corners)

    // Update CPU opponents positions and handle hitboxes
    opponents.current.forEach((opp) => {
      // Helper to compute continuous relative track position
      const getRelativeZ = (segIndex: number) => {
        let relZ = (segIndex * segmentLength) - trackPosition.current;
        if (relZ < -trackLength / 2) relZ += trackLength;
        if (relZ > trackLength / 2) relZ -= trackLength;
        return relZ;
      };

      const startRelZ = getRelativeZ(opp.segmentIndex);

      // CPU Opponents drive smoothly using physics time-delta (dt) based speeds
      opp.segmentIndex = (opp.segmentIndex + (opp.speed * 4.5 * dt / segmentLength)) % numSegments;

      const endRelZ = getRelativeZ(opp.segmentIndex);

      // Detect Overtake/Pass moment (crossing the player's coordinate origin at Z=0)
      const passedLine = (startRelZ < 0 && endRelZ >= 0) || (startRelZ > 0 && endRelZ <= 0);
      if (passedLine) {
        const laneDiff = Math.abs(opp.lane - playerX.current);
        if (laneDiff < 1.0) {
          // Play overtaking whoosh sound with dynamic Doppler feel
          gameAudio.playOvertakeSfx();
          // Camera vibration / screen shake
          screenShake.current = Math.max(screenShake.current, 7);
          // Trigger high-speed pass slipstream spark flares
          createOvertakeParticles(opp.lane);
          console.log(`[OVERTAKE] Close vehicle crossover! Lane Difference: ${laneDiff.toFixed(2)}`);
        }
      }

      // Check collision if opponent segment is close to player segment
      const playerSegIndex = Math.floor(trackPosition.current / segmentLength) % numSegments;
      const oppSegIndex = Math.floor(opp.segmentIndex) % numSegments;
      let segDiff = Math.abs(oppSegIndex - playerSegIndex);
      if (segDiff > numSegments / 2) {
        segDiff = numSegments - segDiff;
      }

      if (segDiff < 2) {
        // We are on same segment row. Check lateral matching coordinates
        const lateralDistance = Math.abs(opp.lane - playerX.current);
        if (lateralDistance < 0.38) {
          // Spark collisions!
          triggerCrashCollision();
        }
      }
    });

    // Resolve screen shake decay
    if (screenShake.current > 0) {
      screenShake.current -= 12 * dt;
      if (screenShake.current < 0) screenShake.current = 0;
    }
  };

  const triggerCrashCollision = () => {
    if (isCompletedRef.current) return; // ignore accidents after crossing finish line
    if (isCrashed) return; // Debounce crashes
    
    setIsCrashed(true);
    
    // Decrement accident counter lives (3 lives total)
    shieldRef.current = Math.max(0, shieldRef.current - 1);
    setShieldState(shieldRef.current);

    if (shieldRef.current <= 0) {
      // 3rd Accident: Stop race immediately and show Game Over
      setHudMessage('CRITICAL DAMAGE!');
      speed.current = 0; // stop vehicle speed
      gameAudio.playCrash('fatal');
      gameAudio.playGameOverSound();
      gameAudio.stopEngine();
      screenShake.current = 28;

      // Bring stats together for evaluation on game over screen
      onGameOver?.({
        speed: 0,
        maxSpeed: maxSpeedAchieved.current || maxVelocity,
        distance: Math.floor((trackPosition.current + (currentLap - 1) * trackLength) / 10),
        lap: currentLap,
        totalLaps: settings.laps,
        time: activeTime.current,
        isGameOver: true,
        score: Math.max(10, Math.floor((trackPosition.current + (currentLap - 1) * trackLength) / 50)),
      }, 'CRASH');
      return;
    }

    if (shieldRef.current === 2) {
      // First Accident Behavior
      setHudMessage('Warning: Drive Carefully!');
      gameAudio.playCrash('minor');
      screenShake.current = 12; // Slight camera shake during accident
      speed.current = Math.max(speed.current - 120, 25); // Temporarily reduce the player car speed
    } else if (shieldRef.current === 1) {
      // Second Accident Behavior
      setHudMessage('Car Damaged!');
      gameAudio.playCrash('heavy');
      screenShake.current = 22; // Stronger crash screen shake
      speed.current = Math.max(speed.current - 170, 15); // Stronger temporary deceleration speed reduction
    }

    console.warn(`[COLLISION] Opponent vehicle hit! Position: Segment ${Math.floor(trackPosition.current / segmentLength)}. Remaining lives: ${shieldRef.current}/3`);

    // Emit realistic spark impact particles
    for (let i = 0; i < 35; i++) {
      particles.current.push({
        x: (Math.random() * 80) - 40,
        y: (Math.random() * 40) + 120,
        vx: (Math.random() * 320 - 160),
        vy: -(Math.random() * 220 + 110),
        color: i % 2 === 0 ? '#f43f5e' : '#fbbf24', // beautiful high contrast sparks
        size: Math.random() * 4.5 + 2,
        life: 0,
        maxLife: Math.random() * 0.6 + 0.3,
        type: 'spark'
      });
    }

    setTimeout(() => {
      // Only clear if shield didn't break in between
      if (shieldRef.current > 0) {
        setIsCrashed(false);
        setHudMessage(null);
      }
    }, 1800);
  };

  const createSmokeParticles = (color: string, side: number) => {
    // Generate particle behind the tyres
    const smokeXOffset = side * 120;
    particles.current.push({
      x: smokeXOffset + (Math.random() * 20 - 10),
      y: 80 + (Math.random() * 10 - 5),
      vx: (Math.random() * 40 - 20) - (speed.current * 0.03),
      vy: Math.random() * 20 + 20,
      color,
      size: Math.random() * 8 + 6,
      life: 0,
      maxLife: Math.random() * 0.6 + 0.4,
      type: 'smoke'
    });
  };

  const createOvertakeParticles = (oppLane: number) => {
    // Generate rapid horizontal slipstream spark streams representing high speed compression friction
    const overtakeXOffset = oppLane * 150;
    for (let i = 0; i < 15; i++) {
      particles.current.push({
        x: overtakeXOffset + (Math.random() * 60 - 30),
        y: 100 + (Math.random() * 100 - 50),
        vx: (Math.random() * 180 - 90),
        vy: (Math.random() * 60 + 100),
        color: i % 2 === 0 ? '#06b6d4' : '#ec4899', // Cyan and Pink electronic sparks
        size: Math.random() * 4 + 2.5,
        life: 0,
        maxLife: Math.random() * 0.3 + 0.15,
        type: 'spark'
      });
    }
  };

  const updateParticles = (dt: number) => {
    particles.current.forEach((p) => {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.type === 'smoke') {
        p.size += 15 * dt; // expand smoke
      } else {
        p.vy += 400 * dt; // gravity for metal sparks
      }
    });
    // Filter out expired particles
    particles.current = particles.current.filter((p) => p.life < p.maxLife);
  };

  // Safe vector projection mapping helper
  const project = (
    worldX: number,
    worldY: number,
    worldZ: number,
    cameraX: number,
    cameraY: number,
    cameraZ: number,
    width: number,
    height: number
  ) => {
    const rx = worldX - cameraX;
    const ry = worldY - cameraY;
    const rz = worldZ - cameraZ;

    if (rz <= 0) return { x: 0, y: 0, w: 0 };

    const scale = cameraDepth / rz;
    return {
      x: Math.round((width / 2) + (scale * rx * (width / 2))),
      y: Math.round((height / 2) - (scale * ry * (height / 2))),
      w: Math.round(scale * roadWidth * (width / 2)),
    };
  };

  const renderGame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    // Clear Screen (Cyber Grid Gradient Background representing night horizon)
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    // Screen Jitter camera dynamic shake
    if (screenShake.current > 0) {
      const shakeX = (Math.random() * 2 - 1) * screenShake.current;
      const shakeY = (Math.random() * 2 - 1) * screenShake.current;
      ctx.translate(shakeX, shakeY);
    }

    // Draw Cyberpunk Horizon Skylines
    const grad = ctx.createLinearGradient(0, 0, 0, height * 0.5);
    grad.addColorStop(0, levelConfig.colors.skyTop || '#020617');
    grad.addColorStop(0.6, levelConfig.colors.skyMiddle || '#082f49');
    grad.addColorStop(1, levelConfig.colors.skyBottom || '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height * 0.5);

    // Render distant neon wire mountain range
    ctx.strokeStyle = levelConfig.colors.mountainStroke || '#ec4899';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.5);
    for (let x = 0; x <= width; x += 40) {
      const mountainY = (height * 0.5) - 30 - Math.sin(x / 60) * 15 - Math.cos(x / 130) * 20;
      ctx.lineTo(x, mountainY);
    }
    ctx.lineTo(width, height * 0.5);
    ctx.stroke();

    // 1. Draw Road Segments (from back to front using standard painters algorithm)
    const currentSegIdx = Math.floor(trackPosition.current / segmentLength) % numSegments;
    const startY = trackPosition.current;
    
    // Player exact world offsets
    const playerWorldX = playerX.current * roadWidth;
    const currentSegment = roadSegments.current[currentSegIdx];
    const playerWorldY = cameraHeight + (currentSegment ? currentSegment.world.y : 0);

    let maxy = height;
    let xOffsetAccumulator = 0;
    let segmentCurveSum = 0;

    // We build camera translation variables
    const cameraZPosition = trackPosition.current;

    // Render segments visible within camera range
    const renderLimit = 160;
    for (let i = 0; i < renderLimit; i++) {
      const idx = (currentSegIdx + i) % numSegments;
      const loopCount = Math.floor((currentSegIdx + i) / numSegments);
      const segment = roadSegments.current[idx];
      
      if (!segment) continue;

      // Cumulative track curving
      segmentCurveSum += segment.curve;
      xOffsetAccumulator += segmentCurveSum * 0.08;

      const worldZ = segment.world.z + (loopCount * trackLength);
      const projected = project(
        segment.world.x - playerWorldX + xOffsetAccumulator,
        segment.world.y - playerWorldY,
        worldZ - cameraZPosition,
        0, // scale relative to target
        0,
        0,
        width,
        height
      );

      // Skip backward segments or out of camera depth
      if (projected.y >= maxy || projected.y <= 0) continue;

      // Draw segment fields base slice
      if (i > 0) {
        const lastIdx = (currentSegIdx + i - 1) % numSegments;
        const lastLoop = Math.floor((currentSegIdx + i - 1) / numSegments);
        const lastSeg = roadSegments.current[lastIdx];
        
        const lastWorldZ = lastSeg.world.z + (lastLoop * trackLength);
        const lastProjected = project(
          lastSeg.world.x - playerWorldX + xOffsetAccumulator - (segmentCurveSum * 0.08),
          lastSeg.world.y - playerWorldY,
          lastWorldZ - cameraZPosition,
          0,
          0,
          0,
          width,
          height
        );

        if (lastProjected.y <= projected.y) continue;

        // Strip attributes alternating neon styling
        const isEven = idx % 2 === 0;
        const asphaltColor = isEven ? levelConfig.colors.asphaltEven : levelConfig.colors.asphaltOdd;
        const rumbleColor = isEven ? levelConfig.colors.rumbleEven : levelConfig.colors.rumbleOdd;
        const innerLineColor = isEven ? levelConfig.colors.lineDivider : 'transparent';
        const offroadColor = isEven ? levelConfig.colors.offroadEven : levelConfig.colors.offroadOdd;

        // Draw side landscapes
        ctx.fillStyle = offroadColor;
        ctx.beginPath();
        ctx.moveTo(0, lastProjected.y);
        ctx.lineTo(width, lastProjected.y);
        ctx.lineTo(width, projected.y);
        ctx.lineTo(0, projected.y);
        ctx.fill();

        // Draw Rumble strip lateral edges
        const w1 = lastProjected.w;
        const w2 = projected.w;
        const x1 = lastProjected.x;
        const x2 = projected.x;

        ctx.fillStyle = rumbleColor;
        ctx.beginPath();
        ctx.moveTo(x1 - w1 * 1.08, lastProjected.y);
        ctx.lineTo(x2 - w2 * 1.08, projected.y);
        ctx.lineTo(x2 - w2 * 1.0, projected.y);
        ctx.lineTo(x1 - w1 * 1.0, lastProjected.y);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(x1 + w1 * 1.0, lastProjected.y);
        ctx.lineTo(x2 + w2 * 1.0, projected.y);
        ctx.lineTo(x2 + w2 * 1.08, projected.y);
        ctx.lineTo(x1 + w1 * 1.08, lastProjected.y);
        ctx.fill();

        // Draw Main Road asphalt
        ctx.fillStyle = asphaltColor;
        ctx.beginPath();
        ctx.moveTo(x1 - w1, lastProjected.y);
        ctx.lineTo(x2 - w2, projected.y);
        ctx.lineTo(x2 + w2, projected.y);
        ctx.lineTo(x1 + w1, lastProjected.y);
        ctx.fill();

        // Draw start/finish line checkered road & gantry gate at segment index 0
        if (idx === 0) {
          // 1. Draw asphalt checkered blocks (the line itself)
          const numCheckers = 12;
          for (let c = 0; c < numCheckers; c++) {
            const laneStart1 = x1 - w1 + (w1 * 2 / numCheckers) * c;
            const laneEnd1 = x1 - w1 + (w1 * 2 / numCheckers) * (c + 1);
            const laneStart2 = x2 - w2 + (w2 * 2 / numCheckers) * c;
            const laneEnd2 = x2 - w2 + (w2 * 2 / numCheckers) * (c + 1);
            
            ctx.fillStyle = (c % 2 === 0) ? '#ffffff' : '#090d16';
            ctx.beginPath();
            ctx.moveTo(laneStart1, lastProjected.y);
            ctx.lineTo(laneStart2, projected.y);
            ctx.lineTo(laneEnd2, projected.y);
            ctx.lineTo(laneEnd1, lastProjected.y);
            ctx.fill();
          }

          // 2. Draw modern, elegant, neon-lit Arch/Gantry Gate above road
          const gantryH = w2 * 1.35; // proportional height representing real vertical distance
          const bannerThickness = gantryH * 0.32;
          
          const gantryX1 = x2 - w2 * 1.12;
          const gantryX2 = x2 + w2 * 1.12;
          const gantryY = projected.y;

          // Left pillar
          ctx.lineWidth = Math.max(1.5, w2 * 0.08);
          ctx.strokeStyle = '#475569';
          ctx.beginPath();
          ctx.moveTo(gantryX1, gantryY);
          ctx.lineTo(gantryX1, gantryY - gantryH);
          ctx.stroke();

          // Left pillar glowing neon border
          ctx.lineWidth = Math.max(0.8, w2 * 0.02);
          ctx.strokeStyle = '#06b6d4';
          ctx.beginPath();
          ctx.moveTo(gantryX1 - w2 * 0.02, gantryY);
          ctx.lineTo(gantryX1 - w2 * 0.02, gantryY - gantryH);
          ctx.stroke();

          // Right pillar
          ctx.lineWidth = Math.max(1.5, w2 * 0.08);
          ctx.strokeStyle = '#475569';
          ctx.beginPath();
          ctx.moveTo(gantryX2, gantryY);
          ctx.lineTo(gantryX2, gantryY - gantryH);
          ctx.stroke();

          // Right pillar glowing neon border
          ctx.strokeStyle = '#06b6d4';
          ctx.beginPath();
          ctx.moveTo(gantryX2 + w2 * 0.02, gantryY);
          ctx.lineTo(gantryX2 + w2 * 0.02, gantryY - gantryH);
          ctx.stroke();

          // Main horizontal cross banner
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.rect(gantryX1, gantryY - gantryH, gantryX2 - gantryX1, bannerThickness);
          ctx.fill();

          // Neon border on banner
          ctx.strokeStyle = '#06b6d4';
          ctx.lineWidth = Math.max(1, w2 * 0.035);
          ctx.strokeRect(gantryX1, gantryY - gantryH, gantryX2 - gantryX1, bannerThickness);

          // Checkered flags decorations on both left & right edges of the gantry banner!
          const flagSlots = 6;
          const slotW = (w2 * 0.28) / flagSlots;
          const flagYStart = gantryY - gantryH;

          // Left decal group
          for (let f = 0; f < flagSlots; f++) {
            const flagBlockX = gantryX1 + f * slotW;
            ctx.fillStyle = f % 2 === 0 ? '#ffffff' : '#000000';
            ctx.fillRect(flagBlockX, flagYStart + 2, slotW, bannerThickness * 0.3);
            ctx.fillStyle = f % 2 === 0 ? '#000000' : '#ffffff';
            ctx.fillRect(flagBlockX, flagYStart + bannerThickness * 0.3 + 2, slotW, bannerThickness * 0.3);
          }

          // Right decal group
          for (let f = 0; f < flagSlots; f++) {
            const flagBlockX = gantryX2 - (f + 1) * slotW;
            ctx.fillStyle = f % 2 === 0 ? '#ffffff' : '#000000';
            ctx.fillRect(flagBlockX, flagYStart + 2, slotW, bannerThickness * 0.3);
            ctx.fillStyle = f % 2 === 0 ? '#000000' : '#ffffff';
            ctx.fillRect(flagBlockX, flagYStart + bannerThickness * 0.3 + 2, slotW, bannerThickness * 0.3);
          }

          // Render centered illuminated "FINISH" word
          const fontSize = Math.max(7, Math.floor(w2 * 0.16));
          ctx.font = `bold ${fontSize}px "Inter", sans-serif`;
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          
          ctx.save();
          ctx.shadowColor = '#06b6d4';
          ctx.shadowBlur = 12;
          ctx.fillText('FINISH', x2, gantryY - gantryH + bannerThickness * 0.53);
          ctx.restore();
        }

        // Draw neon dashed dividers inner lanes
        if (innerLineColor !== 'transparent') {
          ctx.fillStyle = innerLineColor;
          // Sub-lane markers division
          const laneMarkers = [-0.5, 0, 0.5];
          laneMarkers.forEach((laneFraction) => {
            const markerW1 = w1 * 0.015;
            const markerW2 = w2 * 0.015;
            ctx.beginPath();
            ctx.moveTo(x1 + w1 * laneFraction - markerW1, lastProjected.y);
            ctx.lineTo(x2 + w2 * laneFraction - markerW2, projected.y);
            ctx.lineTo(x2 + w2 * laneFraction + markerW2, projected.y);
            ctx.lineTo(x1 + w1 * laneFraction + markerW1, lastProjected.y);
            ctx.fill();
          });
        }

        // Draw Neon scenery structures on edges
        if (segment.scenery && lastProjected.y > projected.y) {
          const scen = segment.scenery;
          const objectX = x2 + (w2 * scen.xOffset);
          const size = w2 * 0.15; // perspective scale

          ctx.fillStyle = scen.color;
          ctx.save();
          ctx.shadowBlur = 15;
          ctx.shadowColor = scen.color;

          if (scen.type === 'lamp') {
            // Draw holographic glowing highway beam post
            ctx.fillRect(objectX - size * 0.1, projected.y - size * 2.5, size * 0.2, size * 2.5);
            ctx.beginPath();
            ctx.arc(objectX, projected.y - size * 2.5, size * 0.4, 0, Math.PI, true);
            ctx.fill();
          } else if (scen.type === 'cone') {
            // Draw speed wedge obstacle bar
            ctx.beginPath();
            ctx.moveTo(objectX - size * 0.4, projected.y);
            ctx.lineTo(objectX, projected.y - size * 1.1);
            ctx.lineTo(objectX + size * 0.4, projected.y);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // Draw Dynamic Level Obstacles and Hazards
        if (segment.obstacles && lastProjected.y > projected.y) {
          segment.obstacles.forEach((obs) => {
            const objectX = x2 + (w2 * obs.lane);
            const size = w2 * obs.width; // perspective scale index based on its custom width
            const y = projected.y;

            ctx.save();
            // Neon glowing aura
            ctx.shadowBlur = obs.hit ? 4 : 12;
            ctx.shadowColor = obs.color;

            // Simple vector geometries for each hazard type
            if (obs.type === 'cone') {
              // Traffic cone with hazard stripes
              ctx.fillStyle = obs.hit ? 'rgba(245, 158, 11, 0.4)' : '#f59e0b';
              ctx.beginPath();
              if (obs.hit) {
                // Smashed/knocked over cone drawing
                ctx.moveTo(objectX - size * 0.5, y);
                ctx.lineTo(objectX + size * 0.4, y - size * 0.2);
                ctx.lineTo(objectX - size * 0.2, y - size * 0.3);
              } else {
                ctx.moveTo(objectX - size * 0.4, y);
                ctx.lineTo(objectX, y - size * 1.1);
                ctx.lineTo(objectX + size * 0.4, y);
              }
              ctx.closePath();
              ctx.fill();

              // Reflective white chevron lines
              if (!obs.hit) {
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(objectX - size * 0.2, y - size * 0.45);
                ctx.lineTo(objectX, y - size * 0.7);
                ctx.lineTo(objectX + size * 0.2, y - size * 0.45);
                ctx.lineTo(objectX + size * 0.15, y - size * 0.35);
                ctx.lineTo(objectX - size * 0.15, y - size * 0.35);
                ctx.closePath();
                ctx.fill();
              }
            } else if (obs.type === 'barrier') {
              // Neon construction hurdle/barrier
              ctx.fillStyle = obs.hit ? '#334155' : '#1e293b';
              ctx.strokeStyle = obs.color;
              ctx.lineWidth = Math.max(1.5, size * 0.08);

              // Two thin posts
              ctx.fillRect(objectX - size * 0.3, y - size * 0.7, size * 0.08, size * 0.7);
              ctx.fillRect(objectX + size * 0.22, y - size * 0.7, size * 0.08, size * 0.7);

              // Horizontal board panel
              ctx.fillStyle = obs.hit ? 'rgba(30, 41, 59, 0.4)' : '#0f172a';
              ctx.fillRect(objectX - size * 0.5, y - size * 0.65, size, size * 0.35);
              ctx.strokeRect(objectX - size * 0.5, y - size * 0.65, size, size * 0.35);

              // Hazard stripes on board
              if (!obs.hit) {
                ctx.fillStyle = obs.color;
                for (let s = 0; s < 4; s++) {
                  ctx.beginPath();
                  ctx.moveTo(objectX - size * 0.45 + s * size * 0.25, y - size * 0.65);
                  ctx.lineTo(objectX - size * 0.3 + s * size * 0.25, y - size * 0.65);
                  ctx.lineTo(objectX - size * 0.45 + s * size * 0.25, y - size * 0.3);
                  ctx.lineTo(objectX - size * 0.6 + s * size * 0.25, y - size * 0.3);
                  ctx.closePath();
                  ctx.fill();
                }
              }
            } else if (obs.type === 'oil_spill') {
              // Slick glossy black/deep violet puddle
              ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
              ctx.strokeStyle = '#06b6d4';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.ellipse(objectX, y, size * 0.7, size * 0.18, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              // Extra fluorescent blue swirls inside
              ctx.strokeStyle = 'rgba(236, 72, 153, 0.6)';
              ctx.beginPath();
              ctx.ellipse(objectX + size * 0.1, y, size * 0.4, size * 0.08, 0, 0, Math.PI * 2);
              ctx.stroke();
            } else if (obs.type === 'broken_car') {
              // Stalled vehicle trunk view, hazards blinking
              const isBlinking = Math.floor(Date.now() / 250) % 2 === 0;
              ctx.fillStyle = obs.hit ? '#1e293b' : '#0f172a';
              ctx.strokeStyle = obs.hit ? '#475569' : '#f43f5e';
              ctx.lineWidth = 2;

              // Car chassis box
              ctx.fillRect(objectX - size * 0.5, y - size * 0.52, size, size * 0.48);
              ctx.strokeRect(objectX - size * 0.5, y - size * 0.52, size, size * 0.48);

              // Roof and glass
              ctx.fillStyle = 'rgba(100, 116, 139, 0.7)';
              ctx.beginPath();
              ctx.moveTo(objectX - size * 0.35, y - size * 0.52);
              ctx.lineTo(objectX - size * 0.2, y - size * 0.85);
              ctx.lineTo(objectX + size * 0.2, y - size * 0.85);
              ctx.lineTo(objectX + size * 0.35, y - size * 0.52);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();

              // Orange hazards flares blinking
              if (!obs.hit && isBlinking) {
                ctx.fillStyle = '#eab308';
                ctx.shadowColor = '#eab308';
                ctx.shadowBlur = 12;
                ctx.beginPath();
                ctx.arc(objectX - size * 0.4, y - size * 0.4, size * 0.08, 0, Math.PI * 2);
                ctx.arc(objectX + size * 0.4, y - size * 0.4, size * 0.08, 0, Math.PI * 2);
                ctx.fill();
              }
            } else if (obs.type === 'rock') {
              // Jagged golden-brown boulder
              ctx.fillStyle = obs.hit ? '#475569' : '#854d0e';
              ctx.strokeStyle = obs.color;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(objectX - size * 0.4, y);
              ctx.lineTo(objectX - size * 0.5, y - size * 0.3);
              ctx.lineTo(objectX - size * 0.2, y - size * 0.72);
              ctx.lineTo(objectX + size * 0.2, y - size * 0.65);
              ctx.lineTo(objectX + size * 0.45, y - size * 0.25);
              ctx.lineTo(objectX + size * 0.35, y);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();

              // Boulder shaded cracks count
              if (!obs.hit) {
                ctx.strokeStyle = 'rgba(254, 240, 138, 0.6)';
                ctx.beginPath();
                ctx.moveTo(objectX - size * 0.1, y - size * 0.65);
                ctx.lineTo(objectX + size * 0.1, y - size * 0.2);
                ctx.lineTo(objectX - size * 0.2, y);
                ctx.stroke();
              }
            } else if (obs.type === 'roadblock') {
              // Heavy glow sand barrier block
              ctx.fillStyle = obs.hit ? '#334155' : '#3f3f46';
              ctx.strokeStyle = obs.color;
              ctx.lineWidth = 2.5;

              // Trapezoidal heavy footing
              ctx.beginPath();
              ctx.moveTo(objectX - size * 0.5, y);
              ctx.lineTo(objectX - size * 0.35, y - size * 0.65);
              ctx.lineTo(objectX + size * 0.35, y - size * 0.65);
              ctx.lineTo(objectX + size * 0.5, y);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();

              // Reflective yellow diagonal warnings stripes
              if (!obs.hit) {
                ctx.fillStyle = '#eab308';
                for (let j = -1; j <= 1; j++) {
                  ctx.beginPath();
                  ctx.moveTo(objectX + j * size * 0.25 - size * 0.08, y - size * 0.55);
                  ctx.lineTo(objectX + j * size * 0.25 + size * 0.08, y - size * 0.55);
                  ctx.lineTo(objectX + j * size * 0.25 - size * 0.02, y - size * 0.1);
                  ctx.lineTo(objectX + j * size * 0.25 - size * 0.18, y - size * 0.1);
                  ctx.closePath();
                  ctx.fill();
                }
              }
            }

            ctx.restore();
          });
        }

        // Draw Dynamic Support Recovery Items
        if (segment.supportItems && lastProjected.y > projected.y) {
          segment.supportItems.forEach((item) => {
            // Only draw if not collected, OR if in pickup animation
            const isAnimating = item.collected && item.pickupAnim !== undefined && item.pickupAnim > 0;
            if (item.collected && !isAnimating) return;
            
            const alpha = isAnimating ? item.pickupAnim! : 1.0;
            const animOffset = isAnimating ? (1.0 - item.pickupAnim!) * 80 * (w2 / 400) : 0;
            const size = w2 * item.width * (isAnimating ? item.pickupAnim! : 1.0);
            const objectX = x2 + (w2 * item.lane);
            const y = projected.y - animOffset;
            
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.shadowBlur = 14 + Math.sin(Date.now() / 100) * 4;
            ctx.shadowColor = item.color;
            ctx.strokeStyle = item.color;
            ctx.lineWidth = Math.max(1.8, size * 0.08);
            
            // Draw a high-tech glowing 3D-angled support container box
            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            
            // Box base coordinates
            const bx = objectX - size * 0.5;
            const by = y - size * 0.9;
            const bw = size;
            const bh = size * 0.9;
            
            // Draw a stylish chamfered box (cyberpunk container)
            ctx.beginPath();
            ctx.moveTo(bx + bw * 0.15, by);
            ctx.lineTo(bx + bw * 0.85, by);
            ctx.lineTo(bx + bw, by + bh * 0.2);
            ctx.lineTo(bx + bw, by + bh);
            ctx.lineTo(bx, by + bh);
            ctx.lineTo(bx, by + bh * 0.2);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            
            // Draw container lid / top lining
            ctx.fillStyle = item.color;
            ctx.beginPath();
            ctx.moveTo(bx, by + bh * 0.2);
            ctx.lineTo(bx + bw * 0.15, by);
            ctx.lineTo(bx + bw * 0.85, by);
            ctx.lineTo(bx + bw, by + bh * 0.2);
            ctx.closePath();
            ctx.fill();
            
            // Inside logo symbol
            ctx.save();
            ctx.strokeStyle = '#ffffff';
            ctx.shadowColor = '#ffffff';
            ctx.shadowBlur = 5;
            
            if (item.type === 'petrol') {
              // Fuel flame or lightning bolt
              ctx.fillStyle = '#22d3ee'; // bright cyan
              ctx.strokeStyle = '#22d3ee';
              ctx.lineWidth = Math.max(1.2, size * 0.04);
              ctx.beginPath();
              ctx.moveTo(objectX - size * 0.1, by + bh * 0.35);
              ctx.lineTo(objectX + size * 0.15, by + bh * 0.35);
              ctx.lineTo(objectX - size * 0.12, by + bh * 0.6);
              ctx.lineTo(objectX + size * 0.12, by + bh * 0.6);
              ctx.lineTo(objectX - size * 0.18, by + bh * 0.85);
              ctx.lineTo(objectX + size * 0.18, by + bh * 0.5);
              ctx.lineTo(objectX, by + bh * 0.5);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else if (item.type === 'first_aid') {
              // Classic medical cross
              ctx.fillStyle = '#34d399'; // smooth green
              ctx.strokeStyle = '#34d399';
              const cw = size * 0.28;
              const ch = size * 0.08;
              ctx.fillRect(objectX - cw * 0.5, by + bh * 0.55 - ch * 0.5, cw, ch);
              ctx.fillRect(objectX - ch * 0.5, by + bh * 0.55 - cw * 0.5, ch, cw);
            } else {
              // Mechanic repair shield or wrench
              ctx.fillStyle = '#c084fc'; // light purple
              ctx.strokeStyle = '#c084fc';
              ctx.lineWidth = Math.max(1.5, size * 0.06);
              
              // Draw a glowing shield/gear logo
              ctx.beginPath();
              ctx.arc(objectX, by + bh * 0.52, size * 0.16, 0, Math.PI * 2);
              ctx.stroke();
              
              ctx.beginPath();
              ctx.moveTo(objectX - size * 0.06, by + bh * 0.34);
              ctx.lineTo(objectX + size * 0.06, by + bh * 0.34);
              ctx.lineTo(objectX + size * 0.06, by + bh * 0.7);
              ctx.lineTo(objectX - size * 0.06, by + bh * 0.7);
              ctx.closePath();
              ctx.fill();
            }
            
            ctx.restore();
            ctx.restore();
          });
        }
      }

      maxy = projected.y;
    }

    // 2. Draw Computer Opponents (Painters order)
    opponents.current.forEach((opp) => {
      const idx = Math.floor(opp.segmentIndex) % numSegments;
      // Is opponent index visible in camera loop?
      const visibleRange = 100;
      let relativeSeg = idx - currentSegIdx;
      if (relativeSeg < -numSegments / 2) relativeSeg += numSegments;
      if (relativeSeg > numSegments / 2) relativeSeg -= numSegments;

      if (relativeSeg > 0 && relativeSeg < visibleRange) {
        // Find screen projected placement
        let curveSum = 0;
        let xOffset = 0;
        for (let s = 1; s <= relativeSeg; s++) {
          const checkIdx = (currentSegIdx + s) % numSegments;
          const seg = roadSegments.current[checkIdx];
          if (seg) curveSum += seg.curve;
          xOffset += curveSum * 0.08;
        }

        const segment = roadSegments.current[idx];
        if (segment) {
          const pZ = relativeSeg * segmentLength;
          const projected = project(
            opp.lane * roadWidth + segment.world.x - playerWorldX + xOffset,
            segment.world.y - playerWorldY,
            pZ - (startY % segmentLength),
            0,
            0,
            0,
            width,
            height
          );

          if (projected.y > 0 && projected.y < height) {
            drawOpponentCar(ctx, projected.x, projected.y, projected.w * 0.42, opp.color);
          }
        }
      }
    });

    // 3. Render Wind Speed Motion lines (Speed warp HUD fx / Motion blur)
    // Motion lines and visual streaks have been completely removed for a clean visual experience at all speeds.

    // 4. Render active particles (exhaust fire, tire drifting smoke)
    particles.current.forEach((p) => {
      // Map world/screen spaces based on relative coordinate offsets
      ctx.fillStyle = p.color;
      ctx.beginPath();
      // Translate screen space coordinate offsets
      const screenX = width / 2 + p.x;
      const screenY = height - 100 - p.y;
      
      if (p.type === 'smoke') {
        ctx.globalAlpha = Math.max(1 - (p.life / p.maxLife), 0);
        ctx.arc(screenX, screenY, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
      } else {
        // High speed sparks
        ctx.arc(screenX, screenY, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // 5. Draw Player Sports Supercar
    // Position fixed structurally near the bottom
    const pCarX = width / 2;
    const pCarY = height - 100;
    const pCarWidth = 240; // beautiful digital sport chassis sizing

    // Is turning/steering active? Use keys Pressed to tilt carcass body!
    let turnTilt = 0;
    if (keysPressed.current['ArrowLeft'] || keysPressed.current['a'] || keysPressed.current['A']) turnTilt = -1;
    if (keysPressed.current['ArrowRight'] || keysPressed.current['d'] || keysPressed.current['D']) turnTilt = 1;

    // Check braking trigger lights
    const isBraking = keysPressed.current['ArrowDown'] || keysPressed.current['s'] || keysPressed.current['S'];

    drawPlayerCar(ctx, pCarX, pCarY, pCarWidth, turnTilt, isBraking);

    ctx.restore();
  };

  // Helper drawing of player vehicle
  const drawPlayerCar = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    tilt: number, // -1 (left), 0 (none), 1 (right)
    brakes: boolean
  ) => {
    const h = w * 0.42;

    ctx.save();
    ctx.translate(cx, cy);

    // Apply soft car body tilt rumble bounce
    const bounceOffset = Math.sin(Date.now() * 0.18) * (speed.current / 90);
    ctx.translate(0, bounceOffset);

    // Under-glow hologram shadow
    ctx.fillStyle = tilt < 0 ? 'rgba(236, 72, 115, 0.4)' : tilt > 0 ? 'rgba(6, 182, 212, 0.4)' : 'rgba(59, 130, 246, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.85, w * 0.48, h * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wheels tire profiles
    ctx.fillStyle = '#0f172a';
    // Back tyres
    ctx.fillRect(-w * 0.46, h * 0.35, w * 0.12, h * 0.55);
    ctx.fillRect(w * 0.34, h * 0.35, w * 0.12, h * 0.55);

    // Main sports car aerodynamic chassis
    ctx.fillStyle = '#1e1b4b'; // Deep cosmic metallic purple
    ctx.strokeStyle = '#22d3ee'; // luminous cyan stroke line borders
    ctx.lineWidth = 2.5;

    ctx.shadowBlur = 10;
    ctx.shadowColor = '#06b6d4';

    ctx.beginPath();
    if (tilt < 0) {
      // Drifting leftwards frame shifts
      ctx.moveTo(-w * 0.4, h * 0.8);
      ctx.lineTo(-w * 0.38, h * 0.2);
      ctx.lineTo(-w * 0.1, -h * 0.05);
      ctx.lineTo(w * 0.15, -h * 0.05);
      ctx.lineTo(w * 0.36, h * 0.25);
      ctx.lineTo(w * 0.38, h * 0.82);
    } else if (tilt > 0) {
      // Drifting rightwards frame shifts
      ctx.moveTo(-w * 0.38, h * 0.82);
      ctx.lineTo(-w * 0.36, h * 0.25);
      ctx.lineTo(-w * 0.15, -h * 0.05);
      ctx.lineTo(w * 0.1, -h * 0.05);
      ctx.lineTo(w * 0.38, h * 0.2);
      ctx.lineTo(w * 0.4, h * 0.8);
    } else {
      // Sleek symmetrical straight view
      ctx.moveTo(-w * 0.4, h * 0.8);
      ctx.lineTo(-w * 0.36, h * 0.22);
      ctx.lineTo(-w * 0.15, -h * 0.05);
      ctx.lineTo(w * 0.15, -h * 0.05);
      ctx.lineTo(w * 0.36, h * 0.22);
      ctx.lineTo(w * 0.4, h * 0.8);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cyber cockpit/glass windscreen
    ctx.fillStyle = 'rgba(6, 182, 212, 0.8)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.22, h * 0.3);
    ctx.lineTo(-w * 0.12, h * 0.08);
    ctx.lineTo(w * 0.12, h * 0.08);
    ctx.lineTo(w * 0.22, h * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Animated electronic cooling vents
    ctx.fillStyle = '#020617';
    ctx.fillRect(-w * 0.15, h * 0.45, w * 0.3, h * 0.12);

    // Glowing Neon tail spoiler plate
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#ec4899'; // Bright pink highlight spoiler
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-w * 0.44, h * 0.72);
    ctx.lineTo(-w * 0.44, h * 0.6);
    ctx.lineTo(w * 0.44, h * 0.6);
    ctx.lineTo(w * 0.44, h * 0.72);
    ctx.stroke();

    // Hot glowing exhaust heat pipes
    const exhaustBright = (speed.current / maxVelocity) * 12 + 2;
    ctx.fillStyle = speed.current > 50 ? '#ff0055' : '#1e1b4b';
    ctx.shadowColor = '#ff0055';
    ctx.shadowBlur = exhaustBright;
    ctx.fillRect(-w * 0.14, h * 0.76, w * 0.06, h * 0.1);
    ctx.fillRect(w * 0.08, h * 0.76, w * 0.06, h * 0.1);

    // LED brake tail lights and license plates
    ctx.shadowBlur = brakes ? 24 : 6;
    ctx.shadowColor = '#e11d48';
    ctx.fillStyle = brakes ? '#ff0044' : '#ba1a3a'; // glowing bright on brakes!
    
    // Left brake light
    ctx.fillRect(-w * 0.36, h * 0.64, w * 0.1, h * 0.08);
    // Right brake light
    ctx.fillRect(w * 0.26, h * 0.64, w * 0.1, h * 0.08);

    // Cyber sports license frame
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#020617';
    ctx.fillRect(-w * 0.08, h * 0.64, w * 0.16, h * 0.09);
    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SPEED', 0, h * 0.71);

    ctx.restore();
  };

  // Helper drawing of CPU opponent vehicles
  const drawOpponentCar = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    color: string
  ) => {
    const h = w * 0.42;

    ctx.save();
    ctx.translate(cx, cy);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.85, w * 0.48, h * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wheels
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-w * 0.46, h * 0.35, w * 0.12, h * 0.55);
    ctx.fillRect(w * 0.34, h * 0.35, w * 0.12, h * 0.55);

    // Chassis
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = color; // highlight glowing colored borders
    ctx.lineWidth = 2.0;
    ctx.shadowBlur = 6;
    ctx.shadowColor = color;

    ctx.beginPath();
    ctx.moveTo(-w * 0.4, h * 0.8);
    ctx.lineTo(-w * 0.36, h * 0.22);
    ctx.lineTo(-w * 0.15, -h * 0.05);
    ctx.lineTo(w * 0.15, -h * 0.05);
    ctx.lineTo(w * 0.36, h * 0.22);
    ctx.lineTo(w * 0.4, h * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rear Windshield
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.22, h * 0.3);
    ctx.lineTo(-w * 0.12, h * 0.08);
    ctx.lineTo(w * 0.12, h * 0.08);
    ctx.lineTo(w * 0.22, h * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red running tail light LEDs
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(-w * 0.36, h * 0.64, w * 0.09, h * 0.08);
    ctx.fillRect(w * 0.27, h * 0.64, w * 0.09, h * 0.08);

    ctx.restore();
  };

  // Standard timer formatter helper (mm:ss.SS)
  const formatTimer = (ms: number) => {
    const min = Math.floor(ms / 60000);
    const sec = Math.floor((ms % 60000) / 1000);
    const centi = Math.floor((ms % 1000) / 10);
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}.${centi.toString().padStart(2, '0')}`;
  };

  return (
    <div className="relative w-full h-[620px] bg-slate-950 rounded-3xl overflow-hidden border border-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.8)] select-none">
      
      {/* 2D Canvas Target */}
      <div ref={containerRef} className="w-full h-full relative cursor-none">
        <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" />
      </div>

      {/* Cyber Countdown Overlays */}
      {hudMessage && (
        <div className="absolute inset-x-0 top-1/3 flex items-center justify-center z-20 pointer-events-none">
          <div className="bg-slate-950/85 border border-cyan-500/30 shadow-[0_0_30px_rgba(6,182,212,0.4)] backdrop-blur-md px-10 py-5 rounded-3xl animate-bounce">
            <h1 className="font-sans font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-pink-400 to-blue-400 text-5xl md:text-7xl uppercase">
              {hudMessage}
            </h1>
          </div>
        </div>
      )}

      {/* Futuristic Fighter-Jet Style Gaming HUD Overlay */}
      <div className="absolute inset-x-0 bottom-0 top-0 p-6 z-10 flex flex-col justify-between pointer-events-none select-none font-mono">
        
        {/* Top HUD Row: Laps counter, Shield stability, Control cockpit, Checkpoint countdown & Elapsed timer */}
        <div className="flex justify-between items-start w-full">
          
          {/* Top Left Stack: Laps Tracker & Distance Tracker */}
          <div className="flex flex-col gap-2 items-start pointer-events-auto">
            {/* Lap info panel */}
            <div className="bg-slate-900/95 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-slate-800 flex items-center space-x-2.5 shadow-lg select-none">
              <div className="p-1 rounded-lg bg-cyan-500/10 text-cyan-400">
                <Flag className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[8px] text-slate-500 tracking-wider uppercase font-bold leading-none">LAPS</p>
                <h4 className="text-xs font-black text-cyan-300 mt-0.5">
                  {currentLap} <span className="text-slate-600 text-[9px]">/ {settings.laps}</span>
                </h4>
              </div>
              <div className="border-l border-slate-800 pl-2 ml-2 flex flex-col">
                <p className="text-[8px] text-slate-500 tracking-wider uppercase font-bold leading-none">REMAINING</p>
                <h4 className="text-xs font-black text-slate-400 mt-0.5">
                  {Math.max(0, settings.laps - currentLap)}
                </h4>
              </div>
            </div>

            {/* Distance Tracker Panel */}
            <div className="bg-slate-900/95 backdrop-blur-md px-3.5 py-2 rounded-xl border border-slate-800 shadow-lg flex flex-col space-y-1 w-[220px] select-none">
              <div className="flex items-center space-x-2">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                <p className="text-[8px] text-slate-400 tracking-widest uppercase font-mono">Distance Tracker</p>
              </div>
              <h4 className="text-xs font-black text-white leading-tight">
                {(currentDistance / 1000).toFixed(1)} / {(settings.laps * 2.0).toFixed(1)} <span className="text-[9px] text-slate-400 font-semibold">KM</span>
              </h4>
              <div className="text-[7.5px] font-mono text-cyan-400 uppercase tracking-wider flex justify-between border-t border-slate-800/80 pt-1">
                <span>Rem: {Math.max(0, (settings.laps * 2.0) - (currentDistance / 1000)).toFixed(1)} KM</span>
                <span className="text-slate-500">|</span>
                <span>Lap: {lapProgress}%</span>
              </div>
            </div>
          </div>

          {/* Top Center: Reset, Home, lapProgress, and vehicle shield status */}
          <div className="flex flex-col gap-2 items-center justify-center flex-grow mx-4 pointer-events-auto">
            {/* Buttons Row */}
            <div className="bg-slate-900/95 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-slate-800/80 flex items-center space-x-2.5 shadow-[0_0_20px_rgba(0,0,0,0.5)]">
              <button
                onClick={restartRace}
                id="btn-hud-restart"
                className="px-3 py-1 rounded-lg bg-cyan-950/70 hover:bg-cyan-900/90 border border-cyan-500/20 text-cyan-400 text-[10px] font-mono font-bold tracking-widest flex items-center gap-1 cursor-pointer transition-all hover:scale-105 active:scale-95"
              >
                <RefreshCw className="h-3 w-3" />
                RESTART
              </button>
              <button
                onClick={() => {
                  gameAudio.playCountdownBeep(true);
                  onBackToMenu?.();
                }}
                id="btn-hud-back"
                className="px-3 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white text-[10px] font-mono tracking-widest flex items-center gap-1 cursor-pointer transition-all hover:scale-105 active:scale-95"
              >
                <Home className="h-3 w-3" />
                HOME
              </button>
            </div>

            {/* Active Level identification HUD badge */}
            <div className="bg-slate-900/95 backdrop-blur-md px-3.5 py-1 rounded-full border border-pink-500/30 flex items-center space-x-1.5 shadow-[0_0_15px_rgba(236,72,153,0.15)] animate-pulse select-none">
              <span className="h-1.5 w-1.5 rounded-full bg-pink-500 animate-ping" />
              <p className="text-[9px] text-pink-400 font-extrabold tracking-widest uppercase">
                STAGE {levelConfig.id}: {levelConfig.name}
              </p>
            </div>

            {/* Shield and Lap Progress status flexbar */}
            <div className="flex items-center gap-2">
              {/* Lap Progress tracker panel */}
              <div className="bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-800 flex items-center space-x-2 shadow-lg">
                <div className="p-1 rounded-lg bg-emerald-500/10 text-emerald-400">
                  <Activity className="h-3 w-3 animate-pulse" />
                </div>
                <div>
                  <p className="text-[7px] text-slate-500 tracking-wider uppercase font-bold leading-none">PROGRESS</p>
                  <span className="text-xs font-black text-emerald-300">
                    {lapProgress}%
                  </span>
                </div>
              </div>

              {/* Vehicle Shield indicator panel */}
              <div className="bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-800 flex items-center space-x-2 shadow-lg">
                <div className={`p-1 rounded-lg ${
                  shieldState === 3 ? 'bg-emerald-500/10 text-emerald-400' : shieldState === 2 ? 'bg-amber-500/10 text-amber-400' : 'bg-rose-500/10 text-rose-500 animate-pulse'
                }`}>
                  <Shield className="h-3 w-3" />
                </div>
                <div>
                  <p className="text-[7px] text-slate-500 tracking-wider uppercase font-bold leading-none">SHIELD</p>
                  <span className={`text-xs font-black ${
                    shieldState === 3 ? 'text-emerald-400' : shieldState === 2 ? 'text-amber-400' : 'text-rose-500 animate-pulse'
                  }`}>
                    {shieldState === 3 ? '100%' : shieldState === 2 ? '66%' : '33%'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Top Right Stack: Race Time & Speedometer / Velocity */}
          <div className="flex flex-col gap-2 items-end pointer-events-auto">
            {/* Race Time Stop watch */}
            <div className="bg-slate-900/95 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-slate-800 text-right flex items-center space-x-2.5 shadow-lg select-none">
              <div className="p-1 rounded-lg bg-pink-500/10 text-pink-500">
                <Clock className="h-4 w-4" />
              </div>
              <div className="text-left">
                <p className="text-[8px] text-slate-500 tracking-wider uppercase font-bold leading-none">RACE TIME</p>
                <h4 className="text-xs font-black text-pink-400 mt-0.5">
                  {formatTimer(raceTime)}
                </h4>
              </div>
            </div>

            {/* Speedometer dial / Velocity display */}
            <div className="bg-slate-900/95 backdrop-blur-md px-3.5 py-2 rounded-xl border border-slate-700/80 flex items-center space-x-3.5 shadow-lg border-l-4 border-l-cyan-500 w-[220px] justify-between select-none">
              {/* Compact SVG Speed Dial */}
              <div className="relative w-11 h-11 flex items-center justify-center flex-shrink-0">
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="22"
                    cy="22"
                    r="18"
                    className="stroke-slate-800"
                    strokeWidth="3"
                    fill="transparent"
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r="18"
                    className="stroke-cyan-400 transition-all duration-75"
                    strokeWidth="3"
                    fill="transparent"
                    strokeDasharray={`${2 * Math.PI * 18}`}
                    strokeDashoffset={`${2 * Math.PI * 18 * (1 - Math.min(speed.current / maxVelocity, 1.0))}`}
                    strokeLinecap="round"
                    style={{
                      filter: 'drop-shadow(0 0 3px #06b6d4)',
                    }}
                  />
                </svg>
                {/* Needle pointer */}
                <div 
                  className="absolute w-0.5 h-5.5 origin-bottom bottom-1/2 left-[21.5px] transition-transform duration-75 ease-out"
                  style={{
                    transform: `rotate(${Math.min(speed.current / maxVelocity, 1.0) * 240 - 120}deg)`,
                    background: 'linear-gradient(to top, #ec4899, #f43f5e)',
                    borderRadius: '9999px',
                    boxShadow: '0 0 3px #f43f5e',
                  }}
                />
                <div className="absolute w-1.5 h-1.5 rounded-full bg-slate-900 border border-slate-700 shadow-md" />
              </div>

              <div className="text-right flex-grow">
                <label className="text-[8px] text-slate-500 tracking-[0.2em] font-bold block uppercase leading-none mb-1">VELOCITY</label>
                <div className="flex items-baseline justify-end space-x-0.5">
                  <span className="text-lg font-black font-sans text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400 drop-shadow-[0_0_6px_rgba(34,211,238,0.35)]">
                    {currentSpeedKmh}
                  </span>
                  <span className="text-[9px] text-slate-400 font-bold">KM/H</span>
                </div>
                
                {/* Horizontal LED meter */}
                <div className="flex space-x-0.5 mt-1 justify-end w-full">
                  {[1, 2, 3, 4, 5, 6, 7].map((bar) => {
                    const limit = (bar / 7) * maxVelocity;
                    const isActive = speed.current >= limit;
                    return (
                      <div
                        key={bar}
                        className={`h-1 w-2 rounded-sm transition-colors duration-100 ${
                          isActive 
                            ? bar > 5 
                              ? 'bg-rose-500 shadow-[0_0_4px_rgba(244,63,94,0.8)]' 
                              : 'bg-cyan-400 shadow-[0_0_4px_rgba(34,211,238,0.8)]'
                            : 'bg-slate-800'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* Mid Screen Obstacle alert dashboard */}
        <div className="flex justify-center flex-grow items-center">
          {/* Warn alert display indicators if opponent is approaching very closely */}
          {opponents.current.some(o => {
            const playerSeg = Math.floor(trackPosition.current / segmentLength) % numSegments;
            const dist = o.segmentIndex - playerSeg;
            return dist > 0 && dist < 12;
          }) && (
            <div className="bg-amber-500/90 text-slate-950 font-bold px-4 py-1.5 rounded-xl border border-amber-400 flex items-center gap-2 text-xs uppercase animate-pulse">
              <AlertTriangle className="h-4 w-4" />
              OBSTACLE AHEAD // DODGE INCOMING CARS!
            </div>
          )}
        </div>

        {/* Bottom HUD Row: Steering & Brake & Acceleration Virtual Buttons */}
        <div className="flex justify-between items-end w-full mt-auto">
          {/* Bottom Left: Steering D-Pad */}
          <div className="flex items-center space-x-3 pointer-events-auto select-none">
            {/* STEER LEFT BUTTON */}
            <button
              {...bindControl('ArrowLeft', setIsLeftAct)}
              id="btn-ctrl-left"
              className={`w-14 h-14 md:w-16 md:h-16 rounded-2xl flex flex-col items-center justify-center border-2 transition-all duration-150 transform hover:scale-105 active:scale-95 cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] outline-none select-none touch-none ${
                isLeftAct 
                  ? 'bg-cyan-500/35 border-cyan-400 text-white shadow-[0_0_15px_rgba(34,211,238,0.6)] scale-95' 
                  : 'bg-slate-900/85 hover:bg-slate-800 border-slate-700/80 text-slate-400 hover:text-cyan-400'
              }`}
            >
              <ChevronLeft className="h-6 w-6 md:h-7 md:w-7" />
              <span className="text-[7.5px] font-bold tracking-wider mt-0.5 uppercase leading-none">STEER L</span>
            </button>

            {/* STEER RIGHT BUTTON */}
            <button
              {...bindControl('ArrowRight', setIsRightAct)}
              id="btn-ctrl-right"
              className={`w-14 h-14 md:w-16 md:h-16 rounded-2xl flex flex-col items-center justify-center border-2 transition-all duration-150 transform hover:scale-105 active:scale-95 cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] outline-none select-none touch-none ${
                isRightAct 
                  ? 'bg-cyan-500/35 border-cyan-400 text-white shadow-[0_0_15px_rgba(34,211,238,0.6)] scale-95' 
                  : 'bg-slate-900/85 hover:bg-slate-800 border-slate-700/80 text-slate-400 hover:text-cyan-400'
              }`}
            >
              <ChevronRight className="h-6 w-6 md:h-7 md:w-7" />
              <span className="text-[7.5px] font-bold tracking-wider mt-0.5 uppercase leading-none">STEER R</span>
            </button>
          </div>

          {/* Drive Matrix Keypad in the Center */}
          <div className="hidden lg:flex flex-col items-center bg-slate-900/60 backdrop-blur-sm px-6 py-2 rounded-xl border border-slate-800/80">
            <p className="text-[9px] text-slate-400 uppercase tracking-widest leading-none">DRIVE MATRIX KEYPAD</p>
            <div className="mt-1 flex gap-1 items-center font-bold text-slate-300 font-mono">
              <span className="px-1.5 py-0.5 rounded bg-slate-950 text-[10px]">SPACE BAR</span>
              <span className="text-slate-600 text-[10px]">|</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-950 text-[10px]">◀ LEFT</span>
              <span className="text-slate-600 text-[10px]">|</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-950 text-[10px]">▶ RIGHT</span>
              <span className="text-slate-600 text-[10px]">|</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-950 text-[10px]">▼ DOWN</span>
            </div>
          </div>

          {/* Bottom Right: Brake & Power */}
          <div className="flex items-center space-x-3 pointer-events-auto select-none">
            {/* BRAKE BUTTON */}
            <button
              {...bindControl('ArrowDown', setIsBrakeAct)}
              id="btn-ctrl-brake"
              className={`w-14 h-14 md:w-16 md:h-16 rounded-2xl flex flex-col items-center justify-center border-2 transition-all duration-150 transform hover:scale-105 active:scale-95 cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] outline-none select-none touch-none ${
                isBrakeAct 
                  ? 'bg-rose-500/35 border-rose-400 text-white shadow-[0_0_15px_rgba(244,63,94,0.6)] scale-95' 
                  : 'bg-slate-900/85 hover:bg-slate-800 border-slate-700/80 text-slate-400 hover:text-rose-400'
              }`}
            >
              <span className="text-xs font-black tracking-tighter leading-none">S</span>
              <span className="text-[7.5px] font-bold tracking-wider mt-1 uppercase leading-none">BRAKE</span>
            </button>

            {/* ACCELERATE BUTTON */}
            <button
              {...bindControl(' ', setIsAccelAct)}
              id="btn-ctrl-accel"
              className={`w-20 h-14 md:w-24 md:h-16 rounded-2xl flex flex-col items-center justify-center border-2 transition-all duration-150 transform hover:scale-105 cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.5)] outline-none select-none touch-none ${
                isAccelAct 
                  ? 'bg-emerald-500/35 border-emerald-400 text-white shadow-[0_0_15px_rgba(16,185,129,0.6)] scale-95' 
                  : 'bg-slate-900/85 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-emerald-400'
              }`}
            >
              <Zap className={`h-5 w-5 md:h-6 md:w-6 ${isAccelAct ? 'animate-pulse text-emerald-400' : 'text-slate-400'}`} />
              <span className="text-[7.5px] font-bold tracking-wider mt-1 uppercase leading-none">ACCELERATE</span>
            </button>
          </div>

        </div>
      </div>

      {/* Stage Briefing Introduction Overlay */}
      {showIntro && (
        <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-md z-30 flex flex-col items-center justify-center p-6 text-center select-none font-sans">
          {/* Cyber grid lines decor */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b08_1px,transparent_1px),linear-gradient(to_bottom,#1e293b08_1px,transparent_1px)] bg-[size:3rem_3rem] pointer-events-none" />
          
          <div className="max-w-md w-full bg-slate-900 border border-slate-800 p-6 rounded-3xl shadow-[0_30px_60px_rgba(0,0,0,0.85)] relative space-y-5 border-t-4 border-t-pink-500">
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-0.5 rounded-full bg-pink-500 text-slate-950 font-mono text-[10px] font-black tracking-[0.2em] uppercase">
              GRID SEQUENCE DISPATCH
            </div>

            <div className="space-y-1 pt-2">
              <span className="font-mono text-[10px] text-pink-400 font-bold uppercase tracking-widest bg-pink-950/30 px-3 py-1 rounded-full border border-pink-900/50">
                STAGE 0{levelConfig.id}
              </span>
              <h2 className="text-2xl font-black text-white uppercase tracking-tight mt-2">{levelConfig.name}</h2>
              <p className="font-mono text-xs text-cyan-400 font-bold uppercase tracking-widest">{levelConfig.theme}</p>
            </div>

            <p className="text-xs text-slate-400 font-mono leading-relaxed bg-slate-950/60 p-4 rounded-xl border border-slate-950/50">
              "{levelConfig.description}"
            </p>

            {/* Speeds and hazards dashboard */}
            <div className="grid grid-cols-2 gap-3 pt-1 text-left">
              <div className="bg-slate-950/40 p-2.5 rounded-xl border border-slate-950/80 font-mono">
                <span className="text-[8px] text-slate-500 block uppercase font-bold">GRID ROAD WIDTH</span>
                <span className="text-xs font-black text-slate-300 uppercase">
                  {levelConfig.roadWidth === 2000 ? 'WIDE HIGHWAY' : levelConfig.roadWidth === 1600 ? 'GRID SYSTEM' : 'COMPRESSED RUNWAY'}
                </span>
              </div>
              <div className="bg-slate-950/40 p-2.5 rounded-xl border border-slate-950/80 font-mono">
                <span className="text-[8px] text-slate-500 block uppercase font-bold">DRIVE HAZARD INDEX</span>
                <span className={`text-xs font-black uppercase ${levelConfig.id === 1 ? 'text-green-400' : levelConfig.id === 2 ? 'text-amber-400' : 'text-rose-400 animate-pulse'}`}>
                  {levelConfig.id === 1 ? 'LOW // CONES' : levelConfig.id === 2 ? 'MED // HURDLES' : 'MAX // BARRIERS'}
                </span>
              </div>
            </div>

            <div className="h-px bg-slate-800/80 my-1" />

            <div className="space-y-3 pt-1">
              <button
                onClick={() => {
                  setShowIntro(false);
                  gameAudio.playClickSound();
                }}
                id="btn-dismiss-intro"
                className="w-full py-3 bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-400 hover:to-rose-400 border border-pink-400 rounded-xl text-slate-950 font-black text-xs tracking-widest uppercase shadow-[0_0_20px_rgba(236,72,153,0.4)] transition-all cursor-pointer transform hover:scale-[1.02] active:scale-[0.98]"
              >
                ENGAGE DRIVESHAFT SEQUENCE
              </button>
              
              <p className="font-mono text-[9px] text-slate-500 uppercase tracking-widest">
                Press enter or click trigger button above to unlock throttle.
              </p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
