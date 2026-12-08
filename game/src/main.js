// Boot and fixed-timestep 60 Hz game loop: reads keyboard & pointer actions, advances the
// deterministic world, synthesises WebAudio feedback, and renders 1280x720 frames.
//
// ?seed=N fixes randomness. ?shot=play|start|goal|end (with &seed=N) runs deterministic real
// simulation steps to stage each screenshot scene and sets window.__shotReady.
import { BALL, BEST_KEY, MATCH_LENGTHS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  ACTION_CLICK,
  ACTION_CONFIRM,
  ACTION_MUTE,
  ACTION_PASS,
  ACTION_PAUSE,
  ACTION_RESTART,
  ACTION_SHOOT,
  ACTION_SWITCH,
  ACTION_TACKLE,
  createInput,
} from './input.js';
import {
  EVENT_FULLTIME,
  EVENT_GOAL,
  EVENT_KICK,
  EVENT_OUT,
  EVENT_POST,
  EVENT_SAVE,
  EVENT_SHOT,
  EVENT_TACKLE,
  createWorld,
} from './world.js';
import {
  CTA_BUTTON_RECT,
  REMATCH_BUTTON_RECT,
  SCREEN_FULLTIME,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  TITLE_MUTE_RECT,
  TITLE_OPTION_RECTS,
  TITLE_RETURN_RECT,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const FULL_CHARGE_SECONDS = BALL.shootChargeMax;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

const game = {
  world,
  screen: SCREEN_TITLE,
  lengthIndex: 1,
  muted: false,
  shootCharge: 0,
};

function insideRect(point, rect) {
  return (
    point !== null &&
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Private browsing or blocked storage: keep result in memory for this session.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  game.screen = scene.screen;
  game.lengthIndex = scene.lengthIndex;
  window.__shotState = {
    scene: name,
    screen: scene.screen,
    scoreHome: world.state.scoreHome,
    scoreAway: world.state.scoreAway,
    phase: world.state.phase,
    timeLeft: world.state.timeLeft,
    ballZ: world.state.ball.z,
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, game.screen, {
      best: scene.best,
      muted: game.muted,
      lengthIndex: game.lengthIndex,
      shootCharge: scene.shootCharge ?? 0,
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let pendingClickPass = null;
  let lastShotPower = 0.6;
  game.input = input;
  game.audio = audio;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset(MATCH_LENGTHS[game.lengthIndex]);
    accumulator = 0;
    pendingClickPass = null;
    input.cancelCharge();
    input.takeActions();
    input.takeClick();
    input.takeSpaceTap();
    screen = SCREEN_PLAY;
    game.screen = screen;
    audio.unlock();
    audio.whistle(1);
    announce('Kickoff! Harbor Blues vs Ember Rovers.');
  }

  function endGame() {
    screen = SCREEN_FULLTIME;
    game.screen = screen;
    input.cancelCharge();
    const result = `HAR ${world.state.scoreHome} – ${world.state.scoreAway} EMB`;
    best = result;
    saveBest(result);
    announce(`Full time! Harbor Blues ${world.state.scoreHome}, Ember Rovers ${world.state.scoreAway}.`);
  }

  function playEvents(events) {
    if (events & EVENT_GOAL) {
      audio.cheer();
      audio.whistle(1);
      announce(`Goal! Harbor Blues ${world.state.scoreHome}, Ember Rovers ${world.state.scoreAway}.`);
    } else if (events & EVENT_FULLTIME) {
      audio.whistle(3);
      endGame();
    }
    if (events & EVENT_POST) {
      audio.post();
      audio.gasp();
      announce('Off the post!');
    } else if (events & EVENT_SHOT) {
      audio.kick(true, lastShotPower);
    } else if (events & EVENT_KICK) {
      audio.kick(false, 0.45);
    }
    if (events & EVENT_TACKLE) {
      audio.tackle();
    }
    if (events & EVENT_SAVE) {
      audio.save();
      announce('Great save!');
    }
    if (events & EVENT_OUT) {
      audio.whistle(1);
    }
  }

  function handleActions(frameDt) {
    const carrierIsHuman = world.state.ball.owner && world.state.ball.owner === world.state.controlled;
    game.shootCharge = (screen === SCREEN_PLAY && carrierIsHuman) ? input.charge(frameDt) : 0;
    if (!carrierIsHuman && screen === SCREEN_PLAY && !input.isChargingShot()) {
      game.shootCharge = 0;
    }

    let actions = input.takeActions();
    const spaceTapped = input.takeSpaceTap();
    const clicked = input.takeClick();
    const lengthChoice = input.takeLengthChoice();

    if (lengthChoice >= 1 && lengthChoice <= MATCH_LENGTHS.length && screen === SCREEN_TITLE) {
      game.lengthIndex = lengthChoice - 1;
      audio.click();
    }

    if (actions & ACTION_MUTE) {
      game.muted = audio.toggleMute();
      announce(game.muted ? 'Sound off.' : 'Sound on.');
    }

    // Pointer clicks on Title, Pause & Full-Time menus vs on-pitch click-to-pass!
    if (actions & ACTION_CLICK && clicked) {
      if (screen === SCREEN_TITLE) {
        if (insideRect(clicked, TITLE_MUTE_RECT)) {
          game.muted = audio.toggleMute();
          audio.click();
          announce(game.muted ? 'Sound off.' : 'Sound on.');
          return 0;
        }
        const hitOpt = TITLE_OPTION_RECTS.find((opt) => insideRect(clicked, opt));
        if (hitOpt) {
          game.lengthIndex = hitOpt.index;
          audio.click();
        } else if (insideRect(clicked, CTA_BUTTON_RECT) || clicked.y > 100) {
          startGame();
          return 0;
        }
      } else if (screen === SCREEN_FULLTIME) {
        if (insideRect(clicked, TITLE_RETURN_RECT)) {
          screen = SCREEN_TITLE;
          game.screen = screen;
          audio.click();
          announce('Title screen.');
          return 0;
        }
        if (insideRect(clicked, REMATCH_BUTTON_RECT) || clicked.y > 110) {
          startGame();
          return 0;
        }
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        game.screen = screen;
        announce('Match resumed.');
        return 0;
      } else if (screen === SCREEN_PLAY) {
        pendingClickPass = clicked;
      }
    }

    // Space confirms menus on Title/Paused/Full-Time, and switches player during active play!
    if (spaceTapped && screen === SCREEN_PLAY) {
      actions = (actions & ~ACTION_CONFIRM) | ACTION_SWITCH;
    }

    if (actions & ACTION_PAUSE && screen === SCREEN_FULLTIME) {
      screen = SCREEN_TITLE;
      game.screen = screen;
      audio.click();
      announce('Title screen.');
      return 0;
    }

    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_FULLTIME)) {
      startGame();
      return 0;
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_FULLTIME)) {
      startGame();
      return 0;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      game.screen = screen;
      input.cancelCharge();
      announce('Match paused.');
      return 0;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      game.screen = screen;
      announce('Match resumed.');
      return 0;
    }
    if (actions & ACTION_SWITCH && screen === SCREEN_PLAY) {
      audio.click();
    }
    return actions;
  }

  function step(queuedActions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null, true);
      return;
    }
    const firingShot = Boolean(queuedActions & ACTION_SHOOT);
    if (firingShot) {
      lastShotPower = Math.min(1, Math.max(0.22, input.takeShootCharge() / FULL_CHARGE_SECONDS));
    }
    const clickPass = pendingClickPass;
    pendingClickPass = null;

    const control = {
      move: input.move(),
      sprint: input.sprinting(),
      pass: Boolean(queuedActions & ACTION_PASS),
      clickPass,
      shoot: firingShot,
      shootPower: firingShot ? lastShotPower : 0,
      chargingPower: (!firingShot && game.shootCharge > 0) ? Math.min(1, game.shootCharge / FULL_CHARGE_SECONDS) : 0,
      autoReleasedShot: false,
      tackle: Boolean(queuedActions & ACTION_TACKLE) || Boolean(clickPass && world.state.ball.owner !== world.state.controlled),
      switchPlayer: Boolean(queuedActions & ACTION_SWITCH),
    };
    const events = world.step(STEP, control, false);
    if (control.autoReleasedShot) {
      lastShotPower = control.chargingPower;
      input.cancelCharge();
      game.shootCharge = 0;
    }
    playEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const queuedActions = handleActions(frameDt);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += frameDt;
      let firstStep = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(firstStep ? queuedActions : 0);
        firstStep = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, {
      best,
      muted: game.muted,
      lengthIndex: game.lengthIndex,
      shootCharge: game.shootCharge,
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      game.screen = screen;
      input.cancelCharge();
      announce('Match paused.');
    }
  });
  window.addEventListener('keydown', () => audio.unlock());
  window.addEventListener('pointerdown', () => audio.unlock());

  window.__game = game;
  announce('Sunset Strikers — Harbor Cup. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
