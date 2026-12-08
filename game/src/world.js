// Sunset Strikers' deterministic simulation and match rules: 5v5 players, rising & curling
// ball flight, possession, tackles, diving saves, set-piece restarts, match stats and stadium FX.
import { BALL, CROWD, FIELD, FORMATION, KEEPER, MATCH_LENGTHS, PITCH, PLAYER, RESTART, TACKLE, TEAMS } from './config.js';
import { bestPassTarget, formationSpot, nearestTo, normalise, passLeadPoint, shootTarget, steerAI, wantsShot } from './ai.js';
import { attackGoal, ballOut, clampToPitch, defendGoal, inMouth, kickBall, moveBall, movePlayer, OUT_GOAL_LINE, OUT_NONE, OUT_TOUCHLINE, trappable } from './physics.js';
import { range } from './random.js';

export const EVENT_KICK = 1;
export const EVENT_SHOT = 2;
export const EVENT_SAVE = 4;
export const EVENT_POST = 8;
export const EVENT_GOAL = 16;
export const EVENT_FULLTIME = 32;
export const EVENT_OUT = 64;
export const EVENT_TACKLE = 128;

function otherTeam(team) {
  return team === 'home' ? 'away' : 'home';
}

function makePlayer(team, slot) {
  return {
    team,
    role: slot.role,
    number: slot.number,
    hair: slot.hair,
    skin: slot.skin,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: team === 'home' ? 1 : -1,
    faceY: 0,
    stride: 0,
    stamina: 100,
    sprinting: false,
    tackleCooldown: 0,
    lungeTimer: 0,
    lungeX: 0,
    lungeY: 0,
    trapCooldown: 0,
    decideTimer: 0,
    diveTarget: null,
    diveTimer: 0,
    diving: 0,
    diveDirY: 0,
  };
}

export function createWorld(random) {
  const players = [];
  for (const slot of FORMATION) {
    players.push(makePlayer('home', slot));
    players.push(makePlayer('away', slot));
  }

  const crowd = [];
  for (let index = 0; index < CROWD.count; index += 1) {
    const band = random();
    let x;
    let y;
    if (band < 0.36) {
      x = range(random, 84, FIELD.width - 84);
      y = range(random, 46, 82);
    } else if (band < 0.76) {
      x = range(random, 84, FIELD.width - 84);
      y = range(random, 646, 694);
    } else if (band < 0.88) {
      x = range(random, 18, 66);
      y = range(random, 118, 608);
    } else {
      x = range(random, 1214, 1262);
      y = range(random, 118, 608);
    }
    // Keep the top-centre broadcast scoreboard zone clean of spectator heads.
    if (y < 86 && x > FIELD.width / 2 - 225 && x < FIELD.width / 2 + 225) {
      x = x < FIELD.width / 2 ? range(random, 86, FIELD.width / 2 - 232) : range(random, FIELD.width / 2 + 232, FIELD.width - 86);
    }
    crowd.push({
      x,
      y,
      baseY: y,
      phase: random() * Math.PI * 2,
      colour: Math.floor(random() * 4),
      scarf: random() < 0.28,
    });
  }

  const confetti = [];
  for (let index = 0; index < 160; index += 1) {
    confetti.push({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      spin: 0,
      w: 7,
      h: 4,
      colour: 0,
      life: 0,
    });
  }

  const particles = [];
  for (let index = 0; index < 96; index += 1) {
    particles.push({
      active: false,
      kind: 'turf',
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      size: 3,
      colour: '#ffffff',
      life: 0,
      maxLife: 0.4,
    });
  }

  const flashes = [];
  for (let index = 0; index < 26; index += 1) {
    flashes.push({ active: false, x: 0, y: 0, life: 0, maxLife: 0.18, radius: 14 });
  }

  const trail = [];
  for (let index = 0; index < 20; index += 1) {
    trail.push({ active: false, x: 0, y: 0, z: 0, power: 0, life: 0 });
  }
  let trailCursor = 0;
  let trailSampleTimer = 0;

  const ball = {
    x: PITCH.centreX,
    y: PITCH.centreY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    rollAngle: 0,
    rollDirX: 1,
    rollDirY: 0,
    bounced: false,
    inGoalSide: 0,
    shotPower: 0,
    owner: null,
    lastTouch: 'home',
  };

  let lastShooter = null;
  let manualSwitchLock = 0;
  let looseStallTimer = 0;

  const counts = {
    passes: { home: 0, away: 0 },
    shots: { home: 0, away: 0 },
    traps: { home: 0, away: 0 },
    tackles: { home: 0, away: 0 },
    goals: { home: { shot: 0, dribble: 0 }, away: { shot: 0, dribble: 0 } },
  };

  const state = {
    players,
    ball,
    crowd,
    confetti,
    particles,
    flashes,
    trail,
    netRipple: { left: 0, leftY: PITCH.centreY, right: 0, rightY: PITCH.centreY },
    shake: { timer: 0, magnitude: 0, offsetX: 0, offsetY: 0 },
    callout: { text: '', sub: '', colour: '#fbbf24', timer: 0 },
    passPreview: null,
    crowdExcitement: 0,
    scoreHome: 0,
    scoreAway: 0,
    timeLeft: MATCH_LENGTHS[1],
    matchLength: MATCH_LENGTHS[1],
    phase: 'kickoff',
    phaseTimer: RESTART.kickoffCountdown,
    kickoffTeam: 'home',
    restartLabel: '',
    restartTeam: 'home',
    restartTaker: null,
    scorer: null,
    scoringTeam: 'home',
    goalTag: 'CLINICAL FINISH!',
    goalClock: '0:00',
    finalAlertShown: false,
    stats: {
      homeShots: 0,
      awayShots: 0,
      homeOnTarget: 0,
      awayOnTarget: 0,
      homeSaves: 0,
      awaySaves: 0,
      homeTackles: 0,
      awayTackles: 0,
      homePossession: 0,
      awayPossession: 0,
    },
    controlled: null,
    elapsed: 0,
    goalFlash: 0,
  };

  function showCallout(text, sub = '', colour = '#fbbf24', duration = 1.35) {
    state.callout.text = text;
    state.callout.sub = sub;
    state.callout.colour = colour;
    state.callout.timer = duration;
  }

  function triggerShake(magnitude, duration) {
    if (magnitude >= state.shake.magnitude || state.shake.timer <= 0) {
      state.shake.magnitude = magnitude;
      state.shake.timer = duration;
    }
  }

  function spawnParticle(kind, x, y, z, vx, vy, vz, size, colour, life) {
    for (const p of particles) {
      if (!p.active) {
        p.active = true;
        p.kind = kind;
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = vx;
        p.vy = vy;
        p.vz = vz;
        p.size = size;
        p.colour = colour;
        p.life = life;
        p.maxLife = life;
        return;
      }
    }
  }

  function burstTurf(x, y, count, speedScale, dust = false) {
    for (let i = 0; i < count; i += 1) {
      const angle = range(random, 0, Math.PI * 2);
      const spd = range(random, 24, 95) * speedScale;
      const colour = dust
        ? (i % 2 === 0 ? 'rgba(235, 224, 196, 0.78)' : 'rgba(180, 210, 168, 0.72)')
        : (i % 2 === 0 ? '#57c86c' : '#fde047');
      spawnParticle(
        dust ? 'dust' : 'turf',
        x + range(random, -5, 5),
        y + range(random, -4, 4),
        1,
        Math.cos(angle) * spd,
        Math.sin(angle) * spd * 0.65,
        range(random, 25, 85),
        dust ? range(random, 3.5, 6.5) : range(random, 2.2, 4.0),
        colour,
        range(random, 0.25, 0.48),
      );
    }
  }

  function burstCameraFlashes(count) {
    let spawned = 0;
    for (const flash of flashes) {
      if (flash.active) continue;
      const fan = crowd[Math.floor(random() * crowd.length)];
      if (!fan) break;
      flash.active = true;
      flash.x = fan.x;
      flash.y = fan.baseY;
      flash.maxLife = range(random, 0.12, 0.28);
      flash.life = flash.maxLife;
      flash.radius = range(random, 12, 24);
      spawned += 1;
      if (spawned >= count) break;
    }
  }

  function clearTrail() {
    for (const node of trail) node.active = false;
  }

  function pushOpponentClearance(spotX, spotY, teamTaking, minRadius, penaltyBoxClear = false) {
    const foeTeam = otherTeam(teamTaking);
    const ownLine = defendGoal(teamTaking);
    for (const player of players) {
      if (player.team !== foeTeam) continue;
      if (penaltyBoxClear) {
        if (teamTaking === 'home' && player.x < ownLine + 178) player.x = ownLine + 178 + range(random, 4, 24);
        if (teamTaking === 'away' && player.x > ownLine - 178) player.x = ownLine - 178 - range(random, 4, 24);
      }
      const dx = player.x - spotX;
      const dy = player.y - spotY;
      const dist = Math.hypot(dx, dy);
      if (dist < minRadius) {
        const angle = dist > 1 ? Math.atan2(dy, dx) : (teamTaking === 'home' ? 0 : Math.PI);
        player.x = spotX + Math.cos(angle) * minRadius;
        player.y = spotY + Math.sin(angle) * minRadius;
        clampToPitch(player);
      }
    }
  }

  function placeFormation() {
    ball.x = PITCH.centreX;
    ball.y = PITCH.centreY;
    for (const player of players) {
      const spot = formationSpot(player, ball);
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.stamina = 100;
      player.tackleCooldown = 0;
      player.lungeTimer = 0;
      player.trapCooldown = 0;
      player.diving = 0;
      player.diveTarget = null;
      player.diveTimer = 0;
      player.faceX = player.team === 'home' ? 1 : -1;
      player.faceY = 0;
    }
  }

  function setupKickoff(team) {
    placeFormation();
    clearTrail();
    ball.x = PITCH.centreX;
    ball.y = PITCH.centreY;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.spin = 0;
    ball.inGoalSide = 0;
    ball.shotPower = 0;
    ball.lastTouch = team;
    const taker = players
      .filter((player) => player.team === team && player.role === 'forward')
      .sort((a, b) => Math.abs(a.y - PITCH.centreY) - Math.abs(b.y - PITCH.centreY))[0];
    taker.x = PITCH.centreX - (team === 'home' ? 16 : -16);
    taker.y = PITCH.centreY;
    taker.trapCooldown = 0.55;
    taker.decideTimer = 0.25;
    pushOpponentClearance(PITCH.centreX, PITCH.centreY, team, 92, false);
    ball.owner = taker;
    state.kickoffTeam = team;
    state.phase = 'kickoff';
    state.phaseTimer = RESTART.kickoffCountdown;
    state.restartLabel = `KICKOFF! · ${TEAMS[team].short}`;
    state.restartTeam = team;
    state.restartTaker = taker;
    showCallout(`KICKOFF! · ${TEAMS[team].short}`, '', '#fbbf24', 1.0);
    manualSwitchLock = 0;
    updateControlled();
  }

  function reset(matchLength) {
    state.matchLength = matchLength;
    state.timeLeft = matchLength;
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.stats = {
      homeShots: 0,
      awayShots: 0,
      homeOnTarget: 0,
      awayOnTarget: 0,
      homeSaves: 0,
      awaySaves: 0,
      homeTackles: 0,
      awayTackles: 0,
      homePossession: 0,
      awayPossession: 0,
    };
    state.elapsed = 0;
    state.scorer = null;
    state.goalFlash = 0;
    state.finalAlertShown = false;
    state.crowdExcitement = 0.15;
    state.netRipple.left = 0;
    state.netRipple.right = 0;
    state.shake.timer = 0;
    state.callout.timer = 0;
    for (const piece of confetti) piece.active = false;
    for (const p of particles) p.active = false;
    for (const f of flashes) f.active = false;
    clearTrail();
    setupKickoff('home');
  }

  function updateControlled() {
    if (ball.owner && ball.owner.team === 'home' && ball.owner.role !== 'keeper') {
      state.controlled = ball.owner;
      manualSwitchLock = 0;
      return;
    }
    if (manualSwitchLock > 0 && state.controlled && state.controlled.team === 'home' && state.controlled.role !== 'keeper') {
      return;
    }
    let best = null;
    let bestDistance = Infinity;
    for (const player of players) {
      if (player.team !== 'home' || player.role === 'keeper') continue;
      const distance = Math.hypot(player.x - ball.x, player.y - ball.y);
      const stickiness = player === state.controlled ? -42 : 0;
      if (distance + stickiness < bestDistance) {
        bestDistance = distance + stickiness;
        best = player;
      }
    }
    state.controlled = best;
  }

  /** Manually cycle control to the next closest home outfielder to the ball. */
  function switchControlled() {
    if (ball.owner && ball.owner.team === 'home' && ball.owner.role !== 'keeper') return false;
    const candidates = players
      .filter((p) => p.team === 'home' && p.role !== 'keeper')
      .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
    if (candidates.length < 2) return false;
    const next = candidates[0] === state.controlled ? candidates[1] : candidates[0];
    state.controlled = next;
    manualSwitchLock = 1.65;
    return true;
  }

  function burstConfetti(goalSide) {
    const originX = goalSide > 0 ? PITCH.right - 30 : PITCH.left + 30;
    for (let i = 0; i < confetti.length; i += 1) {
      const piece = confetti[i];
      piece.active = true;
      if (i < 65) {
        // Goal-mouth streamer burst!
        piece.x = originX + range(random, -55, 55);
        piece.y = PITCH.centreY + range(random, -95, 95);
        piece.vx = range(random, -190, 190) - goalSide * 75;
        piece.vy = range(random, -195, 65);
      } else {
        // Stadium-wide overhead confetti shower!
        piece.x = range(random, PITCH.left + 20, PITCH.right - 20);
        piece.y = range(random, 24, 210);
        piece.vx = range(random, -65, 65);
        piece.vy = range(random, 45, 145);
      }
      piece.angle = range(random, 0, Math.PI * 2);
      piece.spin = range(random, -9, 9);
      piece.w = range(random, 6, 11);
      piece.h = range(random, 3.2, 5.5);
      piece.colour = Math.floor(random() * 5);
      piece.life = range(random, 1.8, 2.7);
    }
  }

  function giveBall(player) {
    ball.owner = player;
    ball.lastTouch = player.team;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
    ball.spin = 0;
    ball.shotPower = 0;
    ball.inGoalSide = 0;
    ball.x = player.x + player.faceX * 15;
    ball.y = player.y + player.faceY * 15;
    player.trapCooldown = 0.42;
    looseStallTimer = 0;
    if (player.role === 'keeper') {
      player.decideTimer = 0.5;
    }
  }

  function doPass(carrier, aimDir = null, clickPoint = null) {
    let tx;
    let ty;
    let passSpeed = BALL.passSpeed;

    if (clickPoint) {
      const clickedMate = nearestTo(players, carrier.team, clickPoint.x, clickPoint.y, carrier);
      if (clickedMate && Math.hypot(clickedMate.x - clickPoint.x, clickedMate.y - clickPoint.y) < 135) {
        const lead = passLeadPoint(carrier, clickedMate, BALL.passSpeed + BALL.throughBoost * 0.5);
        tx = lead.x;
        ty = lead.y;
      } else {
        tx = Math.min(PITCH.right - 18, Math.max(PITCH.left + 18, clickPoint.x));
        ty = Math.min(PITCH.bottom - 18, Math.max(PITCH.top + 18, clickPoint.y));
      }
      const dist = Math.hypot(tx - carrier.x, ty - carrier.y);
      passSpeed = Math.min(620, Math.max(380, dist * 1.45));
    } else {
      const target = bestPassTarget(players, carrier, aimDir);
      if (!target) return false;
      const dist = Math.hypot(target.x - carrier.x, target.y - carrier.y);
      passSpeed = Math.min(590, Math.max(410, BALL.passSpeed + (dist > 260 ? BALL.throughBoost : 0)));
      const lead = passLeadPoint(carrier, target, passSpeed);
      tx = lead.x;
      ty = lead.y;
    }

    const dx = tx - carrier.x;
    const dy = ty - carrier.y;
    const len = Math.hypot(dx, dy) || 1;
    carrier.faceX = dx / len;
    carrier.faceY = dy / len;
    const loft = len > 310 ? 34 : 0;
    kickBall(ball, carrier.x, carrier.y, tx, ty, passSpeed, loft, 0);
    ball.shotPower = 0.28;
    ball.lastTouch = carrier.team;
    carrier.trapCooldown = 0.32;
    counts.passes[carrier.team] += 1;
    burstTurf(carrier.x + carrier.faceX * 12, carrier.y + carrier.faceY * 12, 5, 0.7, false);
    return true;
  }

  function doShoot(carrier, charge, aimDir = null) {
    const power = Math.max(0.22, Math.min(1, charge));
    const target = shootTarget(ball, players, carrier, random, aimDir);
    const speed = BALL.shootSpeedMin + (BALL.shootSpeedMax - BALL.shootSpeedMin) * power;
    const loft = BALL.shootLoft * (0.2 + 0.8 * power);
    const curl = -target.cornerSign * (0.35 + 0.55 * power) * (carrier.team === 'home' ? 1 : -1);

    const dx = target.x - carrier.x;
    const dy = target.y - carrier.y;
    const len = Math.hypot(dx, dy) || 1;
    carrier.faceX = dx / len;
    carrier.faceY = dy / len;

    kickBall(ball, carrier.x, carrier.y, target.x, target.y, speed, loft, curl);
    ball.shotPower = power;
    ball.lastTouch = carrier.team;
    lastShooter = carrier;
    carrier.trapCooldown = 0.36;
    counts.shots[carrier.team] += 1;
    if (carrier.team === 'home') {
      state.stats.homeShots += 1;
      state.stats.homeOnTarget += 1;
    } else {
      state.stats.awayShots += 1;
      state.stats.awayOnTarget += 1;
    }
    state.crowdExcitement = Math.min(1, state.crowdExcitement + CROWD.shotBurst);
    burstTurf(carrier.x + carrier.faceX * 14, carrier.y + carrier.faceY * 14, 9, 0.9 + power * 0.5, false);
    if (power > 0.65) burstCameraFlashes(3);
  }

  function tryHumanLunge(player) {
    if (!player || ball.owner === player || player.tackleCooldown > 0) return false;
    const target = ball.owner ?? ball;
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 135) return false;
    const len = dist || 1;
    player.lungeX = (dx / len) * TACKLE.lungeSpeed;
    player.lungeY = (dy / len) * TACKLE.lungeSpeed;
    player.lungeTimer = TACKLE.lungeDuration;
    player.faceX = dx / len;
    player.faceY = dy / len;
    burstTurf(player.x, player.y + 6, 7, 0.85, true);
    if (dist > TACKLE.range + 10) {
      player.tackleCooldown = TACKLE.cooldown * 0.7;
    }
    return true;
  }

  function tryTraps() {
    if (ball.owner !== null || !trappable(ball)) return null;
    let best = null;
    let bestDist = 26;
    for (const player of players) {
      if (player.trapCooldown > 0) continue;
      const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = player;
      }
    }
    if (best) {
      giveBall(best);
      counts.traps[best.team] += 1;
      return best;
    }
    return null;
  }

  function tryKeeperSave() {
    if (ball.owner !== null || ball.inGoalSide !== 0) return 0;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < 340 || ball.z > KEEPER.reachZ) return 0;
    const headingRight = ball.vx > 0;
    const goal = headingRight ? attackGoal('home') : attackGoal('away');
    const defending = headingRight ? 'away' : 'home';
    if (Math.abs(ball.x - goal.x) > 360) return 0;
    const keeper = players.find((player) => player.team === defending && player.role === 'keeper');
    if (!keeper || keeper.trapCooldown > 0) return 0;
    const reach = keeper.diving > 0 ? 28 : 23;
    if (Math.hypot(keeper.x - ball.x, keeper.y - ball.y) > reach) return 0;

    keeper.diving = 0.3;
    keeper.diveDirY = Math.sign(ball.y - keeper.y) || 1;
    keeper.trapCooldown = 0.28;
    if (defending === 'home') state.stats.homeSaves += 1;
    else state.stats.awaySaves += 1;

    showCallout('GREAT SAVE!', '', '#4ce0d2', 1.2);
    state.crowdExcitement = Math.min(1, state.crowdExcitement + 0.35);
    burstCameraFlashes(4);
    burstTurf(keeper.x, keeper.y, 7, 0.8, true);

    if (speed < 720 && ball.z < 20) {
      giveBall(keeper);
      return EVENT_SAVE;
    }

    // Blistering strike: parry wide toward the flank / touchline rather than straight back onto the penalty spot.
    const reboundDirX = headingRight ? -1 : 1;
    const flankSign = Math.sign(ball.y - PITCH.centreY) || (random() < 0.5 ? -1 : 1);
    ball.vx = reboundDirX * range(random, 210, 340);
    ball.vy = flankSign * range(random, 220, 340);
    ball.vz = range(random, 32, 68);
    ball.shotPower = 0.3;
    ball.lastTouch = defending;
    return EVENT_SAVE;
  }

  function tryTackles(controlRef = null) {
    const carrier = ball.owner;
    if (!carrier || carrier.trapCooldown > 0) return 0;
    for (const player of players) {
      if (player.team === carrier.team || player.tackleCooldown > 0) continue;
      const reach = player.lungeTimer > 0 ? TACKLE.range + 7 : TACKLE.range;
      if (Math.hypot(player.x - carrier.x, player.y - carrier.y) > reach) continue;

      const behindHuman = Boolean(
        controlRef &&
        carrier === state.controlled &&
        ((player.x - carrier.x) * carrier.faceX + (player.y - carrier.y) * carrier.faceY) < -4
      );
      const baseOutfieldChance = behindHuman ? 0.15 : 0.44;
      const tackleChance = player.role === 'keeper' ? 0.8 : player.lungeTimer > 0 ? 0.88 : baseOutfieldChance;
      player.tackleCooldown = player.role === 'keeper' ? 0.58 : TACKLE.cooldown;

      // If the human striker is already mid-windup on a charged shot, release it under pressure!
      if (controlRef && carrier === state.controlled && (controlRef.chargingPower ?? 0) >= 0.14) {
        doShoot(carrier, Math.min(1, controlRef.chargingPower), controlRef.move);
        controlRef.autoReleasedShot = true;
        return EVENT_KICK | EVENT_SHOT;
      }
      if (random() > tackleChance) continue;

      const dx = carrier.x - player.x;
      const dy = carrier.y - player.y;
      const distance = Math.hypot(dx, dy) || 1;
      counts.tackles[player.team] += 1;
      if (player.team === 'home') state.stats.homeTackles += 1;
      else state.stats.awayTackles += 1;

      carrier.trapCooldown = 0.52;
      burstTurf(carrier.x, carrier.y + 4, 9, 0.9, true);

      // Clean standing steal when lunging or close, else pop the ball loose.
      if (player.lungeTimer > 0 || player.role === 'keeper') {
        giveBall(player);
        if (player.role !== 'keeper') showCallout('CLEAN TACKLE!', '', '#fbbf24', 0.72);
      } else {
        ball.owner = null;
        ball.vx = (dx / distance) * TACKLE.looseSpeed + player.vx * 0.45;
        ball.vy = (dy / distance) * TACKLE.looseSpeed + player.vy * 0.45;
        ball.z = 0;
        ball.shotPower = 0;
        ball.lastTouch = player.team;
      }
      return EVENT_TACKLE;
    }
    return 0;
  }

  function awardGoal(scoringTeam) {
    if (scoringTeam === 'home') state.scoreHome += 1;
    else state.scoreAway += 1;
    const wasDribble = Boolean(ball.owner);
    const shotSpeed = Math.hypot(ball.vx, ball.vy);
    counts.goals[scoringTeam][wasDribble ? 'dribble' : 'shot'] += 1;
    const credit = (lastShooter && lastShooter.team === scoringTeam)
      ? lastShooter
      : players.find((p) => p.team === scoringTeam && p.role === 'forward') ?? lastShooter;
    state.scorer = credit;
    state.scoringTeam = scoringTeam;
    const played = Math.max(1, Math.min(state.matchLength, Math.round(state.matchLength - state.timeLeft)));
    state.goalClock = `${Math.floor(played / 60)}:${String(played % 60).padStart(2, '0')}`;
    if (!wasDribble && (ball.z >= 13 || (ball.shotPower >= 0.72 && Math.abs(ball.y - PITCH.centreY) > 26))) {
      state.goalTag = 'TOP CORNER!';
    } else if (!wasDribble && shotSpeed >= 730) {
      state.goalTag = 'ROCKET SHOT!';
    } else if (wasDribble) {
      state.goalTag = 'TAP-IN!';
    } else {
      state.goalTag = 'CLINICAL FINISH!';
    }
    state.phase = 'goal';
    state.phaseTimer = RESTART.goalCelebration;
    state.goalFlash = 1;
    state.crowdExcitement = 1;
    state.callout.timer = 0;

    const goalSide = scoringTeam === 'home' ? 1 : -1;
    ball.owner = null;
    ball.inGoalSide = goalSide;
    if (Math.abs(ball.vx) < 160) ball.vx = goalSide * 240;

    if (goalSide > 0) {
      state.netRipple.right = 1;
      state.netRipple.rightY = ball.y;
    } else {
      state.netRipple.left = 1;
      state.netRipple.leftY = ball.y;
    }

    triggerShake(6.5, 0.32);
    burstConfetti(goalSide);
    burstCameraFlashes(14);
  }

  function awardRestart(kind) {
    let team;
    let label;
    let spot;
    let penaltyClear = false;

    if (kind === OUT_TOUCHLINE) {
      team = otherTeam(ball.lastTouch);
      label = 'THROW-IN';
      spot = {
        x: Math.min(PITCH.right - 36, Math.max(PITCH.left + 36, ball.x)),
        y: ball.y <= PITCH.centreY ? PITCH.top + 18 : PITCH.bottom - 18,
      };
    } else {
      const crossedRight = ball.x >= PITCH.centreX;
      const attacker = crossedRight ? 'home' : 'away';
      if (ball.lastTouch === attacker) {
        team = otherTeam(attacker);
        label = 'GOAL KICK';
        penaltyClear = true;
        const line = defendGoal(team);
        const sideY = ball.y < PITCH.centreY ? -32 : 32;
        spot = { x: line + (team === 'home' ? 66 : -66), y: PITCH.centreY + sideY };
      } else {
        team = attacker;
        label = 'CORNER';
        const cornerX = crossedRight ? PITCH.right - 20 : PITCH.left + 20;
        const cornerY = ball.y <= PITCH.centreY ? PITCH.top + 20 : PITCH.bottom - 20;
        spot = { x: cornerX, y: cornerY };
      }
    }

    clearTrail();
    ball.x = spot.x;
    ball.y = spot.y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.spin = 0;
    ball.shotPower = 0;
    ball.inGoalSide = 0;
    ball.owner = null;

    let taker;
    if (label === 'GOAL KICK') {
      taker = players.find((player) => player.team === team && player.role === 'keeper');
    } else {
      taker = players
        .filter((player) => player.team === team && player.role !== 'keeper')
        .sort((a, b) => Math.hypot(a.x - spot.x, a.y - spot.y) - Math.hypot(b.x - spot.x, b.y - spot.y))[0];
    }
    if (taker) {
      const inwardX = PITCH.centreX - spot.x;
      const inwardY = PITCH.centreY - spot.y;
      const len = Math.hypot(inwardX, inwardY) || 1;
      taker.faceX = inwardX / len;
      taker.faceY = inwardY / len;
      taker.x = spot.x - taker.faceX * 14;
      taker.y = spot.y - taker.faceY * 14;
      clampToPitch(taker);
      taker.vx = 0;
      taker.vy = 0;
      taker.trapCooldown = 0.45;
      taker.decideTimer = 0.18;
    }

    pushOpponentClearance(spot.x, spot.y, team, 110, penaltyClear);

    state.restartLabel = `${label} · ${TEAMS[team].short}`;
    state.restartTeam = team;
    state.phase = 'restart';
    state.phaseTimer = RESTART.pause;
    state.restartTaker = taker ?? null;
    showCallout(`${label} · ${TEAMS[team].short}`, '', TEAMS[team].accent, 1.15);
  }

  function stepFX(dt) {
    state.crowdExcitement = Math.max(0.12, state.crowdExcitement - CROWD.excitementDecay * dt);
    state.netRipple.left = Math.max(0, state.netRipple.left - dt * 1.1);
    state.netRipple.right = Math.max(0, state.netRipple.right - dt * 1.1);

    if (state.callout.timer > 0) state.callout.timer = Math.max(0, state.callout.timer - dt);
    if (state.shake.timer > 0) {
      state.shake.timer = Math.max(0, state.shake.timer - dt);
      const decay = state.shake.timer * 3.2;
      const mag = state.shake.magnitude * Math.min(1, decay);
      state.shake.offsetX = Math.sin(state.elapsed * 58) * mag;
      state.shake.offsetY = Math.cos(state.elapsed * 47) * mag * 0.75;
    } else {
      state.shake.offsetX = 0;
      state.shake.offsetY = 0;
      state.shake.magnitude = 0;
    }

    for (const piece of confetti) {
      if (!piece.active) continue;
      piece.life -= dt;
      if (piece.life <= 0) {
        piece.active = false;
        continue;
      }
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.vx *= Math.exp(-1.4 * dt);
      piece.vy += 88 * dt;
      piece.angle += piece.spin * dt;
    }

    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vz -= 210 * dt;
      p.vx *= Math.exp(-3.2 * dt);
      p.vy *= Math.exp(-3.2 * dt);
    }

    for (const flash of flashes) {
      if (!flash.active) continue;
      flash.life -= dt;
      if (flash.life <= 0) flash.active = false;
    }

    for (const node of trail) {
      if (!node.active) continue;
      node.life -= dt * 2.8;
      if (node.life <= 0) node.active = false;
    }

    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    if (ball.owner === null && ball.inGoalSide === 0 && (ballSpeed > 235 || ball.z > 4)) {
      trailSampleTimer -= dt;
      if (trailSampleTimer <= 0) {
        trailSampleTimer = 1 / 60;
        const slot = trail[trailCursor];
        trailCursor = (trailCursor + 1) % trail.length;
        slot.active = true;
        slot.x = ball.x;
        slot.y = ball.y;
        slot.z = ball.z;
        slot.power = ball.shotPower;
        slot.life = 1;
      }
    }
  }

  /**
   * Advance the simulation by one fixed step.
   * When `harmless` is true (live interactive Title backdrop), runs an exhibition AI rally
   * without ticking the match clock or firing match-end events.
   */
  function step(dt, control, harmless) {
    let events = 0;
    state.elapsed += dt;
    stepFX(dt);

    if (manualSwitchLock > 0) manualSwitchLock = Math.max(0, manualSwitchLock - dt);
    for (const player of players) {
      if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
      if (player.lungeTimer > 0) player.lungeTimer -= dt;
      if (player.trapCooldown > 0) player.trapCooldown -= dt;
      if (player.decideTimer > 0) player.decideTimer -= dt;
      if (player.diveTimer > 0) player.diveTimer -= dt;
      if (player.diving > 0) player.diving -= dt;
    }
    if (state.goalFlash > 0) state.goalFlash = Math.max(0, state.goalFlash - dt * 0.75);

    if (state.phase === 'fulltime' && !harmless) return events;

    if (state.phase === 'kickoff' || state.phase === 'restart') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        const taker = state.restartTaker;
        state.phase = 'play';
        if (taker) {
          giveBall(taker);
          // On set-pieces, AI takers and goalkeepers distribute immediately so restarts never stall.
          if (harmless || !control || taker !== state.controlled || taker.role === 'keeper') {
            if (doPass(taker, null, null)) events |= EVENT_KICK;
          }
        }
        updateControlled();
      }
      return events;
    }

    if (state.phase === 'goal') {
      moveBall(ball, dt);
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        if (!harmless && state.timeLeft <= 0) {
          state.phase = 'fulltime';
          return EVENT_FULLTIME;
        }
        setupKickoff(otherTeam(state.scoringTeam));
      }
      return events;
    }

    // --- phase 'play' ---
    if (!harmless) {
      state.timeLeft -= dt;
      if (!state.finalAlertShown && state.timeLeft <= 15 && state.timeLeft > 13.5) {
        state.finalAlertShown = true;
        showCallout('FINAL 15s!', '', '#fb923c', 1.2);
      }
      if (ball.owner) {
        if (ball.owner.team === 'home') state.stats.homePossession += dt;
        else state.stats.awayPossession += dt;
      }
    }

    if (control?.switchPlayer) {
      switchControlled();
    }
    updateControlled();

    const controlled = harmless ? null : state.controlled;
    state.passPreview = (!harmless && controlled && ball.owner === controlled)
      ? bestPassTarget(players, controlled, control?.move ?? null)
      : null;

    if (control?.tackle && controlled && ball.owner !== controlled) {
      if (tryHumanLunge(controlled)) events |= EVENT_TACKLE;
    }

    for (const player of players) {
      let steer;
      let sprint = false;
      if (player === controlled) {
        if (control) {
          steer = normalise(control.move ?? { x: 0, y: 0 });
          sprint = Boolean(control.sprint);
        } else {
          const auto = autopilotSteer(player);
          steer = normalise(auto);
          sprint = Boolean(auto.sprint);
        }
      } else {
        const ai = steerAI(player, state, controlled);
        steer = ai ? normalise(ai) : { x: 0, y: 0 };
        sprint = Boolean(ai?.sprint);
      }

      const tired = PLAYER.minSpeedFactor + (1 - PLAYER.minSpeedFactor) * (player.stamina / 100);
      const baseSpeed = player.role === 'keeper' ? KEEPER.speed : PLAYER.speed;
      const sprintSpeed = player.role === 'keeper' ? KEEPER.diveSpeed : PLAYER.speed * PLAYER.sprintMultiplier;
      const speed = (sprint && player.stamina > 2 ? sprintSpeed : baseSpeed) * tired;
      player.sprinting = sprint && player.stamina > 2 && (steer.x !== 0 || steer.y !== 0);
      player.stamina = Math.min(100, Math.max(0, player.stamina + (player.sprinting ? -PLAYER.staminaDrain : PLAYER.staminaRegen) * dt));

      if (player.lungeTimer > 0) {
        player.vx = player.lungeX;
        player.vy = player.lungeY;
      } else {
        player.vx = steer.x * speed;
        player.vy = steer.y * speed;
      }

      const actualSpeed = Math.hypot(player.vx, player.vy);
      if (actualSpeed > 8) {
        player.stride = (player.stride + actualSpeed * dt * 0.055) % (Math.PI * 2);
      }
      if (steer.x !== 0 || steer.y !== 0) {
        player.faceX = steer.x;
        player.faceY = steer.y;
      } else if (ball.owner !== player) {
        const lookX = ball.x - player.x;
        const lookY = ball.y - player.y;
        const lookLen = Math.hypot(lookX, lookY);
        if (lookLen > 4) {
          player.faceX = lookX / lookLen;
          player.faceY = lookY / lookLen;
        }
      }
      movePlayer(player, player.vx, player.vy, dt);
    }

    // Solid body separation between players.
    for (let first = 0; first < players.length; first += 1) {
      for (let second = first + 1; second < players.length; second += 1) {
        const a = players[first];
        const b = players[second];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy);
        const minDistance = PLAYER.radius * 2 - 2;
        if (distance > 0 && distance < minDistance) {
          const push = (minDistance - distance) / 2;
          const nx = dx / distance;
          const ny = dy / distance;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          clampToPitch(a);
          clampToPitch(b);
        }
      }
    }

    // Carrier pass & shot decisions.
    const carrier = ball.owner;
    if (carrier) {
      if (carrier === controlled && control) {
        if (control.clickPass) {
          if (doPass(carrier, null, control.clickPass)) events |= EVENT_KICK;
        } else if (control.pass) {
          if (doPass(carrier, control.move, null)) events |= EVENT_KICK;
        } else if (control.shoot) {
          doShoot(carrier, Math.min(1, control.shootPower ?? 0), control.move);
          events |= EVENT_KICK | EVENT_SHOT;
        }
      } else if (carrier !== controlled && carrier.decideTimer <= 0) {
        carrier.decideTimer = carrier.role === 'keeper' ? 0.3 : 0.42;
        if (carrier.role === 'keeper') {
          if (doPass(carrier, null, null)) events |= EVENT_KICK;
        } else if (wantsShot(carrier, players)) {
          doShoot(carrier, range(random, 0.52, 0.96), null);
          events |= EVENT_KICK | EVENT_SHOT;
        } else {
          const nearestFoe = nearestTo(players, otherTeam(carrier.team), carrier.x, carrier.y, null);
          const pressed = nearestFoe && Math.hypot(nearestFoe.x - carrier.x, nearestFoe.y - carrier.y) < 92;
          const nearEdge = carrier.x < PITCH.left + 44 || carrier.x > PITCH.right - 44 || carrier.y < PITCH.top + 38 || carrier.y > PITCH.bottom - 38;
          if ((pressed && random() < 0.56) || (nearEdge && random() < 0.72)) {
            if (doPass(carrier, null, null)) events |= EVENT_KICK;
          }
        }
      }
    }

    // Ball motion, woodwork, keeper saves, traps & tackles.
    if (ball.owner) {
      const owner = ball.owner;
      const targetX = owner.x + owner.faceX * 18;
      const targetY = owner.y + owner.faceY * 18;
      const follow = 1 - Math.exp(-PLAYER.dribbleFollow * dt);
      ball.x += (targetX - ball.x) * follow;
      ball.y += (targetY - ball.y) * follow;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      const dribbleSpeed = Math.hypot(owner.vx, owner.vy);
      if (dribbleSpeed > 6) {
        ball.rollDirX = owner.vx / dribbleSpeed;
        ball.rollDirY = owner.vy / dribbleSpeed;
        ball.rollAngle = (ball.rollAngle + dribbleSpeed * dt * 0.085) % (Math.PI * 2);
      }
      looseStallTimer = 0;
    } else {
      if (moveBall(ball, dt)) {
        events |= EVENT_POST;
        triggerShake(4.8, 0.24);
        showCallout('OFF THE POST!', '', '#fbbf24', 1.2);
        burstTurf(ball.x, ball.y, 10, 1.1, false);
      }
      if (ball.bounced) {
        burstTurf(ball.x, ball.y, 4, 0.55, false);
      }
      events |= tryKeeperSave();
      tryTraps();

      // Anti-deadlock guard if a loose ball ever comes to rest in an awkward corner pocket.
      if (Math.hypot(ball.vx, ball.vy) < 15) {
        looseStallTimer += dt;
        if (looseStallTimer > 2.4) {
          ball.x = Math.min(PITCH.right - 28, Math.max(PITCH.left + 28, ball.x));
          ball.y = Math.min(PITCH.bottom - 28, Math.max(PITCH.top + 28, ball.y));
          looseStallTimer = 0;
        }
      } else {
        looseStallTimer = 0;
      }
    }

    events |= tryTackles(control);

    // Goal line and out-of-play arbitration (applies whether dribbled or struck free).
    const line = ball.x <= PITCH.left ? PITCH.left : ball.x >= PITCH.right ? PITCH.right : null;
    if (line !== null && inMouth(ball.y) && ball.z < PITCH.crossbarZ) {
      if (harmless) {
        setupKickoff(line === PITCH.right ? 'away' : 'home');
      } else {
        awardGoal(line === PITCH.right ? 'home' : 'away');
        events |= EVENT_GOAL;
      }
    } else {
      const out = ballOut(ball);
      if (out !== OUT_NONE) {
        if (ball.owner) ball.lastTouch = ball.owner.team;
        awardRestart(out);
        if (!harmless) events |= EVENT_OUT;
      }
    }

    if (!harmless && state.timeLeft <= 0) {
      state.timeLeft = 0;
      if (state.phase === 'play') {
        state.phase = 'fulltime';
        events |= EVENT_FULLTIME;
      }
    }
    return events;
  }

  /** Autopilot steering the home team's active player during deterministic screenshot scenes. */
  function autopilotSteer(player) {
    const goal = attackGoal('home');
    if (ball.owner === player) {
      if (player.decideTimer <= 0) {
        player.decideTimer = 0.42;
        if (wantsShot(player, players)) {
          doShoot(player, range(random, 0.68, 0.98), null);
        } else {
          const nearestFoe = nearestTo(players, 'away', player.x, player.y, null);
          const pressed = nearestFoe && Math.hypot(nearestFoe.x - player.x, nearestFoe.y - player.y) < 88;
          if (pressed && random() < 0.52) doPass(player, null, null);
        }
      }
      const nearestFoe = nearestTo(players, 'away', player.x, player.y, null);
      let dx = goal.x - player.x;
      let dy = PITCH.centreY - player.y;
      if (nearestFoe && Math.hypot(nearestFoe.x - player.x, nearestFoe.y - player.y) < 92) {
        dx += (player.x - nearestFoe.x) * 0.65;
        dy += (player.y - nearestFoe.y) * 0.65;
      }
      if (player.y < PITCH.top + 52) dy += 50;
      if (player.y > PITCH.bottom - 52) dy -= 50;
      return { x: dx, y: dy, sprint: Math.hypot(dx, dy) > 210 };
    }
    const target = ball.owner ?? ball;
    return { x: target.x - player.x, y: target.y - player.y, sprint: true };
  }

  reset(MATCH_LENGTHS[1]);

  return {
    state,
    counts,
    reset,
    step,
    switchControlled,
    controlled() {
      return state.controlled;
    },
    scoreLine() {
      return `${TEAMS.home.short} ${state.scoreHome} - ${state.scoreAway} ${TEAMS.away.short}`;
    },
    resultText() {
      if (state.scoreHome > state.scoreAway) return 'Harbor Blues win!';
      if (state.scoreHome < state.scoreAway) return 'Ember Rovers win.';
      return 'Nothing between them under the lights.';
    },
  };
}
