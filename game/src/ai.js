// Tactical 5v5 AI: fluid team shape, diagonal forward runs, triangle support spacing,
// directional pass magnetism, smart shot placement and agile goalkeeper positioning.
import { FORMATION, KEEPER, PITCH } from './config.js';
import { attackGoal, defendGoal } from './physics.js';

/** Base formation anchor shifted organically with the ball so team shape breathes with play. */
export function formationSpot(player, ball) {
  const slot = FORMATION.find((entry) => entry.number === player.number);
  const base = slot ? slot[player.team] : [0.5, 0.5];
  const x = PITCH.left + base[0] * (PITCH.right - PITCH.left);
  const y = PITCH.top + base[1] * (PITCH.bottom - PITCH.top);
  const pullX = player.role === 'keeper' ? 0.04 : player.role === 'defender' ? 0.24 : 0.28;
  const pullY = player.role === 'keeper' ? 0.05 : 0.18;
  return {
    x: x + (ball.x - x) * pullX,
    y: y + (ball.y - y) * pullY,
  };
}

/** Nearest player on `team` to (x, y), excluding `except`. */
export function nearestTo(players, team, x, y, except) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (player.team !== team || player === except) continue;
    const distance = Math.hypot(player.x - x, player.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = player;
    }
  }
  return best;
}

/** Passing or shooting corridor clearance: 1 when clean, lower when an opponent blocks the line. */
export function laneOpen(players, from, to, againstTeam, skipKeeper = false) {
  let clearance = 1;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy || 1;
  const length = Math.sqrt(lengthSquared);
  for (const player of players) {
    if (player.team !== againstTeam) continue;
    if (skipKeeper && player.role === 'keeper') continue;
    let t = ((player.x - from.x) * dx + (player.y - from.y) * dy) / lengthSquared;
    t = Math.min(1, Math.max(0, t));
    if (t * length < 38) continue;
    const nearX = from.x + dx * t;
    const nearY = from.y + dy * t;
    const gap = Math.hypot(player.x - nearX, player.y - nearY);
    if (gap < 24) return 0.2;
    if (gap < 42) clearance = Math.min(clearance, 0.55);
  }
  return clearance;
}

/**
 * Pick the best teammate to receive a pass. When `aimDir` is supplied (human directional input),
 * strongly favours teammates inside that cone; otherwise rewards forward progression and space.
 */
export function bestPassTarget(players, carrier, aimDir = null) {
  const goal = attackGoal(carrier.team);
  const foeTeam = carrier.team === 'home' ? 'away' : 'home';
  const hasAim = Boolean(aimDir && Math.hypot(aimDir.x, aimDir.y) > 0.25);
  let aimX = 0;
  let aimY = 0;
  if (hasAim) {
    const len = Math.hypot(aimDir.x, aimDir.y);
    aimX = aimDir.x / len;
    aimY = aimDir.y / len;
  }

  let best = null;
  let bestScore = -Infinity;
  for (const player of players) {
    if (player.team !== carrier.team || player === carrier) continue;
    if (player.role === 'keeper' && !hasAim) continue;
    const dx = player.x - carrier.x;
    const dy = player.y - carrier.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 42 || distance > 580) continue;

    const forward = dx * goal.direction;
    if (!hasAim && forward < -75) continue;

    const open = laneOpen(players, carrier, player, foeTeam);
    const nearestMarker = nearestTo(players, foeTeam, player.x, player.y, null);
    const markerGap = nearestMarker ? Math.min(130, Math.hypot(nearestMarker.x - player.x, nearestMarker.y - player.y)) : 130;

    let score;
    if (hasAim) {
      const dot = (dx / distance) * aimX + (dy / distance) * aimY;
      if (dot < -0.15) continue;
      score = dot * 260 + open * 130 + markerGap * 0.45 - distance * 0.22;
    } else {
      score = forward * 1.35 + open * 150 + markerGap * 0.55 - distance * 0.24;
    }
    if (score > bestScore) {
      bestScore = score;
      best = player;
    }
  }
  if (!best && hasAim) return bestPassTarget(players, carrier, null);
  return bestScore > -40 ? best : null;
}

/** Lead a pass ahead of a moving receiver while keeping the target safely inside the touchlines. */
export function passLeadPoint(carrier, target, passSpeed) {
  const goal = attackGoal(carrier.team);
  const distance = Math.hypot(target.x - carrier.x, target.y - carrier.y);
  const flight = Math.min(0.85, distance / Math.max(200, passSpeed));
  const forwardBonus = target.role === 'forward' ? goal.direction * 22 : 0;
  const tx = target.x + target.vx * flight * 0.78 + forwardBonus;
  const ty = target.y + target.vy * flight * 0.78;
  return {
    x: Math.min(PITCH.right - 26, Math.max(PITCH.left + 26, tx)),
    y: Math.min(PITCH.bottom - 24, Math.max(PITCH.top + 24, ty)),
  };
}

/** Aim a shot at the open corner furthest from the keeper, steered by optional human aim. */
export function shootTarget(ball, players, carrier, random, aimDir = null) {
  const goal = attackGoal(carrier.team);
  const keeper = players.find((player) => player.team !== carrier.team && player.role === 'keeper');
  let cornerSign;
  if (aimDir && Math.abs(aimDir.y) > 0.24) {
    cornerSign = Math.sign(aimDir.y);
  } else {
    const keeperSide = keeper ? Math.sign(keeper.y - PITCH.centreY) || 1 : 1;
    cornerSign = -keeperSide;
  }
  const aimY = PITCH.centreY + cornerSign * (PITCH.goalHalf - 14) + (random() - 0.5) * 20;
  return {
    x: goal.x + goal.direction * 30,
    y: Math.min(PITCH.centreY + PITCH.goalHalf - 6, Math.max(PITCH.centreY - PITCH.goalHalf + 6, aimY)),
    cornerSign,
  };
}

/** True when an AI or autopilot carrier is within striking range with a viable sight of goal. */
export function wantsShot(carrier, players) {
  const goal = attackGoal(carrier.team);
  const distance = Math.hypot(goal.x - carrier.x, PITCH.centreY - carrier.y);
  if (distance > 325) return false;
  const toGoalX = goal.x - carrier.x;
  const toGoalY = PITCH.centreY - carrier.y;
  if (carrier.faceX * toGoalX + carrier.faceY * toGoalY <= -15) return false;
  if (distance < 115) return true;

  const foeTeam = carrier.team === 'home' ? 'away' : 'home';
  const keeper = players.find((player) => player.team === foeTeam && player.role === 'keeper');
  const keeperSide = keeper ? Math.sign(keeper.y - PITCH.centreY) || 1 : 1;
  const farCorner = { x: goal.x, y: PITCH.centreY - keeperSide * (PITCH.goalHalf - 14) };
  const nearCorner = { x: goal.x, y: PITCH.centreY + keeperSide * (PITCH.goalHalf - 16) };
  return (
    laneOpen(players, carrier, farCorner, foeTeam, true) > 0.45 ||
    laneOpen(players, carrier, nearCorner, foeTeam, true) > 0.75
  );
}

/** Push off-ball teammates apart so 5v5 formations stay readable and never clump on one spot. */
function spreadFromTeammates(player, players, targetX, targetY) {
  let tx = targetX;
  let ty = targetY;
  for (const mate of players) {
    if (mate === player || mate.team !== player.team || mate.role === 'keeper') continue;
    const dx = tx - mate.x;
    const dy = ty - mate.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0 && dist < 82) {
      const push = ((82 - dist) / 82) * 44;
      tx += (dx / dist) * push;
      ty += (dy / dist) * push;
    }
  }
  return {
    x: Math.min(PITCH.right - 28, Math.max(PITCH.left + 28, tx)),
    y: Math.min(PITCH.bottom - 26, Math.max(PITCH.top + 26, ty)),
  };
}

/**
 * Steer one AI player for a single step. Returns a directional offset `{ x, y, sprint }`
 * (or `null` for the human-controlled player).
 */
export function steerAI(player, state, controlled) {
  const { ball, players } = state;
  if (player === controlled) return null;
  const goal = attackGoal(player.team);
  const ownGoal = defendGoal(player.team);
  const foeTeam = player.team === 'home' ? 'away' : 'home';

  if (player.role === 'keeper') {
    if (ball.owner === player) {
      const openX = ownGoal + goal.direction * 54;
      const openY = PITCH.centreY + (player.y >= PITCH.centreY ? 34 : -34);
      return { x: openX - player.x, y: openY - player.y, sprint: false };
    }
    const maxOffset = PITCH.goalHalf - 10;
    const targetY = Math.min(
      PITCH.centreY + maxOffset,
      Math.max(PITCH.centreY - maxOffset, PITCH.centreY + (ball.y - PITCH.centreY) * 0.56),
    );
    const depthOut = Math.abs(ball.x - ownGoal) < 280 ? 34 : 24;
    const targetX = ownGoal + goal.direction * depthOut;

    if (ball.owner && ball.owner.team !== player.team) {
      const ownerDistance = Math.hypot(ball.owner.x - ownGoal, ball.owner.y - PITCH.centreY);
      if (ownerDistance < 185) {
        const closeX = ball.owner.x + (ownGoal - ball.owner.x) * 0.44;
        const closeY = ball.owner.y + (PITCH.centreY - ball.owner.y) * 0.44;
        return { x: closeX - player.x, y: closeY - player.y, sprint: true };
      }
    }

    if (ball.owner === null) {
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      const headingHere = (player.team === 'home' && ball.vx < -40) || (player.team === 'away' && ball.vx > 40);
      if (headingHere && ballSpeed > 330 && ball.z < PITCH.crossbarZ + 6) {
        if (player.diveTarget === null) {
          const timeToLine = Math.min(1.1, Math.abs((ownGoal - ball.x) / (ball.vx || 1)));
          const crossY = Math.min(
            PITCH.centreY + PITCH.goalHalf + 4,
            Math.max(PITCH.centreY - PITCH.goalHalf - 4, ball.y + ball.vy * timeToLine),
          );
          player.diveTarget = { x: ownGoal + goal.direction * 14, y: crossY };
          player.diveTimer = 0.13;
        }
        if (player.diveTimer > 0) {
          return { x: targetX - player.x, y: targetY - player.y, sprint: false };
        }
        player.diving = Math.abs(player.diveTarget.y - player.y) > 10 ? 0.24 : 0;
        player.diveDirY = Math.sign(player.diveTarget.y - player.y);
        return { x: player.diveTarget.x - player.x, y: player.diveTarget.y - player.y, sprint: true };
      }
      player.diveTarget = null;
      player.diveTimer = 0;
      if (ballSpeed < 285 && Math.hypot(ball.x - ownGoal, ball.y - PITCH.centreY) < KEEPER.diveRange && ball.z < KEEPER.reachZ) {
        return { x: ball.x - player.x, y: ball.y - player.y, sprint: true };
      }
    }
    return { x: targetX - player.x, y: targetY - player.y, sprint: false };
  }

  // AI ball carrier: attack goal at an angle, weave past markers and stay inside touchlines.
  if (ball.owner === player) {
    const nearestFoe = nearestTo(players, foeTeam, player.x, player.y, null);
    let dx = goal.x - player.x;
    let dy = PITCH.centreY - player.y;
    if (nearestFoe) {
      const foeDist = Math.hypot(nearestFoe.x - player.x, nearestFoe.y - player.y);
      if (foeDist < 98 && foeDist > 1) {
        const evadeWeight = ((98 - foeDist) / 98) * 115;
        dx += ((player.x - nearestFoe.x) / foeDist) * evadeWeight * 0.55;
        dy += ((player.y - nearestFoe.y) / foeDist) * evadeWeight;
      }
    }
    if (player.y < PITCH.top + 54) dy += 55;
    if (player.y > PITCH.bottom - 54) dy -= 55;
    return { x: dx, y: dy, sprint: Math.hypot(goal.x - player.x, PITCH.centreY - player.y) > 185 };
  }

  // Teammates when in possession: forwards make diagonal box runs; defenders form triangles.
  if (ball.owner && ball.owner.team === player.team) {
    const carrier = ball.owner;
    const spot = formationSpot(player, ball);
    let targetX = spot.x;
    let targetY = spot.y;
    let shouldSprint = false;

    if (player.role === 'forward') {
      const upperSlot = player.number === 7;
      const laneY = PITCH.centreY + (upperSlot ? -102 : 102);
      const runX = Math.min(
        PITCH.right - 95,
        Math.max(PITCH.left + 95, Math.max(spot.x * goal.direction, carrier.x * goal.direction + 125) * goal.direction),
      );
      targetX = player.team === 'home'
        ? Math.min(PITCH.right - 92, Math.max(spot.x + 75, carrier.x + 115))
        : Math.max(PITCH.left + 92, Math.min(spot.x - 75, carrier.x - 115));
      targetY = laneY + Math.sin(state.elapsed * 1.7 + player.number) * 26;
      shouldSprint = Math.abs(targetX - player.x) > 85;
      void runX;
    } else {
      const sameFlank = (player.number === 2 && carrier.y < PITCH.centreY) || (player.number === 3 && carrier.y >= PITCH.centreY);
      if (sameFlank) {
        targetX = carrier.x - goal.direction * 115;
        targetY = player.number === 2 ? Math.max(PITCH.top + 68, carrier.y - 95) : Math.min(PITCH.bottom - 68, carrier.y + 95);
      } else {
        targetX = spot.x + goal.direction * 35;
        targetY = PITCH.centreY + (player.number === 2 ? -58 : 58);
      }
    }

    const spaced = spreadFromTeammates(player, players, targetX, targetY);
    return { x: spaced.x - player.x, y: spaced.y - player.y, sprint: shouldSprint };
  }

  // Out of possession or loose ball: nearest presses, second shadows lane, others hold cover.
  const chasers = players
    .filter((candidate) => candidate.team === player.team && candidate.role !== 'keeper' && candidate !== controlled)
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));

  if (chasers[0] === player) {
    const target = ball.owner ?? ball;
    const goalSideX = target.x + (ownGoal - target.x) * 0.08;
    return { x: goalSideX - player.x, y: target.y - player.y, sprint: true };
  }
  if (chasers[1] === player) {
    if (ball.owner === null) {
      return { x: ball.x - player.x, y: ball.y - player.y, sprint: true };
    }
    const target = ball.owner;
    const cutX = target.x + (ownGoal - target.x) * 0.28;
    const cutY = target.y + (PITCH.centreY - target.y) * 0.3;
    const spaced = spreadFromTeammates(player, players, cutX, cutY);
    return { x: spaced.x - player.x, y: spaced.y - player.y, sprint: false };
  }

  const spot = formationSpot(player, ball);
  const coverX = spot.x + (ownGoal - spot.x) * 0.16;
  const spaced = spreadFromTeammates(player, players, coverX, spot.y);
  return { x: spaced.x - player.x, y: spaced.y - player.y, sprint: false };
}

/** Clamp a steering vector to unit length so diagonal movement never exceeds top speed. */
export function normalise(vector) {
  const length = Math.hypot(vector.x, vector.y);
  if (length <= 1 || length === 0) return vector;
  return { x: vector.x / length, y: vector.y / length };
}
