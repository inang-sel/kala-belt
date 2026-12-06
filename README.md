# kala-belt

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/inang-sel/kala-belt/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/inang-sel/kala-belt/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

KALA BELT is a 2D space exploration game built for make.fun's "Make the best space exploration game" bounty. You pilot the survey ship KSV Kala-1 around a red dwarf star, charting six sites across an asteroid belt: the cratered moon Tarn, the lava world Pyra, the ice world Glacies, the jungle world Verdant, the ringed gas giant Halcyon, and the derelict station SS Vesper.

Your mission: scan every site, find the five hidden anomalies, collect 8 crystals and 3 artifacts, and dock back at KALA BASE with fuel to spare. Thrust burns fuel — refuel at base, on Glacies, or at the derelict station. Run dry while adrift and the mission ends.

Plain JavaScript and canvas. No build step, no network requests, no libraries. All art and sound are generated in code.

## Run it

```sh
python3 -m http.server --directory game 8321
```

Then open http://localhost:8321 in a desktop browser.

## How to play

| Key | Action |
|---|---|
| W / ↑ | Thrust |
| A D / ← → | Steer |
| S / ↓ | Brake |
| E / Space | Scan |
| F | Dock / undock |
| Click | Set a nav marker |
| X | Clear the marker |
| M | Mute |
| R | Restart after victory or stranding |

## Files

- `game/index.html` — canvas + HUD
- `game/src/main.js` — game loop and state machine
- `game/src/world.js` — starfield, sites, discoveries
- `game/src/ship.js` — thrust/drift physics and fuel
- `game/src/render.js` — all canvas drawing
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — procedural WebAudio sounds
- `game/src/ui.js` — HUD, log, menus
- `game/src/shots.js` — screenshot staging + autopilot
- `main.ts` — hand-in program that assembles the entry

---

<sub>Entered on [make.fun](https://make.fun/?ref=v0z6v707&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
