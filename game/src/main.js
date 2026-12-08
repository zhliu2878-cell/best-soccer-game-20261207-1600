// Golden Boot Derby — boot, fixed-timestep loop, and the test handle.
// ?shot=start|play|goal|end stages one deterministic frame for screenshots.
// ?seed=N picks the match seed (default 7). ?autopilot=1 lets the autopilot
// play the human striker, for testing and staging.

import { STEP, VIEW } from './config.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import {
  PHASE_FULLTIME,
  PHASE_PLAY,
  PHASE_TITLE,
  createMatch,
  startMatch,
  stepMatch,
} from './match.js';
import { autopilotIntent } from './autopilot.js';
import { draw } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shot = params.get('shot');
const autopilot = params.get('autopilot') === '1';

const state = createMatch(seed);
const input = createInput(canvas);
const sound = createSound();

let time = 0;
let last = performance.now();
let acc = 0;
let paused = false;
let muted = false;
const trail = [];

function describeState() {
  if (state.phase === PHASE_TITLE) return 'Golden Boot Derby. Press Enter to kick off.';
  if (state.phase === PHASE_FULLTIME) {
    return `Full time. Azure ${state.score.blue}, Crimson ${state.score.red}. Press R to play again.`;
  }
  return `Azure ${state.score.blue}, Crimson ${state.score.red}.`;
}

function onEvent(event) {
  if (event === 'shoot') sound.kick(1);
  else if (event === 'pass') sound.pass();
  else if (event === 'goal') {
    if (state.lastGoal === 'blue') sound.cheer();
    else sound.groan();
    sound.whistle('goal');
  } else if (event === 'fulltime') {
    sound.whistle('fulltime');
  } else if (event === 'kickoff') {
    sound.whistle('kickoff');
  }
  if (event) status.textContent = describeState();
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;
  const actions = input.takeActions();
  if (actions & ACTION_MUTE) {
    muted = !muted;
    sound.setMuted(muted);
  }
  if (actions & ACTION_PAUSE) {
    if (state.phase === PHASE_PLAY || paused) {
      paused = !paused;
      state.paused = paused;
    }
  }
  if (actions & ACTION_RESTART) {
    if (state.phase === PHASE_FULLTIME || state.phase === PHASE_PLAY) {
      startMatch(state);
      input.noteMatchStart();
      paused = false;
      state.paused = false;
      status.textContent = describeState();
    }
  }
  if (actions & ACTION_CONFIRM) {
    sound.unlock();
    if (state.phase === PHASE_TITLE) {
      startMatch(state);
      input.noteMatchStart();
      sound.whistle('kickoff');
      status.textContent = describeState();
    }
  }
  if (!paused) {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const me = state.players.find((p) => p.isPlayer);
      const intent = autopilot ? autopilotIntent(state) : input.poll(me);
      const event = stepMatch(state, intent, STEP);
      onEvent(event);
      sound.setExcitement(state.excitement);
      trail.push({ x: state.ball.x, y: state.ball.y });
      if (trail.length > 14) trail.shift();
    }
  }
  draw(ctx, state, trail, time);
  requestAnimationFrame(frame);
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * window.devicePixelRatio);
  canvas.height = Math.round(VIEW.height * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
  ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
}

window.addEventListener('resize', resize);
resize();
canvas.addEventListener('pointerdown', () => sound.unlock());

// A shot scene renders one frozen frame; the live game runs the loop.
if (shot) {
  stageShot(shot, state);
  for (let i = 0; i < 14; i += 1) trail.push({ x: state.ball.x, y: state.ball.y });
  draw(ctx, state, trail, 1.2);
  document.title = `Golden Boot Derby — shot ${shot}`;
} else {
  status.textContent = describeState();
  requestAnimationFrame(frame);
}

// Test handle for automated playtests: the real state and the real step.
window.__soccer = {
  state,
  step(dt, intent) {
    const event = stepMatch(state, intent ?? { mx: 0, my: 0, sprint: false, shoot: false, pass: false, aim: null }, dt);
    trail.push({ x: state.ball.x, y: state.ball.y });
    if (trail.length > 14) trail.shift();
    return event;
  },
  start() {
    startMatch(state);
  },
  draw() {
    draw(ctx, state, trail, time);
  },
};
