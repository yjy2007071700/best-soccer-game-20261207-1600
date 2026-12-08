// Sunset Strikers — central tuning, team kits, 5v5 formations and Golden Harbor palette.
// Logical resolution is a fixed 1280x720; the renderer scales cleanly to any viewport.
export const FIELD = { width: 1280, height: 720 };

/** Fixed simulation step (60 Hz) for deterministic physics and replayable shot scenes. */
export const STEP = 1 / 60;

/** Marked harbour-side pitch dimensions, leaving room for tiered stands and quay backdrop. */
export const PITCH = {
  left: 102,
  right: 1178,
  top: 108,
  bottom: 620,
  centreX: 640,
  centreY: 364,
  /** Half the goal opening between the posts. */
  goalHalf: 66,
  /** Depth of the 3D goal frame behind each goal line. */
  goalDepth: 34,
  /** Crossbar height in ball z-units; shots below this under the bar can score. */
  crossbarZ: 44,
};

/** Match lengths offered on the title screen, in seconds (default 2:00). */
export const MATCH_LENGTHS = [60, 120, 180];

export const PLAYER = {
  radius: 15,
  /** Base running speed in logical pixels per second. */
  speed: 268,
  /** Sprint multiplier while stamina holds out. */
  sprintMultiplier: 1.33,
  /** Stamina drain while sprinting and recovery while cruising. */
  staminaDrain: 24,
  staminaRegen: 15,
  /** Minimum speed fraction when completely winded. */
  minSpeedFactor: 0.75,
  /** Responsiveness of the ball at a dribbling player's feet. */
  dribbleFollow: 16,
};

/** Goalkeeper burst agility, diving reach and vertical parry ceiling. */
export const KEEPER = {
  speed: 246,
  diveSpeed: 335,
  diveRange: 168,
  reachZ: 37,
};

export const BALL = {
  radius: 9.2,
  /** Rolling grass damping and lighter aerodynamic drag while lofted. */
  friction: 0.82,
  airFriction: 0.26,
  /** Coefficient of restitution when a lofted ball bounces on the turf. */
  bounce: 0.42,
  /** Maximum speed and height at which an outfielder can cleanly trap a loose ball. */
  trapSpeed: 470,
  trapHeight: 16,
  /** Driven ground pass speed and extra zip on leading through-balls. */
  passSpeed: 475,
  throughBoost: 55,
  /** Shot speed range and full charge window in seconds. */
  shootSpeed: 840,
  shootSpeedMin: 640,
  shootSpeedMax: 980,
  shootChargeMax: 0.62,
  /** Vertical loft imparted to rising charged shots, and gravity pulling back to turf. */
  shootLoft: 108,
  curlFactor: 1.35,
  gravity: 175,
};

/** Standing and lunging tackle reach, burst impulse, recovery cooldown and loose-ball pop. */
export const TACKLE = {
  range: 35,
  lungeSpeed: 165,
  lungeDuration: 0.16,
  cooldown: 0.88,
  looseSpeed: 145,
};

/** Whistle pauses for restarts, goal celebrations and kick-off. */
export const RESTART = {
  pause: 0.85,
  goalCelebration: 2.6,
  kickoffCountdown: 0.65,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbor Blues',
    short: 'HAR',
    colour: '#2563eb',
    dark: '#1d4ed8',
    trim: '#dbeafe',
    accent: '#60a5fa',
    shorts: '#0f172a',
    keeper: '#f59e0b',
    keeperTrim: '#fef3c7',
    number: 1,
  },
  away: {
    key: 'away',
    name: 'Ember Rovers',
    short: 'EMB',
    colour: '#ef4444',
    dark: '#b91c1c',
    trim: '#fef08a',
    accent: '#fca5a5',
    shorts: '#1e1b4b',
    keeper: '#8b5cf6',
    keeperTrim: '#ede9fe',
    number: 2,
  },
};

/** Five-a-side tactical slots: keeper, two defenders and two forwards, with visual traits. */
export const FORMATION = [
  { role: 'keeper', number: 1, home: [0.08, 0.50], away: [0.92, 0.50], hair: '#231815', skin: '#f1c29b' },
  { role: 'defender', number: 2, home: [0.28, 0.26], away: [0.72, 0.26], hair: '#4a2e1b', skin: '#e0ac82' },
  { role: 'defender', number: 3, home: [0.28, 0.74], away: [0.72, 0.74], hair: '#18181b', skin: '#8d553a' },
  { role: 'forward', number: 7, home: [0.47, 0.34], away: [0.53, 0.34], hair: '#b45309', skin: '#f5cba7' },
  { role: 'forward', number: 9, home: [0.47, 0.66], away: [0.53, 0.66], hair: '#1f2937', skin: '#c6865c' },
];

export const CROWD = {
  count: 300,
  excitementDecay: 0.24,
  goalBurst: 1,
  shotBurst: 0.48,
};

export const PALETTE = {
  skyTop: '#131d33',
  skyHorizon: '#3b2d4a',
  sunsetGlow: '#f97316',
  sunsetGold: '#fbbf24',
  waterDeep: '#102038',
  waterMid: '#18304f',
  grassA: '#319649',
  grassB: '#28843e',
  grassApron: '#216e34',
  line: 'rgba(255, 255, 255, 0.94)',
  stand: '#161e2c',
  standTier: '#202b3d',
  standEdge: '#334158',
  boardBg: '#0f1726',
  crowdA: '#fbbf24',
  crowdB: '#f1f5f9',
  crowdC: '#60a5fa',
  crowdD: '#fb7185',
  panel: 'rgba(11, 17, 29, 0.92)',
  panelSoft: 'rgba(15, 23, 39, 0.84)',
  panelEdge: 'rgba(255, 255, 255, 0.22)',
  text: '#f8fafc',
  muted: '#cbd5e1',
  gold: '#fbbf24',
  goldBright: '#fde047',
  shadow: 'rgba(6, 12, 20, 0.38)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Browser storage key for remembering the latest full-time scoreline. */
export const BEST_KEY = 'sunset-strikers.last-result';
