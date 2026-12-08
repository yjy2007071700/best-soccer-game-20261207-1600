// Deterministic screenshot staging behind ?shot=play|start|goal|end.
// Every scene advances the real game simulation from a fresh match so screenshots are 100%
// genuine in-engine frames:
// - 'play': guaranteed open live match action (phase === 'play'), preferably catching a rising
//   shot or crisp attacking move in flight with both 5v5 teams, scoreboard and clock visible!
// - 'start': lively open-pitch backdrop framed under the Harbor Cup Title emblem card.
// - 'goal': genuine goal celebration ~0.55s after crossing the line (preferring a Harbor Blues
//   goal) with GOAL! banner, confetti ribbons, stadium flashes and rippling net visible.
// - 'end': complete full-time match result with populated Shots, Saves, Tackles & Possession %.
import { STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL, EVENT_SHOT } from './world.js';
import { SCREEN_FULLTIME, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

export function stageShot(name, world) {
  if (name === 'play') {
    world.reset(120);
    // Stop on the first high-tension open-play frame where a score is on the board and a
    // rising Harbor Blues strike is soaring across the right attacking third!
    const maxSteps = Math.round(105 / SAMPLE);
    for (let stepIndex = 0; stepIndex < maxSteps; stepIndex += 1) {
      world.step(SAMPLE, null, false);
      const st = world.state;
      const b = st.ball;
      const scoredYet = (st.scoreHome + st.scoreAway) >= 1 || stepIndex > Math.round(55 / SAMPLE);
      if (
        scoredYet &&
        st.phase === 'play' &&
        st.callout.timer <= 0 &&
        st.timeLeft >= 34 &&
        st.timeLeft <= 104 &&
        b.owner === null &&
        b.vx > 420 &&
        b.z >= 12 &&
        b.x >= 800 &&
        b.x <= 1148
      ) {
        return { screen: SCREEN_PLAY, best: '', lengthIndex: 1, shootCharge: 0 };
      }
    }
    while (world.state.phase !== 'play') {
      world.step(SAMPLE, null, false);
    }
    return { screen: SCREEN_PLAY, best: '', lengthIndex: 1, shootCharge: 0 };
  }

  if (name === 'goal') {
    world.reset(180);
    let scored = false;
    const maxSteps = Math.round(165 / SAMPLE);
    for (let stepIndex = 0; stepIndex < maxSteps; stepIndex += 1) {
      const ev = world.step(SAMPLE, null, false);
      if (ev & EVENT_GOAL) {
        scored = true;
        // Prefer a dramatic Harbor Blues go-ahead goal (e.g. 2-1) early/mid match, or any home lead goal!
        const thrillingHomeLead = world.state.scoringTeam === 'home' && world.state.scoreHome > world.state.scoreAway && world.state.scoreAway >= 1;
        const anyHomeLead = world.state.scoringTeam === 'home' && world.state.scoreHome > world.state.scoreAway;
        if (thrillingHomeLead || (anyHomeLead && stepIndex > Math.round(85 / SAMPLE)) || stepIndex > Math.round(135 / SAMPLE)) {
          break;
        }
        scored = false;
      }
    }
    if (!scored) {
      world.reset(180);
      for (let stepIndex = 0; stepIndex < maxSteps; stepIndex += 1) {
        if (world.step(SAMPLE, null, false) & EVENT_GOAL) break;
      }
    }
    // Let the celebration breathe for 0.45s so confetti ribbons, flashes and net ripple are mid-bloom!
    for (let f = 0; f < Math.round(0.45 / SAMPLE); f += 1) {
      world.step(SAMPLE, null, false);
    }
    return { screen: SCREEN_PLAY, best: '', lengthIndex: 1, shootCharge: 0 };
  }

  if (name === 'end') {
    world.reset(60);
    const maxSteps = Math.round(120 / SAMPLE);
    for (let stepIndex = 0; stepIndex < maxSteps; stepIndex += 1) {
      if (world.step(SAMPLE, null, false) & EVENT_FULLTIME) break;
    }
    return { screen: SCREEN_FULLTIME, best: '', lengthIndex: 0, shootCharge: 0 };
  }

  // 'start' (Title screen): run 3.5s of open play so players frame the outer pitch cleanly.
  world.reset(120);
  for (let stepIndex = 0; stepIndex < Math.round(3.5 / SAMPLE); stepIndex += 1) {
    world.step(SAMPLE, null, false);
  }
  return { screen: SCREEN_TITLE, best: '', lengthIndex: 1, shootCharge: 0 };
}
