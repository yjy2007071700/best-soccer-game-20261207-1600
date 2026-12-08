// Sunset Strikers arena renderer: Golden Sunset Harbor waterfront, tiered bleachers, floodlights,
// cross-mowed emerald turf with fixed inward penalty & corner arcs, 2.5D rippling goals,
// stylized top-down footballers with upright shirt numbers, and rising ball flight trails.
import { FIELD, FONT, PALETTE, PITCH, TEAMS } from './config.js';
import {
  CTA_BUTTON_RECT,
  REMATCH_BUTTON_RECT,
  TITLE_MUTE_RECT,
  TITLE_OPTION_RECTS,
  TITLE_RETURN_RECT,
  drawFullTime,
  drawGoalBanner,
  drawHints,
  drawPaused,
  drawScoreboard,
  drawTitle,
  outlinedText,
  rr,
} from './hud.js';

export {
  CTA_BUTTON_RECT,
  REMATCH_BUTTON_RECT,
  TITLE_MUTE_RECT,
  TITLE_OPTION_RECTS,
  TITLE_RETURN_RECT,
};

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FULLTIME = 'fulltime';

const CROWD_COLOURS = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD];
const CONFETTI_COLOURS = [PALETTE.goldBright, '#3b82f6', '#ef4444', '#ffffff', '#4ade80'];

/** Pre-render the static harbour sunset sky, quay, bleachers, mowed grass and chalk markings. */
function buildStadiumBackdrop() {
  const off = document.createElement('canvas');
  off.width = FIELD.width;
  off.height = FIELD.height;
  const g = off.getContext('2d');

  // 1. Sunset harbour horizon & twilight water band at the north quay.
  const skyGrad = g.createLinearGradient(0, 0, 0, 92);
  skyGrad.addColorStop(0, '#121b31');
  skyGrad.addColorStop(0.42, '#2d2442');
  skyGrad.addColorStop(0.75, '#8c3b32');
  skyGrad.addColorStop(1, '#d97724');
  g.fillStyle = skyGrad;
  g.fillRect(0, 0, FIELD.width, 52);

  const sunGlow = g.createRadialGradient(240, 38, 6, 240, 38, 220);
  sunGlow.addColorStop(0, 'rgba(253, 224, 71, 0.75)');
  sunGlow.addColorStop(0.35, 'rgba(249, 115, 22, 0.38)');
  sunGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
  g.fillStyle = sunGlow;
  g.fillRect(0, 0, 520, 70);

  const waterGrad = g.createLinearGradient(0, 26, 0, 46);
  waterGrad.addColorStop(0, '#162844');
  waterGrad.addColorStop(1, '#0e1a2e');
  g.fillStyle = waterGrad;
  g.fillRect(0, 28, FIELD.width, 18);

  // Harbour breakwater lighthouse (left) and port cranes (right).
  g.fillStyle = '#101829';
  g.fillRect(0, 24, 155, 5);
  g.fillRect(138, 9, 7, 17);
  g.fillStyle = '#fde047';
  g.fillRect(139, 7, 5, 3);
  g.fillStyle = '#101829';
  g.fillRect(1080, 24, 200, 5);
  g.strokeStyle = '#182236';
  g.lineWidth = 2.2;
  for (const craneX of [1128, 1188]) {
    g.beginPath();
    g.moveTo(craneX, 26);
    g.lineTo(craneX + 6, 8);
    g.lineTo(craneX + 34, 13);
    g.moveTo(craneX + 12, 26);
    g.lineTo(craneX + 6, 8);
    g.stroke();
  }

  // 2. Stadium outer bowl & tiered concrete bleachers.
  g.fillStyle = PALETTE.stand;
  g.fillRect(0, 42, FIELD.width, FIELD.height - 42);

  g.fillStyle = PALETTE.standTier;
  for (const rowY of [48, 60, 72, 642, 656, 670, 684]) {
    g.fillRect(72, rowY, FIELD.width - 144, 7);
  }
  for (const colX of [18, 34, 50, 1218, 1234, 1250]) {
    g.fillRect(colX, 96, 8, 536);
  }

  g.fillStyle = '#1e293b';
  rr(g, 74, 84, FIELD.width - 148, 558, 10);
  g.fill();
  g.strokeStyle = PALETTE.standEdge;
  g.lineWidth = 2;
  rr(g, 74, 84, FIELD.width - 148, 558, 10);
  g.stroke();

  g.fillStyle = PALETTE.grassApron;
  rr(g, 82, 92, FIELD.width - 164, 542, 6);
  g.fill();

  // LED perimeter ad-boards along north and south touchlines.
  for (const boardY of [84, 632]) {
    g.fillStyle = PALETTE.boardBg;
    g.fillRect(114, boardY, FIELD.width - 228, 8);
    for (let seg = 0; seg < 12; seg += 1) {
      const sx = 120 + seg * 88;
      g.fillStyle = seg % 3 === 0 ? '#2563eb' : seg % 3 === 1 ? '#fbbf24' : '#ef4444';
      g.fillRect(sx, boardY + 2, 76, 4);
    }
  }

  // 3. Cross-mowed emerald pitch grass + worn goalmouths + warm golden-hour wash.
  const pitchW = PITCH.right - PITCH.left;
  const pitchH = PITCH.bottom - PITCH.top;
  const stripes = 12;
  const stripeW = pitchW / stripes;
  for (let i = 0; i < stripes; i += 1) {
    g.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    g.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 0.8, pitchH);
  }

  const bandH = pitchH / 6;
  for (let j = 0; j < 6; j += 1) {
    g.fillStyle = j % 2 === 0 ? 'rgba(255, 255, 255, 0.025)' : 'rgba(0, 0, 0, 0.025)';
    g.fillRect(PITCH.left, PITCH.top + j * bandH, pitchW, bandH);
  }

  let grainSeed = 0x517cc1b7;
  const nextGrain = () => {
    grainSeed = (grainSeed * 1664525 + 1013904223) >>> 0;
    return grainSeed / 4294967296;
  };
  for (let n = 0; n < 1200; n += 1) {
    const gx = PITCH.left + nextGrain() * pitchW;
    const gy = PITCH.top + nextGrain() * pitchH;
    g.fillStyle = n % 2 === 0 ? 'rgba(255, 255, 255, 0.035)' : 'rgba(10, 35, 16, 0.045)';
    g.fillRect(gx, gy, 2, 2);
  }

  for (const wearX of [PITCH.left + 28, PITCH.right - 28]) {
    const wear = g.createRadialGradient(wearX, PITCH.centreY, 6, wearX, PITCH.centreY, 64);
    wear.addColorStop(0, 'rgba(148, 118, 74, 0.26)');
    wear.addColorStop(0.6, 'rgba(122, 112, 68, 0.11)');
    wear.addColorStop(1, 'rgba(122, 112, 68, 0)');
    g.fillStyle = wear;
    g.beginPath();
    g.ellipse(wearX, PITCH.centreY, 44, 62, 0, 0, Math.PI * 2);
    g.fill();
  }

  const sunWash = g.createLinearGradient(PITCH.left, PITCH.top, PITCH.right, PITCH.bottom);
  sunWash.addColorStop(0, 'rgba(251, 191, 36, 0.09)');
  sunWash.addColorStop(0.5, 'rgba(251, 146, 60, 0.03)');
  sunWash.addColorStop(1, 'rgba(30, 58, 138, 0.06)');
  g.fillStyle = sunWash;
  g.fillRect(PITCH.left, PITCH.top, pitchW, pitchH);

  // 4. Crisp chalk-white pitch markings (penalty spots, inward D-arcs and 4 inward corner arcs).
  function strokeMarkings(colour, width, offsetY) {
    g.save();
    g.translate(0, offsetY);
    g.strokeStyle = colour;
    g.fillStyle = colour;
    g.lineWidth = width;

    g.strokeRect(PITCH.left, PITCH.top, pitchW, pitchH);

    g.beginPath();
    g.moveTo(PITCH.centreX, PITCH.top);
    g.lineTo(PITCH.centreX, PITCH.bottom);
    g.stroke();

    g.beginPath();
    g.arc(PITCH.centreX, PITCH.centreY, 82, 0, Math.PI * 2);
    g.stroke();

    g.beginPath();
    g.arc(PITCH.centreX, PITCH.centreY, 4.5, 0, Math.PI * 2);
    g.fill();

    for (const side of [-1, 1]) {
      const line = side < 0 ? PITCH.left : PITCH.right;
      const boxW = 152;
      const boxH = 268;
      g.strokeRect(side < 0 ? line : line - boxW, PITCH.centreY - boxH / 2, boxW, boxH);

      const sixW = 68;
      const sixH = 162;
      g.strokeRect(side < 0 ? line : line - sixW, PITCH.centreY - sixH / 2, sixW, sixH);

      const spotX = line - side * 108;
      g.beginPath();
      g.arc(spotX, PITCH.centreY, 4, 0, Math.PI * 2);
      g.fill();

      g.beginPath();
      if (side < 0) g.arc(spotX, PITCH.centreY, 78, -0.96, 0.96);
      else g.arc(spotX, PITCH.centreY, 78, Math.PI - 0.96, Math.PI + 0.96);
      g.stroke();
    }

    const r = 16;
    g.beginPath(); g.arc(PITCH.left, PITCH.top, r, 0, Math.PI * 0.5); g.stroke();
    g.beginPath(); g.arc(PITCH.right, PITCH.top, r, Math.PI * 0.5, Math.PI); g.stroke();
    g.beginPath(); g.arc(PITCH.right, PITCH.bottom, r, Math.PI, Math.PI * 1.5); g.stroke();
    g.beginPath(); g.arc(PITCH.left, PITCH.bottom, r, -Math.PI * 0.5, 0); g.stroke();
    g.restore();
  }

  strokeMarkings('rgba(12, 42, 18, 0.35)', 5, 1.5);
  strokeMarkings(PALETTE.line, 3.2, 0);

  // 5. Four corner floodlight towers & warm stadium light cones.
  const towers = [
    { x: 76, y: 86, aimX: 380, aimY: 260 },
    { x: 1204, y: 86, aimX: 900, aimY: 260 },
    { x: 76, y: 640, aimX: 380, aimY: 460 },
    { x: 1204, y: 640, aimX: 900, aimY: 460 },
  ];
  for (const t of towers) {
    const beam = g.createRadialGradient(t.x, t.y, 6, t.x, t.y, 380);
    beam.addColorStop(0, 'rgba(254, 243, 199, 0.22)');
    beam.addColorStop(0.45, 'rgba(253, 224, 71, 0.06)');
    beam.addColorStop(1, 'rgba(253, 224, 71, 0)');
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(t.x, t.y);
    const angle = Math.atan2(t.aimY - t.y, t.aimX - t.x);
    g.arc(t.x, t.y, 380, angle - 0.42, angle + 0.42);
    g.closePath();
    g.fill();

    g.fillStyle = '#334155';
    g.beginPath();
    g.arc(t.x, t.y, 8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fef08a';
    g.beginPath();
    g.arc(t.x, t.y, 4.5, 0, Math.PI * 2);
    g.fill();
  }

  return off;
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');
  const backdrop = buildStadiumBackdrop();

  function drawHarborShimmerAndCrowd(state) {
    ctx.fillStyle = 'rgba(253, 224, 71, 0.24)';
    for (let i = 0; i < 14; i += 1) {
      const sx = 90 + i * 78 + Math.sin(state.elapsed * 1.4 + i) * 10;
      const sy = 31 + (i % 3) * 4;
      const sw = 18 + Math.sin(state.elapsed * 2.3 + i * 1.7) * 7;
      ctx.fillRect(sx, sy, sw, 1.8);
    }

    const bounce = state.crowdExcitement;
    for (const fan of state.crowd) {
      const wave = Math.sin(state.elapsed * 7.5 + fan.phase);
      const fy = fan.baseY - bounce * Math.abs(wave) * 7.5;

      ctx.fillStyle = CROWD_COLOURS[fan.colour];
      ctx.beginPath();
      ctx.ellipse(fan.x, fy + 2.5, 4.4, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f1c9a5';
      ctx.beginPath();
      ctx.arc(fan.x, fy - 0.8, 2.3, 0, Math.PI * 2);
      ctx.fill();

      if (fan.scarf && bounce > 0.36) {
        ctx.strokeStyle = fan.colour % 2 === 0 ? '#60a5fa' : '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fan.x - 4, fy - 4);
        ctx.lineTo(fan.x + 4 + wave * 2.5, fy - 5 - Math.abs(wave) * 2);
        ctx.stroke();
      }
    }

    for (const flash of state.flashes) {
      if (!flash.active) continue;
      const alpha = flash.life / flash.maxLife;
      const grad = ctx.createRadialGradient(flash.x, flash.y, 1, flash.x, flash.y, flash.radius);
      grad.addColorStop(0, `rgba(255, 255, 255, ${0.95 * alpha})`);
      grad.addColorStop(0.4, `rgba(254, 240, 138, ${0.55 * alpha})`);
      grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(flash.x, flash.y, flash.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCornerFlags(state) {
    const corners = [
      { x: PITCH.left, y: PITCH.top, colour: TEAMS.home.colour },
      { x: PITCH.right, y: PITCH.top, colour: TEAMS.away.colour },
      { x: PITCH.left, y: PITCH.bottom, colour: TEAMS.home.colour },
      { x: PITCH.right, y: PITCH.bottom, colour: TEAMS.away.colour },
    ];
    for (const c of corners) {
      const flutter = Math.sin(state.elapsed * 6 + c.x * 0.02) * 2.5;
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x, c.y - 14);
      ctx.stroke();

      ctx.fillStyle = c.colour;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - 14);
      ctx.lineTo(c.x + 9, c.y - 11 + flutter);
      ctx.lineTo(c.x, c.y - 8);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawGoalsBack(state) {
    for (const side of [-1, 1]) {
      const line = side < 0 ? PITCH.left : PITCH.right;
      const depth = PITCH.goalDepth;
      const topY = PITCH.centreY - PITCH.goalHalf;
      const botY = PITCH.centreY + PITCH.goalHalf;
      const ripple = side < 0 ? state.netRipple.left : state.netRipple.right;
      const impactY = side < 0 ? state.netRipple.leftY : state.netRipple.rightY;
      const backXBase = side < 0 ? line - depth : line + depth;
      const roofOffsetY = -8;

      ctx.fillStyle = 'rgba(7, 22, 12, 0.34)';
      ctx.beginPath();
      ctx.moveTo(line, topY + 2);
      ctx.lineTo(backXBase, topY + 6);
      ctx.lineTo(backXBase, botY + 6);
      ctx.lineTo(line, botY + 2);
      ctx.closePath();
      ctx.fill();

      if (ripple > 0.02) {
        const glow = ctx.createRadialGradient(line + side * 10, impactY, 4, line + side * 10, impactY, 95);
        glow.addColorStop(0, `rgba(253, 224, 71, ${0.42 * ripple})`);
        glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(line + side * 10, impactY, 95, 0, Math.PI * 2);
        ctx.fill();
      }

      const bulgeAt = (y) => {
        if (ripple <= 0) return 0;
        const proximity = Math.max(0, 1 - Math.abs(y - impactY) / (PITCH.goalHalf * 1.15));
        const wave = Math.sin(state.elapsed * 26) * 0.35 + 0.65;
        return side * ripple * proximity * wave * 13;
      };

      ctx.fillStyle = 'rgba(241, 245, 249, 0.13)';
      ctx.beginPath();
      ctx.moveTo(line, topY);
      for (let s = 0; s <= 8; s += 1) {
        const y = topY + (s / 8) * (botY - topY);
        ctx.lineTo(backXBase + bulgeAt(y), y + roofOffsetY * 0.4);
      }
      ctx.lineTo(line, botY);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(248, 250, 252, 0.52)';
      ctx.lineWidth = 1.25;
      const rows = 9;
      for (let r = 0; r <= rows; r += 1) {
        const y = topY + (r / rows) * (botY - topY);
        ctx.beginPath();
        ctx.moveTo(line, y);
        ctx.lineTo(backXBase + bulgeAt(y), y + roofOffsetY * 0.4);
        ctx.stroke();
      }

      for (let c = 1; c <= 4; c += 1) {
        const frac = c / 4;
        ctx.beginPath();
        for (let r = 0; r <= rows; r += 1) {
          const y = topY + (r / rows) * (botY - topY);
          const x = line + (backXBase + bulgeAt(y) - line) * frac;
          const liftY = y + roofOffsetY * 0.4 * frac;
          if (r === 0) ctx.moveTo(x, liftY);
          else ctx.lineTo(x, liftY);
        }
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(line, topY);
      ctx.lineTo(backXBase, topY + 2);
      ctx.lineTo(backXBase, botY + 2);
      ctx.lineTo(line, botY);
      ctx.stroke();
    }
  }

  function drawGoalsFront(state) {
    for (const side of [-1, 1]) {
      const line = side < 0 ? PITCH.left : PITCH.right;
      const depth = PITCH.goalDepth;
      const topY = PITCH.centreY - PITCH.goalHalf;
      const botY = PITCH.centreY + PITCH.goalHalf;
      const backRoofX = side < 0 ? line - depth * 0.86 : line + depth * 0.86;
      const roofLift = -7;
      const ripple = side < 0 ? state.netRipple.left : state.netRipple.right;
      const barJitter = ripple > 0 ? Math.sin(state.elapsed * 34) * ripple * 1.4 : 0;

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(line, topY + roofLift);
      ctx.lineTo(backRoofX, topY + roofLift + 3);
      ctx.lineTo(backRoofX, botY + roofLift + 3);
      ctx.lineTo(line, botY + roofLift);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(line + 1.5, topY + 2);
      ctx.lineTo(line + 1.5, botY + 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(line + barJitter, topY + roofLift);
      ctx.lineTo(line + barJitter, botY + roofLift);
      ctx.stroke();

      for (const py of [topY, botY]) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(line, py);
        ctx.lineTo(line + barJitter, py + roofLift);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(line + barJitter, py + roofLift, 4.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.lineCap = 'butt';
    }
  }

  function drawTacticalGuides(state, screen, shootCharge) {
    if (screen !== SCREEN_PLAY) return;
    const controlled = state.controlled;
    if (!controlled) return;

    if (state.ball.owner === controlled && state.passPreview) {
      const target = state.passPreview;
      ctx.save();
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.42)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -state.elapsed * 28;
      ctx.beginPath();
      ctx.moveTo(controlled.x, controlled.y + 4);
      ctx.lineTo(target.x, target.y + 4);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(target.x, target.y + 6, 17, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const pulse = Math.sin(state.elapsed * 6) * 1.5;
    const rx = 21 + pulse * 0.5;
    const ry = 13 + pulse * 0.3;
    const cy = controlled.y + 6;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(controlled.x, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    const stamFrac = Math.max(0.05, controlled.stamina / 100);
    ctx.strokeStyle = 'rgba(10, 16, 28, 0.7)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(controlled.x, cy, rx + 4.5, ry + 3.5, 0, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();

    ctx.strokeStyle = controlled.stamina > 35 ? '#4ade80' : '#fbbf24';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(controlled.x, cy, rx + 4.5, ry + 3.5, 0, Math.PI * 0.18, Math.PI * (0.18 + 0.64 * stamFrac));
    ctx.stroke();

    if (shootCharge > 0.01) {
      const chargeFrac = Math.min(1, shootCharge / 0.62);
      ctx.strokeStyle = 'rgba(10, 16, 28, 0.78)';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.ellipse(controlled.x, cy, rx + 5, ry + 4, 0, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      ctx.strokeStyle = chargeFrac > 0.78 ? '#ef4444' : PALETTE.goldBright;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.ellipse(controlled.x, cy, rx + 5, ry + 4, 0, Math.PI * 1.12, Math.PI * (1.12 + 0.76 * chargeFrac));
      ctx.stroke();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.min(1, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.z * 0.7, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayers(state, screen) {
    const controlled = state.controlled;
    const sorted = [...state.players].sort((a, b) => a.y - b.y);

    for (const player of sorted) {
      const team = TEAMS[player.team];
      const isKeeper = player.role === 'keeper';
      const primary = isKeeper ? team.keeper : team.colour;
      const dark = isKeeper ? '#b45309' : team.dark;
      const trim = isKeeper ? team.keeperTrim : '#ffffff';
      const angle = Math.atan2(player.faceY, player.faceX);
      const speed = Math.hypot(player.vx, player.vy);
      const strideSwing = speed > 10 ? Math.sin(player.stride) * 6.5 : 0;

      if (state.phase === 'goal' && player === state.scorer) {
        const spot = ctx.createRadialGradient(player.x, player.y + 4, 4, player.x, player.y + 4, 44);
        spot.addColorStop(0, 'rgba(253, 224, 71, 0.56)');
        spot.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = spot;
        ctx.beginPath();
        ctx.arc(player.x, player.y + 4, 44, 0, Math.PI * 2);
        ctx.fill();
      }

      // Unified golden-hour directional ground shadow.
      ctx.fillStyle = PALETTE.shadow;
      ctx.beginPath();
      ctx.ellipse(player.x + 4, player.y + 7.5, 16, 7.5, -0.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(player.x, player.y);
      const diveTilt = isKeeper && player.diving > 0 ? player.diveDirY * 0.48 : 0;
      ctx.rotate(angle + diveTilt);

      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      for (const sideSign of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(sideSign * strideSwing, sideSign * 6.8, 5.2, 2.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (isKeeper) {
        const reachX = player.diving > 0 ? 11.5 : 7.5;
        const spreadY = player.diving > 0 ? 13.5 : 12;
        for (const handSign of [-1, 1]) {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(reachX, handSign * spreadY, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.fillStyle = primary;
      rr(ctx, -10.5, -14.5, 21, 29, 9.5);
      ctx.fill();

      ctx.fillStyle = dark;
      ctx.fillRect(-9.5, -4.2, 18, 8.4);
      ctx.fillStyle = team.accent;
      ctx.fillRect(-3, -14, 5.5, 3.2);
      ctx.fillRect(-3, 10.8, 5.5, 3.2);

      ctx.strokeStyle = trim;
      ctx.lineWidth = 2.3;
      rr(ctx, -10.5, -14.5, 21, 29, 9.5);
      ctx.stroke();

      ctx.fillStyle = player.skin;
      ctx.beginPath();
      ctx.arc(6.8, 0, 5.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = player.hair;
      ctx.beginPath();
      ctx.arc(5.8, 0, 5.4, Math.PI * 0.45, Math.PI * 1.55);
      ctx.fill();
      ctx.restore();

      // Always-upright high-contrast shirt number!
      ctx.font = '800 13.5px ' + FONT;
      outlinedText(
        ctx,
        String(player.number),
        player.x - player.faceX * 3.2,
        player.y - player.faceY * 3.2 + 0.5,
        '#ffffff',
        'rgba(8, 12, 24, 0.94)',
        3.2,
      );

      if (screen === SCREEN_PLAY && player === controlled) {
        const tipY = player.y - 23 + Math.sin(state.elapsed * 6.5) * 2.2;
        ctx.fillStyle = PALETTE.goldBright;
        ctx.strokeStyle = 'rgba(10, 15, 28, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(player.x, tipY);
        ctx.lineTo(player.x - 6.5, tipY - 8.5);
        ctx.lineTo(player.x + 6.5, tipY - 8.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  function drawBallTrail(state) {
    const activeNodes = state.trail.filter((n) => n.active && n.life > 0.04);
    if (activeNodes.length < 2) return;
    activeNodes.sort((a, b) => a.life - b.life);

    const maxZ = Math.max(...activeNodes.map((n) => n.z), state.ball.z);
    if (maxZ > 6) {
      ctx.beginPath();
      for (let i = 0; i < activeNodes.length; i += 1) {
        const n = activeNodes[i];
        if (i === 0) ctx.moveTo(n.x, n.y + 6);
        else ctx.lineTo(n.x, n.y + 6);
      }
      ctx.lineTo(state.ball.x, state.ball.y + 6);
      ctx.strokeStyle = 'rgba(10, 24, 14, 0.24)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    for (let i = 1; i < activeNodes.length; i += 1) {
      const prev = activeNodes[i - 1];
      const curr = activeNodes[i];
      const hot = curr.power > 0.45;
      ctx.strokeStyle = hot
        ? `rgba(251, 191, 36, ${0.62 * curr.life})`
        : `rgba(224, 242, 254, ${0.46 * curr.life})`;
      ctx.lineWidth = (hot ? 9.5 : 6) * curr.life;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y - prev.z * 0.92);
      ctx.lineTo(curr.x, curr.y - curr.z * 0.92);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  function drawBall(state) {
    const ball = state.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    const lift = ball.z;

    const shadowAlpha = Math.max(0.16, 0.44 - lift * 0.005);
    const shadowRx = Math.max(5.5, 11 - lift * 0.1);
    const shadowRy = Math.max(2.8, 5.4 - lift * 0.045);
    ctx.fillStyle = `rgba(6, 14, 10, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(ball.x + 3 + lift * 0.28, ball.y + 6.5 + lift * 0.14, shadowRx, shadowRy, -0.12, 0, Math.PI * 2);
    ctx.fill();

    const drawX = ball.x;
    const drawY = ball.y - lift * 0.92;
    const radius = 9.5 + Math.min(4.0, lift * 0.1);

    if (speed > 220 || lift > 4) {
      const halo = ctx.createRadialGradient(drawX, drawY, radius * 0.6, drawX, drawY, radius + 8);
      halo.addColorStop(0, ball.shotPower > 0.5 ? 'rgba(253, 224, 71, 0.5)' : 'rgba(255, 255, 255, 0.38)');
      halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(drawX, drawY, radius + 8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
    ctx.clip();

    const sphere = ctx.createRadialGradient(drawX - radius * 0.3, drawY - radius * 0.32, 1, drawX, drawY, radius);
    sphere.addColorStop(0, '#ffffff');
    sphere.addColorStop(0.74, '#f8fafc');
    sphere.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = sphere;
    ctx.fillRect(drawX - radius, drawY - radius, radius * 2, radius * 2);

    ctx.fillStyle = '#1e293b';
    for (let k = 0; k < 4; k += 1) {
      const a = ball.rollAngle + k * (Math.PI * 0.5);
      ctx.beginPath();
      ctx.arc(
        drawX + Math.cos(a) * radius * 0.56,
        drawY + Math.sin(a * 0.85) * radius * 0.52,
        radius * 0.24,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(drawX - radius * 0.32, drawY - radius * 0.32, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawConfetti(state) {
    for (const piece of state.confetti) {
      if (!piece.active) continue;
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.angle);
      ctx.fillStyle = CONFETTI_COLOURS[piece.colour % CONFETTI_COLOURS.length];
      ctx.globalAlpha = Math.min(1, piece.life * 0.9);
      ctx.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, extra) {
    ctx.save();
    if (screen === SCREEN_PLAY && (state.shake.offsetX !== 0 || state.shake.offsetY !== 0)) {
      ctx.translate(state.shake.offsetX, state.shake.offsetY);
    }

    ctx.drawImage(backdrop, 0, 0);
    drawHarborShimmerAndCrowd(state);
    drawCornerFlags(state);
    drawGoalsBack(state);
    drawTacticalGuides(state, screen, extra.shootCharge);
    drawParticles(state);
    drawBallTrail(state);
    drawPlayers(state, screen);
    drawBall(state);
    drawGoalsFront(state);
    drawConfetti(state);
    ctx.restore();

    if (screen === SCREEN_PLAY) {
      drawScoreboard(ctx, state);
      drawHints(ctx, extra.shootCharge);
      if (state.phase === 'goal') drawGoalBanner(ctx, state);
    } else if (screen === SCREEN_TITLE) {
      drawTitle(ctx, state, extra);
    } else if (screen === SCREEN_PAUSED) {
      drawScoreboard(ctx, state);
      drawPaused(ctx);
    } else if (screen === SCREEN_FULLTIME) {
      drawFullTime(ctx, state);
    }
  }

  return { draw };
}
