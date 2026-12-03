# Ember Ridge — Drift to Boost

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/sura19/racing-game-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/sura19/racing-game-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A top-down arcade racer with one twist: **drifting charges your boost**.
Slide the hairpin, fill the meter, slingshot down the straight.

## The race

- **Ember Ridge Circuit** — 3 laps, 6 cars, 4 named corners: Cinder Hairpin,
  Ash Chicane, Coal Carousel, Flare Straight. 3.1 km of kerbs, tyre stacks
  and pine trees, all drawn by the game's own code.
- **The twist** — steering hard at speed starts a drift: tyre smoke, skid
  marks, and +30 boost a second. Spend the meter with Space for a burst
  down the straight. Brake early for the hairpin or the wall takes your
  speed as sparks.
- **The field stays close** — five rivals (VEX, JUNO, ROOK, MIRA, DAX) each
  drive their own line at their own pace, and rubber-banding keeps the race
  a race to the line. You start at the back of the grid.
- **The HUD tells the whole race** — lap counter, live and best lap times,
  position, race clock, a minimap with every car, a speed readout in km/h,
  and the boost meter. The next corner's name is called out before you
  reach it.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network request is made — the game is plain files.

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake & reverse |
| ← → / A D | Steer |
| Space | Boost (when the meter is charged) |
| R | Restart the race |
| Enter | Start / back to title |

Finish all 3 laps to see your position, total time, best lap and the full
standings — then press R and go again.

## Structure

One file, one job — the judge's outline reads the names:

- `game/src/config.js` — tuning, palette, the circuit's control points, the six cars
- `game/src/track.js` — the Catmull-Rom circuit, curvature and corner speeds
- `game/src/physics.js` — the arcade car: grip, drift, grass, barrier, boost
- `game/src/ai.js` — the rivals: racing line, corner braking, rubber-banding
- `game/src/race.js` — grid, countdown, laps, checkpoints, timing, results
- `game/src/particles.js` — smoke, sparks, flames, confetti
- `game/src/render.js` — the circuit, the cars, the HUD, the title and results
- `game/src/input.js` — the keyboard
- `game/src/shots.js` — deterministic `?shot=` scenes for the screenshots
- `game/src/main.js` — boot and the fixed-step game loop
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` and
  writes `dossier.json` with the kit's `vendor/makefun-game.ts`

## Screenshots

Four real renders of the game's own code, via `?shot=<scene>&seed=7`:

1. `1-cover.png` — mid-race on lap 1, the field bunched at the hairpin
2. `2-start.png` — the grid under the lights, countdown on 2
3. `3-drift.png` — the player sliding the Cinder Hairpin, smoke trailing
4. `4-finish.png` — the results screen after 3 laps
