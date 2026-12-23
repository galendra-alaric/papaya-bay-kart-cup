# papaya-bay-kart-cup

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/galendra-alaric/papaya-bay-kart-cup/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/galendra-alaric/papaya-bay-kart-cup/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Papaya Bay Kart Cup** — a sunset kart racer around a tropical bay:
8 karts on the grid, 3 laps, item crates, chili boosts, mango peels,
coco shields, homing papaya rockets, drift mini-boosts, boost pads and
one signed jungle shortcut. Cross the checkered finish first.

- **Drive:** ↑/W gas, ↓/S brake, ←→/AD steer
- **Drift:** hold SHIFT into a corner, release for a mini-boost
- **Item:** SPACE (or click the middle of the screen); mouse hold steers
- Live lap counter, position, standings tower, minimap, speedometer,
  best-lap timing and a full results table. Procedural engine/item
  sound, no assets, no network requests.

## Run it

```sh
cd game && python3 -m http.server 8000
# open http://localhost:8000 in desktop Chrome
```

Source is split by job under `game/src/`: `track.js` (circuit),
`karts.js` (racers), `items.js`, `input.js`, `audio.js`,
`render.js` (pseudo-3D road), `sprites.js` (karts & scenery),
`hud.js`, and `main.js` (race logic).

---

<sub>Entered on [make.fun](https://make.fun/?ref=tvfhwt0p&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
