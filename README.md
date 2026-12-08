# best-soccer-game-20261207-1600

Sunset Strikers — a five-a-side soccer game for the make.fun bounty
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600).

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/yjy2007071700/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/yjy2007071700/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Harbor Blues (`HAR`) vs Ember Rovers (`EMB`) under the golden-hour floodlights of the
**Harbor Cup**: a full marked five-a-side pitch, two rippling goals, ten animated players,
rising charged shots, a reacting harbor crowd, a TV-style broadcast scoreboard with a live
match clock, WebAudio stadium sound, and a full-time match report with comparative stats.

## Play it

Open `game/index.html` in any desktop browser (or serve the folder with any static
server). 100% offline — zero external network requests, zero build step.

- **Move** — `WASD` or arrow keys (ringed player is active; auto-switches to the teammate
  nearest the ball)
- **Pass** — `J` / `X`, or click anywhere on the pitch to thread a pass toward the cursor
- **Shoot** — hold `K` / `Z` to charge power, release to fire a driven or rising lofted shot
- **Sprint** — `Shift` (manages stamina shown on your player indicator)
- **Match Controls** — `1` / `2` / `3` pick match length (1, 2, or 3 min) · `P` / `Esc`
  pause · `M` mute · `R` restart or rematch

## Highlights

- **Golden-Hour Harbor Stadium** — sunset waterfront skyline, lighthouse & crane
  silhouettes, stadium floodlight glow, directional shadows, mowed turf stripes, and an
  animated crowd that leaps and flashes when the ball hits the net.
- **Rewarding 5v5 Play** — passing with lead, pressing defenders, diving keepers, rising
  charged shots with height shadows and speed trails, throw-ins, corners, goal kicks, and
  kickoffs after goals.
- **Broadcast Presentation** — crisp scoreboard & live clock, concise in-match callouts
  (`KICKOFF!`, `GREAT SAVE!`, `OFF THE POST!`, `CORNER`, `THROW-IN`), team-colored `GOAL!`
  celebrations with scorer & match time, and visual full-time stat bars (shots, saves,
  possession).

## Build the entry

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`,
unchanged from the kit).

Screenshots are real renders of the game, staged with `?shot=start|play|goal|end`
(see `shots.json`).
