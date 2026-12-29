# Midnight Button — Neon Arena Curling: sweep, curl and hammer over 4 ends

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/ferdizi/midnight-button-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/ferdizi/midnight-button-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling match under arena lights: you (red handles) against the
Aurora Skip (gold handles) over 4 ends, 6 stones each per end, hammer to the
team that did not score. The sheet is seen from above with the full house,
hog lines, hack, a glossy brush trail wherever sweeping melts the ice, and
the end, hammer and score always on screen.

## How it plays

- Call the shot first: DRAW, GUARD, FREEZE or TAKEOUT (keys 1-4 or click a
  card). The white marker on the power bar is that call's sweet spot.
- Mouse aims the dotted trajectory, which bends with your curl. A/D sets the
  spin, shown by the curl arrow on the hack stone and the REST ring where the
  stone is predicted to stop.
- Hold SPACE (or mouse) to charge power, release to throw from the hack.
- Hold S while the stone slides to sweep: two brooms scrub ahead of it, the
  brush trail shines cyan behind it, friction drops and the curl straightens,
  so the stone carries metres farther.
- Granite physics: stones collide, transfer momentum, spin visibly, bounce
  off the side boards and can be blasted clean out of the house. A stone that
  never crosses the hog line is removed.
- Scoring is real curling scoring: the closest stone's team scores one point
  for every stone nearer the button than the opponent's best. Counting stones
  pulse with a green ring, and the house-zoom panel lists who is counting.
- The Aurora Skip reads the house each turn and searches simulated throws to
  draw, guard, freeze or take out, then sweeps its own stones home.
- Synthesised WebAudio: granite clacks scaled by impact, brush hiss while
  sweeping, release whoosh and score chimes. No audio files, no network.

## Run it

Open `game/index.html` in desktop Chrome, or serve the folder statically.
`node main.ts` hands the game in: it copies `game/` and `screenshots/` to
`MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json`.

## Layout

- `game/src/config.js` arena geometry, teams, shot calls, tuning
- `game/src/physics.js` friction, curl bend, sweeping, collisions, scoring
- `game/src/ai.js` the Aurora Skip opponent
- `game/src/render.js` sheet, house, stones, brush trail, HUD panels
- `game/src/audio.js` WebAudio synth
- `game/src/main.js` match flow, input, ends and hammer
