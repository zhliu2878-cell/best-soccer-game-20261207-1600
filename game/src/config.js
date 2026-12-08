// Golden Boot Derby — tuning constants. One place for every number the
// match, the AI and the renderer share, so balance is a single edit.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const MATCH_SECONDS = 120;
export const KICKOFF_PAUSE = 1.1;
export const GOAL_CELEBRATION = 2.8;

export const PITCH = { x: 70, y: 70, width: 1140, height: 580 };
export const GOAL_MOUTH = { top: 275, bottom: 445 };
export const GOAL_DEPTH = 26;
export const CROSSBAR_Z = 70;

export const PLAYER_R = 13;
export const BALL_R = 8;

export const SPEED = {
  player: 258,
  playerSprint: 372,
  opponent: 236,
  opponentSprint: 332,
  keeper: 300,
  accel: 2100,
};

export const STAMINA = { max: 100, drain: 30, regen: 17, minToSprint: 18 };

export const BALL = {
  friction: 0.72,
  drag: 90,
  restitution: 0.58,
  restSpeed: 9,
  gravity: 950,
};

export const KICK = {
  shootPower: 880,
  shootLift: 320,
  passPower: 480,
  dribblePush: 1.18,
  reach: 32,
  cooldown: 0.22,
  /** A slow ball within this distance of a player is pulled in. */
  magnet: 46,
  /** A slow ball within this distance sticks to its carrier. */
  dribble: 26,
};

export const AI = {
  shootRange: 400,
  /** A keeper only rushes a slow ball when no opponent is this close to it. */
  keeperRushClear: 110,
  /** How far off the line a keeper patrols. */
  keeperLine: 34,
  diveSpeed: 420,
  /** Reaction delay (in steps) before a keeper starts diving at a shot. */
  diveReactSteps: 9,
  /** The red keeper reacts a beat slower than the blue one. */
  diveReactStepsRed: 14,
  diveSpeedRed: 360,
};

export const COLOURS = {
  azure: '#2563eb',
  azureDark: '#1d4ed8',
  azureLight: '#93c5fd',
  crimson: '#dc2626',
  crimsonDark: '#b91c1c',
  crimsonLight: '#fca5a5',
  pitchA: '#2e9e4f',
  pitchB: '#2a8f47',
  line: '#f8fafc',
  ball: '#f8fafc',
};
