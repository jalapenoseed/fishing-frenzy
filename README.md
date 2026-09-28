# Fishing Frenzy — Wildwater

A fresh JavaScript / Three.js rebuild of Fishing Frenzy. Reflective water, procedural pine country, quiet fishing, and a persistent progression loop. The recovered May 2026 game is preserved in `archive/fishing_frenzy_deluxe.html`.

## Run

Node 22.12+ required (Node 24 recommended).

```sh
npm ci
npm run dev -- --port 5175
npm test
npm run build
```

Open the network address printed by Vite on your phone while connected to the same private network. `dist/` is a self-contained static build with relative asset paths, suitable for itch.io HTML5 upload. Motion aiming requires a secure HTTPS origin or localhost; touch controls always work.

## Play

- Hold the cast button or Space to charge; release to cast.
- Tap at the bite to hook. Hold to reel; release during a fish's run.
- Catch fish, sell from the creel, improve rod/line/lure at the outfitter.
- Drag the lake to look around. Five locations have different species pools.
- Open Settings for weather, time, audio, assisted reeling, motion aiming and photo horizons.
- Progress saves on this browser. No account or server required.

## Included

Three.js 0.186.1, Vite 8.3.1, reflective animated water, instanced forests and shoreline plants, procedural mountain/shore meshes, textured dock, animated rod/line/bobber/fish, rain/snow, fog and day/night lighting, 12 fish species, rarity/weight variation, upgrades, repairs and free recovery rod, field journal, responsive HUD, synthesized lake audio. Photo horizons accept your own image and place it in the world as a textured backdrop.

## Architecture

- `src/game.js`: rendering-independent fishing state machine, economy and save validation.
- `src/world.js`: procedural Three.js environment, water, mesh animation and photo backdrop.
- `src/audio.js`: gesture-unlocked Web Audio.
- `src/main.js`: UI, inputs and persistence.
- `tests/game.test.js`: full gameplay loop and failure-path checks.

The environments are authored procedural compositions, not photogrammetry. Photo import is a backdrop, not automatic 3D reconstruction. Saves do not migrate from the archived build. Current records are local; no online leaderboard. This first rebuilt version uses a fixed fishing position at each location.

On Windows, double-click `START.cmd` to install dependencies if needed and open the app.
