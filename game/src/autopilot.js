// Autopilot for the human striker (Azure number 9). It plays the real rules
// through the same intent the keyboard and mouse produce, so the matches it
// plays — and the screenshots it stages — are genuine games.

import { AI, GOAL_MOUTH, KICK, PITCH } from './config.js';
import { distance } from './match.js';

const CX = PITCH.x + PITCH.width / 2;
const CY = PITCH.y + PITCH.height / 2;

function steerTo(p, tx, ty, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 8) return { mx: 0, my: 0, sprint: false, shoot: false, pass: false, aim: null };
  return { mx: dx / d, my: dy / d, sprint: !!sprint, shoot: false, pass: false, aim: null };
}

function nearestFoe(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== 'red') continue;
    const d = distance(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, dist: bestD };
}

function bestMate(state, me) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of state.players) {
    if (m.team !== 'blue' || m === me) continue;
    const upfield = m.x - me.x;
    if (upfield < -60) continue;
    const foe = nearestFoe(state, m.x, m.y);
    const score = upfield * 0.7 + foe.dist * 1.4 - distance(m.x, m.y, me.x, me.y) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/** One intent for the human striker, from the live state alone. */
export function autopilotIntent(state) {
  const me = state.players.find((p) => p.isPlayer);
  const ball = state.ball;
  const goal = { x: PITCH.x + PITCH.width, y: CY };
  const dBall = distance(me.x, me.y, ball.x, ball.y);
  const dGoal = distance(ball.x, ball.y, goal.x, goal.y);

  // I have it: shape the move.
  if (dBall < KICK.dribble + 6 && ball.lastTouch === 'blue') {
    if (dGoal < 380) {
      // Far corner from the keeper.
      const keeper = state.players.find((p) => p.team === 'red' && p.role === 'GK');
      const farTop = Math.abs(keeper.y - GOAL_MOUTH.top) > Math.abs(keeper.y - GOAL_MOUTH.bottom);
      const aimY = farTop ? GOAL_MOUTH.top + 16 : GOAL_MOUTH.bottom - 16;
      // A driven shot: the star striker hits it hard, giving the keeper
      // almost no time to reach the far corner.
      return { mx: 0, my: 0, sprint: false, shoot: true, pass: false, aim: { x: goal.x, y: aimY }, power: 950 };
    }
    const foe = nearestFoe(state, me.x, me.y);
    if (foe.dist < 35) {
      const mate = bestMate(state, me);
      if (mate) return { mx: 0, my: 0, sprint: false, shoot: false, pass: true, aim: null, passTarget: mate };
    }
    // Dribble at the goal, sidestepping a defender straight ahead. Sprint
    // in open space; ease off under pressure to keep stamina for the burst.
    let ty = CY;
    const ahead = state.players.find(
      (q) => q.team === 'red' && Math.abs(q.y - me.y) < 34 && distance(q.x, q.y, me.x, me.y) < 130,
    );
    if (ahead) ty = me.y + (me.y > CY ? -110 : 110);
    const sprint = nearestFoe(state, me.x, me.y).dist > 120;
    return steerTo(me, me.x + 170, ty, sprint);
  }

  // A blue mate has it: get open upfield.
  if (ball.lastTouch === 'blue') {
    const tx = Math.max(PITCH.x + 60, Math.min(PITCH.x + PITCH.width - 60, ball.x + 190));
    const ty = me.y > CY ? CY - 170 : CY + 170;
    return steerTo(me, tx, Math.max(PITCH.y + 50, Math.min(PITCH.y + PITCH.height - 50, ty)), dBall > 260);
  }

  // Red has it, or it is loose: press. I am the striker, so I chase.
  return steerTo(me, ball.x, ball.y, dBall > 90);
}
