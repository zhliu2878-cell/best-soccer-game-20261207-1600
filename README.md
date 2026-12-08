# Golden Boot Derby

[![Competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/zhliu2878-cell/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/zhliu2878-cell/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A two-minute arcade soccer derby: Azure vs Crimson, 4-a-side, top-down on a
marked pitch. You are Azure number 9. Dribble, pass, shoot, and outscore
Crimson before the final whistle.

## Play

Serve it locally with `node serve.ts`, then open http://localhost:8080.

- **Move:** WASD or arrow keys. **Sprint:** Shift (drains stamina).
- **Shoot:** Space, or click the pitch to shoot at that spot. **Pass:** K.
- **Pause:** P. **Mute:** M. **Restart:** R. **Kick off:** Enter or click.
- Dragging steers the player; the PASS and SHOOT buttons at the bottom right
  work for mouse and touch.

## The match

Title screen, a short kickoff, then a 2:00 countdown. Goals bring a
celebration with confetti and a roaring crowd, then a kickoff for the team
that conceded. At full time the results screen shows the score and every
goal time. Stamina drains while sprinting and refills while walking; a shot
rises off the ground and its shadow shrinks while it is up; goalkeepers
patrol, dive and punt clear. All sound is synthesized in the browser.

## Layout

- `game/` — the playable game as static files (`index.html` plus ES modules
  under `game/src/`), no network requests, no build step.
- `screenshots/` — four real renders of the game: title, mid-match, goal
  celebration, full time.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

MIT licensed. Built for the make.fun best soccer game bounty.
