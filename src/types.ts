export type GameState = 'WELCOME' | 'LOADING' | 'PLAYING' | 'FINISHED' | 'GAMEOVER';

export interface GameSettings {
  laps: number;
  levelId: number;
}

export interface PlayerStats {
  speed: number;       // in km/h
  maxSpeed: number;    // peak speed achieved
  distance: number;    // distance in meters
  lap: number;         // current lap
  totalLaps: number;   // total selected laps
  time: number;        // time in ms
  isGameOver: boolean;
  score: number;
}

export interface LevelConfig {
  id: number;
  name: string;
  theme: string;
  description: string;
  roadWidth: number;
  opponentCount: number;
  opponentBaseSpeed: number;
  opponentMaxSpeed: number;
  curveDifficulty: number;
  scenerySet: 'highway' | 'nightcity' | 'desert';
  obstacleFrequency: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  colors: {
    asphaltEven: string;
    asphaltOdd: string;
    rumbleEven: string;
    rumbleOdd: string;
    lineDivider: string;
    skyTop: string;
    skyMiddle: string;
    skyBottom: string;
    mountainStroke: string;
    sceneryLamp: string;
    sceneryLampAlt: string;
    offroadEven: string;
    offroadOdd: string;
  };
}

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: "Beginner Highway Racing",
    theme: "Sunset Estuary",
    description: "Wide highway lanes under a magenta twilight sun. Scattered drift practice markers, light baseline traffic. Perfect for calibrating your engines.",
    roadWidth: 2400,
    opponentCount: 4,
    opponentBaseSpeed: 130,
    opponentMaxSpeed: 175,
    curveDifficulty: 0.5,
    scenerySet: 'highway',
    obstacleFrequency: 3, // Very low count
    difficulty: "Easy",
    colors: {
      asphaltEven: "#1e293b",
      asphaltOdd: "#0f172a",
      rumbleEven: "#f43f5e",
      rumbleOdd: "#1e1b4b",
      lineDivider: "#06b6d4",
      skyTop: "#0f172a",
      skyMiddle: "#cd125e",
      skyBottom: "#fb923c",
      mountainStroke: "#fbbf24",
      sceneryLamp: "#3b82f6",
      sceneryLampAlt: "#ec4899",
      offroadEven: "#020617",
      offroadOdd: "#040b1e"
    }
  },
  {
    id: 2,
    name: "Night City Racing",
    theme: "Cyber City Grid",
    description: "Tight, high-altitude city loop surrounded by glowing neon skylines. Extreme left-right hairpins, faster opponent groups. Watch for cones, barriers, and slick oil spills!",
    roadWidth: 1900,
    opponentCount: 7,
    opponentBaseSpeed: 165,
    opponentMaxSpeed: 235,
    curveDifficulty: 1.0,
    scenerySet: 'nightcity',
    obstacleFrequency: 5, // Reduced hurdles for smoother racing but balanced challenge
    difficulty: "Medium",
    colors: {
      asphaltEven: "#05070a",
      asphaltOdd: "#0a0d14",
      rumbleEven: "#ec4899",
      rumbleOdd: "#3b0764",
      lineDivider: "#00ffff",
      skyTop: "#010204",
      skyMiddle: "#050a1e",
      skyBottom: "#130838",
      mountainStroke: "#00ffff",
      sceneryLamp: "#ec4899",
      sceneryLampAlt: "#06b6d4",
      offroadEven: "#000000",
      offroadOdd: "#02040b"
    }
  },
  {
    id: 3,
    name: "Desert Extreme Racing",
    theme: "Sandstorm Outpost",
    description: "Narrow, crumbling tarmac running through a howling desert sandstorm. Aggressive racers, fierce curves. Dodge high-impact masonry, construction hazards, sand roadblocks, and disabled cars!",
    roadWidth: 1400,
    opponentCount: 10,
    opponentBaseSpeed: 210,
    opponentMaxSpeed: 295,
    curveDifficulty: 1.5,
    scenerySet: 'desert',
    obstacleFrequency: 7, // Balanced roadblocks for high speed playability
    difficulty: "Hard",
    colors: {
      asphaltEven: "#1c130b",
      asphaltOdd: "#271b10",
      rumbleEven: "#ea580c",
      rumbleOdd: "#451a03",
      lineDivider: "#eab308",
      skyTop: "#331602",
      skyMiddle: "#854d0e",
      skyBottom: "#ca8a04",
      mountainStroke: "#facc15",
      sceneryLamp: "#f97316",
      sceneryLampAlt: "#fbbf24",
      offroadEven: "#0f0701",
      offroadOdd: "#160b02"
    }
  }
];
