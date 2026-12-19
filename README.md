# Emberwing Dawn Courier

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/xieerbtanm-ship-it/emberwing-dawn-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/xieerbtanm-ship-it/emberwing-dawn-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A complete, original flight game that plays offline in a desktop browser
from its own static files — no build step, no network, no libraries.

The valley's mail flies at first light. Pilot the little mail plane
**Emberwing** through eight golden dawn rings over the Vale — home meadows,
village roofs, the pine ridge, the snowy north wall, the river bend — then
bring her home to the strip before fuel or hull run out.

## Play

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Or serve `game/` with any static file server and open `index.html`.

- **W/S or ↑/↓** pitch · **A/D or ←/→** bank and turn
- **Shift / Ctrl** throttle up / down (or `+` / `-`)
- **Mouse** steers by where it rests; click the card buttons
- **C** chase / cockpit view · **P** pause · **R** restart · **M** sound

Flying is an energy trade: throttle sets the pace, climbing bleeds speed,
diving buys it back, and slow flight with the nose high stalls — lower the
nose to recover. Centred rings, fuel and hull in hand, and a soft landing
earn the score and the grade.

## Layout

- `game/index.html` + `game/src/` — the game (`world.js` the Vale,
  `flight.js` the aeroplane, `render.js` the painter, `hud.js` the lit
  instruments, `input.js`, `audio.js`, `main.js` the sortie)
- `screenshots/` — real renders of the game (see `shots.json`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output folder and writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — tiny local static server for play-testing

MIT licensed. Every name, place and picture is original to this game.
