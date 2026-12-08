// Keyboard, mouse and touch input. Held keys steer; one-shot presses (start,
// shoot, pass, pause, restart, mute) are queued as flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice.
// A click on the pitch fires exactly one shot aimed at the clicked point;
// dragging steers the player and never shoots. An aim is one-shot: it is used
// by the next frame's shot, if any, and then gone, so a keyboard shot always
// defaults to the opponent goal. A click that starts the match from the title
// screen leaves no aim behind and fires no shot.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const SHOOT = new Set(['Space', 'KeyJ']);
const PASS = new Set(['KeyK', 'KeyX']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);

// On-screen buttons, bottom right: PASS then SHOOT (logical coords).
export const PASS_BUTTON = { x: 1060, y: 620, w: 80, h: 80 };
export const SHOOT_BUTTON = { x: 1150, y: 620, w: 100, h: 80 };
const CLICK_MAX_MOVE = 10;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let shootQueued = false;
  let passQueued = false;
  let pointerAim = null;
  let moveTarget = null;
  let dragStart = null;
  let suppressClickShot = false;
  let usedTouch = false;

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  function inButton(p, b) {
    return p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if ([...SHOOT, ...PASS].includes(event.code)) event.preventDefault();
      return;
    }
    keys.add(event.code);
    if (SHOOT.has(event.code)) shootQueued = true;
    else if (PASS.has(event.code)) passQueued = true;
    else if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (RESTART.has(event.code)) actions |= ACTION_RESTART;
    else if (MUTE.has(event.code)) actions |= ACTION_MUTE;
    if ([...LEFT, ...RIGHT, ...UP, ...DOWN, ...SHOOT, ...CONFIRM].some((c) => c === event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
    dragStart = null;
    moveTarget = null;
    pointerAim = null;
    suppressClickShot = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') usedTouch = true;
    const p = toGameCoords(event);
    if (inButton(p, PASS_BUTTON)) {
      passQueued = true;
      return;
    }
    if (inButton(p, SHOOT_BUTTON)) {
      shootQueued = true;
      pointerAim = p;
      return;
    }
    dragStart = p;
    moveTarget = p;
    // No aim here: a click only aims when it is released as a click, and a
    // kickoff click leaves no aim at all (see noteMatchStart).
    // A click also confirms: it starts the match from the title screen.
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragStart) return;
    // Dragging only moves the player; it never aims.
    moveTarget = toGameCoords(event);
  });
  const endPointer = (event) => {
    if (dragStart && event) {
      // A click (barely moved) fires one aimed shot; a drag only moves.
      const p = toGameCoords(event);
      const moved = Math.hypot(p.x - dragStart.x, p.y - dragStart.y);
      if (moved < CLICK_MAX_MOVE && !suppressClickShot) {
        shootQueued = true;
        pointerAim = p;
      }
    }
    suppressClickShot = false;
    dragStart = null;
    moveTarget = null;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', () => endPointer(null));

  return {
    /** The human player's intent for this frame. `me` positions the move target. */
    poll(me) {
      let mx = 0;
      let my = 0;
      for (const code of keys) {
        if (LEFT.has(code)) mx -= 1;
        if (RIGHT.has(code)) mx += 1;
        if (UP.has(code)) my -= 1;
        if (DOWN.has(code)) my += 1;
      }
      if (mx === 0 && my === 0 && moveTarget && me) {
        const dx = moveTarget.x - me.x;
        const dy = moveTarget.y - me.y;
        const d = Math.hypot(dx, dy);
        if (d > 14) {
          mx = dx / d;
          my = dy / d;
        } else {
          moveTarget = null;
        }
      }
      let sprint = false;
      for (const code of keys) if (SPRINT.has(code)) sprint = true;
      const out = {
        mx,
        my,
        sprint,
        shoot: shootQueued,
        pass: passQueued,
        aim: pointerAim,
      };
      shootQueued = false;
      passQueued = false;
      // The aim is one-shot: it serves this frame's shot, if any, and never
      // lingers to skew a later keyboard shot toward an old click.
      pointerAim = null;
      return out;
    },
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A fresh match starts: drop stale pointer input, and don't let the
     *  still-held kickoff click fire a shot when it is released. */
    noteMatchStart() {
      shootQueued = false;
      passQueued = false;
      pointerAim = null;
      moveTarget = null;
      if (dragStart) suppressClickShot = true;
    },
    usedTouch() {
      return usedTouch;
    },
  };
}
