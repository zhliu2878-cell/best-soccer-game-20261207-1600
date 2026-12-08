// Screenshot staging. Each scene is reached by playing the real match
// forward with the autopilot — never by faking the scene. The page loads with
// ?shot=start|play|goal|end and renders one frozen frame.

import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, startMatch, stepMatch } from './match.js';
import { autopilotIntent } from './autopilot.js';
import { STEP } from './config.js';

const IDLE = { mx: 0, my: 0, sprint: false, shoot: false, pass: false, aim: null };

function stepSeconds(state, seconds, intent) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) stepMatch(state, intent(state), STEP);
}

function stepUntil(state, done, maxSeconds) {
  const n = Math.round(maxSeconds / STEP);
  for (let i = 0; i < n; i += 1) {
    stepMatch(state, autopilotIntent(state), STEP);
    if (done(state)) return true;
  }
  return false;
}

/**
 * Stage one scene in `state` (which starts on the title screen).
 * start: the title. play: a mid-match moment. goal: an Azure goal
 * celebration. end: the full-time screen.
 */
export function stageShot(shot, state) {
  if (shot === 'start') {
    state.phase = PHASE_TITLE;
    return;
  }
  startMatch(state);
  if (shot === 'play') {
    // About 25 seconds of real play: the derby in full flow. If the clock
    // lands inside a goal celebration or a kickoff, play on until the ball
    // is live again, so the frame is mid-match action.
    stepSeconds(state, 25, autopilotIntent);
    stepUntil(state, (s) => s.phase === PHASE_PLAY, 10);
    return;
  }
  if (shot === 'goal') {
    // Play until Azure score, then sit one second into the celebration.
    for (let round = 0; round < 4; round += 1) {
      const scored = stepUntil(
        state,
        (s) => s.phase === PHASE_GOAL && s.lastGoal === 'blue',
        130,
      );
      if (scored) break;
      if (state.phase === PHASE_FULLTIME) break;
    }
    if (state.phase === PHASE_GOAL) stepSeconds(state, 1, () => IDLE);
    return;
  }
  if (shot === 'end') {
    stepUntil(state, (s) => s.phase === PHASE_FULLTIME, 400);
    return;
  }
}
