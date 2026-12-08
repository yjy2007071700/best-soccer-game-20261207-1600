// Ball and player kinematics: rolling damping, aerodynamic flight, curl spin, turf bounce,
// woodwork collisions, goal-net pocket cushioning and pitch boundary checks.
import { BALL, PITCH, PLAYER } from './config.js';

export const OUT_NONE = 0;
export const OUT_TOUCHLINE = 1;
export const OUT_GOAL_LINE = 2;

/** The goal a team attacks and its forward x-sign. */
export function attackGoal(team) {
  return team === 'home'
    ? { x: PITCH.right, direction: 1 }
    : { x: PITCH.left, direction: -1 };
}

/** The goal line a team defends. */
export function defendGoal(team) {
  return team === 'home' ? PITCH.left : PITCH.right;
}

/** True when y falls inside the goal mouth opening between the inner edges of both posts. */
export function inMouth(y) {
  return Math.abs(y - PITCH.centreY) < PITCH.goalHalf;
}

/**
 * Keep players on the grass apron; only inside the goal mouth can a keeper or striker cross
 * slightly past the goal line, preventing anyone from walking behind the side-netting.
 */
export function clampToPitch(player) {
  const apron = 6;
  const inGoalY = Math.abs(player.y - PITCH.centreY) < PITCH.goalHalf - PLAYER.radius * 0.5;
  const minX = inGoalY ? PITCH.left - PITCH.goalDepth + PLAYER.radius : PITCH.left - apron;
  const maxX = inGoalY ? PITCH.right + PITCH.goalDepth - PLAYER.radius : PITCH.right + apron;
  player.x = Math.min(maxX, Math.max(minX, player.x));
  player.y = Math.min(PITCH.bottom + apron, Math.max(PITCH.top - apron, player.y));
}

/** Advance a player by (vx, vy) for one step and clamp cleanly to the pitch apron. */
export function movePlayer(player, vx, vy, dt) {
  player.x += vx * dt;
  player.y += vy * dt;
  clampToPitch(player);
}

/**
 * Advance a free ball one step: grass or air drag, Magnus curl, spin phase, gravity bounce,
 * post & crossbar collisions, and net cushioning after a goal crosses the line.
 */
export function moveBall(ball, dt) {
  ball.bounced = false;
  const prevX = ball.x;

  // After a goal is awarded, let the ball settle organically against the back of the net.
  if (ball.inGoalSide) {
    const netDamp = Math.exp(-5.5 * dt);
    ball.vx *= netDamp;
    ball.vy *= netDamp;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.z > 0 || ball.vz !== 0) {
      ball.vz -= BALL.gravity * dt;
      ball.z += ball.vz * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = Math.abs(ball.vz) > 35 ? -ball.vz * 0.3 : 0;
      }
    }
    const minY = PITCH.centreY - PITCH.goalHalf + BALL.radius;
    const maxY = PITCH.centreY + PITCH.goalHalf - BALL.radius;
    if (ball.y < minY) { ball.y = minY; ball.vy = Math.abs(ball.vy) * 0.35; }
    if (ball.y > maxY) { ball.y = maxY; ball.vy = -Math.abs(ball.vy) * 0.35; }
    if (ball.inGoalSide > 0) {
      const backX = PITCH.right + PITCH.goalDepth - BALL.radius - 2;
      if (ball.x > backX) { ball.x = backX; ball.vx = -Math.abs(ball.vx) * 0.04; }
    } else {
      const backX = PITCH.left - PITCH.goalDepth + BALL.radius + 2;
      if (ball.x < backX) { ball.x = backX; ball.vx = Math.abs(ball.vx) * 0.04; }
    }
    const speed = Math.hypot(ball.vx, ball.vy);
    ball.rollAngle = (ball.rollAngle + speed * dt * 0.08) % (Math.PI * 2);
    return false;
  }

  const dragRate = ball.z > 1 ? BALL.airFriction : BALL.friction;
  const damp = Math.exp(-dragRate * dt);
  ball.vx *= damp;
  ball.vy *= damp;

  // Subtle Magnus curve on curling shots and passes.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (Math.abs(ball.spin) > 0.01 && speed > 110) {
    const perpX = -ball.vy / speed;
    const perpY = ball.vx / speed;
    const curveAccel = ball.spin * speed * BALL.curlFactor;
    ball.vx += perpX * curveAccel * dt;
    ball.vy += perpY * curveAccel * dt;
    ball.spin *= Math.exp(-1.5 * dt);
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  if (speed > 4) {
    ball.rollDirX = ball.vx / speed;
    ball.rollDirY = ball.vy / speed;
    ball.rollAngle = (ball.rollAngle + speed * dt * 0.095) % (Math.PI * 2);
  }

  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (ball.vz < -34) {
        ball.vz = -ball.vz * BALL.bounce;
        ball.vx *= 0.9;
        ball.vy *= 0.9;
        ball.bounced = true;
      } else {
        ball.vz = 0;
      }
    }
  }

  // Goalposts and crossbar collision checks on both ends.
  let hitPost = false;
  for (const line of [PITCH.left, PITCH.right]) {
    // Crossbar collision when crossing the goal plane right at bar height.
    const crossedLeft = line === PITCH.left && prevX > line && ball.x <= line;
    const crossedRight = line === PITCH.right && prevX < line && ball.x >= line;
    if ((crossedLeft || crossedRight) && inMouth(ball.y) && ball.z >= PITCH.crossbarZ - 3 && ball.z <= PITCH.crossbarZ + 8) {
      ball.vx = -ball.vx * 0.62;
      ball.vz = Math.max(35, Math.abs(ball.vz) * 0.45);
      ball.x = line + (line === PITCH.left ? 3 : -3);
      hitPost = true;
    }

    if (ball.z <= PITCH.crossbarZ + 6) {
      for (const postY of [PITCH.centreY - PITCH.goalHalf, PITCH.centreY + PITCH.goalHalf]) {
        const dx = ball.x - line;
        const dy = ball.y - postY;
        const distance = Math.hypot(dx, dy);
        const minDistance = BALL.radius + 5.5;
        if (distance > 0 && distance < minDistance) {
          const nx = dx / distance;
          const ny = dy / distance;
          const into = ball.vx * nx + ball.vy * ny;
          if (into < 0) {
            ball.vx = (ball.vx - 1.85 * into * nx) * 0.86;
            ball.vy = (ball.vy - 1.85 * into * ny) * 0.86;
            hitPost = true;
          }
          ball.x = line + nx * minDistance;
          ball.y = postY + ny * minDistance;
        }
      }
    }
  }

  const margin = BALL.radius + 12;
  if (ball.y < PITCH.top - margin) ball.y = PITCH.top - margin;
  if (ball.y > PITCH.bottom + margin) ball.y = PITCH.bottom + margin;
  if (ball.x < PITCH.left - PITCH.goalDepth - margin) ball.x = PITCH.left - PITCH.goalDepth - margin;
  if (ball.x > PITCH.right + PITCH.goalDepth + margin) ball.x = PITCH.right + PITCH.goalDepth + margin;
  return hitPost;
}

/**
 * Determine whether the ball crossed out of play over a touchline or goal line.
 * Shots entering the goal mouth under the crossbar return OUT_NONE so goal detection handles them.
 */
export function ballOut(ball) {
  if (ball.y <= PITCH.top || ball.y >= PITCH.bottom) return OUT_TOUCHLINE;
  if (ball.x <= PITCH.left || ball.x >= PITCH.right) {
    if (inMouth(ball.y) && ball.z < PITCH.crossbarZ) return OUT_NONE;
    return OUT_GOAL_LINE;
  }
  return OUT_NONE;
}

/** True when a loose ball is low and controlled enough for an outfielder to trap cleanly. */
export function trappable(ball) {
  return ball.z < BALL.trapHeight && Math.hypot(ball.vx, ball.vy) < BALL.trapSpeed;
}

/** Strike the ball from (x, y) toward (tx, ty) with speed, optional vertical loft and spin. */
export function kickBall(ball, x, y, tx, ty, speed, loft = 0, spin = 0) {
  const dx = tx - x;
  const dy = ty - y;
  const distance = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / distance) * speed;
  ball.vy = (dy / distance) * speed;
  ball.z = Math.max(0, ball.z);
  ball.vz = loft;
  ball.spin = spin;
  ball.owner = null;
}
