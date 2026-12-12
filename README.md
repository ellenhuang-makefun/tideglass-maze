# Tideglass Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ellenhuang-makefun/tideglass-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ellenhuang-makefun/tideglass-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Competition: https://make.fun/bounty/best-maze-game-20261212-1200

Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards

Five drowned stone gardens, one lantern, and the tide coming in.
Tideglass Maze is a complete maze game that plays offline in a
desktop browser from its own static files: open `game/index.html`.

## How to play

- **WASD / arrow keys** walk, or **click** a corridor to chalk a
  route the keeper walks for you.
- **Shift** dashes on a stamina bar. **Space** fires a tide pulse
  that stuns gloom wisps and maps the dark around you.
- Gather **tide pearls**, fetch **brass keys** from dead ends, open
  the **brass gates**, and reach the glowing **WAY OUT** before the
  timer runs out.
- The **chalk map** fills in as you explore, marking pearls, keys,
  gates, wisps and the way out. Every run is **timed and counted**:
  time left, steps, score, pearls, keys, pulses and lantern hearts
  are always on screen.
- Gloom wisps patrol the dark and hunt when your lantern is near;
  a touch steals 15 seconds and 150 points. Hearts are lost only
  when the tide timer itself expires, and clearing a garden
  relights one heart.

Each of the five levels is a fresh seeded procedural maze, bigger
and darker than the last, with more pearls, gates and wisps.

## Structure

- `game/src/config.js` - level table, tuning, palette
- `game/src/maze.js` - seeded maze generation, BFS pathfinding
- `game/src/world.js` - pure game rules: movement, wisps, gates, score
- `game/src/render.js` - canvas renderer, fog, chalk minimap, HUD
- `game/src/input.js` - keyboard and mouse
- `game/src/audio.js` - WebAudio synth, no audio files
- `game/src/main.js` - fixed-step loop and screenshot staging
- `main.ts` - hands the game and screenshots in with a dossier

Original idea, art, sounds and names. No libraries, no network.
