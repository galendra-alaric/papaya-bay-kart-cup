# Papaya Bay Kart Cup 🏁🌅

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/galendra-alaric/papaya-bay-kart-cup/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/galendra-alaric/papaya-bay-kart-cup/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A sunset kart racer in a single web page. Eight racers, three laps around
Papaya Bay, and a crate of tropical tricks: chili boosts, mango peels,
coco shields, homing papaya rockets and the invincible Bay Star. Drift
through the headland hairpin to charge a mini-boost, ride the glowing
boost pads, and brave the dirt shortcut through the jungle if you dare.

![On the grid at golden hour](screenshots/1-grid-go.jpg)

## How to play

Open `game/index.html` in any modern desktop browser — no build step, no
network requests, everything (art, sound, track) is generated in code.
Or serve the folder with any static file server:

```sh
npx serve game
```

| Control | Keys |
| --- | --- |
| Accelerate | ↑ or W |
| Brake | ↓ or S |
| Steer | ← / → or A / D |
| Drift (hold into a corner, release for a mini-boost) | Shift |
| Use item | Space or X |
| Start / race again | Enter |
| Pause / mute | P / M |

Touch controls appear automatically on phones and tablets.

## The race

- **8 racers, 3 laps** — you start 5th on the grid with a field to chase.
- **Item crates** — what you pull depends on your position: leaders get
  defensive gear, the back of the pack gets rockets and Bay Stars.
- **Drifting** — hold Shift while steering to charge the drift meter;
  release for a boost. Max charge, max flames.
- **Boost pads** glow on corner exits; the **jungle shortcut** on the
  long left-hander trades the racing line for a dirt ribbon through the
  trees — faster, if you can hold it.
- **Live HUD** — position, lap, standings, minimap, speedometer and your
  held item, all readable at full tilt.
- **Synthesized sound** — engine putter, countdown beeps, pickups and
  fanfares from WebAudio oscillators. No audio files.

![Charging a drift boost](screenshots/2-drift-boost.jpg)
![Papaya Rocket away](screenshots/3-rocket-hit.jpg)
![Cup champion](screenshots/4-finish-first.jpg)

## How it's built

Plain HTML, CSS and ES modules — no dependencies.

- `game/src/track.js` — the circuit: segments, curves, hills, crates,
  boost pads, shortcut, minimap outline.
- `game/src/karts.js` — the roster, grid, AI rivals (racing line,
  rubber-banding, hairpin respect) and ranking.
- `game/src/items.js` — the five items, position-weighted crate table,
  hazards and homing projectiles.
- `game/src/render.js` — pseudo-3D projection: sunset sky, road ribbon,
  far-to-near sprite painting, particles.
- `game/src/sprites.js` — every kart, palm, hut and crate drawn with
  canvas paths at runtime.
- `game/src/hud.js` — HUD, title screen and results.
- `game/src/audio.js`, `game/src/input.js` — synthesized sound kit and
  keyboard/touch input.
- `game/src/main.js` — race state machine and player driving physics.

Staged scenes for screenshots live behind `?shot=grid|drift|item|finish`.

## License

MIT — see [LICENSE](LICENSE). Built as an entry for a
[make.fun](https://make.fun) bounty.
