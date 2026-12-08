// TV broadcast HUD and modal cards: opaque deep-navy scorebug with live clock pod, concise
// event callout pills, bottom keycap bar, non-occluding team-coloured GOAL! banner, Harbor Cup
// title theatre card, pause modal and full-time comparative match report.
import { FIELD, FONT, MATCH_LENGTHS, PALETTE, TEAMS } from './config.js';

export const TITLE_OPTION_RECTS = MATCH_LENGTHS.map((seconds, index) => {
  const width = 136;
  const gap = 18;
  const total = MATCH_LENGTHS.length * width + (MATCH_LENGTHS.length - 1) * gap;
  const startX = FIELD.width / 2 - total / 2;
  return {
    index,
    seconds,
    label: `${seconds / 60}:00`,
    x: startX + index * (width + gap),
    y: 438,
    width,
    height: 44,
  };
});

export const CTA_BUTTON_RECT = { x: FIELD.width / 2 - 170, y: 500, width: 340, height: 54 };
export const TITLE_MUTE_RECT = { x: FIELD.width - 156, y: 18, width: 134, height: 34 };
export const REMATCH_BUTTON_RECT = { x: FIELD.width / 2 - 256, y: 548, width: 244, height: 50 };
export const TITLE_RETURN_RECT = { x: FIELD.width / 2 + 12, y: 548, width: 244, height: 50 };

export function rr(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

export function centreText(ctx, text, x, y) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function outlinedText(ctx, text, x, y, fill, stroke = 'rgba(8, 12, 22, 0.88)', lineWidth = 3) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function drawShield(ctx, cx, cy, size, fill, trim) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size * 0.88, cy - size * 0.55);
  ctx.lineTo(cx + size * 0.72, cy + size * 0.42);
  ctx.lineTo(cx, cy + size);
  ctx.lineTo(cx - size * 0.72, cy + size * 0.42);
  ctx.lineTo(cx - size * 0.88, cy - size * 0.55);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

function drawMiniTrophy(ctx, cx, cy, colour) {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 6);
  ctx.lineTo(cx + 6, cy - 6);
  ctx.lineTo(cx + 4, cy + 1);
  ctx.lineTo(cx - 4, cy + 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(cx - 1.5, cy + 1, 3, 4);
  ctx.fillRect(cx - 5, cy + 5, 10, 2.2);
  ctx.restore();
}

/** Opaque deep-navy TV broadcast scorebug with team shields, 32px score & 22px live clock pod. */
export function drawScoreboard(ctx, state) {
  const w = 516;
  const h = 56;
  const x = FIELD.width / 2 - w / 2;
  const y = 6;

  ctx.fillStyle = '#0c1424';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();

  ctx.fillStyle = PALETTE.gold;
  rr(ctx, x + 16, y, w - 32, 3, 1.5);
  ctx.fill();

  // Left Home wing: shield + HAR.
  ctx.fillStyle = 'rgba(37, 99, 235, 0.25)';
  rr(ctx, x + 8, y + 8, 124, h - 16, 8);
  ctx.fill();
  drawShield(ctx, x + 28, y + h / 2, 11, TEAMS.home.colour, '#dbeafe');
  ctx.font = '800 24px ' + FONT;
  outlinedText(ctx, TEAMS.home.short, x + 82, y + h / 2 + 1, '#ffffff', 'rgba(8, 15, 35, 0.8)', 2.5);

  // Center Scoreline (32px ExtraBold pure white) + HARBOR CUP eyebrow.
  ctx.font = '800 9.5px ' + FONT;
  ctx.fillStyle = PALETTE.gold;
  centreText(ctx, 'HARBOR CUP', x + 206, y + 13);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px ' + FONT;
  centreText(ctx, `${state.scoreHome} – ${state.scoreAway}`, x + 206, y + 36);

  // Dedicated high-contrast clock pod (22px ExtraBold, never overwritten by callouts).
  const clockX = x + 282;
  const clockW = 96;
  const isGoal = state.phase === 'goal';
  const urgent = !isGoal && state.phase === 'play' && state.timeLeft <= 15;
  ctx.fillStyle = isGoal ? PALETTE.gold : urgent ? 'rgba(180, 83, 9, 0.92)' : '#162238';
  rr(ctx, clockX, y + 8, clockW, h - 16, 8);
  ctx.fill();
  ctx.strokeStyle = isGoal ? '#fef08a' : urgent ? '#fbbf24' : 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1.4;
  rr(ctx, clockX, y + 8, clockW, h - 16, 8);
  ctx.stroke();

  const clockLabel = state.phase === 'fulltime' ? 'FT' : isGoal ? 'GOAL!' : formatClock(state.timeLeft);
  ctx.fillStyle = isGoal ? '#0c1424' : urgent ? '#fef08a' : '#ffffff';
  ctx.font = '800 22px ' + FONT;
  centreText(ctx, clockLabel, clockX + clockW / 2, y + h / 2 + 1);

  // Right Away wing: EMB + shield.
  const awayWingX = x + w - 132;
  ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
  rr(ctx, awayWingX, y + 8, 124, h - 16, 8);
  ctx.fill();
  ctx.font = '800 24px ' + FONT;
  outlinedText(ctx, TEAMS.away.short, awayWingX + 44, y + h / 2 + 1, '#ffffff', 'rgba(35, 8, 8, 0.8)', 2.5);
  drawShield(ctx, awayWingX + 96, y + h / 2, 11, TEAMS.away.colour, '#fef08a');

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1.4;
  rr(ctx, x, y, w, h, 12);
  ctx.stroke();

  // Compact broadcast callout pill right below the scorebug.
  if (state.callout.timer > 0 && state.phase !== 'goal') {
    const alpha = Math.min(1, state.callout.timer * 3.2);
    ctx.save();
    ctx.globalAlpha = alpha;
    const label = state.callout.sub ? `${state.callout.text} · ${state.callout.sub}` : state.callout.text;
    ctx.font = '800 15px ' + FONT;
    const cw = Math.max(196, ctx.measureText(label).width + 38);
    const cx = FIELD.width / 2 - cw / 2;
    const cy = 68;
    ctx.fillStyle = 'rgba(10, 16, 29, 0.94)';
    rr(ctx, cx, cy, cw, 31, 8);
    ctx.fill();
    ctx.fillStyle = state.callout.colour;
    rr(ctx, cx + 4, cy + 5, 5, 21, 2.5);
    ctx.fill();
    ctx.strokeStyle = state.callout.colour;
    ctx.lineWidth = 1.6;
    rr(ctx, cx, cy, cw, 31, 8);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    centreText(ctx, label, FIELD.width / 2 + 3, cy + 16);
    ctx.restore();
  }
}

/** High-contrast bottom controls strip + optional compact POWER / MAX! charge indicator. */
export function drawHints(ctx, shootCharge) {
  const barH = 28;
  const barY = FIELD.height - barH;
  ctx.fillStyle = 'rgba(8, 14, 26, 0.92)';
  ctx.fillRect(0, barY, FIELD.width, barH);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.fillRect(0, barY, FIELD.width, 1.2);

  const items = [
    ['WASD', 'Move'],
    ['J/Click', 'Pass'],
    ['Hold K', 'Shoot'],
    ['Shift', 'Sprint'],
    ['P', 'Pause'],
    ['M', 'Mute'],
    ['R', 'Restart'],
  ];
  ctx.font = '700 14px ' + FONT;
  ctx.textBaseline = 'middle';
  let totalW = 0;
  const sep = '   ·   ';
  const sepW = ctx.measureText(sep).width;
  const measured = items.map(([key, act]) => {
    const kw = ctx.measureText(key + ' ').width;
    const aw = ctx.measureText(act).width;
    return { key, act, kw, aw, w: kw + aw };
  });
  for (let i = 0; i < measured.length; i += 1) {
    totalW += measured[i].w + (i < measured.length - 1 ? sepW : 0);
  }
  let cursorX = FIELD.width / 2 - totalW / 2;
  const cy = barY + barH / 2 + 0.5;
  ctx.textAlign = 'left';
  for (let i = 0; i < measured.length; i += 1) {
    const m = measured[i];
    ctx.fillStyle = '#ffd166';
    ctx.fillText(m.key + ' ', cursorX, cy);
    cursorX += m.kw;
    ctx.fillStyle = '#eef4fc';
    ctx.fillText(m.act, cursorX, cy);
    cursorX += m.aw;
    if (i < measured.length - 1) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
      ctx.fillText(sep, cursorX, cy);
      cursorX += sepW;
    }
  }

  if (shootCharge > 0.01) {
    const pct = Math.min(1, shootCharge / 0.62);
    const isMax = pct >= 0.85;
    const w = 184;
    const x = FIELD.width / 2 - w / 2;
    const y = barY - 34;
    ctx.fillStyle = 'rgba(8, 14, 26, 0.92)';
    rr(ctx, x - 10, y - 7, w + 76, 22, 8);
    ctx.fill();
    ctx.strokeStyle = isMax ? '#ef4444' : '#ffd166';
    ctx.lineWidth = 1.4;
    rr(ctx, x - 10, y - 7, w + 76, 22, 8);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    rr(ctx, x, y - 1, w, 10, 5);
    ctx.fill();
    ctx.fillStyle = isMax ? '#ef4444' : PALETTE.goldBright;
    rr(ctx, x, y - 1, w * pct, 10, 5);
    ctx.fill();

    ctx.font = '800 12.5px ' + FONT;
    ctx.fillStyle = isMax ? '#fca5a5' : '#ffd166';
    centreText(ctx, isMax ? 'MAX!' : 'POWER', x + w + 34, y + 4.5);
  }
}

/** Team-coloured GOAL! celebration banner placed above the goal mouth so net & scorer shine! */
export function drawGoalBanner(ctx, state) {
  const scorer = state.scorer;
  const isHomeGoal = state.scoringTeam !== 'away';
  const team = isHomeGoal ? TEAMS.home : TEAMS.away;
  const alpha = Math.min(1, (2.7 - Math.max(0, state.phaseTimer - 2.3)) * 2.5);

  ctx.save();
  ctx.globalAlpha = Math.max(0.88, Math.min(1, alpha));

  const cardW = 584;
  const cardH = 138;
  const cardX = FIELD.width / 2 - cardW / 2;
  const cardY = 74;

  const burst = ctx.createRadialGradient(FIELD.width / 2, cardY + cardH / 2, 12, FIELD.width / 2, cardY + cardH / 2, 340);
  burst.addColorStop(0, isHomeGoal ? 'rgba(59, 130, 246, 0.42)' : 'rgba(239, 68, 68, 0.38)');
  burst.addColorStop(0.5, 'rgba(251, 191, 36, 0.25)');
  burst.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = burst;
  ctx.fillRect(cardX - 90, cardY - 24, cardW + 180, cardH + 64);

  ctx.fillStyle = 'rgba(9, 15, 28, 0.95)';
  rr(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fill();

  const wingGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  if (isHomeGoal) {
    wingGrad.addColorStop(0, 'rgba(37, 99, 235, 0.42)');
    wingGrad.addColorStop(0.5, 'rgba(15, 23, 42, 0.05)');
    wingGrad.addColorStop(1, 'rgba(251, 191, 36, 0.34)');
  } else {
    wingGrad.addColorStop(0, 'rgba(239, 68, 68, 0.42)');
    wingGrad.addColorStop(0.5, 'rgba(15, 23, 42, 0.05)');
    wingGrad.addColorStop(1, 'rgba(251, 146, 60, 0.3)');
  }
  ctx.fillStyle = wingGrad;
  rr(ctx, cardX + 2, cardY + 2, cardW - 4, cardH - 4, 14);
  ctx.fill();

  ctx.fillStyle = team.colour;
  rr(ctx, cardX + 8, cardY + 8, 12, cardH - 16, 6);
  ctx.fill();
  rr(ctx, cardX + cardW - 20, cardY + 8, 12, cardH - 16, 6);
  ctx.fill();

  ctx.strokeStyle = isHomeGoal ? PALETTE.goldBright : '#fca5a5';
  ctx.lineWidth = 2.5;
  rr(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.stroke();

  ctx.font = 'italic 900 84px ' + FONT;
  outlinedText(ctx, 'GOAL!', FIELD.width / 2, cardY + 52, isHomeGoal ? PALETTE.goldBright : '#fff7ed', 'rgba(6, 10, 22, 0.96)', 6);

  const clockStamp = state.goalClock || '1:12';
  const scorerLine = scorer
    ? `${team.name.toUpperCase()} #${scorer.number}  ·  ${clockStamp}`
    : `${team.name.toUpperCase()}  ·  ${clockStamp}`;
  ctx.font = '800 20px ' + FONT;
  ctx.fillStyle = '#ffffff';
  centreText(ctx, scorerLine, FIELD.width / 2, cardY + 96);

  const tag = state.goalTag || 'CLINICAL FINISH!';
  ctx.font = '800 16px ' + FONT;
  ctx.fillStyle = '#ffd166';
  centreText(ctx, `${TEAMS.home.short} ${state.scoreHome} – ${state.scoreAway} ${TEAMS.away.short}   ·   ${tag}`, FIELD.width / 2, cardY + 121);
  ctx.restore();
}

/** Framed Harbor Cup theatre title card over live sunset pitch (scoreboard hidden). */
export function drawTitle(ctx, state, extra) {
  void state;
  const vig = ctx.createRadialGradient(FIELD.width / 2, FIELD.height / 2, 180, FIELD.width / 2, FIELD.height / 2, 680);
  vig.addColorStop(0, 'rgba(8, 13, 24, 0.56)');
  vig.addColorStop(1, 'rgba(8, 13, 24, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // Top-right sound toggle pill.
  ctx.fillStyle = 'rgba(10, 16, 28, 0.92)';
  rr(ctx, TITLE_MUTE_RECT.x, TITLE_MUTE_RECT.y, TITLE_MUTE_RECT.width, TITLE_MUTE_RECT.height, 10);
  ctx.fill();
  ctx.strokeStyle = extra.muted ? 'rgba(248, 113, 113, 0.5)' : 'rgba(251, 191, 36, 0.5)';
  ctx.lineWidth = 1.4;
  rr(ctx, TITLE_MUTE_RECT.x, TITLE_MUTE_RECT.y, TITLE_MUTE_RECT.width, TITLE_MUTE_RECT.height, 10);
  ctx.stroke();
  ctx.font = '800 13.5px ' + FONT;
  ctx.fillStyle = extra.muted ? '#fca5a5' : '#ffd166';
  centreText(ctx, extra.muted ? 'MUTED [M]' : 'SFX ON [M]', TITLE_MUTE_RECT.x + TITLE_MUTE_RECT.width / 2, TITLE_MUTE_RECT.y + TITLE_MUTE_RECT.height / 2 + 0.5);

  const cardW = 760;
  const cardH = 518;
  const cardX = FIELD.width / 2 - cardW / 2;
  const cardY = 96;

  ctx.fillStyle = 'rgba(10, 16, 29, 0.94)';
  rr(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.fill();

  const cardGlow = ctx.createLinearGradient(0, cardY, 0, cardY + 150);
  cardGlow.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
  cardGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = cardGlow;
  rr(ctx, cardX, cardY, cardW, 150, 22);
  ctx.fill();

  const topGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
  topGrad.addColorStop(0, TEAMS.home.colour);
  topGrad.addColorStop(0.5, PALETTE.goldBright);
  topGrad.addColorStop(1, TEAMS.away.colour);
  ctx.fillStyle = topGrad;
  rr(ctx, cardX + 26, cardY, cardW - 52, 5, 2.5);
  ctx.fill();

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.34)';
  ctx.lineWidth = 1.8;
  rr(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.stroke();

  // Crown competition badge.
  ctx.fillStyle = 'rgba(15, 25, 45, 0.95)';
  rr(ctx, FIELD.width / 2 - 92, cardY + 20, 184, 30, 15);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.5;
  rr(ctx, FIELD.width / 2 - 92, cardY + 20, 184, 30, 15);
  ctx.stroke();
  ctx.font = '800 15px ' + FONT;
  ctx.fillStyle = PALETTE.goldBright;
  centreText(ctx, 'HARBOR CUP', FIELD.width / 2, cardY + 35.5);

  // Hero wordmark.
  const titleGrad = ctx.createLinearGradient(0, cardY + 58, 0, cardY + 136);
  titleGrad.addColorStop(0, '#fef08a');
  titleGrad.addColorStop(0.52, '#fbbf24');
  titleGrad.addColorStop(1, '#f97316');
  ctx.font = '900 78px ' + FONT;
  outlinedText(ctx, 'SUNSET STRIKERS', FIELD.width / 2, cardY + 98, titleGrad, 'rgba(5, 9, 20, 0.96)', 7);

  ctx.font = '700 19px ' + FONT;
  ctx.fillStyle = '#e8eef7';
  centreText(ctx, '5v5 ARCADE SOCCER  ·  GOLDEN HOUR', FIELD.width / 2, cardY + 148);

  // Team matchup badges.
  const pillY = cardY + 174;
  ctx.fillStyle = 'rgba(37, 99, 235, 0.22)';
  rr(ctx, FIELD.width / 2 - 304, pillY, 264, 44, 11);
  ctx.fill();
  ctx.strokeStyle = '#4b8bff';
  ctx.lineWidth = 1.6;
  rr(ctx, FIELD.width / 2 - 304, pillY, 264, 44, 11);
  ctx.stroke();
  drawShield(ctx, FIELD.width / 2 - 280, pillY + 22, 11, TEAMS.home.colour, '#dbeafe');
  ctx.font = '800 21px ' + FONT;
  ctx.fillStyle = '#60a5fa';
  centreText(ctx, 'HARBOR BLUES', FIELD.width / 2 - 158, pillY + 22.5);

  ctx.font = '900 18px ' + FONT;
  ctx.fillStyle = PALETTE.goldBright;
  centreText(ctx, 'VS', FIELD.width / 2, pillY + 22.5);

  ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
  rr(ctx, FIELD.width / 2 + 40, pillY, 264, 44, 11);
  ctx.fill();
  ctx.strokeStyle = '#ff6b4a';
  rr(ctx, FIELD.width / 2 + 40, pillY, 264, 44, 11);
  ctx.stroke();
  ctx.font = '800 21px ' + FONT;
  ctx.fillStyle = '#ff7b5c';
  centreText(ctx, 'EMBER ROVERS', FIELD.width / 2 + 158, pillY + 22.5);
  drawShield(ctx, FIELD.width / 2 + 280, pillY + 22, 11, TEAMS.away.colour, '#fef08a');

  // Four concise keycap capsules.
  const chips = [
    ['WASD', 'Move'],
    ['J / CLICK', 'Pass'],
    ['HOLD K', 'Shoot'],
    ['SHIFT', 'Sprint'],
  ];
  const chipW = 152;
  const chipGap = 14;
  let chipX = FIELD.width / 2 - (chips.length * chipW + (chips.length - 1) * chipGap) / 2;
  const chipY = cardY + 236;
  for (const [k, act] of chips) {
    ctx.fillStyle = 'rgba(22, 33, 54, 0.92)';
    rr(ctx, chipX, chipY, chipW, 34, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.1;
    rr(ctx, chipX, chipY, chipW, 34, 8);
    ctx.stroke();

    ctx.font = '800 13px ' + FONT;
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(k, chipX + 12, chipY + 17.5);

    ctx.font = '700 14px ' + FONT;
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'right';
    ctx.fillText(act, chipX + chipW - 12, chipY + 17.5);
    chipX += chipW + chipGap;
  }

  // Match length pills.
  ctx.font = '800 15px ' + FONT;
  ctx.fillStyle = '#cbd5e1';
  centreText(ctx, 'MATCH LENGTH', FIELD.width / 2, cardY + 318);

  for (const opt of TITLE_OPTION_RECTS) {
    const selected = extra.lengthIndex === opt.index;
    ctx.fillStyle = selected ? PALETTE.gold : 'rgba(24, 35, 56, 0.92)';
    rr(ctx, opt.x, opt.y, opt.width, opt.height, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#fef08a' : 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = selected ? 2.2 : 1.2;
    rr(ctx, opt.x, opt.y, opt.width, opt.height, 10);
    ctx.stroke();

    ctx.fillStyle = selected ? '#0c1424' : '#f8fafc';
    ctx.font = '800 19px ' + FONT;
    centreText(ctx, `[${opt.index + 1}] ${opt.label}`, opt.x + opt.width / 2, opt.y + opt.height / 2 + 0.5);
  }

  // Solid sunset-gold KICK OFF primary button.
  const ctaGrad = ctx.createLinearGradient(0, CTA_BUTTON_RECT.y, 0, CTA_BUTTON_RECT.y + CTA_BUTTON_RECT.height);
  ctaGrad.addColorStop(0, '#fde047');
  ctaGrad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = ctaGrad;
  rr(ctx, CTA_BUTTON_RECT.x, CTA_BUTTON_RECT.y, CTA_BUTTON_RECT.width, CTA_BUTTON_RECT.height, 14);
  ctx.fill();
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 2;
  rr(ctx, CTA_BUTTON_RECT.x, CTA_BUTTON_RECT.y, CTA_BUTTON_RECT.width, CTA_BUTTON_RECT.height, 14);
  ctx.stroke();

  ctx.font = '900 27px ' + FONT;
  ctx.fillStyle = '#0c1424';
  centreText(ctx, 'KICK OFF', FIELD.width / 2, CTA_BUTTON_RECT.y + CTA_BUTTON_RECT.height / 2 + 1);

  const subHint = extra.best
    ? `ENTER · SPACE · CLICK     |     LAST MATCH · ${extra.best}`
    : 'ENTER  ·  SPACE  ·  CLICK';
  ctx.font = '700 13.5px ' + FONT;
  ctx.fillStyle = extra.best ? '#f5d061' : '#94a3b8';
  centreText(ctx, subHint, FIELD.width / 2, cardY + 488);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8, 13, 23, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  const w = 510;
  const h = 196;
  const x = FIELD.width / 2 - w / 2;
  const y = FIELD.height / 2 - h / 2;
  ctx.fillStyle = 'rgba(10, 16, 29, 0.95)';
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.8;
  rr(ctx, x, y, w, h, 18);
  ctx.stroke();

  ctx.font = '900 48px ' + FONT;
  ctx.fillStyle = PALETTE.goldBright;
  centreText(ctx, 'MATCH PAUSED', FIELD.width / 2, y + 72);

  ctx.font = '800 17px ' + FONT;
  ctx.fillStyle = '#eef4fc';
  centreText(ctx, '[P / ESC] RESUME   ·   [R] RESTART   ·   [M] MUTE', FIELD.width / 2, y + 138);
}

/** Broadcast full-time match report with trophy badge, verdict, shields & dual-colour stat bars. */
export function drawFullTime(ctx, state) {
  const dusk = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  dusk.addColorStop(0, 'rgba(19, 17, 42, 0.66)');
  dusk.addColorStop(1, 'rgba(8, 13, 26, 0.62)');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  const homeWon = state.scoreHome > state.scoreAway;
  const drawn = state.scoreHome === state.scoreAway;

  const cardW = 776;
  const cardH = 524;
  const cardX = FIELD.width / 2 - cardW / 2;
  const cardY = 98;

  ctx.fillStyle = 'rgba(10, 16, 29, 0.95)';
  rr(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.fill();

  ctx.fillStyle = homeWon ? PALETTE.gold : drawn ? '#94a3b8' : TEAMS.away.colour;
  rr(ctx, cardX + 26, cardY, cardW - 52, 5, 2.5);
  ctx.fill();

  ctx.strokeStyle = homeWon ? 'rgba(251, 191, 36, 0.5)' : drawn ? 'rgba(255, 255, 255, 0.26)' : 'rgba(248, 113, 113, 0.45)';
  ctx.lineWidth = 2;
  rr(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.stroke();

  // Top capsule with mini vector trophy.
  ctx.fillStyle = 'rgba(20, 30, 50, 0.95)';
  rr(ctx, FIELD.width / 2 - 142, cardY + 20, 284, 30, 15);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.4;
  rr(ctx, FIELD.width / 2 - 142, cardY + 20, 284, 30, 15);
  ctx.stroke();
  drawMiniTrophy(ctx, FIELD.width / 2 - 116, cardY + 35, PALETTE.goldBright);
  ctx.font = '800 15px ' + FONT;
  ctx.fillStyle = PALETTE.goldBright;
  centreText(ctx, 'FULL TIME · HARBOR CUP', FIELD.width / 2 + 10, cardY + 35.5);

  // Three-state verdict headline & natural one-line subtitle.
  const headline = drawn ? 'ALL SQUARE!' : homeWon ? 'HARBOR BLUES WIN!' : 'EMBER ROVERS WIN';
  const subline = drawn
    ? 'Nothing between them under the lights.'
    : homeWon
      ? 'HARBOR CUP CHAMPIONS'
      : 'TOUGH LOSS — RUN IT BACK';
  const headCol = drawn ? '#f1f5f9' : homeWon ? PALETTE.goldBright : '#fca5a5';

  ctx.font = '900 52px ' + FONT;
  outlinedText(ctx, headline, FIELD.width / 2, cardY + 86, headCol, 'rgba(6, 10, 22, 0.95)', 5);

  ctx.font = '700 17px ' + FONT;
  ctx.fillStyle = '#dce6f5';
  centreText(ctx, subline, FIELD.width / 2, cardY + 124);

  // Crest scoreline banner.
  const bannerY = cardY + 146;
  ctx.fillStyle = '#131e33';
  rr(ctx, cardX + 42, bannerY, cardW - 84, 74, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.2;
  rr(ctx, cardX + 42, bannerY, cardW - 84, 74, 14);
  ctx.stroke();

  drawShield(ctx, cardX + 74, bannerY + 37, 13, TEAMS.home.colour, '#dbeafe');
  ctx.fillStyle = '#60a5fa';
  ctx.font = '800 22px ' + FONT;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('HARBOR BLUES', FIELD.width / 2 - 86, bannerY + 37.5);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px ' + FONT;
  centreText(ctx, `${state.scoreHome} – ${state.scoreAway}`, FIELD.width / 2, bannerY + 38.5);

  ctx.fillStyle = '#ff7b5c';
  ctx.font = '800 22px ' + FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('EMBER ROVERS', FIELD.width / 2 + 86, bannerY + 37.5);
  drawShield(ctx, cardX + cardW - 74, bannerY + 37, 13, TEAMS.away.colour, '#fef08a');

  // Three dual-colour comparative stat bars.
  const possTotal = Math.max(1, state.stats.homePossession + state.stats.awayPossession);
  const homePoss = Math.round((state.stats.homePossession / possTotal) * 100);
  const rows = [
    { label: 'SHOTS', home: state.stats.homeShots, away: state.stats.awayShots, suffix: '' },
    { label: 'SAVES', home: state.stats.homeSaves, away: state.stats.awaySaves, suffix: '' },
    { label: 'POSSESSION', home: homePoss, away: 100 - homePoss, suffix: '%' },
  ];

  const barW = 540;
  const barX = FIELD.width / 2 - barW / 2;
  let rowY = cardY + 254;
  for (const row of rows) {
    const sum = row.home + row.away;
    const homeFrac = sum === 0 ? 0.5 : Math.min(0.92, Math.max(0.08, row.home / sum));

    ctx.font = '900 22px ' + FONT;
    ctx.fillStyle = '#60a5fa';
    ctx.textAlign = 'left';
    ctx.fillText(`${row.home}${row.suffix}`, barX, rowY);

    ctx.font = '800 15px ' + FONT;
    ctx.fillStyle = '#ffffff';
    centreText(ctx, row.label, FIELD.width / 2, rowY);

    ctx.font = '900 22px ' + FONT;
    ctx.fillStyle = '#ff7b5c';
    ctx.textAlign = 'right';
    ctx.fillText(`${row.away}${row.suffix}`, barX + barW, rowY);

    const trackY = rowY + 15;
    ctx.fillStyle = TEAMS.away.colour;
    rr(ctx, barX, trackY, barW, 11, 5.5);
    ctx.fill();
    ctx.fillStyle = TEAMS.home.colour;
    rr(ctx, barX, trackY, barW * homeFrac, 11, 5.5);
    ctx.fill();
    ctx.fillStyle = '#0a101d';
    ctx.fillRect(barX + barW * homeFrac - 2, trackY - 1, 4, 13);
    rowY += 62;
  }

  // Interactive PLAY AGAIN & TITLE SCREEN action buttons.
  const playGrad = ctx.createLinearGradient(0, REMATCH_BUTTON_RECT.y, 0, REMATCH_BUTTON_RECT.y + REMATCH_BUTTON_RECT.height);
  playGrad.addColorStop(0, '#fde047');
  playGrad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = playGrad;
  rr(ctx, REMATCH_BUTTON_RECT.x, REMATCH_BUTTON_RECT.y, REMATCH_BUTTON_RECT.width, REMATCH_BUTTON_RECT.height, 12);
  ctx.fill();
  ctx.font = '900 21px ' + FONT;
  ctx.fillStyle = '#0c1424';
  centreText(ctx, 'PLAY AGAIN  [R]', REMATCH_BUTTON_RECT.x + REMATCH_BUTTON_RECT.width / 2, REMATCH_BUTTON_RECT.y + 26);

  ctx.fillStyle = 'rgba(22, 34, 56, 0.95)';
  rr(ctx, TITLE_RETURN_RECT.x, TITLE_RETURN_RECT.y, TITLE_RETURN_RECT.width, TITLE_RETURN_RECT.height, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 1.6;
  rr(ctx, TITLE_RETURN_RECT.x, TITLE_RETURN_RECT.y, TITLE_RETURN_RECT.width, TITLE_RETURN_RECT.height, 12);
  ctx.stroke();
  ctx.font = '800 19px ' + FONT;
  ctx.fillStyle = '#e2e8f0';
  centreText(ctx, 'TITLE SCREEN  [ESC]', TITLE_RETURN_RECT.x + TITLE_RETURN_RECT.width / 2, TITLE_RETURN_RECT.y + 26);
}
