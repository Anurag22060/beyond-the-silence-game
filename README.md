# BEYOND THE SILENCE
*Some secrets should never be uncovered.*

A browser-based 3D survival horror game (Chapter One playable). First-person, story-driven, no shooting:
explore, read, hide, solve puzzles, escape. Built with **Three.js + React + TypeScript + Vite**. No installs for players.

See [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) for the story, enemies and architecture.

**Play it:** https://anurag22060.github.io/beyond-the-silence-game/

| | |
|---|---|
| ![Main menu](docs/screenshots/menu.png) | ![The village road](docs/screenshots/village.png) |
| ![The Caretaker in the Hale house hallway](docs/screenshots/caretaker.png) | ![Touch controls on a phone in landscape](docs/screenshots/mobile.png) |
| ![The river and bridge to the east bank](docs/screenshots/bridge.png) | ![Inside St. Alder's church](docs/screenshots/church.png) |
| ![The Hale house hall](docs/screenshots/hall.png) | ![The Hollow in the Chapter 2 sorting hall](docs/screenshots/hollow.png) |
| ![The hunter's camp in the Chapter 3 forest](docs/screenshots/forest.png) | ![A memory echo in the Chapter 4 nursery](docs/screenshots/echo.png) |
| ![The Listener's pit in the Chapter 5 chamber](docs/screenshots/chamber.png) | |

*Screenshots are from headless-browser test runs (software rendering). The phone shot is an emulated 844×390 viewport, not a real device.*

## Run locally
Requires Node.js 18+ (developed on Node 22). Total install is ~115 MB in `node_modules`; nothing is installed globally.
```bash
npm install
npm run dev        # http://localhost:5173  (also reachable from your phone on the same Wi-Fi: use the "Network" URL)
```
## Build
```bash
npm run build      # type-checks, then writes the static site to dist/  (~270 KB gzipped)
npm run preview    # serve dist/ locally
```
## Deploy (free, static hosting)
The build output is plain static files. Any HTTPS static host works (HTTPS is required for fullscreen, pointer lock on some browsers, and the PWA service worker).
- **GitHub Pages:** push to a GitHub repo's `main` branch; `.github/workflows/deploy.yml` builds and publishes. Enable *Settings → Pages → Source: GitHub Actions*.
- **Netlify:** "Add new site → Import from Git" (uses `netlify.toml`) or drag the `dist/` folder onto app.netlify.com/drop.
- **Cloudflare Pages / Vercel:** build command `npm run build`, output directory `dist`.

> **Status: not deployed.** This repository contains everything needed, but I have not published a public URL (that needs your hosting account).

## Controls
| | Desktop | Touch | Gamepad |
|---|---|---|---|
| Move / look | WASD / mouse | left stick / drag right side | sticks |
| Sprint | Shift | push stick fully forward, or RUN | RT |
| Crouch | C (hold) | CROUCH (toggle) | B |
| Jump | Space | JUMP | LB |
| Interact | E | USE | A |
| Flashlight / battery | F / R | LIGHT / Pockets | X / Y |
| Inventory · Pause | Tab · Esc | Pockets · Ⅱ | Start · Back |

All keyboard keys are rebindable in **Settings → Controls**. `F3` toggles an FPS badge.

## Hints
Crouch to move quietly. Closed doors block sight. The eye icon shows when the Caretaker is noticing you.
Hide only after you have broken line of sight — if he sees you go in, he will open it.

## Testing status (honest)
Verified in headless Microsoft Edge (software rendering) with scripted tests:
- ✔ Upper floor (kitchen back stairs, 6 rooms, 28 patrol nodes): nodes valid, the Caretaker climbs/descends and patrols both floors, stair teleports verified.
- ✔ Larger village: river (only crossable by the bridge), east bank with church, graveyard and Mara's camp, west path to the general store and Wren's cottage, bus shelter. Collisions, doors and all 16 new interactables verified; about 84-420 draw calls depending on the view.
- ✔ Chapter Five (chamber nav 28 nodes reachable, key/core/Mara flow, gating of the endings, all three endings reach the end card) via scripted run; zero console errors. Balance of the Hollow in the chamber is untested by a human.
- ✔ Chapter Four (door/power setup, four echoes reachable, caretaker spawn, objectives, hatch gating and chapter end) via scripted run; zero console errors. The echoes are text/audio, not animated scenes.
- ✔ Chapter Three (forest, three parts found in any order, Watcher scheduling and stalk/freeze behaviour, jeep ending, chapter end) via scripted run; zero console errors. How scary or fair it feels has not been tested by a human.
- ✔ Chapter Two (facility, 29 patrol nodes all reachable, the Hollow's hearing radii, three relays, tone broadcasts, lift, chapter end) via scripted run; zero console errors. Balance and feel of the Hollow are untested by a human.
- ✔ Full Chapter One critical path (all puzzles, doors, keys, safe code, power, tape, choice, chapter end) with zero console errors.
- ✔ Save/continue, death/retry, inventory & item combination, hiding enter/exit, door collision, movement speeds.
- ✔ Caretaker navigation: graph is fully connected; he reaches a stationary player in every room through closed doors (4–10 s).
- ✔ Detection model: standing/crouched/hidden sight ranges behave as designed; the Watcher freezes when watched and is repelled by the flashlight.
- ✔ Touch UI renders at 844×390 (emulated). Draw calls: ~160–340 (desktop), ~70 in the cellar.

**Not tested** (no physical devices or GPU available in this environment): real-device performance and thermals, iPhone/iPad Safari
(audio unlock, fullscreen is unavailable on iPhone), Android tablets, macOS, real touch ergonomics, pointer-lock behaviour, audio *quality*
(the audio code runs without errors, but nobody has listened to it), gamepad. Please treat cross-platform support as **unverified**.

## Known limitations
- Characters and props are stylised procedural models, not high-fidelity GLB art; visuals are atmospheric but not photoreal.
- All five chapters exist, but later chapters are shorter and less polished than Chapter One. The Chapter 1 choice (take Lily's hand or step back) changes Chapter 5's dialogue and the ending epilogue only, not the puzzles or enemies; it is remembered in the browser, and starting Chapter 5 without having played Chapter 1 uses neutral text. The Chapter 3 jeep escape is a short scripted sequence, not a drivable vehicle.
- Voices are subtitles + synthesised garbled radio/phone audio; there is no recorded voice acting.
- The Lost Child guides but does not yet *mislead*. The Caretaker only hunts inside the Hale house; the village is explored without him (the Watcher and Lily haunt it).
- The distant mountain ring is a backdrop that I could not confirm is visible through the fog in my test renders.
- Asset unloading between chapters isn't needed yet (one chapter); the architecture builds/disposes a level per session.
- iPad with a keyboard: Safari shows "Stay in Full Screen / Exit Full Screen" when keys are pressed in page fullscreen. The game now turns auto-fullscreen off once it sees a keyboard on a touch device (outside the installed home-screen app). Fix written from the known Safari behaviour; not verified on a real iPad.
- Graphics presets scale texture size, tree count, lights, rain and shadows; "Auto" lowers quality if FPS stays under ~26.
- Performance pass (measured with renderer stats in headless software rendering, so draw calls and triangles are real, frame rates are not): trees are split into spatial chunks so off-screen forest is culled (Chapter 5 medium: about 135k to 27k triangles; Chapter 1 medium: about 165k to 97k). Rebuilding a level no longer leaks GPU geometry or the figure texture. Real-device FPS is still unmeasured.

## Project layout
```
src/game/   engine, systems, level, audio, AI, director
src/ui/     React UI (menus, HUD, overlays, touch controls, settings)
docs/       game design document
public/     manifest, icon, service worker
```
