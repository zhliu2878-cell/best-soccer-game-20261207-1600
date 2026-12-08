// Golden Boot Derby — match state, physics, AI and rules. Pure logic: no DOM,
// no sound, no drawing, so the same code runs in the browser and in Node.

import {
  AI,
  BALL,
  BALL_R,
  COLOURS,
  CROSSBAR_Z,
  GOAL_CELEBRATION,
  GOAL_DEPTH,
  GOAL_MOUTH,
  KICK,
  KICKOFF_PAUSE,
  MATCH_SECONDS,
  PITCH,
  PLAYER_R,
  SPEED,
  STAMINA,
} from './config.js';
import { createRandom, range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

const CX = PITCH.x + PITCH.width / 2;
const CY = PITCH.y + PITCH.height / 2;

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makePlayer(team, role, number, name, home, isPlayer) {
  return {
    team,
    role,
    number,
    name,
    home: { x: home.x, y: home.y },
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    face: team === 'blue' ? 0 : Math.PI,
    stamina: STAMINA.max,
    kickCooldown: 0,
    react: 0,
    isPlayer: !!isPlayer,
    anim: 0,
  };
}

function formation(team) {
  const x = PITCH.x;
  const w = PITCH.width;
  const m = team === 'blue' ? 0 : 1;
  const fx = (d) => (m === 0 ? x + d : x + w - d);
  const fy = (d) => CY + (m === 0 ? d : -d);
  return {
    GK: { x: fx(26), y: CY },
    DF: { x: fx(300), y: fy(-150) },
    MF: { x: fx(430), y: fy(150) },
    FW: { x: fx(560), y: CY },
  };
}

const NAMES = {
  blue: { GK: 'Ash', DF: 'Cole', MF: 'Juno', FW: 'Kai' },
  red: { GK: 'Rex', DF: 'Milo', MF: 'Vera', FW: 'Zed' },
};

export function createMatch(seed) {
  const random = createRandom(seed);
  const players = [];
  for (const team of ['blue', 'red']) {
    const homes = formation(team);
    const numbers = { GK: 1, DF: 4, MF: 8, FW: 9 };
    for (const role of ['GK', 'DF', 'MF', 'FW']) {
      players.push(makePlayer(team, role, numbers[role], NAMES[team][role], homes[role], team === 'blue' && role === 'FW'));
    }
  }
  const state = {
    seed,
    random,
    phase: PHASE_TITLE,
    phaseT: 0,
    clock: MATCH_SECONDS,
    score: { blue: 0, red: 0 },
    goals: [],
    lastGoal: null,
    scorer: null,
    message: null,
    messageT: 0,
    players,
    ball: { x: CX, y: CY, z: 0, vx: 0, vy: 0, vz: 0, lastTouch: 'blue' },
    particles: [],
    excitement: 0,
    kicks: 0,
    shots: 0,
    passes: 0,
  };
  return state;
}

/** Put everyone back for a kickoff; `team` takes the ball at the centre. */
export function resetKickoff(state, team) {
  for (const p of state.players) {
    p.x = p.home.x;
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
    p.kickCooldown = 0;
    p.face = p.team === 'blue' ? 0 : Math.PI;
  }
  // Kickers stand either side of the ball; the defending forward starts
  // further back, so the kicking team gets a moment to play out.
  const blueFW = state.players.find((p) => p.team === 'blue' && p.role === 'FW');
  const redFW = state.players.find((p) => p.team === 'red' && p.role === 'FW');
  blueFW.x = team === 'blue' ? CX - 26 : CX - 220;
  blueFW.y = CY;
  redFW.x = team === 'red' ? CX + 26 : CX + 220;
  redFW.y = CY;
  state.players.find((p) => p.team === 'blue' && p.role === 'GK').x = PITCH.x + 22;
  state.players.find((p) => p.team === 'red' && p.role === 'GK').x = PITCH.x + PITCH.width - 22;
  state.ball.x = CX;
  state.ball.y = CY;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.lastTouch = team;
  state.phase = PHASE_KICKOFF;
  state.phaseT = 0;
}

export function startMatch(state) {
  state.phase = PHASE_KICKOFF;
  state.phaseT = 0;
  state.clock = MATCH_SECONDS;
  state.score.blue = 0;
  state.score.red = 0;
  state.goals = [];
  state.lastGoal = null;
  state.scorer = null;
  state.particles = [];
  // A fresh match starts everyone at full stamina. Kickoffs after a goal
  // (resetKickoff) deliberately do not refill it.
  for (const p of state.players) p.stamina = STAMINA.max;
  resetKickoff(state, 'blue');
}

function burstConfetti(state, x, y, colour) {
  for (let i = 0; i < 90; i += 1) {
    const angle = state.random() * Math.PI * 2;
    const speed = 120 + state.random() * 320;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 140,
      life: 0.9 + state.random() * 0.9,
      max: 1.8,
      size: 3 + state.random() * 4,
      colour: state.random() < 0.5 ? colour : '#f2c94c',
      rot: state.random() * Math.PI * 2,
      spin: (state.random() - 0.5) * 12,
    });
  }
}

function stepParticles(state, dt) {
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 520 * dt;
    pt.rot += pt.spin * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}

function goalTarget(team) {
  return team === 'blue'
    ? { x: PITCH.x + PITCH.width, y: CY }
    : { x: PITCH.x, y: CY };
}

function ownGoalLine(team) {
  return team === 'blue' ? PITCH.x : PITCH.x + PITCH.width;
}

function strikeBall(player, ball, tx, ty, power, lift) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * power;
  ball.vy = (dy / d) * power;
  ball.vz = lift;
  ball.lastTouch = player.team;
  // Start the ball just clear of the kicker's feet, in the strike
  // direction, so the kicker cannot block their own pass or shot.
  const clear = PLAYER_R + BALL_R + 2;
  ball.x = player.x + (dx / d) * clear;
  ball.y = player.y + (dy / d) * clear;
}

function doShoot(state, player, aim, power) {
  const ball = state.ball;
  const goal = goalTarget(player.team);
  const tx = aim && aim.x !== undefined ? aim.x : goal.x;
  const ty = aim && aim.y !== undefined ? aim.y : goal.y;
  strikeBall(player, ball, tx, ty, power ?? KICK.shootPower, KICK.shootLift);
  player.kickCooldown = KICK.cooldown;
  state.kicks += 1;
  state.shots += 1;
  return 'shoot';
}

function doPass(state, player, target) {
  const ball = state.ball;
  if (!target) return null;
  const lead = 0.25;
  strikeBall(
    player,
    ball,
    target.x + target.vx * lead,
    target.y + target.vy * lead,
    KICK.passPower,
    40,
  );
  player.kickCooldown = KICK.cooldown;
  state.kicks += 1;
  state.passes += 1;
  return 'pass';
}

function bestPassTarget(player, mates) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === player) continue;
    // Prefer a mate upfield, open, and ahead of the ball.
    const upfield = player.team === 'blue' ? m.x - player.x : player.x - m.x;
    if (upfield < -40) continue;
    let open = 0;
    open += 1;
    const score = upfield * 0.6 + open * 30 - distance(m.x, m.y, player.x, player.y) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

function stepPlayer(state, p, mx, my, speed, dt) {
  const len = Math.hypot(mx, my);
  const tx = len > 0 ? (mx / len) * speed : 0;
  const ty = len > 0 ? (my / len) * speed : 0;
  p.vx += (tx - p.vx) * Math.min(1, (SPEED.accel / Math.max(speed, 1)) * dt);
  p.vy += (ty - p.vy) * Math.min(1, (SPEED.accel / Math.max(speed, 1)) * dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = Math.max(PITCH.x + PLAYER_R, Math.min(PITCH.x + PITCH.width - PLAYER_R, p.x));
  p.y = Math.max(PITCH.y + PLAYER_R, Math.min(PITCH.y + PITCH.height - PLAYER_R, p.y));
  if (len > 0) p.face = Math.atan2(my, mx);
  p.anim += dt * (len > 0 ? 10 : 2);
}

/** Integrate the ball, bounce it off the boards, and spot a goal. */
function stepBall(state, dt) {
  const ball = state.ball;
  const decay = Math.exp(-BALL.friction * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > 0 && sp < BALL.drag * dt) {
    ball.vx = 0;
    ball.vy = 0;
  } else if (sp > 0) {
    ball.vx -= (ball.vx / sp) * BALL.drag * dt;
    ball.vy -= (ball.vy / sp) * BALL.drag * dt;
  }
  ball.vz -= BALL.gravity * dt;
  ball.z += ball.vz * dt;
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = Math.abs(ball.vz) > 60 ? -ball.vz * 0.35 : 0;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Top and bottom boards.
  if (ball.y < PITCH.y + BALL_R) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * BALL.restitution;
  } else if (ball.y > PITCH.y + PITCH.height - BALL_R) {
    ball.y = PITCH.y + PITCH.height - BALL_R;
    ball.vy = -Math.abs(ball.vy) * BALL.restitution;
  }
  // Goal lines: inside the mouth and under the bar the ball goes in.
  const inMouth = ball.y > GOAL_MOUTH.top && ball.y < GOAL_MOUTH.bottom;
  if (ball.x < PITCH.x) {
    if (inMouth && ball.z < CROSSBAR_Z) return 'red';
    ball.x = PITCH.x;
    ball.vx = Math.abs(ball.vx) * BALL.restitution;
  } else if (ball.x > PITCH.x + PITCH.width) {
    if (inMouth && ball.z < CROSSBAR_Z) return 'blue';
    ball.x = PITCH.x + PITCH.width;
    ball.vx = -Math.abs(ball.vx) * BALL.restitution;
  }
  return null;
}

function nearestOpponent(state, team, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team === team) continue;
    const d = distance(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, dist: bestD };
}

function steerTo(p, tx, ty, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 8) return { mx: 0, my: 0, sprint: false, shoot: false, pass: false, aim: null };
  return { mx: dx / d, my: dy / d, sprint: !!sprint, shoot: false, pass: false, aim: null };
}

function aiKeeper(state, p) {
  const ball = state.ball;
  const lineX = ownGoalLine(p.team);
  const inX = p.team === 'blue' ? lineX + AI.keeperLine : lineX - AI.keeperLine;
  const speed = Math.hypot(ball.vx, ball.vy);
  const towardMe = p.team === 'blue' ? ball.vx < -50 : ball.vx > 50;
  // Dive at the point where a shot crosses the line — after a short
  // reaction, so a well-placed shot beats the keeper. The red keeper
  // reacts a beat slower than the blue one.
  if (speed > 300 && towardMe && distance(p.x, p.y, ball.x, ball.y) < 560) {
    const reactSteps = p.team === 'blue' ? AI.diveReactSteps : AI.diveReactStepsRed;
    if (p.react <= 0) {
      p.react = reactSteps;
    } else {
      p.react -= 1;
      if (p.react <= 0) {
        const t = (lineX - ball.x) / (ball.vx || 1);
        if (t > 0 && t < 1.2) {
          const crossY = ball.y + ball.vy * t;
          const ty = Math.max(GOAL_MOUTH.top + 12, Math.min(GOAL_MOUTH.bottom - 12, crossY));
          return steerTo(p, inX, ty, true);
        }
      }
    }
  } else {
    p.react = 0;
  }
  // Rush a slow ball only when no opponent is near it — never an empty net.
  if (speed < 260 && distance(ball.x, ball.y, lineX, CY) < 420) {
    const opp = nearestOpponent(state, p.team, ball.x, ball.y);
    if (opp.dist > AI.keeperRushClear) return steerTo(p, ball.x, ball.y, true);
  }
  // Patrol the mouth, tracking the ball.
  const ty = Math.max(GOAL_MOUTH.top + 16, Math.min(GOAL_MOUTH.bottom - 16, ball.y));
  return steerTo(p, inX, ty, false);
}

function aiOutfield(state, p) {
  const ball = state.ball;
  const myGoal = goalTarget(p.team);
  const mates = state.players.filter((q) => q.team === p.team);
  // Who controls the ball, if anyone: the nearest player to a slow ball.
  const ballSlow = Math.hypot(ball.vx, ball.vy) < 400;
  let carrier = null;
  let carrierD = KICK.dribble;
  for (const q of state.players) {
    const d = distance(q.x, q.y, ball.x, ball.y);
    if (d < carrierD) {
      carrierD = d;
      carrier = q;
    }
  }
  if (!ballSlow) carrier = null;
  const dBall = distance(p.x, p.y, ball.x, ball.y);
  const dGoal = distance(ball.x, ball.y, myGoal.x, myGoal.y);

  // Loose ball: the nearest outfield player on each side chases it, so the
  // ball is never left sitting while everyone holds shape.
  if (!carrier) {
    const myOutfield = state.players.filter((q) => q.team === p.team && q.role !== 'GK');
    let nearest = myOutfield[0];
    for (const q of myOutfield) {
      if (distance(q.x, q.y, ball.x, ball.y) < distance(nearest.x, nearest.y, ball.x, ball.y)) nearest = q;
    }
    if (nearest === p) return steerTo(p, ball.x, ball.y, true);
    const gx = ownGoalLine(p.team);
    const tx = (ball.x + gx) / 2;
    const ty = Math.max(PITCH.y + 40, Math.min(PITCH.y + PITCH.height - 40, (ball.y + CY) / 2));
    return steerTo(p, tx, ty, false);
  }

  if (carrier.team === p.team) {
    if (carrier === p) {
      // Shoot from range at a corner of the mouth; red sprays wider and
      // hits it softer, so the blue keeper has time to get there.
      if (dGoal < AI.shootRange) {
        const spread = p.team === 'red' ? 110 : 40;
        const corner = state.random() < 0.5 ? GOAL_MOUTH.top + 14 : GOAL_MOUTH.bottom - 14;
        const aimY = Math.max(
          GOAL_MOUTH.top + 10,
          Math.min(GOAL_MOUTH.bottom - 10, corner + (state.random() - 0.5) * spread),
        );
        return {
          mx: 0,
          my: 0,
          sprint: false,
          shoot: true,
          pass: false,
          aim: { x: myGoal.x, y: aimY },
          power: p.team === 'red' ? 700 : undefined,
        };
      }
      const opp = nearestOpponent(state, p.team, p.x, p.y);
      if (opp.dist < 45) {
        const target = bestPassTarget(p, mates);
        if (target) return { mx: 0, my: 0, sprint: false, shoot: false, pass: true, aim: null, passTarget: target };
      }
      // Dribble at the goal, sidestepping a defender straight ahead.
      let ty = myGoal.y + (p.y > CY ? -60 : 60) * 0.4;
      const ahead = state.players.find(
        (q) => q.team !== p.team && Math.abs(q.y - p.y) < 30 && distance(q.x, q.y, p.x, p.y) < 120,
      );
      if (ahead) ty = p.y + (p.y > CY ? -90 : 90);
      const up = p.team === 'blue' ? 1 : -1;
      return steerTo(p, p.x + up * 160, ty, dBall < 200);
    }
    // Support: get open upfield, off the ball.
    const up = p.team === 'blue' ? 1 : -1;
    const side = p.role === 'DF' ? -1 : 1;
    const tx = Math.max(PITCH.x + 40, Math.min(PITCH.x + PITCH.width - 40, ball.x + up * 170));
    const ty = Math.max(PITCH.y + 40, Math.min(PITCH.y + PITCH.height - 40, CY + side * 190));
    return steerTo(p, tx, ty, false);
  }

  // Opponent has it: nearest presses, the rest go goal-side.
  const myOutfield = state.players.filter((q) => q.team === p.team && q.role !== 'GK');
  let nearest = myOutfield[0];
  for (const q of myOutfield) {
    if (distance(q.x, q.y, ball.x, ball.y) < distance(nearest.x, nearest.y, ball.x, ball.y)) nearest = q;
  }
  if (nearest === p) return steerTo(p, ball.x, ball.y, true);
  const gx = ownGoalLine(p.team);
  const tx = (ball.x + gx) / 2;
  const ty = Math.max(PITCH.y + 40, Math.min(PITCH.y + PITCH.height - 40, (ball.y + CY) / 2));
  return steerTo(p, tx, ty, false);
}

function applyStamina(p, sprinting, moving, dt) {
  if (sprinting && moving) {
    p.stamina = Math.max(0, p.stamina - STAMINA.drain * dt);
  } else {
    p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.regen * dt);
  }
  return sprinting && p.stamina > STAMINA.minToSprint;
}

function tryKick(state, p, intent, dt) {
  const ball = state.ball;
  p.kickCooldown = Math.max(0, p.kickCooldown - dt);
  const dBall = distance(p.x, p.y, ball.x, ball.y);
  const ballSlow = Math.hypot(ball.vx, ball.vy) < 400;
  if (p.kickCooldown > 0 || dBall >= KICK.reach || !ballSlow) return null;
  if (intent.shoot) {
    const aim = intent.aim ? { x: intent.aim.x, y: intent.aim.y } : null;
    return doShoot(state, p, aim, intent.power);
  }
  if (intent.pass) {
    const mates = state.players.filter((q) => q.team === p.team);
    const target = intent.passTarget || bestPassTarget(p, mates);
    if (target) return doPass(state, p, target);
  }
  return null;
}

/** Ball control, magnet and blocks after everyone has moved. */
function resolveBallPlayers(state, dt) {
  const ball = state.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed >= 300) {
    // A fast ball is blocked, never passed through. A keeper parries wide.
    for (const p of state.players) {
      const d = distance(p.x, p.y, ball.x, ball.y);
      if (d < PLAYER_R + BALL_R + 2) {
        if (p.role === 'GK') {
          const up = p.team === 'blue' ? 1 : -1;
          const side = ball.y > CY ? 1 : -1;
          ball.vx = up * 430;
          ball.vy = side * 300;
          ball.vz = 60;
        } else {
          const nx = (ball.x - p.x) / (d || 1);
          const ny = (ball.y - p.y) / (d || 1);
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 2 * dot * nx;
            ball.vy -= 2 * dot * ny;
            ball.vx *= 0.62;
            ball.vy *= 0.62;
          }
        }
        ball.x = p.x + ((ball.x - p.x) / (d || 1)) * (PLAYER_R + BALL_R + 2);
        ball.y = p.y + ((ball.y - p.y) / (d || 1)) * (PLAYER_R + BALL_R + 2);
        ball.lastTouch = p.team;
        return;
      }
    }
    return;
  }
  // A slow ball sticks to its carrier and is pulled in from just out of reach.
  let carrier = null;
  let carrierD = KICK.dribble;
  let magnet = null;
  let magnetD = KICK.magnet;
  for (const p of state.players) {
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < carrierD) {
      carrierD = d;
      carrier = p;
    } else if (d < magnetD) {
      magnetD = d;
      magnet = p;
    }
  }
  if (carrier) {
    const fx = Math.cos(carrier.face);
    const fy = Math.sin(carrier.face);
    ball.x = carrier.x + fx * 18;
    ball.y = carrier.y + fy * 18;
    ball.z = 0;
    ball.vx = carrier.vx * KICK.dribblePush;
    ball.vy = carrier.vy * KICK.dribblePush;
    ball.vz = 0;
    ball.lastTouch = carrier.team;
    // A keeper who gathers a slow ball punts it upfield at once.
    if (carrier.role === 'GK') {
      const up = carrier.team === 'blue' ? 1 : -1;
      const mates = state.players.filter((q) => q.team === carrier.team && q.role !== 'GK');
      const target = bestPassTarget(carrier, mates) || { x: CX + up * 320, y: CY + (carrier.team === 'blue' ? -120 : 120) };
      strikeBall(carrier, ball, target.x, target.y, 620, 260);
      carrier.kickCooldown = KICK.cooldown;
      state.kicks += 1;
    }
  } else if (magnet) {
    const dx = magnet.x - ball.x;
    const dy = magnet.y - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.vx += (dx / d) * 900 * dt;
    ball.vy += (dy / d) * 900 * dt;
  }
}

/**
 * One fixed step. `input` is the human intent
 * { mx, my, sprint, shoot, pass, aim }. Returns an event name
 * ('goal', 'fulltime', 'shoot', 'pass', 'kickoff', null) for sound and UI.
 */
export function stepMatch(state, input, dt) {
  state.excitement = Math.max(0, state.excitement - dt * 0.12);
  if (state.messageT > 0) state.messageT -= dt;
  stepParticles(state, dt);

  if (state.phase === PHASE_TITLE) {
    // Idle sway behind the title: players hold formation, ball at centre.
    return null;
  }
  if (state.phase === PHASE_GOAL) {
    state.phaseT += dt;
    stepBall(state, dt);
    if (state.phaseT >= GOAL_CELEBRATION) {
      resetKickoff(state, state.lastGoal === 'blue' ? 'red' : 'blue');
      return 'kickoff';
    }
    return null;
  }
  if (state.phase === PHASE_KICKOFF) {
    state.phaseT += dt;
    if (state.phaseT >= KICKOFF_PAUSE) {
      state.phase = PHASE_PLAY;
      state.phaseT = 0;
    }
    return null;
  }
  if (state.phase !== PHASE_PLAY) return null;

  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.phase = PHASE_FULLTIME;
    state.phaseT = 0;
    return 'fulltime';
  }

  const me = state.players.find((p) => p.isPlayer);

  // --- the human striker ---
  const wantSprint = input.sprint && me.stamina > 0;
  const moving = input.mx !== 0 || input.my !== 0;
  const sprinting = applyStamina(me, wantSprint, moving, dt);
  const mySpeed = sprinting ? SPEED.playerSprint : SPEED.player;
  stepPlayer(state, me, input.mx, input.my, mySpeed, dt);
  let event = tryKick(state, me, input, dt);

  // --- everyone else ---
  for (const p of state.players) {
    if (p.isPlayer) continue;
    const intent = p.role === 'GK' ? aiKeeper(state, p) : aiOutfield(state, p);
    const want = intent.sprint && p.stamina > 0;
    const isMoving = intent.mx !== 0 || intent.my !== 0;
    const isSprinting = applyStamina(p, want, isMoving, dt);
    const speed =
      p.role === 'GK'
        ? intent.sprint
          ? p.team === 'blue'
            ? AI.diveSpeed
            : AI.diveSpeedRed
          : SPEED.keeper
        : isSprinting
          ? SPEED.opponentSprint
          : SPEED.opponent;
    stepPlayer(state, p, intent.mx, intent.my, speed, dt);
    const ev = tryKick(state, p, intent, dt);
    if (ev && !event) event = ev;
  }

  // --- the ball ---
  const goal = stepBall(state, dt);
  if (goal) {
    const time = MATCH_SECONDS - state.clock;
    state.score[goal] += 1;
    state.lastGoal = goal;
    state.scorer = goal === 'blue' ? 'Azure' : 'Crimson';
    state.goals.push({ team: goal, time });
    state.phase = PHASE_GOAL;
    state.phaseT = 0;
    state.excitement = 1;
    const gx = goal === 'blue' ? PITCH.x + PITCH.width : PITCH.x;
    burstConfetti(state, gx, CY, goal === 'blue' ? COLOURS.azure : COLOURS.crimson);
    return 'goal';
  }
  resolveBallPlayers(state, dt);
  return event;
}
