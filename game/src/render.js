// Golden Boot Derby — canvas drawing. Top-down pitch, kits, ball, crowd and
// every screen. Pure drawing: no input, no rules.

import {
  BALL,
  COLOURS,
  GOAL_DEPTH,
  GOAL_MOUTH,
  MATCH_SECONDS,
  PITCH,
  PLAYER_R,
} from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY, PHASE_TITLE } from './match.js';
import { PASS_BUTTON, SHOOT_BUTTON } from './input.js';

const CX = PITCH.x + PITCH.width / 2;
const CY = PITCH.y + PITCH.height / 2;

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function goalTime(t) {
  const s = Math.floor(t);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawPitch(ctx, state, time) {
  // Stripes.
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLOURS.pitchA : COLOURS.pitchB;
    ctx.fillRect(PITCH.x + (i * PITCH.width) / 10, PITCH.y, PITCH.width / 10, PITCH.height);
  }
  // Crowd: dots around the boards that bounce with the excitement.
  ctx.fillStyle = '#e2e8f0';
  for (let i = 0; i < 90; i += 1) {
    const t = i / 90;
    const bounce = Math.sin(time * 6 + i * 1.7) * state.excitement * 4;
    let x;
    let y;
    if (t < 0.5) {
      x = PITCH.x + t * 2 * PITCH.width;
      y = PITCH.y - 22 + bounce;
    } else {
      x = PITCH.x + (t - 0.5) * 2 * PITCH.width;
      y = PITCH.y + PITCH.height + 22 + bounce;
    }
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Goals and nets.
  for (const side of [-1, 1]) {
    const gx = side < 0 ? PITCH.x : PITCH.x + PITCH.width;
    const nx = side < 0 ? gx - GOAL_DEPTH : gx;
    ctx.fillStyle = 'rgba(248,250,252,0.16)';
    ctx.fillRect(nx, GOAL_MOUTH.top, GOAL_DEPTH, GOAL_MOUTH.bottom - GOAL_MOUTH.top);
    ctx.strokeStyle = COLOURS.line;
    ctx.lineWidth = 4;
    ctx.strokeRect(nx, GOAL_MOUTH.top, GOAL_DEPTH, GOAL_MOUTH.bottom - GOAL_MOUTH.top);
  }
  // Markings.
  ctx.strokeStyle = COLOURS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(CX, PITCH.y);
  ctx.lineTo(CX, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, 80, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, 5, 0, Math.PI * 2);
  ctx.fillStyle = COLOURS.line;
  ctx.fill();
  for (const side of [-1, 1]) {
    const bx = side < 0 ? PITCH.x : PITCH.x + PITCH.width;
    const w = side < 0 ? 150 : -150;
    ctx.strokeRect(Math.min(bx, bx + w), CY - 130, 150, 260);
    const w2 = side < 0 ? 70 : -70;
    ctx.strokeRect(Math.min(bx, bx + w2), CY - 80, 70, 160);
  }
  for (const [cx, cy] of [
    [PITCH.x, PITCH.y],
    [PITCH.x + PITCH.width, PITCH.y],
    [PITCH.x, PITCH.y + PITCH.height],
    [PITCH.x + PITCH.width, PITCH.y + PITCH.height],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, time) {
  const bob = Math.sin(p.anim) * 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 4, PLAYER_R, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob * 0.3, PLAYER_R, 0, Math.PI * 2);
  ctx.fillStyle = p.team === 'blue' ? COLOURS.azure : COLOURS.crimson;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = p.team === 'blue' ? COLOURS.azureLight : COLOURS.crimsonLight;
  ctx.stroke();
  // Facing tick.
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.face) * (PLAYER_R + 5), p.y + Math.sin(p.face) * (PLAYER_R + 5));
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#f8fafc';
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Stamina ring for the human striker.
  if (p.isPlayer) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.stamina / 100));
    ctx.lineWidth = 3;
    ctx.strokeStyle = p.stamina > 18 ? '#4ade80' : '#f87171';
    ctx.stroke();
  }
  void time;
}

function drawBall(ctx, ball, trail) {
  // Trail.
  if (trail.length > 1) {
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (const pt of trail) ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = 'rgba(248,250,252,0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // Shadow shrinks as the ball rises.
  const shrink = Math.max(0.35, 1 - ball.z / 260);
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 5, BALL.R * shrink, (BALL.R * shrink) / 2.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - ball.z * 0.55, BALL.R, 0, Math.PI * 2);
  ctx.fillStyle = COLOURS.ball;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - ball.z * 0.55 - 2, 2, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
}

function drawScoreboard(ctx, state) {
  const w = 300;
  const h = 44;
  const x = CX - w / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(15,23,42,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.fillStyle = COLOURS.azureLight;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('AZURE', x + 92, y + h / 2 + 1);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${state.score.blue} - ${state.score.red}`, CX, y + h / 2 + 1);
  ctx.fillStyle = COLOURS.crimsonLight;
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('CRIMSON', x + w - 92, y + h / 2 + 1);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fmtTime(state.clock), CX, y + h + 16);
}

function drawButtons(ctx, state) {
  if (state.phase === PHASE_TITLE || state.phase === PHASE_FULLTIME) return;
  for (const [b, label] of [
    [PASS_BUTTON, 'PASS'],
    [SHOOT_BUTTON, 'SHOOT'],
  ]) {
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#f8fafc';
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
}

function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(15,23,42,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  const pulse = 1 + Math.sin(time * 3) * 0.02;
  ctx.save();
  ctx.translate(CX, 250);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOLDEN BOOT', 0, 0);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('DERBY', 0, 82);
  ctx.restore();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Azure vs Crimson  ·  4-a-side  ·  2:00 on the clock', CX, 380);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press Enter or click to kick off', CX, 440);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move  ·  Shift sprint  ·  Space shoot  ·  K pass  ·  P pause  ·  R restart', CX, 490);
  ctx.fillText('Click the pitch to shoot at that spot  ·  drag to steer', CX, 520);
}

function drawGoalBanner(ctx, state) {
  ctx.fillStyle = 'rgba(15,23,42,0.35)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = state.lastGoal === 'blue' ? COLOURS.azureLight : COLOURS.crimsonLight;
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', CX, 300);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(
    `${state.scorer}  ·  Azure ${state.score.blue} - ${state.score.red} Crimson`,
    CX,
    380,
  );
}

function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FULL TIME', CX, 180);
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`Azure ${state.score.blue}  -  ${state.score.red} Crimson`, CX, 260);
  const winner =
    state.score.blue > state.score.red ? 'Azure take the derby!' : state.score.red > state.score.blue ? 'Crimson take the derby!' : 'Honours even.';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(winner, CX, 320);
  // Goal times, six per line.
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px system-ui, sans-serif';
  if (state.goals.length === 0) {
    ctx.fillText('No goals — a goalless draw.', CX, 380);
  } else {
    for (let i = 0; i < state.goals.length; i += 6) {
      const line = state.goals
        .slice(i, i + 6)
        .map((g) => `${g.team === 'blue' ? 'AZU' : 'CRI'} ${goalTime(g.time)}`)
        .join('   ·   ');
      ctx.fillText(line, CX, 380 + Math.floor(i / 6) * 32);
    }
  }
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press R to play again', CX, 520);
}

export function draw(ctx, state, trail, time) {
  ctx.clearRect(0, 0, 1280, 720);
  drawPitch(ctx, state, time);
  // Players, keepers last so they read on top.
  for (const p of state.players) if (p.role !== 'GK') drawPlayer(ctx, p, time);
  for (const p of state.players) if (p.role === 'GK') drawPlayer(ctx, p, time);
  drawBall(ctx, state.ball, trail);
  // Confetti.
  for (const pt of state.particles) {
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.colour;
    ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  drawScoreboard(ctx, state);
  drawButtons(ctx, state);
  if (state.phase === PHASE_TITLE) drawTitle(ctx, state, time);
  else if (state.phase === PHASE_KICKOFF) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KICK OFF', CX, 150);
  } else if (state.phase === PHASE_GOAL) drawGoalBanner(ctx, state);
  else if (state.phase === PHASE_FULLTIME) drawFullTime(ctx, state);
  if (state.phase === PHASE_PLAY && state.clock <= 10 && state.clock > 0) {
    ctx.fillStyle = '#f87171';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FINAL MINUTE — make it count', CX, 96);
  }
  void MATCH_SECONDS;
}
