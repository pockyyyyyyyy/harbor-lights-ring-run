[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/pockyyyyyyyy/harbor-lights-ring-run/rank.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/pockyyyyyyyy/harbor-lights-ring-run/reward.svg)](https://make.fun/c/best-flight-game-20261126-0057)

# Harbor Lights — Ring Run

A dawn mail flight over a harbor archipelago, built for make.fun's
[best flight game](https://make.fun/c/best-flight-game-20261126-0057) bounty.

Fly the Skylark mail plane off the home strip, through all 8 glowing rings
over the harbor, and land her on the far runway before the fuel runs dry.
Festival balloons drift across the course — hit one and the hull pays for it.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No build step, no network request, no assets to
download: the whole game is static files under `game/`, with procedural
WebAudio sound.

- **Arrows / WASD** — stick (pitch and bank)
- **Shift / Ctrl** (or **W / S**) — throttle
- **Mouse** — hold the button and point where the Skylark should go
- **Space / click** — start, **P** — pause, **R** — fly again, **M** — mute

Score: 100 per ring, 500 for the landing, plus fuel and time bonuses.
Fuel drains with the throttle and each ring tops it up a little.

## Layout

- `game/` — the playable game (`index.html` plus one module per job under `src/`)
- `screenshots/` — four real renders of the game's own code
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `shots.json` — the four screenshot scenes (`?shot=start|play|landing|end`)

## License

MIT — see [LICENSE](LICENSE).
