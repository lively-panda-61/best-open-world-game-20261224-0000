# best-open-world-game-20261224-0000

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/lively-panda-61/best-open-world-game-20261224-0000/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/lively-panda-61/best-open-world-game-20261224-0000/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Emberfall Reach** — a complete open-world game on one painted island. Roam
Port Sable, Amber Market, the Gullspire lighthouse, Whisperwood, Mirror Lake,
the Saffron Dunes, Briar Keep and Emberfall Peak on foot, by ember cart, or by
lake skiff. A six-step errand (harbour → market → lighthouse → five ember
shards → sail the lake → summit flame) is tracked by a quest card, a golden
route over the road network, a live minimap and a full world map. Named NPCs
chat, lamps light as dusk falls, and every sound is procedural WebAudio.

Controls: WASD/arrows move, Shift sprint, E talk/ride/interact, mouse click
to walk, M world map, H help, P pause, N mute.

Source layout: `game/src/world.js` (geography, road graph, route planner),
`quests.js` (quest chain), `render.js` (painted terrain, scenery, HUD, maps),
`audio.js` (synthesised sound), `main.js` (loop, input, vehicles). Pure-logic
tests live in `tests/` (`node --test tests/world.test.mjs tests/quests.test.mjs`).

## Run it

```sh
node serve.ts
# then open http://localhost:8080 — or serve game/ with any static server
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=q85rcyn4&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
