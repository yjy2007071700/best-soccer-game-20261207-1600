// Keyboard and pointer input. Held keys steer the active player; discrete actions are queued
// as bit flags so sub-frame taps are never lost or double-fired. Pointer clicks are recorded
// separately from stationary mouse hover so keyboard passing is never hijacked by an idle cursor.
export const ACTION_CONFIRM = 1;
export const ACTION_PASS = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PAUSE = 8;
export const ACTION_MUTE = 16;
export const ACTION_RESTART = 32;
export const ACTION_SWITCH = 64;
export const ACTION_CLICK = 128;
export const ACTION_TACKLE = 256;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter', 'Space']);
const PASS = new Set(['KeyJ', 'KeyX']);
const SHOOT = new Set(['KeyK', 'KeyZ']);
const SWITCH = new Set(['KeyQ', 'Tab', 'KeyC']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);
const LENGTH_KEYS = new Set(['Digit1', 'Digit2', 'Digit3']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let sprint = false;
  let shootHeld = false;
  let shootHeldSeconds = 0;
  let actions = 0;
  let pointer = null;
  let lastClick = null;
  let pointerDown = false;
  let lengthChoice = 0;
  let spaceTap = false;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * 1280,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SPRINT.has(event.code)) sprint = true;
    else if (SHOOT.has(event.code)) {
      if (!event.repeat) {
        shootHeld = true;
        shootHeldSeconds = 0;
        actions |= ACTION_TACKLE;
      }
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) {
        actions |= ACTION_CONFIRM;
        if (event.code === 'Space') spaceTap = true;
      }
    } else if (PASS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS | ACTION_TACKLE;
    } else if (SWITCH.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SWITCH;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (LENGTH_KEYS.has(event.code)) {
      if (!event.repeat) lengthChoice = Number(event.code.slice(-1));
    } else return;
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SPRINT.has(event.code)) sprint = false;
    else if (SHOOT.has(event.code)) {
      if (shootHeld) {
        shootHeld = false;
        actions |= ACTION_SHOOT;
      }
    }
  });

  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    sprint = false;
    shootHeld = false;
    shootHeldSeconds = 0;
    pointerDown = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    pointer = toLogical(event);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event);
    pointer = point;
    lastClick = point;
    pointerDown = true;
    actions |= ACTION_CLICK;
  });
  canvas.addEventListener('pointerup', () => {
    pointerDown = false;
  });

  return {
    move() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    sprinting() {
      return sprint;
    },
    isChargingShot() {
      return shootHeld;
    },
    charge(dt) {
      if (shootHeld) shootHeldSeconds = Math.min(2, shootHeldSeconds + dt);
      return shootHeld ? shootHeldSeconds : 0;
    },
    cancelCharge() {
      shootHeld = false;
      shootHeldSeconds = 0;
    },
    takeShootCharge() {
      const held = shootHeldSeconds;
      shootHeldSeconds = 0;
      return held;
    },
    pointer() {
      return pointer;
    },
    takeClick() {
      const clicked = lastClick;
      lastClick = null;
      return clicked;
    },
    pointerDown() {
      return pointerDown;
    },
    takeSpaceTap() {
      const tapped = spaceTap;
      spaceTap = false;
      return tapped;
    },
    takeLengthChoice() {
      const taken = lengthChoice;
      lengthChoice = 0;
      return taken;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
