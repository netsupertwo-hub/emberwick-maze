# Emberwick — a lantern maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/netsupertwo-hub/emberwick-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/netsupertwo-hub/emberwick-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

An original static browser maze game for make.fun's "Make the best maze game"
bounty (`best-maze-game-20261212-1200`). No build step, no network, no library:
open `game/index.html` from any static server and play.

You are the lantern keeper. Each procedurally generated garden maze hides
**moon shards** in its far dead ends; collect every shard to unseal the gate,
then reach the EXIT. The map fills in as you explore, the run is timed and
counted (time, moves, score, explored %), and wrong turns cost you:

- **Lantern oil** burns as you walk — at zero you move slowly in the dark.
  Oil flasks refill it.
- **Wisps** patrol the corridors and chase when close; a touch sends you back
  to your last shard and adds 15 seconds.
- **Hammers** break cracked amber walls, opening shortcuts that change the route.
- **Hint (H)** sparkles the shortest path to the next shard or the gate, for +10s.

Eight named levels grow the maze from 15×11 to 29×18, adding shards, wisps
and cracked walls; past that the garden keeps growing. Three difficulties
(Story / Classic / Nightmare) change oil burn, wisp speed and score.

## Controls

- Arrow keys / WASD (hold to keep walking), click a corridor to pathfind there,
  swipe or the on-screen pad on touch.
- Click an adjacent cracked wall to break it with a hammer.
- H hint · R restart · P pause · M mute · Enter confirm.

## Layout

- `game/index.html` + `game/style.css` — page and HUD panels.
- `game/src/config.js` — levels, difficulties, scoring.
- `game/src/maze.js` — procedural generation (recursive backtracker + braiding
  + cracked walls) and BFS pathfinding.
- `game/src/world.js` — level construction and entity placement by walking distance.
- `game/src/render.js` — canvas maze, keeper, wisps, lantern light, minimap.
- `game/src/hud.js` — run stats, shard/oil bars, title/pause/win cards.
- `game/src/input.js` — keyboard, mouse and touch intents.
- `game/src/audio.js` — synthesized WebAudio sound effects, no audio files.
- `game/src/shots.js` — deterministic screenshot staging (`?shot=cover|title|win|deep`).
- `game/src/main.js` — game loop and rules.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

MIT licensed; see `LICENSE`.
